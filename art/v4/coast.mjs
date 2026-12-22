/**
 * Pulls the shoreline around Oahu out of @geo-maps/earth-lands-100m 0.6.0,
 * which is built from OpenStreetMap (© OpenStreetMap contributors, ODbL).
 *   node coast.mjs <path to map.geo.json>  > coast.json
 */
import { readFileSync } from 'node:fs';
const g = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const rings = [];
for (const m of g.geometries ?? [g])
  for (const p of m.type === 'Polygon' ? [m.coordinates] : m.coordinates)
    if (p[0].some(([x, y]) => x > -158.45 && x < -157.4 && y > 21.15 && y < 21.8)) rings.push(p);
process.stdout.write(JSON.stringify(rings));
