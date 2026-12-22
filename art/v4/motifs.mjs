/**
 * Every figure in the /v4 print, drawn from code as flat ink shapes.
 * Eight inks, as CSS variables, so one drawing works in every colorway:
 *   --g ground  --a dark leaf  --b light leaf  --c petal  --d petal shade
 *   --e accent  --f light      --h deep line
 * Each motif is centred on 0,0 and roughly 200 units across.
 */
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const r = (a, b) => a + (b - a) * rnd();
const n = (v) => +v.toFixed(1);
const ink = (k) => `var(--${k})`;
const P = (d, k, x = '') => `<path d="${d}" fill="${ink(k)}"${x}/>`;
const C = (x, y, rr, k) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(rr)}" fill="${ink(k)}"/>`;
const S = (d, k, w) => `<path d="${d}" fill="none" stroke="${ink(k)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const G = (s, deg = 0, x = 0, y = 0, k = 1) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(deg)}) scale(${k})">${s}</g>`;
const pol = (a, d) => [Math.cos(((a - 90) * Math.PI) / 180) * d, Math.sin(((a - 90) * Math.PI) / 180) * d];

/** a brush stroke that swells in the middle and tapers at both ends */
function brush(x0, y0, x1, y1, w, bend = 0) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  const mx = (x0 + x1) / 2 + nx * bend, my = (y0 + y1) / 2 + ny * bend;
  return `M${n(x0)} ${n(y0)}Q${n(mx + nx * w)} ${n(my + ny * w)} ${n(x1)} ${n(y1)}Q${n(mx - nx * w)} ${n(my - ny * w)} ${n(x0)} ${n(y0)}Z`;
}

/** petal pointing up from 0,0. tip: 'round' | 'notch' | 'point' */
function petal(L, W, tip = 'round', skew = 0) {
  const w = W / 2, s = skew;
  if (tip === 'point') return `M0 0C${n(-w * 1.15)} ${n(-L * 0.3)} ${n(-w * 1.1)} ${n(-L * 0.68)} ${n(s)} ${n(-L)}C${n(w * 1.1)} ${n(-L * 0.68)} ${n(w * 1.15)} ${n(-L * 0.3)} 0 0Z`;
  if (tip === 'notch') return `M0 0C${n(-w * 0.7)} ${n(-L * 0.22)} ${n(-w * 1.35)} ${n(-L * 0.62)} ${n(-w * 0.72)} ${n(-L * 0.93)}C${n(-w * 0.52)} ${n(-L * 1.03)} ${n(-w * 0.2)} ${n(-L * 1.0)} ${n(s)} ${n(-L * 0.86)}C${n(w * 0.22)} ${n(-L * 1.0)} ${n(w * 0.54)} ${n(-L * 1.02)} ${n(w * 0.74)} ${n(-L * 0.92)}C${n(w * 1.35)} ${n(-L * 0.6)} ${n(w * 0.7)} ${n(-L * 0.22)} 0 0Z`;
  return `M0 0C${n(-w * 0.55)} ${n(-L * 0.2)} ${n(-w * 1.5)} ${n(-L * 0.62)} ${n(-w * 0.86 + s)} ${n(-L * 0.9)}C${n(-w * 0.42 + s)} ${n(-L * 1.06)} ${n(w * 0.52 + s)} ${n(-L * 1.05)} ${n(w * 0.92 + s)} ${n(-L * 0.86)}C${n(w * 1.45)} ${n(-L * 0.58)} ${n(w * 0.55)} ${n(-L * 0.2)} 0 0Z`;
}

/** leaf pointing up, one half in shade, veins cut back to the ground colour */
export function leaf(L = 100, W = 46, { main = 'a', half = 'b', vein = 'g', serrate = 0 } = {}) {
  const w = W / 2;
  let left = `M0 0C${n(-w * 1.25)} ${n(-L * 0.22)} ${n(-w * 1.1)} ${n(-L * 0.66)} 0 ${-L}`;
  let right = `M0 0C${n(w * 1.25)} ${n(-L * 0.22)} ${n(w * 1.1)} ${n(-L * 0.66)} 0 ${-L}`;
  if (serrate) {
    const edge = (sg) => { let d = 'M0 0'; const k = serrate; for (let i = 1; i <= k; i++) { const t = i / k, wv = Math.sin(Math.PI * Math.pow(t, 0.72)) * w; d += `L${n(sg * (wv + 5))} ${n(-L * (t - 0.4 / k))}L${n(sg * wv * 0.97)} ${n(-L * t)}`; } return d + `L0 ${-L}`; };
    left = edge(-1); right = edge(1);
  }
  let s = P(left + 'Z', main) + P(right + 'Z', half) + P(brush(0, 6, 0, -L * 0.96, W * 0.055), vein);
  for (let i = 1; i <= 5; i++) { const y = -L * (0.1 + i * 0.135), q = Math.sin(Math.PI * (0.14 + i * 0.13)) * w * 0.76; s += P(brush(0, y, -q, y - L * 0.13, 1.5, 3), vein) + P(brush(0, y, q, y - L * 0.13, 1.5, -3), vein); }
  return s;
}

