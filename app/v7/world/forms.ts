/**
 * What the marks can be. The places are real ground, v5's, made into marks and
 * lines by art/v7; the way between them and the ball that is half drawn and
 * half built are worked out here.
 */
export const SIDE = 128, N = SIDE * SIDE;
export const formIds = ['field', 'island', 'home', 'koko', 'diamond', 'route', 'needle', 'tower', 'bridge', 'meet'] as const;
export type FormId = (typeof formIds)[number];

type Pt = [number, number];
type V3 = [number, number, number];
/** how a form moves by itself: a full turn, or a sway for things with a best side */
export interface Form {
  pos: Float32Array; // x y z, size (0 to 1); on the grid: its place in it, and how many are there
  nor: Float32Array; // normal, kind: 0 plain, 1 solid ink, 2 on the grid, 3 sea, 4 land, 5 the cut side of the ground, 6 a landmark, 7 loose, 8 the way
  lines: Float32Array; // a, b, where in the drawing it comes, a spare, and how wide it is
  gap: number; // distance between marks
  half: Pt; // half its width and height, for the frame
  turn: number; // radians per second, 0 sways
  sway: Pt; // how far, and how fast
  tilt: Pt; // pitch, roll
  face: number; // the way it looks when it is turned to us
  flat: boolean; // it lies down, and turns about its own upright
}
/** solid ink is laid down in smaller marks, closer together, so that small shapes keep their edges */
export const FINE = 0.6;
const TAU = Math.PI * 2, R = Math.PI / 180;
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** draws one form at one spacing */
class Pen {
  marks: number[] = [];
  constructor(public s: number) {}
  dot(p: V3, n: V3, size = 1, kind = 0) { this.marks.push(p[0], p[1], p[2], size, n[0], n[1], n[2], kind); }
  /** a flat piece in space, given by its corner and two sides */
  quad(o: V3, u: V3, v: V3) {
    const c = cross(u, v), l = Math.hypot(...c), n: V3 = [c[0] / l, c[1] / l, c[2] / l], a = Math.max(Math.round(Math.hypot(...u) / this.s), 1), b = Math.max(Math.round(Math.hypot(...v) / this.s), 1);
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const x = (i + 0.5) / a, y = (j + 0.5) / b; this.dot([o[0] + u[0] * x + v[0] * y, o[1] + u[1] * x + v[1] * y, o[2] + u[2] * x + v[2] * y], n); }
  }
  ball(c: V3, r: number, keep: (n: V3) => boolean) {
    const rows = Math.max(Math.round((Math.PI * r) / this.s), 4);
    for (let j = 0; j < rows; j++) {
      const a = ((j + 0.5) / rows) * Math.PI, k = Math.max(Math.round((TAU * r * Math.sin(a)) / this.s), 3);
      for (let i = 0; i < k; i++) { const b = ((i + (j % 2) / 2) / k) * TAU, n: V3 = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; if (keep(n)) this.dot([c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r], n); }
    }
  }
}

/** how high the way between two places stands, from -1 (left) to 1 (arrived) */
export const ARC = 0.2;
export const arc = (x: number) => ARC * (1 - x * x);

