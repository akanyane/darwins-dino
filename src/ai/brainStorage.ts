import { BRAIN_SHAPE, LEARNER_SHAPE } from './brain';
import bundledChampion from './champion.json';
import { geneCount, type NetworkShape, NeuralNetwork } from './NeuralNetwork';

const VERSION = 1;

/** Como o cérebro aprendeu: pela evolução ou no modo "Aprender errando". */
export type BrainKind = 'evolved' | 'learned';

/** Cada tipo tem formato e lugar próprios: gravar um não apaga o outro. */
const KINDS: Record<BrainKind, { storageKey: string; shape: NetworkShape }> = {
  evolved: { storageKey: 'darwins-dino:best-brain', shape: BRAIN_SHAPE },
  learned: { storageKey: 'darwins-dino:learned-brain', shape: LEARNER_SHAPE },
};

/** Um cérebro com o contexto de como foi obtido. */
export interface Champion {
  kind: BrainKind;
  brain: NeuralNetwork;
  fitness: number;
  /** Geração (evolução) ou tentativa (aprendizado) em que surgiu. */
  generation: number;
}

interface StoredBrain {
  version: number;
  shape: NetworkShape;
  genes: number[];
  fitness: number;
  generation: number;
}

function isStoredBrain(value: unknown, shape: NetworkShape): value is StoredBrain {
  if (typeof value !== 'object' || value === null) return false;
  const data = value as Partial<StoredBrain>;
  return (
    data.version === VERSION &&
    data.shape?.inputs === shape.inputs &&
    data.shape.hidden === shape.hidden &&
    data.shape.outputs === shape.outputs &&
    Array.isArray(data.genes) &&
    data.genes.length === geneCount(shape) &&
    data.genes.every((gene) => Number.isFinite(gene)) &&
    Number.isFinite(data.fitness) &&
    Number.isFinite(data.generation)
  );
}

function parseChampion(kind: BrainKind, data: unknown): Champion | null {
  const { shape } = KINDS[kind];
  if (!isStoredBrain(data, shape)) return null;
  return {
    kind,
    brain: new NeuralNetwork(shape, data.genes, kind === 'learned'),
    fitness: data.fitness,
    generation: data.generation,
  };
}

/** Campeão já treinado que acompanha o jogo. Nulo se `BRAIN_SHAPE` mudou desde o treino. */
export const BUNDLED_CHAMPION: Champion | null = parseChampion('evolved', bundledChampion);

/** Devolve `false` se o navegador recusar a gravação (cota, modo privado). */
export function saveChampion({ kind, brain, fitness, generation }: Champion): boolean {
  const data: StoredBrain = {
    version: VERSION,
    shape: brain.shape,
    genes: Array.from(brain.genes),
    fitness,
    generation,
  };
  try {
    localStorage.setItem(KINDS[kind].storageKey, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/** Devolve `null` se não houver nada gravado ou se o JSON for incompatível. */
export function loadChampion(kind: BrainKind): Champion | null {
  try {
    return parseChampion(kind, JSON.parse(localStorage.getItem(KINDS[kind].storageKey) ?? 'null'));
  } catch {
    return null;
  }
}