const ring = (count, off, f) => Array.from({ length: count }, (_, i) => G(f(i), off + (360 / count) * i)).join('');
const veins = (L, W, k, m = 5, a = 0.12, b = 0.66, w = 1.6) => Array.from({ length: m }, (_, i) => { const t = (i / (m - 1)) * 2 - 1; const len = b * (1 - Math.abs(t) * 0.18) * (0.94 + rnd() * 0.12); return P(brush(t * W * 0.05, -L * a, t * W * 0.36, -L * len, w, t * -4), k); }).join('');

/* ---------- the four places ---------- */

/** ʻilima, the flower of Oʻahu: five broad pinwheel petals, thin as paper */
export function ilima() {
  seed = 11;
  const p = petal(96, 92, 'round', 10);
  const one = P(p, 'c', ` stroke="${ink('d')}" stroke-width="3"`) + P(`M0 0C-16 -20 -30 -44 -22 -58C-14 -46 -10 -56 -4 -64C0 -52 8 -60 14 -62C16 -48 24 -48 26 -50C26 -34 12 -14 0 0Z`, 'd') + veins(96, 92, 'c', 4, 0.2, 0.52, 1.4) + P(brush(-24, -74, 22, -86, 3, 5), 'f');
  let s = ring(5, 8, () => one);
  s += P(`M0 0L-40 -64`, 'c'); // keeps the first petal tucked under the last
  s += C(0, 0, 15, 'e');
  for (let i = 0; i < 16; i++) { const [x, y] = pol(i * 22.5 + r(-6, 6), r(13, 22)); s += S(`M0 0L${n(x)} ${n(y)}`, 'e', 2.2) + C(x, y, 3.6, i % 3 ? 'f' : 'e'); }
  return s + C(0, 0, 6, 'h');
}

/** dahlia, the flower of Seattle: rings of quilled petals */
export function dahlia() {
  seed = 23;
  const rings = [[17, 100, 34, 0], [15, 83, 31, 11], [13, 66, 27, 4], [10, 49, 24, 15], [8, 33, 19, 3], [5, 19, 14, 20]];
  return rings.map(([c, L, W, o], k) => ring(c, o, () => P(petal(L, W, 'point'), 'c', ` stroke="${ink('h')}" stroke-width="1.6"`) + P(`M0 0C${n(W * 0.55)} ${n(-L * 0.3)} ${n(W * 0.55)} ${n(-L * 0.68)} 0 ${n(-L)}C${n(W * 0.12)} ${n(-L * 0.6)} ${n(W * 0.1)} ${n(-L * 0.4)} 0 0Z`, 'd') + (k < 4 ? P(brush(-W * 0.2, -L * 0.52, -W * 0.08, -L * 0.88, 1.7), 'f') : ''))).join('') + C(0, 0, 5, 'e');
}

function cherryBloom(k = 1) {
  const one = P(petal(88, 74, 'notch'), 'c', ` stroke="${ink('d')}" stroke-width="2.4"`) + P(`M0 0C-14 -16 -18 -30 -12 -46C-6 -34 6 -34 12 -46C18 -30 14 -16 0 0Z`, 'd') + P(brush(-20, -58, -14, -78, 2.6), 'f') + P(brush(18, -56, 14, -76, 2), 'f');
  let s = ring(5, 0, () => one);
  for (let i = 0; i < 15; i++) { const a = i * 24 + r(-5, 5), d = r(26, 42), [x, y] = pol(a, d); s += S(`M0 0L${n(x)} ${n(y)}`, 'h', 1.6) + C(x, y, 3.4, 'e'); }
  return G(s + C(0, 0, 6, 'h'), 0, 0, 0, k);
}
/** Somei-Yoshino, the flower of Tokyo: a spray that blooms before its leaves */
export function cherry() {
  seed = 31;
  const bud = P('M0 0C-14 -6 -15 -26 0 -34C15 -26 14 -6 0 0Z', 'c') + P('M0 0C-5 -8 -4 -20 0 -34C-12 -26 -14 -8 0 0Z', 'd') + P('M-8 -2C-4 -12 4 -12 8 -2C4 5 -4 5 -8 -2Z', 'h');
  return S('M-6 104C-10 70 -40 40 -34 6M-6 104C0 66 44 52 54 24M-6 104C-24 84 -66 74 -84 50M-6 104C22 90 62 92 84 76', 'a', 5) + P(brush(-30, 118, 22, 94, 9, 4), 'h')
    + G(bud, -48, -84, 50) + G(bud, 60, 84, 76, 1.1) + G(cherryBloom(0.74), 14, 50, 6) + G(cherryBloom(0.86), -20, -36, -28);
}

