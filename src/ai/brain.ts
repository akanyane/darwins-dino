import {
  DINO_STAND,
  DINO_X,
  MAX_JUMP_HEIGHT,
  MAX_SPEED,
  START_SPEED,
} from '../game/constants';
import type { Dino } from '../game/Dino';
import { ACTIONS, type Action } from '../game/types';
import type { World } from '../game/World';
import type { NetworkShape, NeuralNetwork } from './NeuralNetwork';

export const INPUT_LABELS = ['Distância', 'Largura', 'Altura obst.', 'Velocidade', 'Y do dino'] as const;
export const OUTPUT_LABELS: Record<Action, string> = {
  jump: 'Pular',
  duck: 'Abaixar',
  run: 'Correr',
};

export const BRAIN_SHAPE: NetworkShape = {
  inputs: INPUT_LABELS.length,
  hidden: 8,
  outputs: ACTIONS.length,
};

/** Aprender por tentativa e erro pede uma rede maior: ela estima valores, não só escolhe. */
export const LEARNER_SHAPE: NetworkShape = { ...BRAIN_SHAPE, hidden: 16 };

const DINO_FRONT = DINO_X + DINO_STAND.width;
const MAX_OBSTACLE_WIDTH = 75;
const MAX_OBSTACLE_TOP = 90;
/** Além disso a distância satura em 1: concentra a resolução onde a decisão acontece. */
const VISION_RANGE = 250;

/** Escreve os 5 sentidos normalizados (aprox. -1 a 1) na entrada da rede. */
export function sense(network: NeuralNetwork, dino: Dino, world: World): void {
  const { input } = network;
  const obstacle = world.nextObstacle();

  // Fica levemente negativa enquanto o obstáculo passa pelo dinossauro.
  input[0] = obstacle ? Math.min(1, (obstacle.x - DINO_FRONT) / VISION_RANGE) : 1;
  input[1] = obstacle ? obstacle.width / MAX_OBSTACLE_WIDTH : 0;
  // Topo do obstáculo: junta altura e posição Y em um número só. Centrado em zero
  // para que um único peso separe "baixo, pule" de "alto, abaixe".
  input[2] = obstacle ? (obstacle.bottom + obstacle.height) / MAX_OBSTACLE_TOP * 2 - 1 : 0;
  input[3] = (world.speed - START_SPEED) / (MAX_SPEED - START_SPEED);
  input[4] = dino.y / MAX_JUMP_HEIGHT;
}

/** A ação escolhida é a saída com maior ativação. */
export function chosenAction(network: NeuralNetwork): Action {
  const { output } = network;
  let best = 0;
  for (let i = 1; i < output.length; i++) if (output[i] > output[best]) best = i;
  return ACTIONS[best];
}

export function decide(network: NeuralNetwork, dino: Dino, world: World): Action {
  sense(network, dino, world);
  network.forward();
  return chosenAction(network);
}