type Spec = { draw: (pen: Pen) => void; gap: number; half: Pt; turn?: number; tilt?: Pt };
const specs: Record<Exclude<FormId, PlaceId | 'field'>, Spec> = {
  // one line from here to there, with a ring at each end
  route: { half: [1, ARC], gap: 0.0135, draw: (p) => {
    for (let x = -0.962; x <= 0.962; x += p.s / Math.hypot(1, 2 * ARC * x)) p.dot([x, arc(x), 0], [x, 0, 1], 1, 8);
    for (const x of [-1, 1]) for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; p.dot([x + Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0], [x * 0.98, 0, 1], 0.9, 8); }
  } },
  // a ball cut once at 45 degrees: one half drawn, the other built
  meet: { half: [1.04, 1.04], gap: 0.0425, turn: 0.3, tilt: [0.16, 0], draw: (p) => {
    const g = 0.05, q = Math.SQRT1_2, r = 0.92, side = (x: number, y: number) => (x - y) * q;
    p.ball([-g, g, 0], r, (n) => side(n[0], n[1]) < 0);
    const c = 0.184, m = 6, on = (i: number, j: number, k: number) => Math.hypot(i, j, k) * c < r - 0.03 && side(i, j) * c > 0.02;
    for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) for (let k = -m; k <= m; k++) if (on(i, j, k)) for (const [a, b, d] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (!on(i + a, j + b, k + d)) {
      const n: V3 = [a, b, d], u: V3 = a ? [0, a, 0] : b ? [0, 0, b] : [d, 0, 0], v = cross(n, u), e = c * 0.94, o: V3 = [i * c + g + (n[0] * c - (u[0] + v[0]) * e) / 2, j * c - g + (n[1] * c - (u[1] + v[1]) * e) / 2, k * c + (n[2] * c - (u[2] + v[2]) * e) / 2];
      p.quad(o, [u[0] * e, u[1] * e, u[2] * e], [v[0] * e, v[1] * e, v[2] * e]);
    }
  } },
};

/** order along a curve that fills the plane, so neighbours travel together */
function hilbert(x: number, y: number) {
  let d = 0;
  for (let s = 512; s > 0; s >>= 1) { const rx = (x & s) > 0 ? 1 : 0, ry = (y & s) > 0 ? 1 : 0; d += s * s * ((3 * rx) ^ ry); if (!ry) { if (rx) { x = 1023 - x; y = 1023 - y; } [x, y] = [y, x]; } }
  return d;
}
const cell = (v: number) => Math.min(Math.max(Math.round((v + 2.4) * 213), 0), 1023);
const along = (n: number, at: (i: number) => Pt) => Array.from({ length: n }, (_, i) => { const [x, y] = at(i); return [i, hilbert(cell(x), cell(y))] as const; }).sort((a, b) => a[1] - b[1]).map((a) => a[0]);

/** most marks travel and draw; the rest are the grid, and it keeps still */
const GRID = 2800, MOVE = N - GRID;
/** places on a grid of n, in the order of the curve */
const spread = (n: number) => { const cols = Math.sqrt(n * 1.6); return along(n, (i) => [((i % cols) / cols - 0.5) * 4.8, (0.5 - i / n) * 3]); };
const rest = (pos: Float32Array, nor: Float32Array, k: number, i: number, of: number) => { pos.set([i, of, 0, 1], k * 4); nor.set([0, 0, 1, 2], k * 4); };
let still: number[] | null = null;
const grid = (pos: Float32Array, nor: Float32Array) => (still ??= spread(GRID)).forEach((i, k) => rest(pos, nor, k, i, GRID));

