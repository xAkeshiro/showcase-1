/**
 * What the ten thousand marks can be. Most forms are worked out here from plain
 * geometry: where each mark goes, which way its surface faces, and the thin
 * lines round it. The four places are v5's, made into marks by art/v7.
 */
export const SIDE = 100, N = SIDE * SIDE;
export const formIds = ['field', 'island', 'drawn', 'window', 'star', 'first', 'second', 'k', 'app', 'crowd', 'needle', 'pass', 'slide', 'mail', 'tower', 'badge', 'site', 'layers', 'bridge', 'meet', 'arrows', 'orbit', 'blocks', 'torus'] as const;
export type FormId = (typeof formIds)[number];

type Pt = [number, number];
type V3 = [number, number, number];
/** how a form moves by itself: a full turn, or a swing for things with a front */
export interface Form {
  pos: Float32Array; // x y z, size (0 to 1); on the grid: its place in it, and how many are there
  nor: Float32Array; // normal, kind: 0 plain, 1 accent, 2 on the grid, 3 sea, 4 land, 5 the cut side of the ground, 6 a landmark, 7 loose
  lines: Float32Array; // a, b, where in the drawing it comes, which side it can be seen from, and how wide it is
  gap: number; // distance between marks
  half: Pt; // half its width and height, for the frame
  turn: number; // radians per second, 0 swings
  face: number; // the way it looks when it is turned to us
  flat: boolean; // it lies down, and turns about its own upright
  tilt: Pt; // pitch, roll
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const TAU = Math.PI * 2;

function inside(polys: Pt[][], x: number, y: number) {
  let on = false;
  for (const p of polys) for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) on = !on;
  }
  return on;
}
const move = (p: Pt[], x: number, y: number, k = 1): Pt[] => p.map(([a, b]) => [a * k + x, b * k + y]);
const rect = (x: number, y: number, w: number, h: number): Pt[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
/** a rectangle with its corners cut at 45 degrees */
const cut = (x: number, y: number, w: number, h: number, c: number): Pt[] => [[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c], [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c]];
const circle = (x: number, y: number, r: number, n = 48): Pt[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);
/** the star as it is drawn with a pen: four points and four long curves */
const curved = (x: number, y: number, r: number, n = 16): Pt[] => [[0, 1], [1, 0], [0, -1], [-1, 0]].flatMap(([a, b], i, all) => { const [c, d] = all[(i + 1) % 4], m = 0.13; return Array.from({ length: n }, (_, k) => { const t = k / n, u = 1 - t; return [x + r * (u * u * a + 2 * u * t * (a + c) * m + t * t * c), y + r * (u * u * b + 2 * u * t * (b + d) * m + t * t * d)] as Pt; }); });
const star = (x: number, y: number, r: number, w = 1, n = 0.2): Pt[] => [[0, 1], [n, n], [w, 0], [n, -n], [0, -1], [-n, -n], [-w, 0], [-n, n]].map(([a, b]) => [x + a * r, y + b * r]);

/** accents are drawn with smaller marks, closer together, so that small shapes keep their edges */
export const FINE = 0.6;
interface Ink { blue?: boolean; tone?: number | ((x: number, y: number) => number) }

/** draws one form at one spacing */
class Pen {
  marks: number[] = [];
  segs: number[] = [];
  /** lines drawn from here on are seen from the front (1), the back (-1) or both (0) */
  side = 0;
  constructor(public s: number) {}
  dot(p: V3, n: V3, size = 1, blue = false) { if (size > 0.03) this.marks.push(p[0], p[1], p[2], blue ? size * FINE : size, n[0], n[1], n[2], blue ? 1 : 0); }
  line(p: V3[], closed = false) { for (let i = 0; i < p.length - (closed ? 0 : 1); i++) this.segs.push(...p[i], ...p[(i + 1) % p.length], this.side); }
  outline(p: Pt[], z: number) { this.line(p.map(([x, y]) => [x, y, z]), true); }
  /** a flat face looking at us (or away) */
  face(polys: Pt[][], z: number, ink: Ink = {}, facing = 1, n: V3 = [0, 0, facing]) {
    const s = this.s * (ink.blue ? FINE : 1), all = polys.flat(), x0 = Math.min(...all.map((p) => p[0])), x1 = Math.max(...all.map((p) => p[0])), y0 = Math.min(...all.map((p) => p[1])), y1 = Math.max(...all.map((p) => p[1]));
    const nx = Math.max(Math.round((x1 - x0) / s), 1), ny = Math.max(Math.round((y1 - y0) / s), 1);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + ((i + 0.5) / nx) * (x1 - x0), y = y0 + ((j + 0.5) / ny) * (y1 - y0);
      if (inside(polys, x, y)) this.dot([x, y, z], n, typeof ink.tone === 'function' ? ink.tone(x, y) : ink.tone ?? 1, ink.blue);
    }
  }
  /** a flat piece in space, given by its corner and two sides */
  quad(o: V3, u: V3, v: V3, ink: Ink = {}) {
    const s = this.s * (ink.blue ? FINE : 1), n = unit(cross(u, v)), a = Math.max(Math.round(Math.hypot(...u) / s), 1), b = Math.max(Math.round(Math.hypot(...v) / s), 1);
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) {
      const x = (i + 0.5) / a, y = (j + 0.5) / b;
      this.dot([o[0] + u[0] * x + v[0] * y, o[1] + u[1] * x + v[1] * y, o[2] + u[2] * x + v[2] * y], n, typeof ink.tone === 'function' ? ink.tone(x, y) : ink.tone ?? 1, ink.blue);
    }
  }
  /** a sloped triangle, its marks on the same grid as seen from the front */
  facet(a: V3, b: V3, c: V3, ink: Ink = {}) {
    const n = unit(cross(sub(b, a), sub(c, a))), s = this.s * (ink.blue ? FINE : 1), p: Pt[] = [[a[0], a[1]], [b[0], b[1]], [c[0], c[1]]];
    const x0 = Math.floor(Math.min(a[0], b[0], c[0]) / s), x1 = Math.max(a[0], b[0], c[0]) / s, y0 = Math.floor(Math.min(a[1], b[1], c[1]) / s), y1 = Math.max(a[1], b[1], c[1]) / s;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const x = (i + 0.5) * s, y = (j + 0.5) * s;
      if (inside([p], x, y)) this.dot([x, y, a[2] - (n[0] * (x - a[0]) + n[1] * (y - a[1])) / n[2]], n, (ink.tone as number) ?? 1, ink.blue);
    }
  }
  /** a shape with thickness */
  solid(p: Pt[], z0: number, z1: number, ink: Ink & { back?: boolean; holes?: Pt[][] } = {}) {
    this.face([p, ...(ink.holes ?? [])], z1, ink);
    if (ink.back) this.face([p, ...(ink.holes ?? [])], z0, ink, -1);
    const area = p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0), path = area > 0 ? p : [...p].reverse();
    path.forEach((a, i) => {
      const b = path[(i + 1) % path.length];
      this.quad([a[0], a[1], z0], [b[0] - a[0], b[1] - a[1], 0], [0, 0, z1 - z0], { blue: ink.blue });
      if (path.length < 24) this.line([[a[0], a[1], z0], [a[0], a[1], z1]]);
    });
    this.outline(p, z1); this.outline(p, z0);
  }
  ball(c: V3, r: number, keep: (n: V3) => boolean = () => true, ink: Ink = {}) {
    const s = this.s * (ink.blue ? FINE : 1), rows = Math.max(Math.round((Math.PI * r) / s), 4);
    for (let j = 0; j < rows; j++) {
      const a = ((j + 0.5) / rows) * Math.PI, k = Math.max(Math.round((TAU * r * Math.sin(a)) / s), 3);
      for (let i = 0; i < k; i++) { const b = ((i + (j % 2) / 2) / k) * TAU, n: V3 = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; if (keep(n)) this.dot([c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r], n, 1, ink.blue); }
    }
  }
  faceted(x: number, y: number, z: number, r: number, h: number, facing: 1 | -1, ink: Ink = {}) {
    const p = star(x, y, r), top: V3 = [x, y, z + h * facing];
    this.side = facing;
    p.forEach((a, i) => { const b = p[(i + 1) % 8], A: V3 = [...a, z], B: V3 = [...b, z]; if (facing > 0) this.facet(top, B, A, ink); else this.facet(top, A, B, ink); this.line([top, A]); });
    this.outline(p, z); this.side = 0;
  }
}