/** camellia, the flower of Sacramento: heavy cupped petals round a gold boss */
export function camellia() {
  seed = 47;
  const layer = (c, o, L, W) => ring(c, o, (i) => P(petal(L, W, 'round', i % 2 ? 5 : -4), 'c', ` stroke="${ink('h')}" stroke-width="1.8"`) + P(`M0 0C${n(-W * 0.3)} ${n(-L * 0.24)} ${n(-W * 0.5)} ${n(-L * 0.56)} ${n(-W * 0.3)} ${n(-L * 0.78)}C${n(-W * 0.14)} ${n(-L * 0.56)} ${n(W * 0.2)} ${n(-L * 0.6)} ${n(W * 0.36)} ${n(-L * 0.7)}C${n(W * 0.42)} ${n(-L * 0.4)} ${n(W * 0.2)} ${n(-L * 0.18)} 0 0Z`, 'd') + P(brush(-W * 0.26, -L * 0.93, W * 0.24, -L * 0.95, 2.6, 4), 'f'));
  let s = layer(6, 0, 100, 96) + layer(5, 30, 76, 78) + layer(3, 8, 50, 58);
  for (let i = 0; i < 30; i++) { const [x, y] = pol(i * 12 + r(-4, 4), r(18, 31)); s += S(`M0 0L${n(x)} ${n(y)}`, 'f', 2) + C(x, y, 3.7, 'e'); }
  return s + C(0, 0, 12, 'e') + C(0, 0, 5, 'd');
}

/* ---------- the four associations ---------- */

export function poppy() {
  seed = 53;
  const back = P('M0 30C-60 22 -92 -20 -84 -66C-56 -82 -20 -72 0 -44C20 -72 58 -82 84 -64C92 -18 60 22 0 30Z', 'd');
  const front = P('M0 38C-44 36 -76 4 -72 -36C-44 -44 -14 -30 0 -2C14 -30 46 -44 74 -34C78 6 44 36 0 38Z', 'c', ` stroke="${ink('d')}" stroke-width="2.4"`);
  let v = ''; for (const [x, y, b] of [[-52, -22, 8], [-36, -24, 6], [-20, -14, 4], [54, -20, -8], [38, -22, -6], [22, -12, -4]]) v += P(brush(x * 0.12, 30, x, y, 2, b), 'd');
  const fern = (sg) => { let q = S(`M0 0C${sg * 14} 24 ${sg * 40} 34 ${sg * 72} 26`, 'b', 3.4); for (const [x, y, dx, dy] of [[18, 18, 6, -26], [34, 27, 10, -26], [50, 29, 16, -20], [26, 25, 0, 24], [44, 30, 12, 20]]) q += S(`M${sg * x} ${y}l${sg * dx} ${dy}m0 0l${sg * -7} ${dy * 0.3}m${sg * 7} ${-dy * 0.3}l${sg * 8} ${dy * 0.16}`, 'b', 3); return q; };
  return S('M0 34C4 62 -4 84 2 116', 'a', 5) + G(fern(1), 0, 0, 72) + G(fern(-1), 0, 0, 82) + back + P(brush(-60, -66, -22, -60, 3, -4), 'f') + front + v + P('M-15 34C-18 44 18 44 15 34C8 40 -8 40 -15 34Z', 'e');
}

