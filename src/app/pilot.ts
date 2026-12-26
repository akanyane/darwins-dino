import { chosenAction, sense } from '../ai/brain';
import type { NeuralNetwork } from '../ai/NeuralNetwork';
import type { Dino } from '../game/Dino';
import type { Action } from '../game/types';
import type { World } from '../game/World';

/** No chão, a ação escolhida vale por alguns ticks: facilita ligar causa e efeito. */
const TICKS_PER_DECISION = 3;

/**
 * Ritmo de decisão do modo "Aprender errando". O cérebro treinado assim só
 * funciona bem no mesmo ritmo, então o Desafio também usa esta classe.
 */
export class PacedPilot {
  private action: Action = 'run';
  private ticksUntilDecision = 0;

  /** Devolve a ação deste tick, chamando `decide` só quando é hora de decidir. */
  act(dino: Dino, decide: () => Action): Action {
    if (dino.airborne) {
      // O pulo é um compromisso: só volta a decidir quando tocar o chão.
      this.action = 'run';
      this.ticksUntilDecision = 0;
    } else if (this.ticksUntilDecision === 0) {
      this.action = decide();
      this.ticksUntilDecision = TICKS_PER_DECISION - 1;
    } else {
      this.ticksUntilDecision--;
    }
    return this.action;
  }
}

/** Faz a rede perceber a situação atual e joga um tick, no ritmo de `pilot` se houver. */
export function playTick(brain: NeuralNetwork, dino: Dino, world: World, pilot: PacedPilot | null): void {
  sense(brain, dino, world);
  brain.forward();
  const decide = (): Action => chosenAction(brain);
  dino.step(pilot ? pilot.act(dino, decide) : decide(), world);
}
