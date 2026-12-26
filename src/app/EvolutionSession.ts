import { BRAIN_SHAPE } from '../ai/brain';
import type { Champion } from '../ai/brainStorage';
import { createPopulation, evolve, fitnessOf, type GeneticConfig } from '../ai/GeneticAlgorithm';
import type { NeuralNetwork } from '../ai/NeuralNetwork';
import { World } from '../game/World';
import { createRunner, type Runner, type Session, stepBrain } from './session';

export interface GenerationStats {
  generation: number;
  max: number;
  mean: number;
  /** Maior máximo visto até esta geração: nunca cai. */
  record: number;
}

/** Cada geração joga em vários mapas e a nota é a média, para a sorte pesar menos. */
export const MAPS_PER_GENERATION = 3;

/** Encerra o mapa mesmo com sobreviventes: um cérebro perfeito nunca morreria. */
export const MAX_MAP_TICKS = 10_000;

/** A população inteira corre junta, um mapa por vez; depois do último mapa, evolui. */
export class EvolutionSession implements Session {
  world = new World();
  runners: Runner[] = [];
  leader: Runner | null = null;
  aliveCount = 0;
  generation = 1;
  /** Mapa atual da geração, a partir de 1. */
  map = 1;
  champion: Champion | null = null;
  readonly history: GenerationStats[] = [];
  readonly message = null;

  private readonly config: Readonly<GeneticConfig>;
  private brains: readonly NeuralNetwork[] = [];
  /** Soma do fitness de cada cérebro nos mapas já jogados (mesma ordem de `brains`). */
  private fitnessSums: number[] = [];
  private pendingBrain: NeuralNetwork | null = null;

  /** `config` é lida ao criar cada geração, então pode ser alterada pelos sliders. */
  constructor(config: Readonly<GeneticConfig>) {
    this.config = config;
    this.startGeneration(createPopulation(config.populationSize, BRAIN_SHAPE));
  }

  tick(): void {
    this.world.step();
    let alive = 0;
    for (const runner of this.runners) {
      stepBrain(runner, this.world);
      if (runner.dino.alive) alive++;
    }
    this.aliveCount = alive;

    if (alive === 0 || this.world.ticks >= MAX_MAP_TICKS) this.finishMap();
    // Todos os vivos empatam em distância: o líder só muda quando morre.
    else if (!this.leader?.dino.alive) this.leader = this.firstAlive();
  }

  /** Coloca um cérebro na próxima geração, sem interromper a atual. */
  inject(brain: NeuralNetwork): void {
    this.pendingBrain = brain.clone();
  }

  private finishMap(): void {
    this.runners.forEach(({ dino }, index) => {
      this.fitnessSums[index] += fitnessOf(dino);
    });
    if (this.map === MAPS_PER_GENERATION) {
      this.finishGeneration();
    } else {
      this.map++;
      this.startMap();
    }
  }

  private finishGeneration(): void {
    const evaluated = this.brains.map((brain, index) => ({
      brain,
      fitness: this.fitnessSums[index] / MAPS_PER_GENERATION,
    }));
    let top = evaluated[0];
    let sum = 0;
    for (const entry of evaluated) {
      sum += entry.fitness;
      if (entry.fitness > top.fitness) top = entry;
    }

    // Empate (comum no teto de ticks) favorece o mais recente: a elite já passou por mais mapas.
    if (!this.champion || top.fitness >= this.champion.fitness) {
      this.champion = { brain: top.brain.clone(), fitness: top.fitness, generation: this.generation };
    }
    this.history.push({
      generation: this.generation,
      max: top.fitness,
      mean: sum / evaluated.length,
      record: this.champion.fitness,
    });

    const next = evolve(evaluated, this.config);
    if (this.pendingBrain) {
      next[0] = this.pendingBrain;
      this.pendingBrain = null;
    }
    this.generation++;
    this.startGeneration(next);
  }

  private startGeneration(brains: readonly NeuralNetwork[]): void {
    this.brains = brains;
    this.fitnessSums = brains.map(() => 0);
    this.map = 1;
    this.startMap();
  }

  private startMap(): void {
    // Sempre um mapa inédito, para aprender a jogar em vez de decorar.
    this.world = new World();
    this.runners = this.brains.map(createRunner);
    this.aliveCount = this.runners.length;
    this.leader = this.runners[0];
  }

  private firstAlive(): Runner | null {
    return this.runners.find(({ dino }) => dino.alive) ?? null;
  }
}
