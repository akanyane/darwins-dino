import './style.css';
import { type BrainKind, BUNDLED_CHAMPION, type Champion, loadChampion, saveChampion } from './ai/brainStorage';
import type { GeneticConfig } from './ai/GeneticAlgorithm';
import { ChallengeSession, ReplaySession } from './app/DuelSession';
import { EvolutionSession } from './app/EvolutionSession';
import { GameLoop } from './app/GameLoop';
import { bindHumanInput } from './app/humanInput';
import { ATTEMPTS_PER_POINT, LearningSession } from './app/LearningSession';
import { roundLabelOf, type Session } from './app/session';
import { Controls, type Mode, type Opponent } from './ui/Controls';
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
/** Cérebros prontos para jogar. */
const brains: Record<Opponent, Champion | null> = {
  bundled: BUNDLED_CHAMPION,
  evolved: loadChampion('evolved'),
  learned: loadChampion('learned'),
};
let opponent: Opponent = brains.evolved ? 'evolved' : brains.learned ? 'learned' : 'bundled';
let mode: Mode = 'evolution';
let speed = 1;
let paused = false;

const gameCanvas = byId('game', HTMLCanvasElement);
const game = new GameRenderer(gameCanvas);
const network = new NetworkRenderer(byId('network', HTMLCanvasElement));
const chart = new HistoryChart(byId('chart', HTMLCanvasElement), byId('chart-tooltip', HTMLElement));
const hud = new Hud();

const describe = (champion: Champion): string =>
  `${roundLabelOf(champion).toLowerCase()} ${champion.generation}, fitness ${Math.round(champion.fitness).toLocaleString('pt-BR')}`;

function setMode(next: Mode): void {
  if (next === 'evolution') {
    session = evolution;
  } else if (next === 'learning') {
    session = learning;
  } else {
    const champion = brains[opponent];
    if (!champion) return;
    session = next === 'replay' ? new ReplaySession(champion) : new ChallengeSession(champion);
    paused = false;
    controls.announce(`Em jogo: ${describe(champion)}.`);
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

function save(kind: BrainKind): void {
  const best = kind === 'evolved' ? evolution.champion : learning.champion;
  if (!best) {
    const wait = kind === 'evolved' ? 'a primeira geração terminar' : `as ${ATTEMPTS_PER_POINT} primeiras tentativas`;
    controls.announce(`Espere ${wait} para salvar.`);
    return;
  }
  const previous = brains[kind];
  if (previous && previous.fitness > best.fitness && !confirm(`O cérebro gravado é melhor (${describe(previous)}). Substituir por ${describe(best)}?`)) {
    return;
  }
  if (saveChampion(best)) {
    brains[kind] = best;
    opponent = kind;
    controls.announce('Cérebro salvo. Ele será o seu adversário no Modo Desafio.');
  } else {
    controls.announce('O navegador não permitiu gravar. Verifique o espaço ou o modo privado.');
  }
}

/** Põe o cérebro gravado da evolução para competir na próxima geração. */
function load(): void {
  const champion = brains.evolved;
  if (!champion) return;
  evolution.inject(champion.brain);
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
  onOpponent: (value) => {
    opponent = value;
    setMode(mode);
  },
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
  hud.render(session, current);
  controls.render({
    mode,
    speed,
    paused,
    learning: { exploration: learning.exploration, crashes: learning.crashes },
    brains: {
      bundled: brains.bundled && describe(brains.bundled),
      evolved: brains.evolved && describe(brains.evolved),
      learned: brains.learned && describe(brains.learned),
    },
    opponent,
  });
}

new GameLoop(
  () => session.tick(),
  render,
  () => (paused ? 0 : mode === 'challenge' ? 1 : speed),
).start();
