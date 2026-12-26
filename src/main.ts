import './style.css';
import { BUNDLED_CHAMPION, type Champion, loadChampion, saveChampion } from './ai/brainStorage';
import type { GeneticConfig } from './ai/GeneticAlgorithm';
import { ChallengeSession, ReplaySession } from './app/DuelSession';
import { EvolutionSession } from './app/EvolutionSession';
import { GameLoop } from './app/GameLoop';
import { bindHumanInput } from './app/humanInput';
import { ATTEMPTS_PER_POINT, LearningSession } from './app/LearningSession';
import type { Session } from './app/session';
import { Controls, type Mode } from './ui/Controls';
import { byId } from './ui/dom';
import { GameRenderer } from './ui/GameRenderer';
import { HistoryChart, type Progress } from './ui/HistoryChart';
import { Hud } from './ui/Hud';
import { NetworkRenderer } from './ui/NetworkRenderer';
import { initTheme, readTheme, toggleTheme } from './ui/theme';

initTheme();

const config: GeneticConfig = { populationSize: 80, mutationRate: 0.1 };

let theme = readTheme();
let evolution = new EvolutionSession(config);
let learning = new LearningSession();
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

/** O cérebro gravado tem prioridade; depois o campeão incluído e, por fim, o desta sessão. */
const watchable = (): Champion | null => saved ?? BUNDLED_CHAMPION ?? evolution.champion;

const describe = ({ generation, fitness }: Champion): string =>
  `geração ${generation}, fitness ${Math.round(fitness).toLocaleString('pt-BR')}`;

function championSource(champion: Champion): string {
  if (champion === saved) return 'Usando o seu cérebro gravado';
  return champion === BUNDLED_CHAMPION ? 'Usando o campeão que vem com o jogo' : 'Usando o melhor desta sessão';
}

function setMode(next: Mode): void {
  if (next === 'evolution') {
    session = evolution;
  } else if (next === 'learning') {
    session = learning;
  } else {
    const champion = watchable();
    if (!champion) return;
    session = next === 'replay' ? new ReplaySession(champion) : new ChallengeSession(champion);
    paused = false;
    controls.announce(`${championSource(champion)}: ${describe(champion)}.`);
  }
  mode = next;
}

function reset(): void {
  if (mode === 'learning') {
    learning = new LearningSession();
    setMode('learning');
    controls.announce('Ele esqueceu tudo e vai aprender de novo.');
    return;
  }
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

const progress = (): Progress =>
  mode === 'learning'
    ? {
        title: `Fitness a cada ${ATTEMPTS_PER_POINT} tentativas`,
        roundLabel: 'Tentativa',
        emptyText: `Aguardando as ${ATTEMPTS_PER_POINT} primeiras tentativas`,
        history: learning.history,
      }
    : {
        title: 'Fitness por geração',
        roundLabel: 'Geração',
        emptyText: 'Aguardando o fim da geração 1',
        history: evolution.history,
      };

function render(): void {
  const current = progress();
  game.render(session, theme);
  network.render(session.leader?.brain ?? null, theme);
  chart.render(current, theme);
  const best = mode === 'learning' ? learning.bestFitness : (evolution.champion?.fitness ?? null);
  hud.render(session, best, current);
  controls.render({
    mode,
    speed,
    paused,
    learning: { exploration: learning.exploration, crashes: learning.crashes },
    savedInfo: saved && `Gravado: ${describe(saved)}.`,
    canWatch: watchable() !== null,
  });
}

new GameLoop(
  () => session.tick(),
  render,
  () => (paused ? 0 : mode === 'challenge' ? 1 : speed),
).start();
