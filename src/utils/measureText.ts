let canvas: HTMLCanvasElement | undefined;

/**
 * Measures the rendered width of a text in pixels, or 0 if no canvas is
 * available.
 */
export const measureTextWidth = (text: string, font: string): number => {
  canvas = canvas ?? document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return 0;
  }
  ctx.font = font;
  return ctx.measureText(text).width;
};
