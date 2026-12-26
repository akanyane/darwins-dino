import type { BrainKind } from '../ai/brainStorage';
import type { GeneticConfig } from '../ai/GeneticAlgorithm';
import { byId, setText } from './dom';

export type Mode = 'evolution' | 'learning' | 'replay' | 'challenge';

/** De quem é o cérebro em "Melhor cérebro" e "Modo Desafio". */
export type Opponent = 'bundled' | BrainKind;

export interface ControlsState {
  mode: Mode;
  speed: number;
  paused: boolean;
  /** Situação do modo "Aprender errando". */
  learning: { exploration: number; crashes: number };
  /** Descrição de cada cérebro disponível, ou nulo se não houver. */
  brains: Record<Opponent, string | null>;
  opponent: Opponent;
}

export interface ControlsHandlers {
  onMode(mode: Mode): void;
  onSpeed(speed: number): void;
  onPause(): void;
  onReset(): void;
  onSave(kind: BrainKind): void;
  onOpponent(opponent: Opponent): void;
  onLoad(): void;
  onTheme(): void;
}

/** Liga os controles do HTML ao app. Não guarda estado: `render` recebe tudo. */
export class Controls {
  private readonly modes = [...document.querySelectorAll<HTMLButtonElement>('[data-mode]')];
  private readonly speeds = [...document.querySelectorAll<HTMLButtonElement>('[data-speed]')];
  private readonly pause = byId('pause', HTMLButtonElement);
  private readonly reset = byId('reset', HTMLButtonElement);
  private readonly load = byId('load', HTMLButtonElement);
  private readonly savedInfo = byId('saved-info', HTMLElement);
  private readonly modeOnly = [...document.querySelectorAll<HTMLElement>('[data-only]')];
  private readonly exploration = byId('exploration', HTMLProgressElement);
  private readonly explorationValue = byId('exploration-value', HTMLElement);
  private readonly crashes = byId('crashes', HTMLElement);
  private readonly learnedInfo = byId('learned-info', HTMLElement);
  private readonly opponent = byId('opponent', HTMLSelectElement);
  private readonly status = byId('status', HTMLElement);

  constructor(config: GeneticConfig, handlers: ControlsHandlers) {
    for (const button of this.modes) {
      button.addEventListener('click', () => {
        // Sem foco no botão, a barra de espaço fica livre para pular.
        button.blur();
        handlers.onMode(button.dataset.mode as Mode);
      });
    }
    for (const button of this.speeds) {
      button.addEventListener('click', () => handlers.onSpeed(Number(button.dataset.speed)));
    }
    this.pause.addEventListener('click', () => handlers.onPause());
    this.reset.addEventListener('click', () => handlers.onReset());
    this.load.addEventListener('click', () => handlers.onLoad());
    byId('save', HTMLButtonElement).addEventListener('click', () => handlers.onSave('evolved'));
    byId('save-learned', HTMLButtonElement).addEventListener('click', () => handlers.onSave('learned'));
    this.opponent.addEventListener('change', () => {
      this.opponent.blur();
      handlers.onOpponent(this.opponent.value as Opponent);
    });
    byId('theme', HTMLButtonElement).addEventListener('click', () => handlers.onTheme());

    bindSlider('population', config.populationSize, String, (value) => {
      config.populationSize = value;
    });
    bindSlider('mutation', Math.round(config.mutationRate * 100), (value) => `${value}%`, (value) => {
      config.mutationRate = value / 100;
    });
  }

  render({ mode, speed, paused, brains, opponent, learning }: ControlsState): void {
    const watching = mode === 'replay' || mode === 'challenge';
    const canWatch = Object.values(brains).some((info) => info !== null);
    for (const button of this.modes) {
      button.ariaPressed = String(button.dataset.mode === mode);
      button.disabled = (button.dataset.mode === 'replay' || button.dataset.mode === 'challenge') && !canWatch;
    }
    const section = watching ? 'watch' : mode;
    for (const element of this.modeOnly) element.hidden = element.dataset.only !== section;
    this.exploration.value = learning.exploration;
    setText(this.explorationValue, `${Math.round(learning.exploration * 100)}%`);
    setText(this.crashes, learning.crashes.toLocaleString('pt-BR'));

    const challenge = mode === 'challenge';
    for (const button of this.speeds) {
      button.ariaPressed = String(Number(button.dataset.speed) === (challenge ? 1 : speed));
      button.disabled = challenge;
    }
    setText(this.pause, paused ? 'Retomar' : 'Pausar');
    this.load.disabled = brains.evolved === null;
    setText(this.savedInfo, brains.evolved ? `Gravado: ${brains.evolved}.` : 'Nenhum ainda.');
    setText(this.learnedInfo, brains.learned ? `Gravado: ${brains.learned}.` : 'Nenhum cérebro gravado ainda.');
    for (const option of this.opponent.options) option.disabled = brains[option.value as Opponent] === null;
    if (this.opponent.value !== opponent) this.opponent.value = opponent;
  }

  announce(message: string): void {
    this.status.textContent = message;
  }
}

function bindSlider(
  id: string,
  initial: number,
  format: (value: number) => string,
  onChange: (value: number) => void,
): void {
  const input = byId(id, HTMLInputElement);
  const output = byId(`${id}-value`, HTMLOutputElement);
  input.value = String(initial);
  output.value = format(initial);
  input.addEventListener('input', () => {
    output.value = format(input.valueAsNumber);
    onChange(input.valueAsNumber);
  });
}
