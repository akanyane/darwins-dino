import { type Insets, obstacleHitbox, overlaps, shrink } from './collision';
import {
  DINO_DUCK,
  DINO_STAND,
  DINO_X,
  FAST_FALL_FACTOR,
  GRAVITY,
  JUMP_VELOCITY,
} from './constants';
import type { Action, Rect } from './types';
import type { World } from './World';

const STAND_INSETS: Insets = { left: 10, right: 7, top: 4, bottom: 2 };
const DUCK_INSETS: Insets = { left: 8, right: 5, top: 3, bottom: 2 };

export class Dino {
  /** Altura dos pés acima do chão. */
  y = 0;
  velocityY = 0;
  ducking = false;
  alive = true;
  /** Distância e ticks percorridos; congelam na morte. */
  distance = 0;
  ticks = 0;

  get airborne(): boolean {
    return this.y > 0 || this.velocityY > 0;
  }

  /** Aplica a ação, integra a física de um tick e testa colisão. */
  step(action: Action, world: World): void {
    if (!this.alive) return;

    const wantsDuck = action === 'duck';
    if (action === 'jump' && !this.airborne) this.velocityY = JUMP_VELOCITY;

    if (this.airborne) {
      const gravity = GRAVITY * (wantsDuck ? FAST_FALL_FACTOR : 1);
      // O termo -g/2 faz o ápice bater com MAX_JUMP_HEIGHT (v²/2g).
      this.y += this.velocityY - gravity / 2;
      this.velocityY -= gravity;
      if (this.y <= 0) {
        this.y = 0;
        this.velocityY = 0;
      }
    }
    this.ducking = wantsDuck && !this.airborne;

    this.distance = world.distance;
    this.ticks = world.ticks;

    // O espaço mínimo entre obstáculos é maior que o dinossauro: basta testar o próximo.
    const obstacle = world.nextObstacle();
    if (obstacle && overlaps(this.hitbox(), obstacleHitbox(obstacle))) this.alive = false;
  }

  bounds(): Rect {
    const size = this.ducking ? DINO_DUCK : DINO_STAND;
    return { x: DINO_X, bottom: this.y, width: size.width, height: size.height };
  }

  hitbox(): Rect {
    return shrink(this.bounds(), this.ducking ? DUCK_INSETS : STAND_INSETS);
  }
}
