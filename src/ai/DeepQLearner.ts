import { gaussian, type Rng } from '../game/rng';
import { type NetworkShape, NeuralNetwork } from './NeuralNetwork';
import { ReplayMemory } from './ReplayMemory';

/** Quanto o futuro vale em relação ao presente, a cada decisão. */
const DISCOUNT = 0.9;
/** Passos reais somados antes de confiar na estimativa da rede (retorno de n passos). */
const N_STEPS = 8;
const MEMORY_SIZE = 50_000;
/** Batidas têm memória própria: senão, ao jogar bem, ele esqueceria os erros. */
const CRASH_MEMORY_SIZE = 10_000;
/** Parte de cada treino dedicada a rever batidas. */
const CRASH_FRACTION = 0.25;
/** Experiências acumuladas antes de começar a treinar. */
const WARMUP = 500;
const BATCH_SIZE = 32;
const UPDATES_PER_DECISION = 2;
const LEARNING_RATE = 0.004;
/** Treinos até a taxa de aprendizado cair pela metade: aprende rápido e depois estabiliza. */
const LEARNING_RATE_HALF_LIFE = 60_000;
/** A cada quantos treinos a rede-alvo copia a rede principal. */
const TARGET_SYNC = 500;

/** Decisões até parar de agir ao acaso (a exploração cai de 100% a 0%). */
const EXPLORATION_DECISIONS = 15_000;

const ADAM_BETA1 = 0.9;
const ADAM_BETA2 = 0.999;
const ADAM_EPSILON = 1e-8;

interface Step {
  state: Float32Array;
  action: number;
  reward: number;
}

/**
 * Deep Q-Learning (Double DQN) com retropropagação escrita à mão.
 *
 * A rede estima, para cada ação, o quanto de recompensa futura ela rende (o
 * "valor Q"). O erro entre a estimativa e o que aconteceu de fato corrige os
 * pesos. As experiências ficam em uma memória e são revisitadas em sorteios.
 */
export class DeepQLearner {
  /** Rede que joga e aprende. */
  readonly network: NeuralNetwork;

  private readonly rng: Rng;
  /** Cópia atrasada, para o alvo do treino não se mexer a cada passo. */
  private readonly target: NeuralNetwork;

  private readonly memory: ReplayMemory;
  private readonly crashes: ReplayMemory;

  /** Passos do episódio atual que ainda esperam completar N_STEPS. */
  private recent: Step[] = [];

  private readonly gradient: Float32Array;
  private readonly momentum: Float32Array;
  private readonly variance: Float32Array;
  private decisions = 0;
  private updates = 0;

  constructor(shape: NetworkShape, rng: Rng = Math.random) {
    this.rng = rng;
    this.network = new NeuralNetwork(shape, undefined, true);
    const { genes } = this.network;
    for (let i = 0; i < genes.length; i++) genes[i] = gaussian(rng) * 0.5;
    this.target = this.network.clone();

    this.memory = new ReplayMemory(MEMORY_SIZE, shape.inputs);
    this.crashes = new ReplayMemory(CRASH_MEMORY_SIZE, shape.inputs);
    this.gradient = new Float32Array(genes.length);
    this.momentum = new Float32Array(genes.length);
    this.variance = new Float32Array(genes.length);
  }

  /** Chance atual de agir ao acaso (0 a 1). */
  get exploration(): number {
    return Math.max(0, 1 - this.decisions / EXPLORATION_DECISIONS);
  }

  /** Guarda o que aconteceu após uma ação e treina um pouco com a memória. */
  learn(state: Float32Array, action: number, reward: number, next: Float32Array, died: boolean): void {
    this.decisions++;
    this.recent.push({ state, action, reward });
    if (died) {
      while (this.recent.length > 0) this.store(next, true);
    } else if (this.recent.length === N_STEPS) {
      this.store(next, false);
    }

    if (this.memory.size < WARMUP || this.crashes.size === 0) return;
    for (let i = 0; i < UPDATES_PER_DECISION; i++) this.trainBatch();
  }

