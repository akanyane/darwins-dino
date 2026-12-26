const STORAGE_KEY = 'darwins-dino:theme';

/** Cores do canvas. A fonte única são as variáveis CSS em `style.css`. */
export interface Theme {
  surface: string;
  track: string;
  ink: string;
  muted: string;
  line: string;
  obstacle: string;
  crowd: string;
  leader: string;
  human: string;
  positive: string;
  negative: string;
  seriesMax: string;
  seriesMean: string;
  seriesRecord: string;
}

export const FONT = '"Atkinson Hyperlegible Mono", ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace';

export function readTheme(): Theme {
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string): string => styles.getPropertyValue(name).trim();
  return {
    surface: read('--surface'),
    track: read('--track'),
    ink: read('--ink'),
    muted: read('--muted'),
    line: read('--line'),
    obstacle: read('--obstacle'),
    crowd: read('--crowd'),
    leader: read('--leader'),
    human: read('--human'),
    positive: read('--positive'),
    negative: read('--negative'),
    seriesMax: read('--series-max'),
    seriesMean: read('--series-mean'),
    seriesRecord: read('--series-record'),
  };
}

export function initTheme(): void {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Sem armazenamento: fica no tema escuro padrão.
  }
  document.documentElement.classList.toggle('dark', stored !== 'light');
}

export function toggleTheme(): void {
  const dark = document.documentElement.classList.toggle('dark');
  try {
    localStorage.setItem(STORAGE_KEY, dark ? 'dark' : 'light');
  } catch {
    // A troca vale só para esta visita.
  }
}