// ---- Eden's K, from the original drawing, two units tall
const px = (l: Pt[]) => l.map(([x, y]) => [(x - 745) / 433, (593 - y) / 433] as Pt);
const K = [px([[214, 160], [360, 160], [214, 306]]), px([[214, 436], [361, 292], [361, 628], [800, 160], [1020, 160], [214, 1012]]), px([[786, 536], [1276, 1026], [1004, 1026], [654, 668]])];
// ---- the numbers, cut once like the K
const G = 0.06;
const ONE: Pt[][] = [[[-0.05, -0.5 + G], [0.45, G], [0.45, 1], [0.05, 1], [-0.45, 0.5], [-0.45, -0.05], [-0.05, 0.35]], [[-0.05, -1], [0.45, -1], [0.45, -G], [-0.05, -0.5 - G]]];
const TWO: Pt[][] = [[[0, 0.54], [0.19 - G, 0.54], [0.65 - G, 1], [0, 1]], [[0.65 + G, 1], [0.19 + G, 0.54], [0.84, 0.54], [0.84, 0.29], [0, -0.55], [0, -1], [1.3, -1], [1.3, -0.54], [0.71, -0.54], [1.3, 0.05], [1.3, 0.7], [1, 1]]].map((p) => move(p as Pt[], -0.65, 0));

