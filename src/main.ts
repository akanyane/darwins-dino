import './style.css';
import { type Champion, loadChampion, saveChampion } from './ai/brainStorage';
import type { GeneticConfig } from './ai/GeneticAlgorithm';
import { ChallengeSession, ReplaySession } from './app/DuelSession';
import { EvolutionSession } from './app/EvolutionSession';
import { GameLoop } from './app/GameLoop';
import { bindHumanInput } from './app/humanInput';
import type { Session } from './app/session';
import { Controls, type Mode } from './ui/Controls';
import { byId } from './ui/dom';
import { GameRenderer } from './ui/GameRenderer';
import { HistoryChart } from './ui/HistoryChart';
import { Hud } from './ui/Hud';
import { NetworkRenderer } from './ui/NetworkRenderer';
import { initTheme, readTheme, toggleTheme } from './ui/theme';

initTheme();

const config: GeneticConfig = { populationSize: 80, mutationRate: 0.1 };

let theme = readTheme();
let evolution = new EvolutionSession(config);
let session: Session = evolution;
let saved: Champion | null = loadChampion();
let mode: Mode = 'evolution';
let speed = 1;
let paused = false;

const gameCanvas = byId('game', HTMLCanvasElement);
const game = new GameRenderer(gameCanvas);
const network = new NetworkRenderer(byId('network', HTMLCanvasElement));
const chart = new HistoryChart(byId('chart', HTMLCanvasElement), byId('chart-tooltip', HTMLElement));
const hud = new Hud();

const describe = ({ generation, fitness }: Champion): string =>
  `geração ${generation}, fitness ${Math.round(fitness).toLocaleString('pt-BR')}`;

function setMode(next: Mode): void {
  if (next === 'evolution') {
    session = evolution;
  } else {
    // O gravado tem prioridade; sem ele, usa o melhor desta sessão.
    const champion = saved ?? evolution.champion;
    if (!champion) return;
    session = next === 'replay' ? new ReplaySession(champion) : new ChallengeSession(champion);
    paused = false;
    controls.announce(`${saved ? 'Usando o cérebro gravado' : 'Usando o melhor desta sessão'}: ${describe(champion)}.`);
  }
  mode = next;
}

function reset(): void {
  evolution = new EvolutionSession(config);
  setMode('evolution');
  controls.announce('Evolução reiniciada do zero.');
}

function save(): void {
  const best = evolution.champion;
  if (!best) {
    controls.announce('Espere a primeira geração terminar para salvar.');
    return;
  }
  if (saved && saved.fitness > best.fitness && !confirm(`O cérebro gravado é melhor (${describe(saved)}). Substituir por ${describe(best)}?`)) {
    return;
  }
  if (saveChampion(best)) {
    saved = best;
    controls.announce('Melhor cérebro salvo.');
  } else {
    controls.announce('O navegador não permitiu gravar. Verifique o espaço ou o modo privado.');
  }
}

function load(): void {
  saved = loadChampion();
  if (!saved) {
    controls.announce('Não há um cérebro compatível gravado.');
    return;
  }
  evolution.inject(saved.brain);
  controls.announce('Cérebro carregado: ele entra na próxima geração da evolução.');
}

const controls = new Controls(config, {
  onMode: setMode,
  onSpeed: (value) => {
    speed = value;
  },
  onPause: () => {
    paused = !paused;
  },
  onReset: reset,
  onSave: save,
  onLoad: load,
  onTheme: () => {
    toggleTheme();
    theme = readTheme();
  },
});

bindHumanInput(gameCanvas, () => (session instanceof ChallengeSession && !paused ? session : null));

function render(): void {
  game.render(session, theme);
  network.render(session.leader?.brain ?? null, theme);
  chart.render(evolution.history, theme);
  hud.render(session, evolution.champion?.fitness ?? null, evolution.history);
  controls.render({
    mode,
    speed,
    paused,
    savedInfo: saved && `Gravado: ${describe(saved)}.`,
    canWatch: saved !== null || evolution.champion !== null,
  });
}

new GameLoop(
  () => session.tick(),
  render,
  () => (paused ? 0 : mode === 'challenge' ? 1 : speed),
).start();
