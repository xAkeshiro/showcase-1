import { inks, type Cloth, type Inks } from './inks';

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const mix = (a: string, b: string, t: number) =>
  '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

/** The ink a name is woven in: the ground colour when it reads on the light ink, else the petal shade. */
export const nameInk = (k: Inks) => (contrast(k.g, k.f) >= 3.6 ? k.g : k.d);

/** Works out the solid cloth (--s) and the text that reads on it (--on) for every print. */
function dye(name: Cloth) {
  const k: Inks = inks[name];
  const on = contrast(k.f, k.g) >= 3.6 ? k.f : k.h;
  let s: string = k.g;
  for (let t = 0; contrast(on, s) < 5.4 && t < 0.6; t += 0.02) s = mix(k.g, on === k.f ? k.h : k.f, t);
  const vars = Object.entries(k).map(([i, v]) => `--${i}:${v}`).join(';');
  return `.v4[data-cw="${name}"],.v4 [data-cw="${name}"]{${vars};--n:${nameInk(k)};--s:${s};--on:${on};--tile:url(/v4/${name}.webp);--tile-s:url(/v4/${name}-s.webp)}`;
}

export const dyeSheet = (Object.keys(inks) as Cloth[]).map(dye).join('');
