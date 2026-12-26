import { chosenAction, LEARNER_SHAPE, sense } from '../ai/brain';
import type { Champion } from '../ai/brainStorage';
import { DeepQLearner } from '../ai/DeepQLearner';
import { fitnessOf } from '../ai/GeneticAlgorithm';
import type { NeuralNetwork } from '../ai/NeuralNetwork';
import { Dino } from '../game/Dino';
import { ACTIONS, type Action } from '../game/types';
import { World } from '../game/World';
import { PacedPilot, playTick } from './pilot';
import { createRunner, type ProgressPoint, type Runner, type Session } from './session';

const CRASH_REWARD = -1;
/** Ao agir por acaso, correr é mais provável: pular sem parar não ensina nada. */
const RANDOM_JUMP_CHANCE = 0.2;
const RANDOM_DUCK_CHANCE = 0.2;
const MAX_ATTEMPT_TICKS = 10_000;
/** Tentativas resumidas em cada ponto do gráfico. */
export const ATTEMPTS_PER_POINT = 10;
/** Mapas inéditos em que o cérebro é avaliado, sem treinar, a cada ponto do gráfico. */
const EXAM_MAPS = 5;

/** Um único dinossauro que joga, bate e corrige o próprio cérebro. */
export class LearningSession implements Session {
  world = new World();
  runners: Runner[] = [];
  leader!: Runner;
  readonly roundLabel = 'Tentativa';
  /** Número da tentativa atual. */
  generation = 0;
  crashes = 0;
  bestFitness: number | null = null;
  /** Melhor versão do cérebro até agora: ele oscila, então a atual nem sempre é a melhor. */
  champion: Champion | null = null;
  readonly history: ProgressPoint[] = [];
  readonly message = null;

  private readonly learner = new DeepQLearner(LEARNER_SHAPE);
  private pilot = new PacedPilot();
  private recentFitness: number[] = [];
  /** Última decisão, à espera das consequências. */
  private pending: { state: Float32Array; action: number } | null = null;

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
    this.world.step();
    sense(network, dino, this.world);
    network.forward();
    dino.step(this.pilot.act(dino, this.decide), this.world);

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

  private readonly decide = (): Action => {
    this.learnFromPending(false);
    const { network, exploration } = this.learner;
    const action = Math.random() < exploration ? randomAction() : chosenAction(network);
    this.pending = { state: network.input.slice(), action: ACTIONS.indexOf(action) };
    return action;
  };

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
      this.updateChampion();
    }
    this.startAttempt();
  }

  private updateChampion(): void {
    const brain = this.learner.network.clone();
    const fitness = exam(brain);
    if (!this.champion || fitness >= this.champion.fitness) {
      this.champion = { kind: 'learned', brain, fitness, generation: this.generation };
    }
  }

  private startAttempt(): void {
    this.generation++;
    this.world = new World();
    this.leader = createRunner(this.learner.network);
    this.runners = [this.leader];
    this.pilot = new PacedPilot();
    this.pending = null;
  }
}

/** Nota média em mapas inéditos, sem acaso nem treino: mede o cérebro, não a sorte. */
function exam(brain: NeuralNetwork): number {
  let sum = 0;
  for (let i = 0; i < EXAM_MAPS; i++) {
    const world = new World();
    const dino = new Dino();
    const pilot = new PacedPilot();
    while (dino.alive && world.ticks < MAX_ATTEMPT_TICKS) {
      world.step();
      playTick(brain, dino, world, pilot);
    }
    sum += fitnessOf(dino);
  }
  return sum / EXAM_MAPS;
}

function randomAction(): Action {
  const roll = Math.random();
  if (roll < RANDOM_JUMP_CHANCE) return 'jump';
  return roll < RANDOM_JUMP_CHANCE + RANDOM_DUCK_CHANCE ? 'duck' : 'run';
}