function shield(pen: Pen, number: Pt[][], k: number) {
  const body: Pt[] = [[-0.62, 1], [0.62, 1], [0.86, 0.76], [0.86, -0.14], [0, -1], [-0.86, -0.14], [-0.86, 0.76]], rim: Pt[] = [[-0.56, 0.86], [0.56, 0.86], [0.72, 0.7], [0.72, -0.08], [0, -0.8], [-0.72, -0.08], [-0.72, 0.7]];
  const num = number.map((p) => move(p, 0, 0.16, k));
  pen.solid(body, -0.12, 0.12, { holes: [rim] });
  pen.face([rim, ...num], 0.04, { tone: 0.42 }); pen.outline(rim, 0.04);
  num.forEach((p) => pen.solid(p, 0.04, 0.26, { blue: true }));
}
/** a browser window whose parts float in front of it */
function browser(pen: Pen, w: number, h: number, art: boolean, hole?: Pt[]) {
  const x = -w / 2, y = -h / 2, ok = (a: number, b: number) => !hole || !inside([hole], a, b);
  pen.outline(cut(x, y, w, h, 0.07), 0); pen.line([[x, y + h - 0.2, 0], [x + w, y + h - 0.2, 0]]);
  for (let i = 0; i < 3; i++) pen.face([circle(x + 0.13 + i * 0.12, y + h - 0.1, 0.035, 10)], 0);
  const m = 0.13, top = y + h - 0.2 - m, left = w * 0.5, hero = cut(x + m, top - (h - 0.2 - 2 * m), left - m, h - 0.2 - 2 * m, 0.09), c: Pt = [x + m + (left - m) / 2, top - (h - 0.2 - 2 * m) / 2];
  pen.face([hero], 0.16, { tone: (a, b) => (ok(a, b) ? (art ? 0.16 : 0.25 + 0.75 * ((b - y) / h)) : 0) }); pen.outline(hero, 0.16);
  if (art) { const q = curved(c[0], c[1], 0.36); pen.face([q], 0.26, { blue: true }); pen.outline(q, 0.26); }
  [0.86, 0.86, 0.6].forEach((k, i) => pen.face([rect(x + left + m, top - 0.1 - i * 0.17, (w - left - 2 * m) * k, i ? 0.05 : 0.1)], 0.1, { tone: (a, b) => (ok(a, b) ? 1 : 0) }));
  const button = cut(x + left + m, top - 0.78, (w - left - 2 * m) * 0.62, 0.2, 0.05);
  pen.face([button], 0.3, { blue: true, tone: (a, b) => (ok(a, b) ? 1 : 0) }); pen.outline(button, 0.3);
}

