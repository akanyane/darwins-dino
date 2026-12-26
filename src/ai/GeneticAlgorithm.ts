import { PIXELS_PER_POINT, TICKS_PER_SECOND } from '../game/constants';
import type { Dino } from '../game/Dino';
import { gaussian, type Rng } from '../game/rng';
import { type NetworkShape, NeuralNetwork } from './NeuralNetwork';

export interface GeneticConfig {
  populationSize: number;
  /** Probabilidade de cada peso sofrer mutação (0 a 1). */
  mutationRate: number;
}

export interface Evaluated {
  brain: NeuralNetwork;
  fitness: number;
}

const ELITE_FRACTION = 0.05;
/** Fração da população recriada do zero, para manter diversidade. */
const IMMIGRANT_FRACTION = 0.05;
const CROSSOVER_CHANCE = 0.6;
const TOURNAMENT_SIZE = 4;
const MUTATION_STRENGTH = 1;
/** Fração das mutações que sorteia um peso novo em vez de ajustar o atual. */
const RESET_CHANCE = 0.1;
const SURVIVAL_POINTS_PER_SECOND = 2;

/** Fitness = pontos por distância + bônus por segundo sobrevivido. */
export const fitnessOf = (dino: Dino): number =>
  dino.distance / PIXELS_PER_POINT + (dino.ticks / TICKS_PER_SECOND) * SURVIVAL_POINTS_PER_SECOND;

export const createPopulation = (size: number, shape: NetworkShape, rng: Rng = Math.random): NeuralNetwork[] =>
  Array.from({ length: size }, () => NeuralNetwork.random(shape, rng));

/** Sorteia alguns indivíduos e devolve o melhor deles. */
function tournament(ranked: readonly Evaluated[], rng: Rng): NeuralNetwork {
  let best = ranked.length - 1;
  for (let i = 0; i < TOURNAMENT_SIZE; i++) {
    best = Math.min(best, Math.floor(rng() * ranked.length));
  }
  return ranked[best].brain;
}

/** Crossover uniforme: cada peso vem de um dos pais, ao acaso. */
function crossover(a: NeuralNetwork, b: NeuralNetwork, rng: Rng): NeuralNetwork {
  const child = a.clone();
  for (let i = 0; i < child.genes.length; i++) {
    if (rng() < 0.5) child.genes[i] = b.genes[i];
  }
  return child;
}

function mutate(network: NeuralNetwork, rate: number, rng: Rng): void {
  const { genes } = network;
  for (let i = 0; i < genes.length; i++) {
    if (rng() >= rate) continue;
    genes[i] = rng() < RESET_CHANCE ? gaussian(rng) : genes[i] + gaussian(rng) * MUTATION_STRENGTH;
  }
}

/**
 * Cria a próxima geração. A ordem do resultado importa: a elite vem primeiro,
 * com cópias intactas dos melhores.
 */
export function evolve(
  evaluated: readonly Evaluated[],
  config: GeneticConfig,
  rng: Rng = Math.random,
): NeuralNetwork[] {
  const ranked = [...evaluated].sort((a, b) => b.fitness - a.fitness);
  const size = config.populationSize;
  const eliteCount = Math.min(ranked.length, Math.max(1, Math.round(size * ELITE_FRACTION)));
  const immigrantCount = Math.round(size * IMMIGRANT_FRACTION);

  const next = ranked.slice(0, eliteCount).map(({ brain }) => brain.clone());
  while (next.length < size - immigrantCount) {
    const parent = tournament(ranked, rng);
    const child = rng() < CROSSOVER_CHANCE ? crossover(parent, tournament(ranked, rng), rng) : parent.clone();
    mutate(child, config.mutationRate, rng);
    next.push(child);
  }
  while (next.length < size) next.push(NeuralNetwork.random(ranked[0].brain.shape, rng));
  return next;
}
