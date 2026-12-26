import type { GeneticConfig } from '../ai/GeneticAlgorithm';
import { byId, setText } from './dom';

export type Mode = 'evolution' | 'learning' | 'replay' | 'challenge';

export interface ControlsState {
  mode: Mode;
  speed: number;
  paused: boolean;
  /** Situação do modo "Aprender errando". */
  learning: { exploration: number; crashes: number };
  /** Texto sobre o cérebro gravado, ou nulo se não houver. */
  savedInfo: string | null;
  /** Se existe algum cérebro (gravado, incluído ou desta sessão) para assistir. */
  canWatch: boolean;
}

export interface ControlsHandlers {
  onMode(mode: Mode): void;
  onSpeed(speed: number): void;
  onPause(): void;
  onReset(): void;
  onSave(): void;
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
    byId('save', HTMLButtonElement).addEventListener('click', () => handlers.onSave());
    byId('theme', HTMLButtonElement).addEventListener('click', () => handlers.onTheme());

    bindSlider('population', config.populationSize, String, (value) => {
      config.populationSize = value;
    });
    bindSlider('mutation', Math.round(config.mutationRate * 100), (value) => `${value}%`, (value) => {
      config.mutationRate = value / 100;
    });
  }

  render({ mode, speed, paused, savedInfo, canWatch, learning }: ControlsState): void {
    for (const button of this.modes) {
      button.ariaPressed = String(button.dataset.mode === mode);
      button.disabled = (button.dataset.mode === 'replay' || button.dataset.mode === 'challenge') && !canWatch;
    }
    const section = mode === 'learning' ? 'learning' : 'evolution';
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
    this.load.disabled = savedInfo === null;
    setText(this.savedInfo, savedInfo ?? 'Nenhum ainda. Por enquanto, o desafio usa o campeão que vem com o jogo.');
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