export function orange() {
  seed = 61;
  let s = G(leaf(84, 40), 62, 6, -58) + G(leaf(70, 34), -64, -4, -58) + C(0, 12, 72, 'c') + P('M-72 12A72 72 0 0 0 58 54A84 84 0 0 1 -72 12Z', 'd');
  for (let i = 0; i < 34; i++) { const [x, y] = pol(r(0, 360), Math.sqrt(rnd()) * 62); s += C(x, y + 12, r(1.2, 2.2), 'd'); }
  s += P(brush(-44, -24, -8, -48, 5, -6), 'f') + P('M-9 -58l9 -8 9 8 -5 9h-8Z', 'a');
  const bloom = ring(5, 0, () => P(petal(38, 22, 'point'), 'f', ` stroke="${ink('d')}" stroke-width="1.6"`)) + ring(10, 9, () => S('M0 0V-13', 'e', 2.4)) + C(0, 0, 5, 'b');
  return s + G(bloom, 12, 46, -44);
}

export function peach() {
  seed = 67;
  return G(leaf(92, 32), 76, 8, -54) + G(leaf(78, 28), -44, -2, -56) + P('M0 -56C-52 -80 -90 -34 -78 16C-68 60 -30 82 4 90C38 80 72 56 80 12C88 -36 50 -78 0 -56Z', 'c')
    + P('M4 90C38 80 72 56 80 12C86 -24 66 -56 34 -62C58 -30 54 40 4 90Z', 'd') + S('M0 -56C-14 -20 -14 34 -2 66', 'h', 3) + P(brush(-58, -14, -34, -46, 6, -7), 'f') + S('M0 -56C0 -68 4 -76 12 -82', 'h', 5)
    + [[-52, 22], [-40, 40], [-60, 6], [-30, 56], [-44, 4]].map(([x, y]) => C(x, y, 2.4, 'd')).join('');
}

export function sagebrush() {
  seed = 71;
  const lf = P('M0 0C-6 -14 -10 -24 -11 -40L-5 -36L0 -44L5 -36L11 -40C10 -24 6 -14 0 0Z', 'b') + P('M0 0C5 -14 9 -24 11 -40L5 -36L0 -44C1 -24 1 -12 0 0Z', 'a');
  const stem = (x1, y1, bend, c) => { let s = S(`M0 108Q${bend} ${n((108 + y1) / 2)} ${x1} ${y1}`, 'h', 4); for (let i = 0; i < c; i++) { const t = 0.16 + (i / c) * 0.62, u = 1 - t, x = 2 * u * t * bend + t * t * x1, y = u * u * 108 + 2 * u * t * ((108 + y1) / 2) + t * t * y1; s += G(lf, (i % 2 ? 1 : -1) * r(40, 66) + x1 * 0.2, x, y, n(r(0.72, 0.98))); }
    for (let i = 0; i < 9; i++) { const t = 0.74 + i * 0.03, u = 1 - t, x = 2 * u * t * bend + t * t * x1, y = u * u * 108 + 2 * u * t * ((108 + y1) / 2) + t * t * y1; s += C(x + (i % 2 ? 6 : -6), y, 5.4 - i * 0.24, i % 3 ? 'c' : 'e'); } return s; };
  return stem(-62, -58, -16, 7) + stem(66, -46, 14, 7) + stem(2, -104, -8, 10);
}

/* ---------- the work ---------- */

const star4 = (q) => `M0 ${-q}Q${n(q * 0.13)} ${n(-q * 0.13)} ${q} 0Q${n(q * 0.13)} ${n(q * 0.13)} 0 ${q}Q${n(-q * 0.13)} ${n(q * 0.13)} ${-q} 0Q${n(-q * 0.13)} ${n(-q * 0.13)} 0 ${-q}Z`;
export const spark = (q = 20, k = 'f') => P(star4(q), k);

/** Asterism: the four-point star family, filled for members, outlined for open seats */
export function asterism() {
  const pts = [[-84, 40, 24, 1], [-46, -34, 34, 1], [2, 18, 20, 0], [34, -70, 26, 0], [58, 8, 42, 1], [96, 72, 20, 1], [-10, 84, 26, 0]];
  const link = [[0, 1], [1, 2], [2, 4], [1, 3], [3, 4], [4, 5], [2, 6], [0, 6]];
  return link.map(([i, j]) => S(`M${pts[i][0]} ${pts[i][1]}L${pts[j][0]} ${pts[j][1]}`, 'e', 2.4)).join('') + pts.map(([x, y, q, solid]) => G(solid ? P(star4(q), 'f') : P(star4(q), 'g', ` stroke="${ink('f')}" stroke-width="3"`), 0, x, y)).join('');
}

