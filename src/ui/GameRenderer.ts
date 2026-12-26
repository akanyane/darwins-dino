import type { Runner, Session } from '../app/session';
import { DINO_STAND, DINO_X, GROUND_OFFSET, WORLD_WIDTH } from '../game/constants';
import type { Obstacle } from '../game/types';
import type { World } from '../game/World';
import { beginFrame, context2d } from './canvas';
import { drawSprite, type SpriteName } from './sprites';
import { FONT, type Theme } from './theme';

const CROWD_ALPHA = 0.45;
const DEAD_ALPHA = 0.16;
const DEAD_HUMAN_ALPHA = 0.6;
const RUN_FRAME_TICKS = 6;
const WING_FRAME_TICKS = 14;

/** Desenha a pista. Só lê o estado da sessão, nunca altera. */
export class GameRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = context2d(canvas);
  }

  render(session: Session, theme: Theme): void {
    const { ctx } = this;
    const { width, height } = beginFrame(this.canvas, ctx, WORLD_WIDTH);
    const groundY = height - GROUND_OFFSET;
    const { world, leader } = session;

    this.drawGround(world, theme, width, groundY);
    for (const obstacle of world.obstacles) this.drawObstacle(obstacle, world, theme, groundY);
    if (leader?.dino.alive) this.drawSight(leader, world, theme, groundY);

    // Ordem de pintura: multidão, líder e, no Modo Desafio, a pessoa por cima.
    const human = session.runners.find(({ brain }) => brain === null);
    for (const runner of session.runners) {
      if (runner !== leader && runner !== human) this.drawRunner(runner, world, theme, groundY, false);
    }
    if (leader) this.drawRunner(leader, world, theme, groundY, true);
    if (human) this.drawRunner(human, world, theme, groundY, false);

    if (session.message) this.drawMessage(session.message, theme, width, height);
  }

  private drawGround(world: World, theme: Theme, width: number, groundY: number): void {
    const { ctx } = this;
    ctx.fillStyle = theme.track;
    ctx.fillRect(0, groundY - 4, width, 1.5);

    // Pedrinhas em posições pseudoaleatórias fixas no mapa, para o chão parecer infinito.
    const spacing = 38;
    const first = Math.floor(world.distance / spacing);
    for (let i = first; i <= first + width / spacing + 1; i++) {
      const hash = Math.imul(i, 2654435761) >>> 0;
      const x = i * spacing - world.distance + (hash % 29);
      ctx.fillRect(x, groundY + 5 + ((hash >>> 8) % 24), 2 + ((hash >>> 16) % 9), 1.5);
    }
  }

  private drawObstacle(obstacle: Obstacle, world: World, theme: Theme, groundY: number): void {
    const { kind, count, x, bottom, width, height } = obstacle;
    if (kind === 'bird-low' || kind === 'bird-high') {
      const frame = Math.floor(world.ticks / WING_FRAME_TICKS) % 2 ? 'a' : 'b';
      drawSprite(this.ctx, `${kind}-${frame}`, theme.obstacle, x, groundY - bottom);
      return;
    }
    const unit = width / count;
    for (let i = 0; i < count; i++) this.drawCactus(x + i * unit, groundY, unit, height, theme.obstacle, i);
  }

  private drawCactus(x: number, groundY: number, width: number, height: number, color: string, index: number): void {
    const { ctx } = this;
    const arm = width * 0.2;
    const trunk = width * 0.34;
    const trunkX = x + (width - trunk) / 2;
    const top = groundY - height;
    const left = x + 1;
    const right = x + width - 1 - arm;
    // Alterna a altura dos braços para o grupo não parecer um carimbo.
    const [leftArm, rightArm] = index % 2 ? [0.2, 0.34] : [0.34, 0.2];

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(trunkX, top, trunk, height, [trunk / 2, trunk / 2, 0, 0]);
    ctx.roundRect(left, top + height * leftArm, arm, height * 0.34, arm / 2);
    ctx.roundRect(right, top + height * rightArm, arm, height * 0.34, arm / 2);
    ctx.rect(left + arm / 2, top + height * (leftArm + 0.34) - arm, trunkX - left, arm);
    ctx.rect(trunkX + trunk / 2, top + height * (rightArm + 0.34) - arm, right - trunkX - trunk / 2 + arm / 2, arm);
    ctx.fill();
  }

  private drawRunner(runner: Runner, world: World, theme: Theme, groundY: number, isLeader: boolean): void {
    const { ctx } = this;
    const { dino } = runner;
    // Quem morreu fica no ponto da colisão e some para trás junto com o chão.
    const x = DINO_X - (dino.alive ? 0 : world.distance - dino.distance);
    if (x < -80) return;

    const isHuman = runner.brain === null;
    const color = isHuman ? theme.human : isLeader ? theme.leader : theme.crowd;
    ctx.globalAlpha = !dino.alive ? (isHuman ? DEAD_HUMAN_ALPHA : DEAD_ALPHA) : isHuman || isLeader ? 1 : CROWD_ALPHA;
    drawSprite(ctx, spriteFor(runner, world), color, x, groundY - dino.y);
    ctx.globalAlpha = 1;
  }

  /** Linha tracejada do líder até o obstáculo que está entrando na rede dele. */
  private drawSight(leader: Runner, world: World, theme: Theme, groundY: number): void {
    const obstacle = world.nextObstacle();
    if (!obstacle || obstacle.x > WORLD_WIDTH) return;
    const { ctx } = this;
    const { dino } = leader;
    const eyeX = DINO_X + (dino.ducking ? 52 : DINO_STAND.width - 4);
    const eyeY = groundY - dino.y - (dino.ducking ? 20 : 42);
    const targetY = groundY - obstacle.bottom - obstacle.height / 2;

    ctx.strokeStyle = theme.leader;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    if (obstacle.x > eyeX) {
      ctx.moveTo(eyeX, eyeY);
      ctx.lineTo(obstacle.x, targetY);
    }
    ctx.stroke();
    ctx.strokeRect(obstacle.x - 4, groundY - obstacle.bottom - obstacle.height - 4, obstacle.width + 8, obstacle.height + 8);
    ctx.setLineDash([]);
  }

  private drawMessage(message: NonNullable<Session['message']>, theme: Theme, width: number, height: number): void {
    const { ctx } = this;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = theme.ink;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(message.title, width / 2, height * 0.26);
    ctx.fillStyle = theme.muted;
    ctx.font = `400 15px ${FONT}`;
    ctx.fillText(message.hint, width / 2, height * 0.26 + 26);
  }
}

function spriteFor({ dino }: Runner, world: World): SpriteName {
  const frame = Math.floor(world.ticks / RUN_FRAME_TICKS) % 2 ? 'a' : 'b';
  if (dino.ducking) return `duck-${frame}`;
  return dino.airborne || !dino.alive || world.ticks === 0 ? 'stand-idle' : `stand-${frame}`;
}
