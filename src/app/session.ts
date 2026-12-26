import type { Champion } from '../ai/brainStorage';
import type { NeuralNetwork } from '../ai/NeuralNetwork';
import { Dino } from '../game/Dino';
import type { World } from '../game/World';
import { PacedPilot, playTick } from './pilot';

/** Um dinossauro na pista. `brain` é nulo quando quem controla é uma pessoa. */
export interface Runner {
  readonly dino: Dino;
  readonly brain: NeuralNetwork | null;
  /** Ritmo de decisão, para cérebros que não decidem a cada tick. */
  readonly pilot: PacedPilot | null;
}

/** O que o loop, o HUD e o canvas precisam saber de qualquer modo de jogo. */
export interface Session {
  readonly world: World;
  readonly runners: readonly Runner[];
  /** Dinossauro em destaque, cujo cérebro aparece no visualizador. */
  readonly leader: Runner | null;
  readonly aliveCount: number;
  /** Nome da rodada no HUD: "Geração" ou "Tentativa". */
  readonly roundLabel: string;
  /** Geração (ou tentativa) exibida no HUD. */
  readonly generation: number;
  /** Melhor fitness exibido no HUD. */
  readonly bestFitness: number | null;
  /** Mapa atual, nos modos em que a geração joga em mais de um. */
  readonly map?: number;
  /** Mensagem grande sobre o canvas, se houver. */
  readonly message: { title: string; hint: string } | null;
  tick(): void;
}

/** Um ponto do gráfico de evolução. */
export interface ProgressPoint {
  /** Geração ou tentativa em que o ponto foi medido. */
  round: number;
  max: number;
  mean: number;
  /** Maior máximo visto até aqui: nunca cai. */
  record: number;
}

export const createRunner = (brain: NeuralNetwork | null): Runner => ({
  dino: new Dino(),
  brain,
  pilot: null,
});

/** Um dinossauro controlado por um cérebro pronto, no ritmo em que ele foi treinado. */
export const createChampionRunner = ({ kind, brain }: Champion): Runner => ({
  dino: new Dino(),
  brain: brain.clone(),
  pilot: kind === 'learned' ? new PacedPilot() : null,
});

export const roundLabelOf = ({ kind }: Champion): string => (kind === 'learned' ? 'Tentativa' : 'Geração');

export function stepBrain({ dino, brain, pilot }: Runner, world: World): void {
  if (dino.alive && brain) playTick(brain, dino, world, pilot);
}
