import type { Obstacle, Rect } from './types';

export interface Insets {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width &&
  a.x + a.width > b.x &&
  a.bottom < b.bottom + b.height &&
  a.bottom + a.height > b.bottom;

/** Encolhe um retângulo: as hitboxes são sempre um pouco menores que o desenho. */
export const shrink = (rect: Rect, inset: Insets): Rect => ({
  x: rect.x + inset.left,
  bottom: rect.bottom + inset.bottom,
  width: rect.width - inset.left - inset.right,
  height: rect.height - inset.top - inset.bottom,
});

const CACTUS_INSETS: Insets = { left: 3, right: 3, top: 3, bottom: 0 };
const BIRD_INSETS: Insets = { left: 4, right: 4, top: 4, bottom: 4 };

export const obstacleHitbox = (obstacle: Obstacle): Rect =>
  shrink(obstacle, obstacle.kind.startsWith('bird') ? BIRD_INSETS : CACTUS_INSETS);
