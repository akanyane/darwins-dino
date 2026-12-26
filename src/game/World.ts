import {
  ACCELERATION,
  DINO_X,
  FIRST_OBSTACLE_DELAY,
  GAP_TICKS,
  MAX_SPEED,
  PIXELS_PER_POINT,
  START_SPEED,
  WORLD_WIDTH,
} from './constants';
import { createObstacle } from './obstacles';
import { createRng, randomSeed, type Rng } from './rng';
import type { Obstacle } from './types';

/** O mapa: chão, velocidade e obstáculos. Não sabe nada sobre dinossauros nem IA. */
export class World {
  distance = 0;
  speed = START_SPEED;
  ticks = 0;
  readonly obstacles: Obstacle[] = [];

  private readonly rng: Rng;
  private untilNextSpawn = FIRST_OBSTACLE_DELAY;

  constructor(seed: number = randomSeed()) {
    this.rng = createRng(seed);
  }

  get score(): number {
    return Math.floor(this.distance / PIXELS_PER_POINT);
  }

  step(): void {
    this.ticks++;
    this.speed = Math.min(MAX_SPEED, this.speed + ACCELERATION);
    this.distance += this.speed;

    for (const obstacle of this.obstacles) obstacle.x -= this.speed;
    while (this.obstacles.length > 0 && this.obstacles[0].x + this.obstacles[0].width < 0) {
      this.obstacles.shift();
    }

    this.untilNextSpawn -= this.speed;
    if (this.untilNextSpawn <= 0) this.spawn();
  }

  /** Primeiro obstáculo que ainda não ficou totalmente para trás do dinossauro. */
  nextObstacle(): Obstacle | null {
    for (const obstacle of this.obstacles) {
      if (obstacle.x + obstacle.width > DINO_X) return obstacle;
    }
    return null;
  }

  private spawn(): void {
    const obstacle = createObstacle(this.rng, WORLD_WIDTH);
    this.obstacles.push(obstacle);
    const gapTicks = GAP_TICKS.min + this.rng() * (GAP_TICKS.max - GAP_TICKS.min);
    this.untilNextSpawn = obstacle.width + gapTicks * this.speed;
  }
}
