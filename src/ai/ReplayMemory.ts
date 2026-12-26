import type { Rng } from '../game/rng';

/** Memória circular de experiências: ao encher, a mais antiga é substituída. */
export class ReplayMemory {
  readonly states: Float32Array;
  readonly nextStates: Float32Array;
  readonly actions: Uint8Array;
  /** Soma das recompensas dos passos seguintes. */
  readonly returns: Float32Array;
  /** Peso do valor futuro: 0 quando a tentativa acabou em batida. */
  readonly futureWeights: Float32Array;

  private readonly capacity: number;
  private readonly inputs: number;
  private stored = 0;

  constructor(capacity: number, inputs: number) {
    this.capacity = capacity;
    this.inputs = inputs;
    this.states = new Float32Array(capacity * inputs);
    this.nextStates = new Float32Array(capacity * inputs);
    this.actions = new Uint8Array(capacity);
    this.returns = new Float32Array(capacity);
    this.futureWeights = new Float32Array(capacity);
  }

  get size(): number {
    return Math.min(this.stored, this.capacity);
  }

  add(state: Float32Array, action: number, sum: number, next: Float32Array, futureWeight: number): void {
    const slot = this.stored++ % this.capacity;
    this.states.set(state, slot * this.inputs);
    this.nextStates.set(next, slot * this.inputs);
    this.actions[slot] = action;
    this.returns[slot] = sum;
    this.futureWeights[slot] = futureWeight;
  }

  /** Posição de uma experiência ao acaso. */
  sample(rng: Rng): number {
    return Math.floor(rng() * this.size);
  }
}