type Spec = { draw: (pen: Pen) => void; half: Pt; turn?: number; tilt?: Pt; max?: number; min?: number; flat?: boolean };
const specs: Record<Exclude<FormId, PlaceId>, Spec> = {
  field: { draw: () => {}, half: [0, 0] },
  star: { half: [1, 1], turn: 0.42, tilt: [0.1, 0], min: 0.0172, draw: (p) => { p.faceted(0, 0, 0, 1, 0.34, 1); p.faceted(0, 0, 0, 1, 0.34, -1); } },
  // one star, made three ways: first with a pen
  drawn: { half: [1.02, 1.02], draw: (p) => {
    const q = curved(0, 0, 0.94);
    p.face([q], 0, { tone: (x, y) => 0.5 + 0.75 * Math.max(1 - Math.hypot(x, y) / 0.62, 0) }); p.outline(q, 0);
    const box = (x: number, y: number, h: number) => p.outline(rect(x - h, y - h, 2 * h, 2 * h), 0.02);
    for (const [x, y] of [[0, 0.94], [0.94, 0], [0, -0.94], [-0.94, 0]]) { const a = x ? 0 : 0.34, b = x ? 0.34 : 0; p.line([[x - a, y - b, 0.02], [x + a, y + b, 0.02]]); box(x, y, 0.042); box(x - a, y - b, 0.024); box(x + a, y + b, 0.024); }
  } },
  window: { half: [1.06, 0.76], draw: (p) => browser(p, 2.1, 1.5, true) },
  torus: { flat: true, half: [1.02, 0.86], turn: 0.34, tilt: [0.95, 0.35], draw: (p) => {
    const R = 0.7, r = 0.31, a = Math.round((TAU * R) / p.s), b = Math.round((TAU * r) / p.s);
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const u = (i / a) * TAU, v = (j / b) * TAU, n: V3 = [Math.cos(u) * Math.cos(v), Math.sin(u) * Math.cos(v), Math.sin(v)]; p.dot([Math.cos(u) * R + n[0] * r, Math.sin(u) * R + n[1] * r, n[2] * r], n); }
  } },
  first: { half: [0.9, 1.02], draw: (p) => shield(p, ONE, 0.5) },
  second: { half: [0.9, 1.02], draw: (p) => shield(p, TWO, 0.5) },
  k: { half: [1.24, 1.02], draw: (p) => K.forEach((q) => p.solid(q, -0.17, 0.17)) },
  app: { half: [0.56, 1.06], draw: (p) => {
    p.outline(cut(-0.54, -1.04, 1.08, 2.08, 0.12), 0); p.outline(cut(-0.54, -1.04, 1.08, 2.08, 0.12), -0.12);
    p.face([circle(-0.3, 0.78, 0.13, 24)], 0.1); p.outline(circle(-0.3, 0.78, 0.13, 24), 0.1);
    p.face([rect(-0.08, 0.82, 0.42, 0.06)], 0.06); p.face([rect(-0.08, 0.69, 0.28, 0.04)], 0.06, { tone: 0.7 });
    const tile = (x: number, y: number, w: number, h: number, z: number, tone: (a: number, b: number) => number) => { const q = cut(x, y, w, h, 0.05); p.face([q], z, { tone: (a, b) => tone((a - x) / w, (b - y) / h) }); p.outline(q, z); };
    tile(-0.44, -0.06, 0.42, 0.6, 0.18, (a, b) => 0.2 + 0.8 * b * a); tile(0.02, 0.14, 0.42, 0.4, 0.28, (a, b) => (Math.hypot(a - 0.5, b - 0.5) < 0.36 ? 1 : 0.3));
    tile(-0.44, -0.9, 0.42, 0.8, 0.28, (a, b) => (Math.floor((a * 0.42 + b * 0.8) / 0.11) % 2 ? 1 : 0.22)); tile(0.02, -0.5, 0.42, 0.6, 0.18, (a, b) => (inside([star(0.5, 0.5, 0.42)], a, b) ? 1 : 0.28)); tile(0.02, -0.9, 0.42, 0.36, 0.24, (a) => 1 - a * 0.8);
  } },
  // all ten thousand, seated round the middle like seeds in a sunflower
  crowd: { flat: true, half: [1.42, 0.8], turn: 0.05, tilt: [-0.98, 0], max: N, min: 0.001, draw: (p) => { for (let i = 0; i < N; i++) { const r = Math.sqrt((i + 0.5) / N) * 1.42, a = i * 2.399963; p.dot([Math.cos(a) * r, Math.sin(a) * r, 0], [0, 0, 1]); } } },
  pass: { half: [0.62, 1.1], draw: (p) => {
    const card = cut(-0.55, -1.06, 1.1, 1.46, 0.12), slot = cut(-0.14, 0.22, 0.28, 0.07, 0.03);
    p.solid(card, -0.03, 0.03, { holes: [slot, rect(-0.42, -0.94, 0.84, 1.02)] }); p.outline(slot, 0.03);
    p.faceted(0, -0.32, 0.06, 0.36, 0.1, 1, { blue: true });
    p.face([rect(-0.36, -0.8, 0.72, 0.07)], 0.05); p.face([rect(-0.36, -0.9, 0.46, 0.04)], 0.05, { tone: 0.7 });
    for (const k of [-1, 1]) { const o: V3 = [k * 0.02, 0.27, 0.05], u: V3 = [0.13 * k, 0, 0], v: V3 = [k * 0.36, 0.83, -0.2]; p.quad(k > 0 ? o : [o[0] + u[0], o[1], o[2]], k > 0 ? u : [-u[0], 0, 0], v, { tone: 0.8 }); p.line([o, [o[0] + v[0], o[1] + v[1], o[2] + v[2]]]); p.line([[o[0] + u[0], o[1], o[2]], [o[0] + u[0] + v[0], o[1] + v[1], o[2] + v[2]]]); }
  } },
  slide: { half: [1.08, 1], draw: (p) => {
    const board = cut(-1.05, -0.34, 2.1, 1.3, 0.08);
    p.outline(board, 0); p.outline(board, -0.07);
    p.face([rect(-0.9, 0.72, 0.9, 0.09)], 0.03);
    // a chart with nothing to prove: a circle with one quarter pulled out
    p.face([circle(-0.5, 0.2, 0.38, 48)], 0.08, { tone: (x, y) => (x > -0.5 && y > 0.2 ? 0 : 0.35 + 0.65 * Math.min(Math.max(0.5 + (y - 0.2 - x - 0.5) * 0.8, 0), 1)) }); p.outline(circle(-0.5, 0.2, 0.38, 48), 0.08);
    p.face([circle(-0.43, 0.27, 0.38, 48)], 0.2, { blue: true, tone: (x, y) => (x > -0.43 && y > 0.27 ? 1 : 0) });
    [0.5, 0.78, 0.34, 0.95].forEach((h, i) => { const q = rect(0.22 + i * 0.18, -0.18, 0.11, h * 0.8); p.face([q], 0.12, { tone: (_, y) => 0.3 + 0.7 * ((y + 0.18) / 0.8) }); p.outline(q, 0.12); });
    p.solid(rect(-0.03, -0.72, 0.06, 0.38), -0.06, -0.02);
    p.line([[0, -0.7, -0.04], [-0.5, -1, 0.2]]); p.line([[0, -0.7, -0.04], [0.5, -1, 0.2]]); p.line([[0, -0.7, -0.04], [0, -1, -0.5]]);
  } },
  mail: { half: [1.04, 1], draw: (p) => {
    const l = -1, r = 1, t = 0.36, b = -0.96, c: V3 = [0, -0.36, 0.2];
    p.facet([l, t, 0.02], [l, b, 0.02], c, { tone: 0.9 }); p.facet([r, b, 0.02], [r, t, 0.02], c, { tone: 0.9 }); p.facet([l, b, 0.02], [r, b, 0.02], c);
    p.line([[l, t, 0.02], c, [r, t, 0.02]]); p.line([[l, b, 0.02], c, [r, b, 0.02]]); p.line([[l, t, 0], [l, b, 0], [r, b, 0], [r, t, 0]], false);
    p.line([[l, t, 0], [0, 0.98, -0.26], [r, t, 0]]);
    const letter: Pt[] = [[-0.76, 0.84], [-0.76, 0.15], [0, -0.33], [0.76, 0.15], [0.76, 0.84]];
    p.outline(letter, 0); p.face([letter], 0, { tone: 0.2 }); p.faceted(0.5, 0.6, 0.06, 0.17, 0.05, 1, { blue: true });
    p.face([rect(-0.6, 0.62, 0.8, 0.08)], 0.06); p.face([rect(-0.6, 0.46, 0.62, 0.05)], 0.06); p.face([rect(-0.6, 0.33, 0.7, 0.05)], 0.06);
  } },
  badge: { half: [1.02, 1.02], turn: 0.5, tilt: [0.06, 0], draw: (p) => {
    const edge: Pt[] = Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * TAU, r = i % 4 < 2 ? 1 : 0.93; return [Math.cos(a) * r, Math.sin(a) * r]; }), ring = circle(0, 0, 0.8, 64), core = circle(0, 0, 0.54, 48);
    const small = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU + TAU / 16; return [Math.cos(a) * 0.67, Math.sin(a) * 0.67] as Pt; });
    p.solid(edge, -0.1, 0.1, { back: true, holes: [ring] });
    for (const f of [1, -1] as const) {
      p.side = f; p.outline(ring, 0.05 * f); p.outline(core, 0.05 * f); p.side = 0;
      p.face([core, star(0, 0, 0.5)], 0.05 * f, { tone: 0.4 }, f);
      p.faceted(0, 0, 0.06 * f, 0.48, 0.16, f, { blue: true });
      small.forEach(([x, y]) => p.faceted(x, y, 0.05 * f, 0.1, 0.05, f, { blue: true }));
    }
  } },
  site: { half: [1.08, 0.86], draw: (p) => {
    const phone = cut(0.5, -0.84, 0.56, 1.06, 0.07);
    browser(p, 2.1, 1.5, false, cut(0.44, -0.9, 0.68, 1.18, 0.08));
    p.outline(phone, 0.42); p.outline(phone, 0.36); p.face([phone], 0.42, { tone: 0.16 });
    p.face([rect(0.58, 0, 0.4, 0.12)], 0.48, { tone: 1 }); p.face([rect(0.58, -0.12, 0.28, 0.04)], 0.46); p.face([rect(0.58, -0.22, 0.34, 0.04)], 0.46);
    p.face([star(0.78, -0.5, 0.2)], 0.52, { blue: true }); p.outline(star(0.78, -0.5, 0.2), 0.52);
  } },
  // three sheets: how it looks, how it is laid out, what it runs on
  layers: { flat: true, half: [0.96, 1.12], tilt: [-0.96, 0.785], draw: (p) => {
    const w = 0.66, sheet = rect(-w, -w, 2 * w, 2 * w), z = [0.76, 0, -0.76];
    z.forEach((h) => { p.outline(sheet, h); p.face([sheet], h, { tone: 0.13 }); });
    p.face([star(0, 0, 0.6, 1, 0.16)], z[0] + 0.02, { blue: true }); p.outline(star(0, 0, 0.6, 1, 0.16), z[0] + 0.02);
    [rect(-0.58, 0.3, 1.16, 0.26), rect(-0.58, -0.56, 0.5, 0.72), rect(0.06, -0.12, 0.52, 0.28), rect(0.06, -0.56, 0.52, 0.32)].forEach((q) => { p.face([q], z[1] + 0.02, { tone: 0.85 }); p.outline(q, z[1] + 0.02); });
    for (const k of [-1, 1]) p.face([[[k * 0.2, 0.32], [k * 0.52, 0], [k * 0.2, -0.32], [k * 0.36, -0.32], [k * 0.68, 0], [k * 0.36, 0.32]]], z[2] + 0.02);
    p.face([[[-0.14, -0.38], [0.02, -0.38], [0.14, 0.38], [-0.02, 0.38]]], z[2] + 0.02);
  } },
  // a ball cut once at 45 degrees: one half drawn, the other built
  meet: { half: [1.04, 1.04], turn: 0.3, tilt: [0.16, 0], draw: (p) => {
    const g = 0.05, q = Math.SQRT1_2, r = 0.92, side = (x: number, y: number) => (x - y) * q;
    p.ball([-g, g, 0], r, (n) => side(n[0], n[1]) < 0);
    const c = 0.184, m = 6, on = (i: number, j: number, k: number) => Math.hypot(i, j, k) * c < r - 0.03 && side(i, j) * c > 0.02;
    for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) for (let k = -m; k <= m; k++) if (on(i, j, k)) for (const [a, b, d] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (!on(i + a, j + b, k + d)) {
      const n: V3 = [a, b, d], u: V3 = a ? [0, a, 0] : b ? [0, 0, b] : [d, 0, 0], v = cross(n, u), e = c * 0.94, o: V3 = [i * c + g + (n[0] * c - (u[0] + v[0]) * e) / 2, j * c - g + (n[1] * c - (u[1] + v[1]) * e) / 2, k * c + (n[2] * c - (u[2] + v[2]) * e) / 2];
      p.quad(o, [u[0] * e, u[1] * e, u[2] * e], [v[0] * e, v[1] * e, v[2] * e]);
    }
  } },
  arrows: { half: [0.72, 1.03], draw: (p) => [1.02, 0.34, -0.34].forEach((y, i) => {
    const at = ([a, b]: number[]): Pt => [a * 0.83, (b + 0.215) * 0.83];
    p.solid([[-0.75, y - 0.75], [0, y], [0.18, y - 0.18], [-0.75, y - 1.11]].map(at), -0.12, 0.12, { blue: i === 0 });
    p.solid([[0.22, y - 0.22], [0.75, y - 0.75], [0.75, y - 1.11], [0.04, y - 0.4]].map(at), -0.12, 0.12, { blue: i === 0 });
  }) },
  orbit: { half: [1.06, 0.9], turn: 0.3, tilt: [-0.35, 0.2], draw: (p) => {
    p.ball([0, 0, 0], 0.36, undefined, { blue: true });
    [[0.62, 0.5, 0.4], [0.84, -0.6, 2.2], [1.04, 0.12, 4.4]].forEach(([r, lean, at], i) => {
      const c = Math.cos(lean), s = Math.sin(lean), f = (a: number, k = r): V3 => [Math.cos(a) * k, Math.sin(a) * k * s, Math.sin(a) * k * c];
      p.line(Array.from({ length: 72 }, (_, j) => f((j / 72) * TAU)), true);
      for (const d of [-0.03, 0.03]) { const n = Math.round((TAU * r) / 0.035); for (let j = 0; j < n; j++) { const w = f((j / n) * TAU, r + d); p.dot(w, [0, 0, 1], 0.8); p.dot(w, [0, 0, -1], 0.8); } }
      p.ball(f(at), 0.1 + i * 0.03);
    });
  } },
  blocks: { half: [0.92, 1.02], turn: 0.26, tilt: [0.62, 0], draw: (p) => {
    const e = 0.62, box = (x: number, y: number, z: number, blue = false) => {
      const o: V3 = [x, y, z], X: V3 = [e, 0, 0], Y: V3 = [0, e, 0], Z: V3 = [0, 0, e], at = (a: number, b: number, c: number): V3 => [x + a * e, y + b * e, z + c * e];
      p.quad(at(0, 0, 1), X, Y, { blue }); p.quad(at(1, 0, 0), [-e, 0, 0], Y, { blue }); p.quad(at(1, 0, 1), [0, 0, -e], Y, { blue }); p.quad(o, Z, Y, { blue }); p.quad(at(0, 1, 1), X, [0, 0, -e], { blue }); p.quad(o, X, Z, { blue });
      for (const c of [0, 1]) p.line([at(0, c, 0), at(1, c, 0), at(1, c, 1), at(0, c, 1)], true);
      for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 1]]) p.line([at(a, 0, c), at(a, 1, c)]);
    };
    const k = 0.04; box(-e - k, -0.66, -e - k); box(k, -0.66, -e - k); box(-e - k, -0.66, k); box(-e - k, -0.66 + e + 2 * k, -e - k, true);
  } },
};