export const placeIds = ['island', 'home', 'koko', 'diamond', 'needle', 'tower', 'bridge'] as const;
export type PlaceId = (typeof placeIds)[number];
const isPlace = (id: FormId): id is PlaceId => (placeIds as readonly string[]).includes(id);
const names: Record<PlaceId, string> = { island: 'oahu', home: 'honolulu', koko: 'koko', diamond: 'diamond', needle: 'seattle', tower: 'tokyo', bridge: 'california' };
/** half the size each place needs, for the layout before its file has come */
const sizes: Record<PlaceId, Pt> = { island: [1.22, 0.92], home: [1.14, 0.7], koko: [1.14, 0.86], diamond: [1.14, 1.01], needle: [1.14, 0.8], tower: [1.14, 0.82], bridge: [1.04, 0.78] };
export const sizeOf = (id: FormId): Pt => (isPlace(id) ? sizes[id] : id === 'field' ? [0, 0] : specs[id].half);
const files = new Map<PlaceId, ArrayBuffer>();
/** gets a place's marks; the page can go on without them */
export async function fetchPlace(id: PlaceId) {
  if (files.has(id)) return;
  const res = await fetch(`/v7/${names[id]}.bin`);
  if (!res.ok) throw new Error(`${id}: ${res.status}`);
  files.set(id, await res.arrayBuffer());
}
/** null while its file has not come */
function place(id: PlaceId): Form | null {
  const b = files.get(id);
  if (!b) return null;
  const HEAD = 28, v = new DataView(b), n = v.getUint32(0, true), m = v.getUint32(4, true), k = 1 / 16000, up = v.getFloat32(20, true), look = v.getFloat32(24, true) * R;
  const pos = new Float32Array(N * 4), nor = new Float32Array(N * 4), lines = new Float32Array(m * 9), at = (i: number) => HEAD + i * 12, i16 = (o: number) => v.getInt16(o, true) * k;
  grid(pos, nor);
  // neighbours as we see them: turned to us, and leaning back
  const c = Math.cos(look), s = Math.sin(look), su = Math.sin(up * R), cu = Math.cos(up * R);
  const order = along(n, (i) => { const x = i16(at(i)), y = i16(at(i) + 2); return [x * c - y * s, (x * s + y * c) * su + i16(at(i) + 4) * cu]; });
  for (let j = 0; j < MOVE; j++) {
    const o = at(order[Math.floor((j * n) / MOVE)]), t = (GRID + j) * 4;
    pos.set([i16(o), i16(o + 2), i16(o + 4), v.getUint8(o + 6) / 200], t); nor.set([v.getInt8(o + 8) / 127, v.getInt8(o + 9) / 127, v.getInt8(o + 10) / 127, v.getUint8(o + 7)], t);
  }
  for (let i = 0; i < m; i++) { const o = HEAD + n * 12 + i * 14; for (let j = 0; j < 6; j++) lines[i * 9 + j] = i16(o + j * 2); lines[i * 9 + 6] = v.getUint8(o + 12) / 200; lines[i * 9 + 8] = v.getUint8(o + 13) / 100; }
  const round = id === 'island' || id === 'bridge';
  return { pos, nor, lines, gap: v.getFloat32(8, true), half: sizes[id], turn: round ? 0.1 : 0, sway: [0.45, 0.3], tilt: [(up - 90) * R, 0], face: look, flat: true };
}

/** null when it is a place that has not been fetched yet */
export function build(id: FormId): Form | null {
  if (isPlace(id)) return place(id);
  const pos = new Float32Array(N * 4), nor = new Float32Array(N * 4), lines = new Float32Array(0), plain = { lines, turn: 0, sway: [0, 0] as Pt, tilt: [0, 0] as Pt, face: 0, flat: false };
  if (id === 'field') {
    // all of them together: grid and travellers take turns along the curve
    let g = 0, m = 0;
    spread(N).forEach((i, k) => rest(pos, nor, g < GRID && (m >= MOVE || g * N <= k * GRID) ? g++ : GRID + m++, i, N));
    return { ...plain, pos, nor, gap: 0.02, half: [0, 0] };
  }
  const spec = specs[id], pen = new Pen(spec.gap);
  spec.draw(pen);
  grid(pos, nor);
  // neighbours stay neighbours; when there are more marks than places, some share one
  const used = pen.marks.length / 8, order = along(used, (i) => [pen.marks[i * 8], pen.marks[i * 8 + 1]]);
  for (let j = 0; j < MOVE; j++) { const i = order[Math.floor((j * used) / MOVE)], t = (GRID + j) * 4; for (let c = 0; c < 4; c++) { pos[t + c] = pen.marks[i * 8 + c]; nor[t + c] = pen.marks[i * 8 + 4 + c]; } }
  return { ...plain, pos, nor, gap: spec.gap, half: spec.half, turn: spec.turn ?? 0, tilt: spec.tilt ?? [0, 0] };
}