/** Wavelet: a ripple crossing a field of points */
export function wavelet() {
  let s = C(0, 0, 9, 'f');
  for (let k = 1; k <= 7; k++) { const R = 8 + k * 13.4, c = Math.round(k * 7.4), q = 1.7 + 3.7 * Math.pow(Math.cos((k - 3.4) * 0.78), 2) * (1 - k * 0.055); for (let i = 0; i < c; i++) { const [x, y] = pol((360 / c) * i + k * 9, R); s += C(x, y, q, k === 3 || k === 4 ? 'e' : 'f'); } }
  return s;
}

/** Kikaru: an artist's phone, a pencil, and three writing systems */
export function kikaru() {
  const tiles = [['c', 0], ['b', 1], ['e', 2], ['d', 3], ['f', 4], ['c', 5]];
  let t = ''; tiles.forEach(([k, i]) => { const x = -37 + (i % 2) * 39, y = -52 + Math.floor(i / 2) * 39; t += `<rect x="${x}" y="${y}" width="35" height="35" fill="${ink(k)}"/>`; });
  t += G(P(star4(13), 'f'), 0, -19.5, -34.5) + C(19.5, -34, 9, 'f') + P('M-34 0l12 -14 9 10 6 -6 5 10v0h-32z', 'h') + S('M8 8q6 -20 12 -8t11 -8', 'f', 3.4) + C(-19.5, 43.5, 10, 'd') + P('M6 57l13 -24 12 24z', 'f');
  const phone = `<rect x="-52" y="-96" width="104" height="192" rx="15" fill="${ink('h')}"/><rect x="-44" y="-86" width="88" height="172" rx="8" fill="${ink('f')}"/>` + `<rect x="-37" y="-76" width="44" height="9" fill="${ink('h')}"/><rect x="16" y="-78" width="21" height="13" rx="6.5" fill="${ink('d')}"/>` + t + `<rect x="-37" y="70" width="74" height="7" fill="${ink('b')}"/>`;
  const pencil = P('M-9 -84H9V52H-9Z', 'e') + P('M-3 -84H3V52H-3Z', 'f') + P('M-9 52L0 78L9 52Z', 'f') + P('M-3.4 68L0 78L3.4 68Z', 'h') + P('M-9 -98q9 -7 18 0v14h-18z', 'd') + P('M-9 -86H9V-78H-9Z', 'h');
  return G(phone, -11, -18, 0) + G(pencil, 24, 66, 6);
}

/** Platinum Safety: a chauffeur's long sedan and the member shield above it */
export function sedan() {
  const wheel = (x) => C(x, 44, 21, 'h') + C(x, 44, 14.5, 'f') + C(x, 44, 8, 'h') + C(x, 44, 3.6, 'e');
  const body = 'M-128 30C-134 14 -130 2 -118 -4C-96 -10 -76 -12 -62 -14C-46 -34 -30 -44 -6 -46C26 -48 44 -42 60 -18L64 -13C92 -12 116 -8 126 2C134 12 132 26 128 36L112 40H-114Z';
  return P(body, 'c') + P('M-128 30C-131 22 -131 16 -129 11C-60 6 60 6 130 12C132 22 131 30 128 36L112 40H-114Z', 'd')
    + P('M-52 -14C-40 -30 -26 -37 -8 -38V-13Z', 'f') + P('M-2 -38.500C24 -40 38 -35 52 -13H-2Z', 'f') + P(brush(-30, -16, -16, -34, 2), 'b') + P(brush(14, -15, 26, -35, 2.4), 'b')
    + S('M-126 9C-60 3 60 3 128 10', 'f', 3.4) + S('M-5 -12V34M56 -10V34', 'h', 1.8) + S('M4 -4h12M64 -3h10', 'f', 3) + C(-122, 16, 7, 'e') + P('M124 12h8v12h-8z', 'e') + P('M-134 28h22v7h-22zM112 30h24v7h-24z', 'f')
    + wheel(-80) + wheel(82);
}
/** the member shield, simplified to print size */
export function shield() {
  const star5 = (q) => { let d = ''; for (let i = 0; i < 10; i++) { const [x, y] = pol(i * 36, i % 2 ? q * 0.42 : q); d += (i ? 'L' : 'M') + n(x) + ' ' + n(y); } return d + 'Z'; };
  const wing = (sg) => [0, 1, 2, 3].map((i) => P(`M${sg * 40} ${-26 + i * 15}L${sg * (92 - i * 5)} ${-34 + i * 17}L${sg * (90 - i * 6)} ${-25 + i * 16}L${sg * 38} ${-17 + i * 14}Z`, 'f')).join('');
  return wing(1) + wing(-1) + P('M0 -72C-16 -58 -34 -54 -54 -54C-56 -4 -46 44 0 78C46 44 56 -4 54 -54C34 -54 16 -58 0 -72Z', 'f') + P('M0 -60C-14 -48 -28 -45 -44 -45C-46 -2 -36 38 0 66C36 38 46 -2 44 -45C28 -45 14 -48 0 -60Z', 'h') + P('M0 -52C-12 -42 -24 -39 -37 -39C-38 -2 -30 32 0 57Z', 'b') + P('M0 -52C12 -42 24 -39 37 -39C38 -2 30 32 0 57Z', 'a') + G(P(star5(23), 'f'), 0, 0, -8) + C(0, 30, 4, 'e');
}