/** order along a curve that fills the plane, so neighbours travel together */
function hilbert(x: number, y: number) {
  let d = 0;
  for (let s = 512; s > 0; s >>= 1) { const rx = (x & s) > 0 ? 1 : 0, ry = (y & s) > 0 ? 1 : 0; d += s * s * ((3 * rx) ^ ry); if (!ry) { if (rx) { x = 1023 - x; y = 1023 - y; } [x, y] = [y, x]; } }
  return d;
}

/** most marks travel and draw; the rest are the grid, and it keeps still */
const GRID = 2800, MOVE = N - GRID;
const along = (n: number, at: (i: number) => Pt) => Array.from({ length: n }, (_, i) => { const [x, y] = at(i); return [i, hilbert(Math.min(Math.max(Math.round((x + 2.4) * 213), 0), 1023), Math.min(Math.max(Math.round((y + 2.4) * 213), 0), 1023))] as const; }).sort((a, b) => a[1] - b[1]).map((a) => a[0]);
/** places on a grid of n, in the order of the curve */
const spread = (n: number) => { const cols = Math.sqrt(n * 1.6); return along(n, (i) => [((i % cols) / cols - 0.5) * 4.8, (0.5 - i / n) * 3]); };

// ---- the four places: round pieces of real ground, v5's
const R = Math.PI / 180;
export const placeIds = ['island', 'needle', 'tower', 'bridge'] as const;
export type PlaceId = (typeof placeIds)[number];
const isPlace = (id: FormId): id is PlaceId => (placeIds as readonly string[]).includes(id);
/** file, compass direction one looks in, camera height in degrees, half its size */
const places: Record<PlaceId, [file: string, look: number, up: number, half: Pt]> = { island: ['oahu', 58, 43, [1.22, 0.92]], needle: ['seattle', 132, 25, [1.04, 0.95]], tower: ['tokyo', 264, 25, [1.04, 0.97]], bridge: ['california', 62, 30, [1.04, 0.78]] };
const files = new Map<PlaceId, ArrayBuffer>();
/** gets a place's marks; the page can go on without them */
export async function fetchPlace(id: PlaceId) {
  if (files.has(id)) return;
  const res = await fetch(`/v7/${places[id][0]}.bin`);
  if (!res.ok) throw new Error(`${id}: ${res.status}`);
  files.set(id, await res.arrayBuffer());
}
/** null while its file has not come */
function place(id: PlaceId): Form | null {
  const b = files.get(id);
  if (!b) return null;
  const v = new DataView(b), n = v.getUint32(0, true), m = v.getUint32(4, true), k = 1 / 16000, [, look, up, half] = places[id];
  const pos = new Float32Array(N * 4), nor = new Float32Array(N * 4), lines = new Float32Array(m * 9), at = (i: number) => 12 + i * 12, i16 = (o: number) => v.getInt16(o, true) * k;
  grid(pos, nor);
  // neighbours as we see them: turned to us, and leaning back
  const c = Math.cos(look * R), s = Math.sin(look * R), su = Math.sin(up * R), cu = Math.cos(up * R);
  const order = along(n, (i) => { const x = i16(at(i)), y = i16(at(i) + 2); return [x * c - y * s, (x * s + y * c) * su + i16(at(i) + 4) * cu]; });
  for (let j = 0; j < MOVE; j++) {
    const o = at(order[Math.floor((j * n) / MOVE)]), t = (GRID + j) * 4;
    pos.set([i16(o), i16(o + 2), i16(o + 4), v.getUint8(o + 6) / 200], t); nor.set([v.getInt8(o + 8) / 127, v.getInt8(o + 9) / 127, v.getInt8(o + 10) / 127, v.getUint8(o + 7)], t);
  }
  for (let i = 0; i < m; i++) { const o = 12 + n * 12 + i * 14; for (let j = 0; j < 6; j++) lines[i * 9 + j] = i16(o + j * 2); lines[i * 9 + 6] = v.getUint8(o + 12) / 200; lines[i * 9 + 8] = v.getUint8(o + 13) / 100; }
  return { pos, nor, lines, gap: v.getFloat32(8, true), half, turn: 0.1, tilt: [(up - 90) * R, 0], face: look * R, flat: true };
}
const rest = (pos: Float32Array, nor: Float32Array, k: number, i: number, of: number) => { pos.set([i, of, 0, 1], k * 4); nor.set([0, 0, 1, 2], k * 4); };
let still: number[] | null = null;
const grid = (pos: Float32Array, nor: Float32Array) => (still ??= spread(GRID)).forEach((i, k) => rest(pos, nor, k, i, GRID));

