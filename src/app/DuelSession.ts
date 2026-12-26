import type { Champion } from '../ai/brainStorage';
import { TICKS_PER_SECOND } from '../game/constants';
import type { Action } from '../game/types';
import { World } from '../game/World';
import { createChampionRunner, createRunner, roundLabelOf, type Runner, type Session, stepBrain } from './session';

const REPLAY_RESTART_TICKS = 1.5 * TICKS_PER_SECOND;
const RESTART_LOCK_TICKS = 0.5 * TICKS_PER_SECOND;

/** Um cérebro pronto corre sozinho; ao morrer, começa em um mapa novo. */
export class ReplaySession implements Session {
  world = new World();
  runners: Runner[];
  leader: Runner;
  readonly roundLabel: string;
  readonly generation: number;
  readonly bestFitness: number;

  private readonly champion: Champion;
  private ticksSinceDeath = 0;

  constructor(champion: Champion) {
    this.champion = champion;
    this.roundLabel = roundLabelOf(champion);
    this.generation = champion.generation;
    this.bestFitness = champion.fitness;
    this.leader = createChampionRunner(champion);
    this.runners = [this.leader];
  }

  get aliveCount(): number {
    return this.leader.dino.alive ? 1 : 0;
  }

  get message(): Session['message'] {
    return this.leader.dino.alive ? null : { title: 'Colidiu', hint: 'Recomeçando em um mapa novo' };
  }

  tick(): void {
    if (this.leader.dino.alive) {
      this.world.step();
      stepBrain(this.leader, this.world);
    } else if (++this.ticksSinceDeath >= REPLAY_RESTART_TICKS) {
      this.ticksSinceDeath = 0;
      this.world = new World();
      this.leader = createChampionRunner(this.champion);
      this.runners = [this.leader];
    }
  }
}

type ChallengePhase = 'ready' | 'running' | 'won' | 'lost';

/** Você contra um cérebro pronto, no mesmo mapa. */
export class ChallengeSession implements Session {
  world = new World();
  runners: Runner[] = [];
  leader!: Runner;
  readonly roundLabel: string;
  readonly generation: number;
  readonly bestFitness: number;

  private readonly champion: Champion;
  private human!: Runner;
  private phase: ChallengePhase = 'ready';
  private ticksSinceEnd = RESTART_LOCK_TICKS;
  private jumpHeld = false;
  /** Garante que um toque mais curto que um tick não se perca. */
  private jumpQueued = false;
  private duckHeld = false;

  constructor(champion: Champion) {
    this.champion = champion;
    this.roundLabel = roundLabelOf(champion);
    this.generation = champion.generation;
    this.bestFitness = champion.fitness;
    this.setUp();
  }

  get aliveCount(): number {
    return this.runners.filter(({ dino }) => dino.alive).length;
  }

  get message(): Session['message'] {
    switch (this.phase) {
      case 'ready':
        return { title: 'Você contra a IA', hint: 'Espaço ou ↑ pula, ↓ abaixa. Pule para começar.' };
      case 'won':
        return { title: 'Você venceu', hint: 'Pule para jogar de novo' };
      case 'lost':
        return { title: 'A IA venceu', hint: 'Pule para tentar de novo' };
      case 'running':
        return null;
    }
  }

  setJump(held: boolean): void {
    if (held && !this.jumpHeld) {
      if (this.phase === 'running') this.jumpQueued = true;
      else if (this.ticksSinceEnd >= RESTART_LOCK_TICKS) this.start();
    }
    this.jumpHeld = held;
  }

  setDuck(held: boolean): void {
    this.duckHeld = held;
  }

  tick(): void {
    if (this.phase !== 'running') {
      this.ticksSinceEnd++;
      return;
    }
    this.world.step();
    stepBrain(this.leader, this.world);
    this.human.dino.step(this.humanAction(), this.world);

    if (!this.human.dino.alive) this.finish('lost');
    else if (!this.leader.dino.alive) this.finish('won');
  }

  private humanAction(): Action {
    const jump = this.jumpHeld || this.jumpQueued;
    this.jumpQueued = false;
    if (this.duckHeld) return 'duck';
    return jump ? 'jump' : 'run';
  }

  private start(): void {
    if (this.phase !== 'ready') this.setUp();
    this.phase = 'running';
  }

  private finish(phase: 'won' | 'lost'): void {
    this.phase = phase;
    this.ticksSinceEnd = 0;
  }

  private setUp(): void {
    this.world = new World();
    this.leader = createChampionRunner(this.champion);
    this.human = createRunner(null);
    this.runners = [this.human, this.leader];
  }
}
