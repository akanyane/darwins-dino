import { chosenAction, LEARNER_SHAPE, sense } from '../ai/brain';
import { DeepQLearner } from '../ai/DeepQLearner';
import { fitnessOf } from '../ai/GeneticAlgorithm';
import { ACTIONS, type Action } from '../game/types';
import { World } from '../game/World';
import { createRunner, type ProgressPoint, type Runner, type Session } from './session';

/** No chão, a ação escolhida vale por alguns ticks: facilita ligar causa e efeito. */
const TICKS_PER_DECISION = 3;
const CRASH_REWARD = -1;
/** Ao agir por acaso, correr é mais provável: pular sem parar não ensina nada. */
const RANDOM_JUMP_CHANCE = 0.2;
const RANDOM_DUCK_CHANCE = 0.2;
const MAX_ATTEMPT_TICKS = 10_000;
/** Tentativas resumidas em cada ponto do gráfico. */
export const ATTEMPTS_PER_POINT = 10;

/** Um único dinossauro que joga, bate e corrige o próprio cérebro. */
export class LearningSession implements Session {
  world = new World();
  runners: Runner[] = [];
  leader!: Runner;
  /** Número da tentativa atual. */
  generation = 0;
  crashes = 0;
  bestFitness: number | null = null;
  readonly history: ProgressPoint[] = [];
  readonly message = null;

  private readonly learner = new DeepQLearner(LEARNER_SHAPE);
  private recentFitness: number[] = [];

  private action: Action = 'run';
  /** Última decisão, à espera das consequências. */
  private pending: { state: Float32Array; action: number } | null = null;
  private ticksUntilDecision = 0;

  constructor() {
    this.startAttempt();
  }

  get aliveCount(): number {
    return this.leader.dino.alive ? 1 : 0;
  }

  get exploration(): number {
    return this.learner.exploration;
  }

  tick(): void {
    const { dino } = this.leader;
    const { network } = this.learner;
    sense(network, dino, this.world);
    network.forward();

    if (dino.airborne) {
      // O pulo é um compromisso: só volta a decidir quando tocar o chão.
      this.action = 'run';
      this.ticksUntilDecision = 0;
    } else if (this.ticksUntilDecision === 0) {
      this.learnFromPending(false);
      this.decide();
      this.ticksUntilDecision = TICKS_PER_DECISION - 1;
    } else {
      this.ticksUntilDecision--;
    }

    this.world.step();
    dino.step(this.action, this.world);

    if (!dino.alive) {
      this.crashes++;
      sense(network, dino, this.world);
      this.learnFromPending(true);
      this.finishAttempt();
    } else if (this.world.ticks >= MAX_ATTEMPT_TICKS) {
      this.learner.interrupt();
      this.finishAttempt();
    }
  }

  private decide(): void {
    const { network, exploration } = this.learner;
    this.action = Math.random() < exploration ? randomAction() : chosenAction(network);
    this.pending = { state: network.input.slice(), action: ACTIONS.indexOf(this.action) };
  }

  /** Conta ao aprendiz no que deu a última decisão; a situação atual está na entrada da rede. */
  private learnFromPending(crashed: boolean): void {
    if (!this.pending) return;
    const { state, action } = this.pending;
    this.learner.learn(state, action, crashed ? CRASH_REWARD : 0, this.learner.network.input.slice(), crashed);
    this.pending = null;
  }

  private finishAttempt(): void {
    const fitness = fitnessOf(this.leader.dino);
    this.bestFitness = Math.max(this.bestFitness ?? 0, fitness);
    this.recentFitness.push(fitness);
    if (this.recentFitness.length === ATTEMPTS_PER_POINT) {
      this.history.push({
        round: this.generation,
        max: Math.max(...this.recentFitness),
        mean: this.recentFitness.reduce((sum, value) => sum + value, 0) / ATTEMPTS_PER_POINT,
        record: this.bestFitness,
      });
      this.recentFitness = [];
    }
    this.startAttempt();
  }

  private startAttempt(): void {
    this.generation++;
    this.world = new World();
    this.leader = createRunner(this.learner.network);
    this.runners = [this.leader];
    this.pending = null;
    this.ticksUntilDecision = 0;
  }
}

function randomAction(): Action {
  const roll = Math.random();
  if (roll < RANDOM_JUMP_CHANCE) return 'jump';
  return roll < RANDOM_JUMP_CHANCE + RANDOM_DUCK_CHANCE ? 'duck' : 'run';
}
