/**
 * The naked-eye sky, packed small for /v4.
 *   node stars.mjs <d3-celestial data dir> <out dir>
 * Source: d3-celestial 0.7.35 (BSD-3, Olaf Frohn), from the Hipparcos catalogue.
 * stars.bin: Int16 triplets of right ascension (deg * 90), declination (deg * 180), magnitude * 100
 * sky.json: names of the bright stars, and constellation line pairs
 */
import { readFileSync, writeFileSync } from 'node:fs';
const [src, out] = process.argv.slice(2);
const load = (f) => JSON.parse(readFileSync(`${src}/${f}`, 'utf8'));
const names = load('starnames.json');
const all = load('stars.6.json').features
  .map((f) => ({ id: f.id, ra: f.geometry.coordinates[0], dec: f.geometry.coordinates[1], mag: f.properties.mag }))
  .filter((s) => s.mag <= 5.6)
  .sort((a, b) => a.mag - b.mag);
const bin = new Int16Array(all.length * 3);
all.forEach((s, i) => bin.set([Math.round(s.ra * 90), Math.round(s.dec * 180), Math.round(s.mag * 100)], i * 3));
writeFileSync(`${out}/stars.bin`, Buffer.from(bin.buffer));
const named = {};
all.forEach((s, i) => { const n = names[s.id]?.name; if (n && s.mag < 2.6) named[i] = n; });
const lines = [];
for (const f of load('constellations.lines.json').features)
  for (const l of f.geometry.coordinates)
    for (let i = 1; i < l.length; i++) lines.push(...l[i - 1].map((v) => +v.toFixed(1)), ...l[i].map((v) => +v.toFixed(1)));
writeFileSync(`${out}/sky.json`, JSON.stringify({ named, lines }));
console.log(all.length, bin.byteLength, Object.keys(named).length, lines.length / 4, JSON.stringify(named).slice(0, 300));
