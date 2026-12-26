import { chosenAction, INPUT_LABELS, OUTPUT_LABELS } from '../ai/brain';
import type { NeuralNetwork } from '../ai/NeuralNetwork';
import { ACTIONS } from '../game/types';
import { beginFrame, context2d } from './canvas';
import { FONT, type Theme } from './theme';

const PADDING_Y = 18;
const LEFT_GUTTER = 104;
const RIGHT_GUTTER = 72;
const MAX_NODE_RADIUS = 7;
/** Peso a partir do qual a linha atinge a espessura máxima. */
const STRONG_WEIGHT = 4;

/**
 * Desenha a rede "pensando": a cor é o sinal do que passa pela conexão, a
 * espessura é o tamanho do peso e a opacidade é a força do sinal neste frame.
 */
export class NetworkRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = context2d(canvas);
  }

  render(network: NeuralNetwork | null, theme: Theme): void {
    const { ctx } = this;
    const { width, height } = beginFrame(this.canvas, ctx);
    if (!network) return;

    const { inputs, hidden, outputs } = network.shape;
    const inputX = LEFT_GUTTER;
    const outputX = width - RIGHT_GUTTER;
    const hiddenX = (inputX + outputX) / 2;
    const radius = Math.min(MAX_NODE_RADIUS, (0.42 * (height - 2 * PADDING_Y)) / Math.max(inputs, hidden, outputs));
    const y = (index: number, count: number): number =>
      PADDING_Y + ((index + 0.5) * (height - 2 * PADDING_Y)) / count;

    for (let h = 0; h < hidden; h++) {
      for (let i = 0; i < inputs; i++) {
        this.drawEdge(inputX, y(i, inputs), hiddenX, y(h, hidden), network.inputWeight(i, h), network.input[i], theme);
      }
      for (let o = 0; o < outputs; o++) {
        this.drawEdge(hiddenX, y(h, hidden), outputX, y(o, outputs), network.outputWeight(h, o), network.hidden[h], theme);
      }
    }
    ctx.globalAlpha = 1;

    ctx.textBaseline = 'middle';
    for (let i = 0; i < inputs; i++) {
      const nodeY = y(i, inputs);
      this.drawNode(inputX, nodeY, radius, network.input[i], theme);
      ctx.textAlign = 'right';
      ctx.font = `400 11px ${FONT}`;
      ctx.fillStyle = theme.muted;
      ctx.fillText(INPUT_LABELS[i], inputX - 14, nodeY - 7);
      ctx.fillStyle = theme.ink;
      ctx.fillText(network.input[i].toFixed(2), inputX - 14, nodeY + 7);
    }
    for (let h = 0; h < hidden; h++) this.drawNode(hiddenX, y(h, hidden), radius, network.hidden[h], theme);

    const action = chosenAction(network);
    for (let o = 0; o < outputs; o++) {
      const nodeY = y(o, outputs);
      const chosen = ACTIONS[o] === action;
      this.drawNode(outputX, nodeY, radius, network.output[o], theme);
      if (chosen) {
        ctx.strokeStyle = theme.leader;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(outputX, nodeY, radius + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.textAlign = 'left';
      ctx.font = `${chosen ? 700 : 400} 12px ${FONT}`;
      ctx.fillStyle = chosen ? theme.ink : theme.muted;
      ctx.fillText(OUTPUT_LABELS[ACTIONS[o]], outputX + 17, nodeY);
    }
  }

  private drawEdge(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    weight: number,
    activation: number,
    theme: Theme,
  ): void {
    const { ctx } = this;
    const signal = weight * activation;
    const strength = Math.min(1, Math.abs(weight) / STRONG_WEIGHT);
    ctx.strokeStyle = signal >= 0 ? theme.positive : theme.negative;
    ctx.lineWidth = 0.5 + 3 * strength;
    ctx.globalAlpha = 0.06 + 0.8 * Math.min(1, Math.abs(signal) / STRONG_WEIGHT);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  private drawNode(x: number, y: number, radius: number, activation: number, theme: Theme): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = theme.surface;
    ctx.fill();
    ctx.globalAlpha = Math.min(1, Math.abs(activation));
    ctx.fillStyle = activation >= 0 ? theme.positive : theme.negative;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = theme.muted;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}
