/**
 * Unidades: pixels lógicos e ticks (1 tick = 1/60 s).
 * Alturas são medidas para CIMA a partir do chão (0 = no chão).
 */
export const TICKS_PER_SECOND = 60;

export const WORLD_WIDTH = 960;
export const WORLD_HEIGHT = 300;
/** Distância do chão até a borda inferior do canvas. */
export const GROUND_OFFSET = 44;

export const DINO_X = 70;
export const DINO_STAND = { width: 44, height: 48 } as const;
export const DINO_DUCK = { width: 58, height: 26 } as const;

export const GRAVITY = 0.6;
export const JUMP_VELOCITY = 9.8;
/** Abaixar no ar multiplica a gravidade (queda rápida, como no original). */
export const FAST_FALL_FACTOR = 2.5;
export const MAX_JUMP_HEIGHT = (JUMP_VELOCITY * JUMP_VELOCITY) / (2 * GRAVITY);

export const START_SPEED = 6;
export const MAX_SPEED = 13;
export const ACCELERATION = 0.001;

/** Pássaros aparecem desde o início: assim a seleção já favorece quem sabe abaixar. */
export const BIRD_CHANCE = 0.45;

/** Espaço entre obstáculos em ticks: cresce com a velocidade e dá sempre o mesmo tempo de reação. */
export const GAP_TICKS = { min: 52, max: 100 } as const;
export const FIRST_OBSTACLE_DELAY = 300;

/** Pixels percorridos por ponto no placar. */
export const PIXELS_PER_POINT = 10;
