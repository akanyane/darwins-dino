import type { ChallengeSession } from './DuelSession';

const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
const DUCK_KEYS = new Set(['ArrowDown', 'KeyS']);

/**
 * Teclado e toque para o Modo Desafio. Na tela, a metade esquerda abaixa e a
 * direita pula. `target` devolve nulo nos outros modos.
 */
export function bindHumanInput(canvas: HTMLCanvasElement, target: () => ChallengeSession | null): void {
  const handleKey = (event: KeyboardEvent): void => {
    const session = target();
    if (!session || event.ctrlKey || event.metaKey || event.altKey) return;
    // Botões e sliders focados continuam funcionando pelo teclado.
    if (event.type === 'keydown' && event.target instanceof Element && event.target.closest('button, input, select, summary')) return;

    const pressed = event.type === 'keydown';
    if (JUMP_KEYS.has(event.code)) session.setJump(pressed);
    else if (DUCK_KEYS.has(event.code)) session.setDuck(pressed);
    else return;
    if (pressed) event.preventDefault();
  };
  window.addEventListener('keydown', handleKey);
  window.addEventListener('keyup', handleKey);

  const release = (): void => {
    target()?.setJump(false);
    target()?.setDuck(false);
  };
  canvas.addEventListener('pointerdown', (event) => {
    const session = target();
    if (!session) return;
    const leftHalf = event.offsetX < canvas.clientWidth / 2;
    if (leftHalf && session.message === null) session.setDuck(true);
    else session.setJump(true);
  });
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
}
