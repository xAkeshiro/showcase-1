/**
 * Lays the motifs out as a seamless repeat, one per place, and renders the
 * tiles used by /v4.   node art/v4/print.mjs [outDir] [colorway]
 * Needs Playwright (any Chromium) and nothing else.
 */
import { createRequire } from 'module';
import { mkdirSync, writeFileSync } from 'fs';
import { motifs, colorways, leaf, spark } from './motifs.mjs';

export const T = 1200; // one repeat, in drawing units

const PLACE = { honolulu: 'ilima', seattle: 'dahlia', tokyo: 'cherry', sacramento: 'camellia' };
const FLOWERS = Object.values(PLACE);

function rng(s) { return () => (((s = (s * 48271) % 2147483647) - 1) / 2147483646); }
const wrap = (v) => ((v % T) + T) % T;
const near = (d) => (d > T / 2 ? d - T : d < -T / 2 ? d + T : d);

// [name, scale, clear radius, max tilt]
const placeCast = (place) => {
  const main = PLACE[place];
  const others = FLOWERS.filter((f) => f !== main);
  return [
    [main, 1.62, 168, 180], [main, 1.4, 146, 180], [main, 1.18, 122, 180], [main, 0.86, 92, 180],
    [others[0], 0.92, 100, 25], [others[1], 0.92, 100, 25], [others[2], 0.92, 100, 25],
    ['sedan', 1.02, 122, 9], ['sedan', 0.72, 88, 9],
    ['kikaru', 1.0, 106, 14], ['kikaru', 0.74, 80, 14],
    ['asterism', 1.05, 104, 30], ['asterism', 0.78, 78, 60],
    ['wavelet', 0.9, 98, 0], ['wavelet', 0.62, 68, 0],
    ['shield', 0.92, 84, 12], ['badge', 0.84, 84, 16], ['ticket', 0.82, 64, 28],
    ['poppy', 0.62, 70, 14], ['orange', 0.6, 60, 18], ['peach', 0.58, 58, 18], ['sagebrush', 0.66, 70, 16],
  ];
};
const many = (list) => list.flatMap(([n, ...m]) => Array.from({ length: n }, () => m));
/** each project's cloth repeats its own figure, with a flower from where it was made */
const PROJECT = {
  'platinum-safety': many([[2, 'shield', 1.75, 160, 6], [3, 'sedan', 1.28, 150, 7], [3, 'shield', 0.95, 88, 10], [2, 'dahlia', 0.95, 102, 40], [3, 'sedan', 0.8, 96, 9], [2, 'dahlia', 0.6, 68, 40]]),
  kikaru: many([[3, 'kikaru', 1.55, 158, 14], [4, 'kikaru', 0.95, 100, 18], [3, 'ilima', 1.0, 106, 180], [3, 'cherry', 0.8, 90, 30], [3, 'ilima', 0.62, 68, 180]]),
  asterism: many([[4, 'asterism', 1.7, 165, 180], [5, 'asterism', 1.0, 100, 180], [3, 'ilima', 0.95, 102, 180], [3, 'ilima', 0.6, 66, 180]]),
  wavelet: many([[2, 'wavelet', 1.95, 215, 0], [4, 'wavelet', 1.25, 138, 0], [5, 'wavelet', 0.72, 80, 0], [3, 'camellia', 0.85, 92, 180], [2, 'camellia', 0.58, 64, 180]]),
};

export function layout(place, seed = 5) {
  const R = rng(seed * 7919 + 13);
  const r = (a, b) => a + (b - a) * R();
  const want = PROJECT[place] || placeCast(place);
  const items = want.map(([m, k, rad, tilt], i) => ({ m, k: k * 1.07, rad: rad * 1.05, a: r(-tilt, tilt), x: (i * 0.618034 * T) % T, y: ((i + 0.5) / want.length) * T }));
  // keep like things apart, then settle everything as soft discs on a torus
  const kin = (a, b) => (a.m === b.m ? 330 : FLOWERS.includes(a.m) && FLOWERS.includes(b.m) ? 90 : 0);
  for (let step = 0; step < 2600; step++) {
    const heat = Math.max(0, 1 - step / 1500);
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const p = items[i], q = items[j];
      const dx = near(q.x - p.x), dy = near(q.y - p.y), d = Math.hypot(dx, dy) || 1;
      const min = p.rad + q.rad + 6 + kin(p, q) * (0.25 + 0.75 * heat);
      if (d < min) { const f = ((min - d) / d) * 0.12, mp = q.rad / (p.rad + q.rad); p.x -= dx * f * mp; p.y -= dy * f * mp; q.x += dx * f * (1 - mp); q.y += dy * f * (1 - mp); }
    }
    for (const p of items) { p.x = wrap(p.x + r(-14, 14) * heat); p.y = wrap(p.y + r(-14, 14) * heat); }
  }
  return { items, r };
}

