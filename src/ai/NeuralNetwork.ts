import { gaussian, type Rng } from '../game/rng';

export interface NetworkShape {
  readonly inputs: number;
  readonly hidden: number;
  readonly outputs: number;
}

export const geneCount = ({ inputs, hidden, outputs }: NetworkShape): number =>
  hidden * (inputs + 1) + outputs * (hidden + 1);

/**
 * MLP: entrada -> camada oculta (tanh) -> saída (tanh).
 *
 * Todos os pesos ficam em um único vetor (`genes`), que é também o genoma do
 * algoritmo genético. Cada neurônio ocupa um bloco: [pesos de entrada..., bias].
 *
 * As ativações do último `forward()` ficam guardadas para o visualizador.
 */
export class NeuralNetwork {
  readonly shape: NetworkShape;
  readonly genes: Float32Array;
  readonly input: Float32Array;
  readonly hidden: Float32Array;
  readonly output: Float32Array;

  constructor(shape: NetworkShape, genes?: ArrayLike<number>) {
    const size = geneCount(shape);
    if (genes && genes.length !== size) {
      throw new Error(`Genoma com ${genes.length} pesos; esperado ${size}.`);
    }
    this.shape = shape;
    this.genes = genes ? Float32Array.from(genes) : new Float32Array(size);
    this.input = new Float32Array(shape.inputs);
    this.hidden = new Float32Array(shape.hidden);
    this.output = new Float32Array(shape.outputs);
  }

  /** Pesos iniciais espalhados (desvio 2) geram comportamentos variados já na geração 1. */
  static random(shape: NetworkShape, rng: Rng = Math.random): NeuralNetwork {
    const network = new NeuralNetwork(shape);
    for (let i = 0; i < network.genes.length; i++) network.genes[i] = gaussian(rng) * 2;
    return network;
  }

  clone(): NeuralNetwork {
    return new NeuralNetwork(this.shape, this.genes);
  }

  /** Peso da conexão entrada `from` -> neurônio oculto `to`. */
  inputWeight(from: number, to: number): number {
    return this.genes[to * (this.shape.inputs + 1) + from];
  }

  /** Peso da conexão neurônio oculto `from` -> saída `to`. */
  outputWeight(from: number, to: number): number {
    const { inputs, hidden } = this.shape;
    return this.genes[hidden * (inputs + 1) + to * (hidden + 1) + from];
  }

  /** Propaga `this.input` e devolve `this.output`. */
  forward(): Float32Array {
    const offset = this.propagate(this.input, this.hidden, 0);
    this.propagate(this.hidden, this.output, offset);
    return this.output;
  }

  private propagate(from: Float32Array, to: Float32Array, offset: number): number {
    for (let n = 0; n < to.length; n++) {
      let sum = 0;
      for (let i = 0; i < from.length; i++) sum += from[i] * this.genes[offset++];
      sum += this.genes[offset++]; // bias
      to[n] = Math.tanh(sum);
    }
    return offset;
  }
}
