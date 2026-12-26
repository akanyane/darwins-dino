export function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Este navegador não suporta canvas 2D.');
  return ctx;
}

/**
 * Ajusta a resolução do canvas ao tamanho na tela (nítido em telas HiDPI),
 * limpa e devolve o tamanho lógico. Com `logicalWidth`, o desenho é escalado.
 */
export function beginFrame(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  logicalWidth = canvas.clientWidth,
): { width: number; height: number } {
  const dpr = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(canvas.clientWidth * dpr);
  const pixelHeight = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const scale = pixelWidth / logicalWidth || 1;
  const height = pixelHeight / scale;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, logicalWidth, height);
  return { width: logicalWidth, height };
}
