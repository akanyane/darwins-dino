export const ACTIONS = ['jump', 'duck', 'run'] as const;
export type Action = (typeof ACTIONS)[number];

/** Retângulo com `bottom` medido para cima a partir do chão. */
export interface Rect {
  x: number;
  bottom: number;
  width: number;
  height: number;
}

export type ObstacleKind = 'cactus-small' | 'cactus-large' | 'bird-low' | 'bird-high';

export interface Obstacle extends Rect {
  readonly kind: ObstacleKind;
  /** Quantos cactos formam o grupo (1 para pássaros). */
  readonly count: number;
}
