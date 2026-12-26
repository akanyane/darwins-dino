import { TICKS_PER_SECOND } from '../game/constants';

/** Depois de uma aba em segundo plano, não tenta recuperar o tempo perdido. */
const MAX_FRAME_SECONDS = 0.1;
/** Teto de CPU por frame, para a tela continuar fluida em máquinas lentas. */
const TICK_BUDGET_MS = 24;

/**
 * Passo de física fixo, independente da taxa de atualização do monitor.
 * O multiplicador só aumenta quantos ticks rodam antes de cada desenho.
 */
export class GameLoop {
  private readonly tick: () => void;
  private readonly render: () => void;
  private readonly speed: () => number;
  private pendingTicks = 0;
  private lastTime: number | null = null;

  /** `speed` devolve o multiplicador atual (0 = pausado). */
  constructor(tick: () => void, render: () => void, speed: () => number) {
    this.tick = tick;
    this.render = render;
    this.speed = speed;
  }

  start(): void {
    requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number): void => {
    const elapsed = Math.min(MAX_FRAME_SECONDS, (now - (this.lastTime ?? now)) / 1000);
    this.lastTime = now;
    this.pendingTicks += elapsed * TICKS_PER_SECOND * this.speed();

    const deadline = performance.now() + TICK_BUDGET_MS;
    while (this.pendingTicks >= 1) {
      this.tick();
      this.pendingTicks--;
      if (performance.now() > deadline) this.pendingTicks %= 1;
    }
    this.render();
    requestAnimationFrame(this.frame);
  };
}