// small fillers: a five-petal blossom and a sprig of berries
const bud = (q) => [0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="${-q * 0.56}" rx="${q * 0.36}" ry="${q * 0.5}" transform="rotate(${a})" fill="var(--f)"/>`).join('') + `<circle r="${q * 0.24}" fill="var(--e)"/>`;
const berries = (q) => `<path d="M0 ${q}Q${-q * 0.2} 0 ${-q * 0.5} ${-q * 0.5}M0 ${q}Q0 0 ${q * 0.08} ${-q * 0.8}M0 ${q}Q${q * 0.3} ${q * 0.2} ${q * 0.62} ${-q * 0.28}" fill="none" stroke="var(--b)" stroke-width="2.6" stroke-linecap="round"/><circle cx="${-q * 0.5}" cy="${-q * 0.55}" r="${q * 0.24}" fill="var(--c)"/><circle cx="${q * 0.08}" cy="${-q * 0.88}" r="${q * 0.26}" fill="var(--e)"/><circle cx="${q * 0.64}" cy="${-q * 0.34}" r="${q * 0.24}" fill="var(--c)"/>`;

export function tile(place, seed) {
  const { items, r } = layout(place, seed);
  const out = { back: [], front: [] };
  const put = (list, s, x, y, a, k, reach) => {
    for (const ox of [-T, 0, T]) for (const oy of [-T, 0, T]) {
      const X = x + ox, Y = y + oy;
      if (X > -reach && X < T + reach && Y > -reach && Y < T + reach) list.push(`<g transform="translate(${X.toFixed(1)} ${Y.toFixed(1)}) rotate(${a.toFixed(1)}) scale(${k})">${s}</g>`);
    }
  };
  const clear = (x, y, skip) => { let m = 1e9; for (const p of items) if (p !== skip) m = Math.min(m, Math.hypot(near(p.x - x), near(p.y - y)) - p.rad); return m; };

  // leaves grow from behind the flowers, toward whatever room there is
  const leaves = [];
  for (const p of items) {
    if (!FLOWERS.includes(p.m)) continue;
    const big = p.rad > 110;
    const opts = [];
    for (let a = 0; a < 360; a += 9) {
      const t = ((a - 90) * Math.PI) / 180, tip = p.rad + (big ? 88 : 58);
      opts.push([Math.min(clear(p.x + Math.cos(t) * tip, p.y + Math.sin(t) * tip, p), clear(p.x + Math.cos(t) * (p.rad + 26), p.y + Math.sin(t) * (p.rad + 26), p)), a]);
    }
    opts.sort((a, b) => b[0] - a[0]);
    const used = [];
    for (const [room, a] of opts) {
      if (used.length >= (big ? 7 : 4) || room < -26) break;
      if (used.some((u) => Math.abs(((a - u + 540) % 360) - 180) < 27)) continue;
      used.push(a);
      const L = p.rad + (big ? 92 : 60) + Math.min(24, room) - 8;
      const flip = used.length % 2;
      const kind = used.length % 3 === 0 ? leaf(L, L * 0.27, { main: 'b', half: 'a' }) : leaf(L, L * 0.42, { serrate: place === 'seattle' || place === 'sacramento' ? 11 : 0, main: flip ? 'a' : 'b', half: flip ? 'b' : 'a' });
      put(out.back, kind, p.x, p.y, a, 1, L + 10);
      const t = ((a - 90) * Math.PI) / 180;
      for (const f of [0.6, 0.78, 0.94]) leaves.push([wrap(p.x + Math.cos(t) * L * f), wrap(p.y + Math.sin(t) * L * f), f > 0.9 ? 12 : L * 0.19]);
    }
  }
  for (const p of items) put(out.front, motifs[p.m](), p.x, p.y, p.a, p.k, 190 * p.k);

  // whatever ground is left gets sparks, seed dots and single leaves
  const taken = [];
  const free = (x, y) => { let m = clear(x, y) + 8; for (const [lx, ly, lr] of leaves) m = Math.min(m, Math.hypot(near(lx - x), near(ly - y)) - lr); for (const [lx, ly, lr] of taken) m = Math.min(m, Math.hypot(near(lx - x), near(ly - y)) - lr); return m; };
  for (let i = 0; i < 110; i++) {
    let best = [-1, 0, 0];
    for (let n = 0; n < 420; n++) { const x = r(0, T), y = r(0, T), f = free(x, y); if (f > best[0]) best = [f, x, y]; }
    const [f, x, y] = best;
    if (f < 9) break;
    if (f > 36) { const L = Math.min(108, f * 1.75), a = r(0, 360), t = ((a - 90) * Math.PI) / 180; put(out.back, leaf(L, L * 0.42, { main: i % 2 ? 'a' : 'b', half: i % 2 ? 'b' : 'a' }), x - (Math.cos(t) * L) / 2, y - (Math.sin(t) * L) / 2, a, 1, L); taken.push([x, y, L * 0.42]); }
    else if (f > 17) { const q = Math.min(27, f * 0.95); put(out.back, i % 6 === 0 ? spark(q, 'f') : i % 2 ? bud(q) : berries(q), x, y, r(-60, 60), 1, 60); taken.push([x, y, f * 0.75]); }
    else { put(out.back, `<circle r="${(f * 0.42).toFixed(1)}" fill="var(--${i % 2 ? 'e' : 'f'})"/>`, x, y, 0, 1, 20); taken.push([x, y, f * 0.5]); }
  }
  return out.back.join('') + out.front.join('');
}

export const vars = (place) => Object.entries(colorways[place]).map(([k, v]) => `--${k}:${v}`).join(';');

/** the same figures as a sprite, so the page can use them in any colorway */
export const sprite = () => `<svg xmlns="http://www.w3.org/2000/svg">${Object.entries(motifs).map(([k, f]) => `<symbol id="${k}" viewBox="-140 -140 280 280">${f()}</symbol>`).join('')}</svg>`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const { chromium } = createRequire(process.env.PW || '/tmp/')('playwright');
  const dir = process.argv[2] || 'public/v4';
  const only = process.argv[3];
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/motifs.svg`, sprite());
  writeFileSync('app/v4/lib/inks.ts', `// Written by art/v4/print.mjs. Change the inks in art/v4/motifs.mjs.\nexport const inks = ${JSON.stringify(colorways, null, 2).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'")} as const;\n\nexport type Cloth = keyof typeof inks;\nexport type Inks = Record<'g' | 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'h', string>;\n`);
  const seeds = { honolulu: 5, seattle: 9, tokyo: 14, sacramento: 22 };
  const b = await chromium.launch();
  await Promise.all(Object.keys(colorways).filter((k) => !only || k === only).map(async (place) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${T} ${T}" width="2048" height="2048"><rect width="${T}" height="${T}" fill="var(--g)"/>${tile(place, +(process.env.SEED || seeds[place] || 7))}</svg>`;
    const p = await b.newPage({ viewport: { width: 2048, height: 2048 } });
    await p.setContent(`<body style="margin:0;${vars(place)}">${svg}</body>`);
    const png = (await p.screenshot()).toString('base64');
    await p.setContent('<canvas></canvas>');
    for (const [size, name, q] of [[2048, '', 0.84], [1024, '-s', 0.8]]) {
      const url = await p.evaluate(async ([png, size, q]) => {
        const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob(), { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' });
        const c = Object.assign(document.createElement('canvas'), { width: size, height: size });
        c.getContext('2d').drawImage(img, 0, 0);
        return c.toDataURL('image/webp', q);
      }, [png, size, q]);
      writeFileSync(`${dir}/${place}${name}.webp`, Buffer.from(url.split(',')[1], 'base64'));
    }
  }));
  await b.close();
}
