'use client';

import type { Press } from '../world/press';
import type { FigId } from './content';

/** one press for the whole page, started by the first figure and stopped with the last */
let press: Promise<Press> | null = null;
let hanging = 0;
let screen = 0;

export function hang(el: HTMLCanvasElement, id: FigId | 'fade', value?: number) {
  let off: (() => void) | null = null, gone = false;
  hanging++;
  press ??= import('../world/press').then((m) => { const p = new m.Press(); p.screen(screen); return p; });
  press.then((p) => {
    if (gone) return;
    off = p.hang(el, async () => { const f = await import('../world/figures'); return id === 'fade' ? f.fade() : f.figures[id](); }, value);
  }, (e) => {
    // no WebGL: a printed copy of the figure stands in
    console.info('v5: showing the still figures', e);
    el.dataset.failed = '';
  });
  return () => {
    gone = true;
    off?.();
    if (--hanging === 0) { const p = press; press = null; p?.then((q) => q.dispose(), () => {}); }
  };
}
export const setFigure = (el: HTMLCanvasElement, value: number) => void press?.then((p) => p.set(el, value), () => {});
export function setScreen(i: number) { screen = i; void press?.then((p) => p.screen(i), () => {}); }