/** the association desk: an event badge on its lanyard, and a gala ticket */
export function badge() {
  return S('M-34 -100C-26 -62 -14 -46 0 -36C14 -46 26 -62 34 -100', 'e', 9) + P('M-7 -40h14v16h-14z', 'h') + `<rect x="-42" y="-26" width="84" height="112" rx="7" fill="${ink('f')}"/><rect x="-42" y="-26" width="84" height="30" rx="7" fill="${ink('d')}"/><rect x="-42" y="-8" width="84" height="12" fill="${ink('d')}"/><rect x="-13" y="-19" width="26" height="6" rx="3" fill="${ink('f')}"/><rect x="-28" y="20" width="56" height="13" fill="${ink('h')}"/><rect x="-28" y="42" width="40" height="7" fill="${ink('a')}"/><rect x="-28" y="55" width="50" height="7" fill="${ink('a')}"/><rect x="-28" y="68" width="20" height="8" fill="${ink('e')}"/>`;
}
export function ticket() {
  return P('M-76 -34H76V-12A12 12 0 0 0 76 12V34H-76V12A12 12 0 0 0 -76 -12Z', 'e') + `<path d="M34 -30V30" stroke="${ink('h')}" stroke-width="3" stroke-dasharray="5 5"/>` + S('M-60 -23H22V23H-60Z', 'h', 2.4) + G(P(star4(15), 'h'), 0, -19, 0) + S('M-50 -10h10M-50 0h10M-50 10h10M2 -10h10M2 0h10M2 10h10M46 -16h16M46 0h16M46 16h16', 'h', 3.4);
}

export const motifs = { ilima, dahlia, cherry, camellia, poppy, orange, peach, sagebrush, asterism, wavelet, kikaru, sedan, shield, badge, ticket, spark: () => spark(60), leafA: () => G(leaf(180, 84), 0, 0, 90), leafB: () => G(leaf(180, 92, { serrate: 9 }), 0, 0, 90), leafC: () => G(leaf(190, 52, { main: 'b', half: 'a' }), 0, 0, 95) };

export const colorways = {
  honolulu: { g: '#d63f2c', a: '#0e4a4d', b: '#59b79b', c: '#ffb52b', d: '#f0801f', e: '#ffe06b', f: '#fff3dc', h: '#4a0f22' },
  seattle: { g: '#12403a', a: '#071f20', b: '#5fa08a', c: '#e5558f', d: '#a81f5e', e: '#f7b733', f: '#ffe9ea', h: '#3d0a2a' },
  tokyo: { g: '#24306e', a: '#101640', b: '#6f8ecb', c: '#ffc4d1', d: '#f0738f', e: '#ffd166', f: '#fff6f1', h: '#7a1838' },
  sacramento: { g: '#f2a51e', a: '#0f4a3a', b: '#4f9b58', c: '#e23a5f', d: '#a3173f', e: '#ffe47a', f: '#fff4df', h: '#4b0d2b' },

  // one cloth per project, for the case pages
  'platinum-safety': { g: '#c3cfda', a: '#1c3a70', b: '#5f8ac6', c: '#e4553b', d: '#b23322', e: '#f4bd3a', f: '#ffffff', h: '#14203c' },
  kikaru: { g: '#f6bfb6', a: '#17564c', b: '#58a988', c: '#f0593a', d: '#c33426', e: '#ffd24a', f: '#fff8ec', h: '#3a0f2c' },
  asterism: { g: '#42246b', a: '#1f0f3b', b: '#8a68cc', c: '#ff8d58', d: '#de5a36', e: '#ffd75e', f: '#fff4e2', h: '#1a0b2e' },
  wavelet: { g: '#0a7384', a: '#053f4b', b: '#53c3c0', c: '#ffb84d', d: '#ee8327', e: '#ffe28a', f: '#f2fffb', h: '#062c35' },
};
