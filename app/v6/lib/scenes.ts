import { california, craft, cyber, hello, kikaru, kit, legs, seattle, tokyo } from './content';

/** The whole page is one flight. Scrolling is the throttle; len is in screen heights. */
export type Mood = 'day' | 'dusk' | 'night';
export interface Scene {
  id: string;
  kind: 'hero' | 'stop' | 'clouds' | 'kit' | 'hello';
  len: number;
  mood: Mood;
  /** where a link to it lands, as a share of the scene */
  rest: number;
  leg?: { from: string; to: string; km: number };
}
export const scenes: Scene[] = [
  { id: 'top', kind: 'hero', len: 1.1, mood: 'day', rest: 0 },
  { id: craft.id, kind: 'stop', len: 2.7, mood: 'day', rest: 0.3 },
  { id: cyber.id, kind: 'stop', len: 1.8, mood: 'day', rest: 0.62 },
  { id: kikaru.id, kind: 'stop', len: 2.2, mood: 'day', rest: 0.5 },
  { id: 'to-seattle', kind: 'clouds', len: 1.4, mood: 'day', rest: 0.5, leg: legs.seattle },
  { id: seattle.id, kind: 'stop', len: 2.3, mood: 'dusk', rest: 0.5 },
  { id: 'to-tokyo', kind: 'clouds', len: 1.4, mood: 'dusk', rest: 0.5, leg: legs.tokyo },
  { id: tokyo.id, kind: 'stop', len: 2.3, mood: 'night', rest: 0.5 },
  { id: 'to-california', kind: 'clouds', len: 1.4, mood: 'night', rest: 0.5, leg: legs.california },
  { id: california.id, kind: 'stop', len: 2.4, mood: 'day', rest: 0.5 },
  { id: kit.id, kind: 'kit', len: 2.8, mood: 'dusk', rest: 0.4 },
  { id: hello.id, kind: 'hello', len: 1.1, mood: 'dusk', rest: 0.7 },
];
export const starts = scenes.reduce<number[]>((a, s) => [...a, a[a.length - 1] + s.len], [0]);
export const total = starts[scenes.length];
export const indexOf = (id: string) => scenes.findIndex((s) => s.id === id);

/** which scene a position is in, and how far through it, 0 to 1 */
export function find(p: number): [i: number, q: number] {
  let i = 0;
  while (i < scenes.length - 1 && p >= starts[i + 1]) i++;
  return [i, Math.min(Math.max((p - starts[i]) / scenes[i].len, 0), 1)];
}
export const restOf = (i: number) => starts[i] + scenes[i].len * scenes[i].rest;

const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const smooth = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };

/** how thick the clouds in front of the camera are, 0 to 1 */
export function cover(i: number, q: number) {
  const s = scenes[i];
  if (s.kind === 'clouds') return smooth(q / 0.27) * (1 - smooth((q - 0.72) / 0.28));
  return 0;
}
/**
 * The light, and how far the picture is on its way to or from solid blue. All
 * three moods share that blue, so the light always changes behind it: the marks
 * grow (or shrink) until there is nothing else, and open up again as another
 * time of day. up says whether the blue is still coming.
 */
export function light(i: number, q: number): { mood: Mood; blue: number; up: boolean } {
  const s = scenes[i], next = scenes[i + 1]?.mood ?? s.mood;
  if (s.kind === 'clouds') return q < 0.5 ? { mood: s.mood, blue: smooth((q - 0.23) / 0.17), up: true } : { mood: next, blue: 1 - smooth((q - 0.62) / 0.16), up: false };
  if (s.id === california.id) return { mood: s.mood, blue: smooth((q - 0.84) / 0.16), up: true };
  return { mood: s.mood, blue: 0, up: false };
}
/** which of n points is being scanned in a stop, and how far that is */
export function scan(q: number, n: number): [at: number, k: number] {
  const x = clamp((q - 0.2) / 0.66) * n, at = Math.min(Math.floor(x), n - 1);
  return [at, clamp(x - at)];
}
export const scanAt = (at: number, n: number) => 0.2 + (0.66 * (at + 0.5)) / n;
