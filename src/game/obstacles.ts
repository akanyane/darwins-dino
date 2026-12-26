import { BIRD_CHANCE } from './constants';
import { randomInt, type Rng } from './rng';
import type { Obstacle, ObstacleKind } from './types';

interface ObstacleSpec {
  /** Largura de uma unidade (cactos podem vir em grupos). */
  width: number;
  height: number;
  /** Altura da base em relação ao chão. */
  bottom: number;
  maxCount: number;
}

export const OBSTACLE_SPECS: Record<ObstacleKind, ObstacleSpec> = {
  'cactus-small': { width: 18, height: 34, bottom: 0, maxCount: 3 },
  'cactus-large': { width: 25, height: 48, bottom: 0, maxCount: 3 },
  // Rente ao chão: não dá para passar por baixo, precisa pular.
  'bird-low': { width: 46, height: 36, bottom: 6, maxCount: 1 },
  // Na altura da cabeça e alto demais para o pulo: a única saída é abaixar.
  'bird-high': { width: 46, height: 58, bottom: 32, maxCount: 1 },
};

function pickKind(rng: Rng): ObstacleKind {
  if (rng() < BIRD_CHANCE) {
    return rng() < 0.25 ? 'bird-low' : 'bird-high';
  }
  return rng() < 0.5 ? 'cactus-small' : 'cactus-large';
}

export function createObstacle(rng: Rng, x: number): Obstacle {
  const kind = pickKind(rng);
  const spec = OBSTACLE_SPECS[kind];
  const count = randomInt(rng, 1, spec.maxCount);
  return { kind, count, x, bottom: spec.bottom, width: spec.width * count, height: spec.height };
}
