import type { ProgressPoint } from '../app/session';
import { beginFrame, context2d } from './canvas';
import { FONT, type Theme } from './theme';

const MARGIN = { top: 14, right: 64, bottom: 26, left: 52 };
const MIN_LABEL_GAP = 14;

const integer = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

/** Menor número "redondo" (1, 2, 2,5 ou 5 x 10^n) maior ou igual a `value`. */
function niceStep(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value));
  const factor = [1, 2, 2.5, 5, 10].find((f) => f * power >= value) ?? 10;
  return factor * power;
}

/** Textos e dados do gráfico, que mudam conforme o modo. */
export interface Progress {
  title: string;
  /** Nome da rodada: "Geração" ou "Tentativa". */
  roundLabel: string;
  emptyText: string;
  history: readonly ProgressPoint[];
}

/** Linhas de fitness recorde, máximo e médio por rodada, com leitura ao passar o mouse. */
export class HistoryChart {
  private readonly canvas: HTMLCanvasElement;
  private readonly tooltip: HTMLElement;
  private readonly ctx: CanvasRenderingContext2D;
  private pointerX: number | null = null;
  private lastKey = '';

  constructor(canvas: HTMLCanvasElement, tooltip: HTMLElement) {
    this.canvas = canvas;
    this.tooltip = tooltip;
    this.ctx = context2d(canvas);
    canvas.addEventListener('pointermove', (event) => {
      this.pointerX = event.offsetX;
    });
    canvas.addEventListener('pointerleave', () => {
      this.pointerX = null;
    });
  }

  render({ title, roundLabel, emptyText, history }: Progress, theme: Theme): void {
    // Só redesenha quando algo visível mudou.
    const last = history.at(-1);
    const { clientWidth, clientHeight } = this.canvas;
    const key = [title, last?.round, last?.max, this.pointerX, clientWidth, clientHeight, devicePixelRatio, theme.surface].join();
    if (key === this.lastKey) return;
    this.lastKey = key;

    const { ctx } = this;
    const { width, height } = beginFrame(this.canvas, ctx);
    this.tooltip.hidden = true;
    ctx.font = `400 11px ${FONT}`;
    ctx.textBaseline = 'middle';

    if (!last) {
      ctx.fillStyle = theme.muted;
      ctx.textAlign = 'center';
      ctx.fillText(emptyText, width / 2, height / 2);
      return;
    }

    const plotWidth = width - MARGIN.left - MARGIN.right;
    const plotHeight = height - MARGIN.top - MARGIN.bottom;
    const step = niceStep(last.record / 4);
    const top = step * Math.ceil(last.record / step);
    const x = (index: number): number =>
      MARGIN.left + (history.length === 1 ? 0 : (index / (history.length - 1)) * plotWidth);
    const y = (value: number): number => MARGIN.top + plotHeight * (1 - value / top);

    // Grade e eixos
    ctx.lineWidth = 1;
    ctx.strokeStyle = theme.line;
    ctx.fillStyle = theme.muted;
    ctx.textAlign = 'right';
    for (let value = 0; value <= top; value += step) {
      ctx.beginPath();
      ctx.moveTo(MARGIN.left, y(value));
      ctx.lineTo(width - MARGIN.right, y(value));
      ctx.stroke();
      ctx.fillText(integer.format(value), MARGIN.left - 8, y(value));
    }
    const labelEvery = Math.max(1, niceStep(last.round / 6));
    ctx.textAlign = 'center';
    history.forEach(({ round }, index) => {
      if (round === 1 || round % labelEvery === 0) {
        if (round !== 1 && x(index) - MARGIN.left < 24) return;
        ctx.fillText(String(round), x(index), height - MARGIN.bottom + 14);
      }
    });

    this.drawLine(history.map(({ record }) => record), x, y, theme.seriesRecord, theme);
    this.drawLine(history.map(({ mean }) => mean), x, y, theme.seriesMean, theme);
    this.drawLine(history.map(({ max }) => max), x, y, theme.seriesMax, theme);

    // Rótulos diretos no fim das linhas, afastados se colidirem
    const lastX = x(history.length - 1) + 9;
    // De baixo para cima: a média pode estar colada no eixo, então quem sobe são os outros.
    const meanY = y(last.mean);
    const maxY = Math.min(y(last.max), meanY - MIN_LABEL_GAP);
    const recordY = Math.min(y(last.record), maxY - MIN_LABEL_GAP);
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.ink;
    ctx.fillText('Recorde', lastX, recordY);
    ctx.fillText('Máximo', lastX, maxY);
    ctx.fillText('Médio', lastX, meanY);

    if (this.pointerX !== null) this.drawHover(history, roundLabel, this.pointerX, x, plotWidth, plotHeight, theme);
  }

  private drawLine(
    values: readonly number[],
    x: (index: number) => number,
    y: (value: number) => number,
    color: string,
    theme: Theme,
  ): void {
    const { ctx } = this;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    values.forEach((value, index) => ctx.lineTo(x(index), y(value)));
    ctx.stroke();

    const end = values.length - 1;
    ctx.beginPath();
    ctx.arc(x(end), y(values[end]), 4, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = theme.surface;
    ctx.stroke();
  }

  private drawHover(
    history: readonly ProgressPoint[],
    roundLabel: string,
    pointerX: number,
    x: (index: number) => number,
    plotWidth: number,
    plotHeight: number,
    theme: Theme,
  ): void {
    const { ctx, tooltip } = this;
    const ratio = (pointerX - MARGIN.left) / plotWidth;
    const index = Math.round(Math.min(1, Math.max(0, ratio)) * (history.length - 1));
    const { round, record, max, mean } = history[index];
    const lineX = x(index);

    ctx.strokeStyle = theme.muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lineX, MARGIN.top);
    ctx.lineTo(lineX, MARGIN.top + plotHeight);
    ctx.stroke();

    tooltip.textContent = `${roundLabel} ${round}\nRecorde ${integer.format(record)}\nMáximo ${integer.format(max)}\nMédio ${integer.format(mean)}`;
    tooltip.hidden = false;
    const flip = lineX + tooltip.offsetWidth + 16 > this.canvas.clientWidth;
    tooltip.style.left = `${flip ? lineX - tooltip.offsetWidth - 10 : lineX + 10}px`;
  }
}
