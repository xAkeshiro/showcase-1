import { california, craft, cyber, hello, kikaru, kit, legs, seattle, tokyo, type FigId } from './content';

/**
 * The page is one still picture that scrolling plays. Every scene takes a
 * number of screen heights to scroll through; a sea is the way between cities.
 */
export interface Scene {
  id: string;
  kind: 'hero' | 'place' | 'sea' | 'kit' | 'hello';
  fig?: FigId;
  /** screen heights of scrolling */
  len: number;
  /** where a link to it lands, as a share of the scene */
  rest?: number;
  leg?: { from: string; to: string; km: number };
}
export const scenes: Scene[] = [
  { id: 'top', kind: 'hero', fig: 'oahu', len: 1, rest: 0 },
  { id: craft.id, kind: 'place', fig: 'craft', len: 2.8, rest: 0.26 },
  { id: cyber.id, kind: 'place', fig: 'koko', len: 1.6, rest: 0.66 },
  { id: kikaru.id, kind: 'place', fig: 'diamond', len: 2.1, rest: 0.55 },
  { id: 'to-seattle', kind: 'sea', len: 1.1, leg: legs.seattle },
  { id: seattle.id, kind: 'place', fig: 'seattle', len: 2.2, rest: 0.5 },
  { id: 'to-tokyo', kind: 'sea', len: 1.1, leg: legs.tokyo },
  { id: tokyo.id, kind: 'place', fig: 'tokyo', len: 2.2, rest: 0.5 },
  { id: 'to-california', kind: 'sea', len: 1.1, leg: legs.california },
  { id: california.id, kind: 'place', fig: 'california', len: 2.3, rest: 0.45 },
  { id: kit.id, kind: 'kit', len: 1.7, rest: 0.4 },
  { id: hello.id, kind: 'hello', len: 2, rest: 0.55 },
];
export const starts = scenes.reduce<number[]>((a, s) => [...a, a[a.length - 1] + s.len], [0]);
export const total = starts[scenes.length];

/** which scene a scroll position is in, and how far through it, 0 to 1 */
export function find(p: number): [i: number, q: number] {
  let i = 0;
  while (i < scenes.length - 1 && p >= starts[i + 1]) i++;
  return [i, Math.min(Math.max((p - starts[i]) / scenes[i].len, 0), 1)];
}
export const restOf = (i: number) => starts[i] + scenes[i].len * (scenes[i].rest ?? 0.5);

const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
/**
 * The sea: how high its upper and lower edges stand, in screen heights from
 * the bottom. It comes in from below and leaves at the top; at the end it stays.
 */
export function sea(i: number, q: number): [top: number, foot: number] {
  const s = scenes[i];
  if (s.kind === 'sea') return [-0.12 + clamp(q / 0.4) * 1.66, -0.62 + clamp((q - 0.6) / 0.4) * 1.76];
  if (s.kind === 'hello') return [-0.12 + clamp(q / 0.5) * 1.51, -9];
  return [-9, -9];
}
