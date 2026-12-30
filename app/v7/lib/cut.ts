/** The ground changes along one 45 degree cut with a clean gap in it. The picture and the header share these numbers. */
export type Ground = 'black' | 'blue' | 'paper';
export const GROUNDS: Ground[] = ['black', 'blue', 'paper'];
export const GAP = 0.03, BAND = 0.055;
const smooth = (x: number) => { const k = Math.min(Math.max(x, 0), 1); return k * k * (3 - 2 * k); };
/** how far the new ground has come when the marks are t of the way */
export const wipe = (t: number) => smooth(t * 1.1 - 0.05);
/** the part of a w by h screen that has the new ground, and the rest, as clip paths */
export function cutPaths(w: number, h: number, t: number): [on: string, off: string] {
  const L = w + h, gap = L * GAP, lead = gap + L * BAND, e = wipe(t) * (L + lead + 2) - lead - 1, M = 4 * L, n = (x: number) => x.toFixed(1);
  const on = `M${-M} ${-M}L${n(e + M)} ${-M}L${-M} ${n(e + M)}ZM${n(e + gap + M)} ${-M}L${n(e + lead + M)} ${-M}L${-M} ${n(e + lead + M)}L${-M} ${n(e + gap + M)}Z`;
  return [`path("${on}")`, `path(evenodd, "M${-M} ${-M}H${3 * M}V${3 * M}H${-M}Z${on}")`];
}