/** null when it is a place that has not been fetched yet */
export function build(id: FormId): Form | null {
  if (isPlace(id)) return place(id);
  const spec = specs[id], max = spec.max ?? MOVE;
  // as close together as the marks allow, but never closer than reads as separate marks
  let lo = spec.min ?? 0.023, hi = 0.09;
  const count = (s: number) => { const p = new Pen(s); spec.draw(p); return p; };
  let pen = count(lo);
  if (pen.marks.length / 8 > max) { for (let i = 0; i < 9; i++) { const s = (lo + hi) / 2, p = count(s); if (p.marks.length / 8 > max) lo = s; else { hi = s; pen = p; } } }
  const used = pen.marks.length / 8, pos = new Float32Array(N * 4), nor = new Float32Array(N * 4);
  const draw = (k: number, i: number) => { for (let c = 0; c < 4; c++) { pos[k * 4 + c] = pen.marks[i * 8 + c]; nor[k * 4 + c] = pen.marks[i * 8 + 4 + c]; } };
  if (used === N || !used) {
    // all of them together: grid and travellers take turns along the curve
    const order = used ? along(N, (i) => [pen.marks[i * 8], pen.marks[i * 8 + 1]]) : spread(N);
    let g = 0, m = 0;
    order.forEach((i, k) => { const slot = g < GRID && (m >= MOVE || g * N <= k * GRID) ? g++ : GRID + m++; if (used) draw(slot, i); else rest(pos, nor, slot, i, N); });
  } else {
    grid(pos, nor);
    // neighbours stay neighbours; when there are more marks than places, some share one
    const order = along(used, (i) => [pen.marks[i * 8], pen.marks[i * 8 + 1]]);
    for (let k = 0; k < MOVE; k++) draw(GRID + k, order[Math.floor((k * used) / MOVE)]);
  }
  const n = pen.segs.length / 7, lines = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) { lines.set(pen.segs.slice(i * 7, i * 7 + 6), i * 9); lines[i * 9 + 6] = i / n; lines[i * 9 + 7] = pen.segs[i * 7 + 6]; lines[i * 9 + 8] = 1.25; }
  return { pos, nor, lines, gap: id === 'crowd' ? 0.0245 : pen.s, half: spec.half, turn: spec.turn ?? 0, tilt: spec.tilt ?? [0, 0], face: 0, flat: !!spec.flat };
}