  /** Descarta passos pendentes quando o episódio é interrompido sem morte. */
  interrupt(): void {
    this.recent = [];
  }

  /** Move o passo pendente mais antigo para a memória, com a soma das recompensas seguintes. */
  private store(next: Float32Array, died: boolean): void {
    let sum = 0;
    let discount = 1;
    for (const step of this.recent) {
      sum += discount * step.reward;
      discount *= DISCOUNT;
    }
    const oldest = this.recent.shift()!;
    const memory = died ? this.crashes : this.memory;
    memory.add(oldest.state, oldest.action, sum, next, died ? 0 : discount);
  }

  private trainBatch(): void {
    const { network, gradient } = this;
    // O visualizador lê as ativações da rede: treinar não pode bagunçá-las.
    const seen = network.input.slice();
    gradient.fill(0);
    const crashCount = BATCH_SIZE * CRASH_FRACTION;
    for (let i = 0; i < BATCH_SIZE; i++) this.accumulate(i < crashCount ? this.crashes : this.memory);
    this.applyGradient();
    network.input.set(seen);
    network.forward();
    if (++this.updates % TARGET_SYNC === 0) this.target.genes.set(network.genes);
  }

  /** Retropropagação de uma experiência: soma d(erro)/d(peso) em `gradient`. */
  private accumulate(memory: ReplayMemory): void {
    const { network, target, gradient } = this;
    const { inputs, hidden } = network.shape;
    const slot = memory.sample(this.rng);
    const start = slot * inputs;

    let goal = memory.returns[slot];
    if (memory.futureWeights[slot] > 0) {
      // Double DQN: a rede principal escolhe a ação, a rede-alvo diz quanto ela vale.
      const next = memory.nextStates.subarray(start, start + inputs);
      network.input.set(next);
      target.input.set(next);
      const best = argmax(network.forward());
      goal += memory.futureWeights[slot] * target.forward()[best];
    }

    network.input.set(memory.states.subarray(start, start + inputs));
    const action = memory.actions[slot];
    // Erro limitado (perda de Huber): uma surpresa enorme não destrói o que já sabe.
    const error = Math.max(-1, Math.min(1, network.forward()[action] - goal));

    const outputBlock = hidden * (inputs + 1) + action * (hidden + 1);
    for (let h = 0; h < hidden; h++) {
      const activation = network.hidden[h];
      const hiddenError = error * network.genes[outputBlock + h] * (1 - activation * activation);
      gradient[outputBlock + h] += error * activation;
      const block = h * (inputs + 1);
      for (let i = 0; i < inputs; i++) gradient[block + i] += hiddenError * network.input[i];
      gradient[block + inputs] += hiddenError; // bias
    }
    gradient[outputBlock + hidden] += error; // bias
  }

  /** Um passo do otimizador Adam. */
  private applyGradient(): void {
    const { gradient, momentum, variance } = this;
    const { genes } = this.network;
    const time = this.updates + 1;
    const learningRate = LEARNING_RATE / (1 + this.updates / LEARNING_RATE_HALF_LIFE);
    const rate = (learningRate * Math.sqrt(1 - ADAM_BETA2 ** time)) / (1 - ADAM_BETA1 ** time);
    for (let i = 0; i < genes.length; i++) {
      const g = gradient[i] / BATCH_SIZE;
      momentum[i] = ADAM_BETA1 * momentum[i] + (1 - ADAM_BETA1) * g;
      variance[i] = ADAM_BETA2 * variance[i] + (1 - ADAM_BETA2) * g * g;
      genes[i] -= (rate * momentum[i]) / (Math.sqrt(variance[i]) + ADAM_EPSILON);
    }
  }
}

function argmax(values: ArrayLike<number>): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) if (values[i] > values[best]) best = i;
  return best;
}
