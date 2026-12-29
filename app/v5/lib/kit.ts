/** Twelve drawings for the element sheet, worked out once. Each is a 100 by 100 square around 0,0. */
type P = [number, number];
const n = (x: number) => +x.toFixed(1);
const line = (p: P[], close = false) => 'M' + p.map(([x, y]) => `${n(x)} ${n(y)}`).join('L') + (close ? 'Z' : '');
const dot = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;
const plus = (x: number, y: number, a: number) => { const b = a / 3, c = a - b; return `M${n(x - b)} ${n(y - a)}h${n(2 * b)}v${n(c)}h${n(c)}v${n(2 * b)}h${n(-c)}v${n(c)}h${n(-2 * b)}v${n(-c)}h${n(-c)}v${n(-2 * b)}h${n(c)}Z`; };
const range = (a: number, b: number, s: number) => Array.from({ length: Math.floor((b - a) / s + 1e-6) + 1 }, (_, i) => a + i * s);
const R = Math.PI / 180;

export interface Item { name: string; ink?: string; line?: string }
export const items: Item[] = [
  {
    name: 'Halftone sphere',
    ink: range(-75, 75, 13).flatMap((la) => range(-78, 78, 13).map((lo) => dot(Math.cos(la * R) * Math.sin(lo * R) * 42, Math.sin(la * R) * 42, 0.5 + 3.5 * Math.pow(Math.cos(la * R) * Math.cos(lo * R), 1.1)))).join(''),
  },
  {
    name: 'Torus',
    line: range(0, 345, 11.25).map((u) => line(range(0, 360, 20).map((v) => { const k = 27 + 14 * Math.cos(v * R); return [k * Math.cos(u * R), 14 * Math.sin(v * R) * 0.82 + k * Math.sin(u * R) * 0.57] as P; }))).join(''),
  },
  {
    name: 'Halftone plus',
    ink: range(-42, 42, 5.25).flatMap((x) => range(-42, 42, 5.25).map((y) => (Math.min(Math.abs(x), Math.abs(y)) < 16 ? dot(x, y, Math.max(3.1 - Math.hypot(x, y) * 0.057, 0.5)) : ''))).join(''),
  },
  {
    name: 'Contours',
    line: range(1, 8, 1).map((k) => line(range(0, 354, 6).map((a) => { const r = k * 5.6 * (1 + 0.16 * Math.sin(a * R * 2 + 0.6) + 0.09 * Math.sin(a * R * 3 + k * 0.35)); return [Math.cos(a * R) * r - (8 - k) * 1.1, Math.sin(a * R) * r * 0.86 + (8 - k) * 0.7] as P; }), true)).join(''),
  },
  {
    name: 'Cut arrows',
    ink: [-30, 0, 30].map((y) => `M0 ${y - 22}L32 ${y + 10}V${y + 24}L-6 ${y - 14}ZM-9 ${y - 11}L-32 ${y + 10}V${y + 24}L-1 ${y - 3}Z`).join(''),
  },
  {
    name: 'Orbit',
    line: [12, 20, 28, 36, 44].map((r) => dot(0, 0, r)).join('') + 'M-48 0H48M0-48V48',
    ink: ([[12, 40], [20, 160], [28, 250], [28, 80], [36, 330], [36, 200], [44, 120], [44, 20], [44, 285]] as P[]).map(([r, a]) => dot(Math.cos(a * R) * r, Math.sin(a * R) * r, 2.7)).join('') + dot(0, 0, 4.5),
  },
  {
    name: 'Plus fade',
    ink: range(0, 11, 1).flatMap((j) => range(0, 6, 1).map((i) => { const x = -42 + i * 14 + (j % 2) * 7, y = -42 + j * 7.4; return x > 46 ? '' : plus(x, y, 0.9 + j * 0.62); })).join(''),
  },
  {
    name: 'Globe',
    line: dot(0, 0, 42) + [14, 28, 38].map((r) => `M0-42A${r} 42 0 0 0 0 42A${r} 42 0 0 0 0-42Z`).join('') + 'M0-42V42' + range(-60, 60, 20).map((a) => { const y = Math.sin(a * R) * 42, x = Math.cos(a * R) * 42; return `M${n(-x)} ${n(y)}H${n(x)}`; }).join(''),
  },
  {
    name: 'Wave mesh',
    line: range(0, 15, 1).map((k) => line(range(-46, 46, 4).map((x) => [x, (k - 7.5) * 3.2 * (0.35 + 0.65 * Math.abs(Math.sin(x * 0.055 + 0.7))) + 11 * Math.sin(x * 0.06)] as P))).join(''),
  },
  {
    name: 'Cut star',
    ink: 'M-6-42Q-2-6-40-6L-14-1-4-11ZM4-40 0-7 31 24 6 10Q3 4 4 42L-3 2-36 6M8-34Q11-5 42 1L26 4 6-16Z'.replace('M4-40 0-7 31 24 6 10Q3 4 4 42L-3 2-36 6', 'M2-10 14 2Q6 6 3 42-1 9-9 6-14 4-37 3L-10 0Z'),
  },
  {
    name: 'Blocks',
    line: ([[0, -20], [-17, 10], [17, 10]] as P[]).map(([x, y]) => `M${x} ${y - 19}L${x + 16.5} ${y - 9.5}V${y + 9.5}L${x} ${y + 19}L${x - 16.5} ${y + 9.5}V${y - 9.5}ZM${x - 16.5} ${y - 9.5}L${x} ${y}L${x + 16.5} ${y - 9.5}M${x} ${y}V${y + 19}`).join(''),
  },
  {
    name: 'Bits',
    ink: range(0, 13, 1).flatMap((i) => range(0, 13, 1).map((j) => { const h = Math.sin(i * 12.99 + j * 78.23) * 43758.55; return h - Math.floor(h) < 1.12 - i / 12 ? `M${n(-44 + i * 6.4)} ${n(-44 + j * 6.4)}h5.3v5.3h-5.3Z` : ''; })).join(''),
  },
];
