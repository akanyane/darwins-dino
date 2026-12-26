import { BRAIN_SHAPE } from './brain';
import bundledChampion from './champion.json';
import { geneCount, NeuralNetwork } from './NeuralNetwork';

const STORAGE_KEY = 'darwins-dino:best-brain';
const VERSION = 1;

/** Um cérebro com o contexto de como foi obtido. */
export interface Champion {
  brain: NeuralNetwork;
  fitness: number;
  generation: number;
}

interface StoredBrain {
  version: number;
  shape: typeof BRAIN_SHAPE;
  genes: number[];
  fitness: number;
  generation: number;
}

function isStoredBrain(value: unknown): value is StoredBrain {
  if (typeof value !== 'object' || value === null) return false;
  const data = value as Partial<StoredBrain>;
  return (
    data.version === VERSION &&
    data.shape?.inputs === BRAIN_SHAPE.inputs &&
    data.shape.hidden === BRAIN_SHAPE.hidden &&
    data.shape.outputs === BRAIN_SHAPE.outputs &&
    Array.isArray(data.genes) &&
    data.genes.length === geneCount(BRAIN_SHAPE) &&
    data.genes.every((gene) => Number.isFinite(gene)) &&
    Number.isFinite(data.fitness) &&
    Number.isFinite(data.generation)
  );
}

function parseChampion(data: unknown): Champion | null {
  if (!isStoredBrain(data)) return null;
  return {
    brain: new NeuralNetwork(BRAIN_SHAPE, data.genes),
    fitness: data.fitness,
    generation: data.generation,
  };
}

/** Campeão já treinado que acompanha o jogo. Nulo se `BRAIN_SHAPE` mudou desde o treino. */
export const BUNDLED_CHAMPION: Champion | null = parseChampion(bundledChampion);

/** Devolve `false` se o navegador recusar a gravação (cota, modo privado). */
export function saveChampion({ brain, fitness, generation }: Champion): boolean {
  const data: StoredBrain = {
    version: VERSION,
    shape: brain.shape,
    genes: Array.from(brain.genes),
    fitness,
    generation,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/** Devolve `null` se não houver nada gravado ou se o JSON for incompatível. */
export function loadChampion(): Champion | null {
  try {
    return parseChampion(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'));
  } catch {
    return null;
  }
}
