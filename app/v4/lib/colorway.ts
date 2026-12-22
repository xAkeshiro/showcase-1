'use client';

import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { PLACES, type Place } from './content';

/**
 * The colorway lives on the page root as data-cw, so CSS re-dyes everything
 * without React rendering. Components that need to know subscribe here.
 */
const KEY = 'v4-colorway';
export interface Dye { place: Place; x: number; y: number }
const subs = new Set<(d: Dye) => void>();

const root = () => document.querySelector<HTMLElement>('.v4');
const isPlace = (v: unknown): v is Place => PLACES.includes(v as Place);
export const current = (): Place => {
  const v = root()?.dataset.cw;
  return isPlace(v) ? v : 'honolulu';
};
export const onDye = (f: (d: Dye) => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};

const load = (place: Place) =>
  new Promise<void>((done) => {
    const img = new Image();
    img.onload = img.onerror = () => done();
    img.src = `/v4/${place}${innerWidth < 760 ? '-s' : ''}.webp`;
    setTimeout(done, 2500);
  });

/** Re-dye the site, spreading out from where it was asked for. */
export async function wear(place: Place, x: number, y: number) {
  if (place === current()) return;
  await load(place);
  const apply = () => {
    const el = root();
    if (!el) return;
    el.dataset.cw = place;
    try {
      sessionStorage.setItem(KEY, place);
    } catch {}
    subs.forEach((f) => f({ place, x, y }));
  };
  // the hero cloth re-dyes itself; elsewhere the whole page is wiped
  const cloth = document.querySelector('[data-cloth="live"]')?.getBoundingClientRect();
  const heroShowing = cloth && cloth.bottom > innerHeight * 0.4;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (heroShowing || still || !document.startViewTransition) return apply();
  const html = document.documentElement;
  html.style.setProperty('--dye-x', `${x}px`);
  html.style.setProperty('--dye-y', `${y}px`);
  html.classList.add('v4-dye');
  const t = document.startViewTransition(() => flushSync(apply));
  t.finished.finally(() => html.classList.remove('v4-dye'));
}

export const useColorway = () =>
  useSyncExternalStore(
    (f) => onDye(f),
    current,
    () => 'honolulu' as Place,
  );

/** Runs before paint: brings back the chosen colorway, and hides the still hero if WebGL2 can draw it. */
export const beforePaint = `(function(){var r=document.currentScript.parentNode;try{var c=sessionStorage.getItem('${KEY}');if(${JSON.stringify(PLACES)}.indexOf(c)>-1)r.dataset.cw=c}catch(e){}try{if(document.createElement('canvas').getContext('webgl2'))r.dataset.gl='1'}catch(e){}})()`;
