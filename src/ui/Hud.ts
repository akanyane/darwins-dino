import { MAPS_PER_GENERATION } from '../app/EvolutionSession';
import type { Session } from '../app/session';
import { START_SPEED } from '../game/constants';
import { byId, setText } from './dom';
import type { Progress } from './HistoryChart';

const TABLE_ROWS = 20;
const integer = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export class Hud {
  private readonly roundLabel = byId('hud-round-label', HTMLElement);
  private readonly generation = byId('hud-generation', HTMLElement);
  private readonly map = byId('hud-map', HTMLElement);
  private readonly alive = byId('hud-alive', HTMLElement);
  private readonly score = byId('hud-score', HTMLElement);
  private readonly speed = byId('hud-speed', HTMLElement);
  private readonly best = byId('hud-best', HTMLElement);
  private readonly chartTitle = byId('chart-title', HTMLElement);
  private readonly tableRound = byId('history-round-label', HTMLElement);
  private readonly details = byId('history-details', HTMLDetailsElement);
  private readonly rows = byId('history-rows', HTMLTableSectionElement);
  private tableKey = '';

  render(session: Session, bestFitness: number | null, progress: Progress): void {
    setText(this.roundLabel, progress.roundLabel);
    setText(this.chartTitle, progress.title);
    setText(this.tableRound, progress.roundLabel);
    setText(this.generation, String(session.generation));
    setText(this.map, session.map === undefined ? '–' : `${session.map}/${MAPS_PER_GENERATION}`);
    setText(this.alive, `${session.aliveCount}/${session.runners.length}`);
    setText(this.score, integer.format(session.world.score));
    setText(this.speed, `${decimal.format(session.world.speed / START_SPEED)}x`);
    setText(this.best, bestFitness === null ? '–' : integer.format(bestFitness));
    if (this.details.open) this.renderTable(progress);
  }

  private renderTable({ title, history }: Progress): void {
    const last = history.at(-1);
    const key = `${title}|${last?.round}|${last?.max}`;
    if (key === this.tableKey) return;
    this.tableKey = key;
    this.rows.replaceChildren(
      ...history
        .slice(-TABLE_ROWS)
        .reverse()
        .map(({ round, record, max, mean }) => {
          const row = document.createElement('tr');
          for (const value of [round, record, max, mean]) row.insertCell().textContent = integer.format(value);
          return row;
        }),
    );
  }
}
