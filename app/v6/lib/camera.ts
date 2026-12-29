import { maps, toKm, type LatLon, type MapId } from '../../v4/lib/geo';
import { indexOf, scenes, starts } from './scenes';

/**
 * The flight path. A key says where the camera is at one point of the scroll:
 * what it looks at, from how far, from which side (0 = south, 90 = east), how
 * steeply, and where on the screen the subject sits. In between it is a smooth
 * curve that never overshoots. The framings started from v4's.
 */
export interface Pose { x: number; y: number; z: number; dist: number; az: number; pitch: number; fov: number; sx: number; sy: number }
interface Key { at: string; q: number; map: MapId; to: LatLon; y?: number; dist: number; az: number; pitch: number; fov?: number; sx: number; sy: number; tall?: { dist?: number; pitch?: number; sx?: number; sy?: number; az?: number } }

const KAALA: LatLon = [21.5069, -158.1428], KOKO: LatLon = [21.2829, -157.6865], DIAMOND: LatLon = [21.2597, -157.8118];
export const NEEDLE: LatLon = [47.6205, -122.3493], TOWER: LatLon = [35.6586, 139.7454], BRIDGE: LatLon = [38.5805, -121.5083];
export const places = { KAALA, KOKO, DIAMOND };

const keys: Key[] = [
  // Oahu by day: the whole island, then down to each place on it
  { at: 'top', q: 0, map: 'oahu', to: [21.46, -157.98], y: 0, dist: 112, az: -16, pitch: 14.5, fov: 34, sx: 0.66, sy: 0.64, tall: { dist: 210, sx: 0.5, sy: 0.36, pitch: 19 } },
  { at: 'top', q: 0.75, map: 'oahu', to: [21.48, -158.02], y: 0, dist: 78, az: -50, pitch: 17, fov: 34, sx: 0.64, sy: 0.64, tall: { dist: 150, sx: 0.5, sy: 0.37, pitch: 20 } },
  { at: 'oahu', q: 0.16, map: 'oahu', to: KAALA, dist: 22, az: -146, pitch: 18, sx: 0.67, sy: 0.72, tall: { dist: 30, sx: 0.5, sy: 0.46 } },
  { at: 'oahu', q: 0.86, map: 'oahu', to: KAALA, dist: 18, az: -106, pitch: 14, sx: 0.67, sy: 0.73, tall: { dist: 27, sx: 0.5, sy: 0.46 } },
  { at: 'cyberpatriot', q: 0.02, map: 'oahu', to: [21.38, -157.9], y: 1, dist: 42, az: -52, pitch: 24, sx: 0.62, sy: 0.62, tall: { dist: 60, sx: 0.5, sy: 0.4 } },
  { at: 'cyberpatriot', q: 0.32, map: 'oahu', to: KOKO, dist: 11.5, az: 14, pitch: 23, sx: 0.67, sy: 0.72, tall: { dist: 17, sx: 0.5, sy: 0.47 } },
  { at: 'cyberpatriot', q: 0.88, map: 'oahu', to: KOKO, dist: 9.6, az: 46, pitch: 17, sx: 0.67, sy: 0.73, tall: { dist: 15.5, sx: 0.5, sy: 0.47 } },
  { at: 'kikaru', q: 0.04, map: 'oahu', to: [21.268, -157.755], y: 0.4, dist: 19, az: 24, pitch: 22, sx: 0.64, sy: 0.66, tall: { dist: 27, sx: 0.5, sy: 0.44 } },
  { at: 'kikaru', q: 0.26, map: 'oahu', to: DIAMOND, dist: 11.5, az: -8, pitch: 18, sx: 0.64, sy: 0.71, tall: { dist: 17, sx: 0.5, sy: 0.47 } },
  { at: 'kikaru', q: 0.92, map: 'oahu', to: DIAMOND, dist: 10, az: -40, pitch: 13, sx: 0.64, sy: 0.72, tall: { dist: 16, sx: 0.5, sy: 0.47 } },
  { at: 'to-seattle', q: 0.5, map: 'oahu', to: [21.33, -157.78], y: 14, dist: 46, az: -70, pitch: 9, sx: 0.5, sy: 0.5 },
  // Seattle at dusk, with Mount Rainier behind it
  { at: 'to-seattle', q: 0.5, map: 'seattle', to: [47.5, -122.3], y: 34, dist: 120, az: -168, pitch: 24, sx: 0.5, sy: 0.5 },
  { at: 'seattle', q: 0.16, map: 'seattle', to: NEEDLE, dist: 74, az: -146, pitch: 16, sx: 0.6, sy: 0.73, tall: { dist: 104, sx: 0.32, sy: 0.47, pitch: 12, az: -150 } },
  { at: 'seattle', q: 0.55, map: 'seattle', to: NEEDLE, dist: 62, az: -134, pitch: 12, sx: 0.6, sy: 0.74, tall: { dist: 92, sx: 0.3, sy: 0.47, pitch: 10, az: -142 } },
  { at: 'seattle', q: 0.95, map: 'seattle', to: NEEDLE, dist: 54, az: -121, pitch: 9, sx: 0.6, sy: 0.76, tall: { dist: 86, sx: 0.3, sy: 0.47, pitch: 9, az: -136 } },
  { at: 'to-tokyo', q: 0.5, map: 'seattle', to: [47.55, -122.32], y: 46, dist: 90, az: -104, pitch: 6, sx: 0.5, sy: 0.5 },
  // Tokyo at night, across the bay, with Mount Fuji
  { at: 'to-tokyo', q: 0.5, map: 'tokyo', to: [35.6, 139.7], y: 34, dist: 120, az: 140, pitch: 24, sx: 0.5, sy: 0.5 },
  { at: 'tokyo', q: 0.16, map: 'tokyo', to: TOWER, dist: 74, az: 112, pitch: 16, sx: 0.66, sy: 0.73, tall: { dist: 104, sx: 0.66, sy: 0.47, pitch: 12, az: 110 } },
  { at: 'tokyo', q: 0.55, map: 'tokyo', to: TOWER, dist: 62, az: 99, pitch: 12, sx: 0.68, sy: 0.74, tall: { dist: 92, sx: 0.7, sy: 0.47, pitch: 10, az: 101 } },
  { at: 'tokyo', q: 0.95, map: 'tokyo', to: TOWER, dist: 55, az: 88, pitch: 9, sx: 0.7, sy: 0.76, tall: { dist: 86, sx: 0.72, sy: 0.47, pitch: 9, az: 95 } },
  { at: 'to-california', q: 0.5, map: 'tokyo', to: [35.62, 139.7], y: 46, dist: 90, az: 66, pitch: 6, sx: 0.5, sy: 0.5 },
  // California in the morning; then the camera looks up and the evening comes
  { at: 'to-california', q: 0.5, map: 'sacramento', to: [38.56, -121.5], y: 34, dist: 120, az: -110, pitch: 26, sx: 0.5, sy: 0.5 },
  { at: 'california', q: 0.18, map: 'sacramento', to: BRIDGE, dist: 72, az: -86, pitch: 19, sx: 0.67, sy: 0.7, tall: { dist: 104, sx: 0.5, sy: 0.4, pitch: 15 } },
  { at: 'california', q: 0.8, map: 'sacramento', to: BRIDGE, dist: 58, az: -56, pitch: 14, sx: 0.67, sy: 0.71, tall: { dist: 92, sx: 0.5, sy: 0.41, pitch: 12 } },
  { at: 'likes', q: 0.06, map: 'sacramento', to: BRIDGE, y: 34, dist: 50, az: -40, pitch: -40, fov: 44, sx: 0.55, sy: 0.5 },
  { at: 'likes', q: 1, map: 'sacramento', to: BRIDGE, y: 40, dist: 50, az: -4, pitch: -52, fov: 48, sx: 0.55, sy: 0.5 },
  { at: 'hello', q: 1, map: 'sacramento', to: BRIDGE, y: 40, dist: 50, az: 6, pitch: -50, fov: 48, sx: 0.55, sy: 0.5 },
];

const CH = ['x', 'y', 'z', 'dist', 'az', 'pitch', 'fov', 'sx', 'sy'] as const;
interface Track { map: MapId; p: number[]; v: number[][]; m: number[][] }

/** smooth curves through the keys of one map; tall is a phone held upright */
function tracks(tall: boolean, ground: (map: MapId, x: number, z: number) => number): Track[] {
  const out: Track[] = [];
  for (const k of keys) {
    const t = tall ? { ...k, ...k.tall } : k, [x, z] = toKm(k.map, k.to), i = indexOf(k.at);
    const v = [x, k.y ?? ground(k.map, x, z), z, Math.log(t.dist), t.az, t.pitch, k.fov ?? 32, t.sx, t.sy];
    let tr = out.find((o) => o.map === k.map);
    if (!tr) out.push((tr = { map: k.map, p: [], v: [], m: [] }));
    tr.p.push(starts[i] + scenes[i].len * k.q); tr.v.push(v);
  }
  // tangents that keep every channel between its keys (Fritsch and Carlson)
  for (const { p, v, m } of out) {
    const n = p.length;
    for (let i = 0; i < n; i++) m.push(v[0].map((_, c) => {
      const d = (a: number) => (v[a + 1][c] - v[a][c]) / (p[a + 1] - p[a]);
      if (i === 0) return d(0);
      if (i === n - 1) return d(n - 2);
      const a = d(i - 1), b = d(i), h = p[i] - p[i - 1], g = p[i + 1] - p[i];
      return a * b <= 0 ? 0 : (3 * (h + g)) / ((2 * g + h) / a + (g + 2 * h) / b);
    }));
  }
  return out;
}
export class Path {
  private all: Record<'wide' | 'tall', Track[]>;
  constructor(ground: (map: MapId, x: number, z: number) => number = () => 0) { this.all = { wide: tracks(false, ground), tall: tracks(true, ground) }; }
  at(p: number, tall = false): { map: MapId; pose: Pose } {
    const list = this.all[tall ? 'tall' : 'wide'];
    let t = list[0];
    for (const o of list) if (p >= o.p[0]) t = o;
    let i = 0;
    while (i < t.p.length - 2 && p > t.p[i + 1]) i++;
    const h = t.p[i + 1] - t.p[i], u = Math.min(Math.max((p - t.p[i]) / h, 0), 1), u2 = u * u, u3 = u2 * u;
    const w = t.v[i].map((a, c) => (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * t.m[i][c] + (3 * u2 - 2 * u3) * t.v[i + 1][c] + (u3 - u2) * h * t.m[i + 1][c]);
    const pose = Object.fromEntries(CH.map((c, k) => [c, w[k]])) as unknown as Pose;
    pose.dist = Math.exp(pose.dist);
    return { map: t.map, pose };
  }
}

/** km east and south of a map's middle, back to latitude and longitude */
export function fromKm(map: MapId, x: number, z: number): LatLon {
  const m = maps[map], n = 2 ** m.z, u = (x / m.km + m.ox) / m.per + m.tx, v = (z / m.km + m.oy) / m.per + m.ty;
  return [(Math.atan(Math.sinh(Math.PI * (1 - (2 * v) / n))) * 180) / Math.PI, (u / n) * 360 - 180];
}

/** the height of the flight over the whole page, 0 to 1, for the line at the bottom */
export function profile(steps: number): number[] {
  const path = new Path(), total = starts[scenes.length], out: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const { pose: o } = path.at((i / steps) * total);
    out.push(Math.log(Math.max(o.y + Math.sin((o.pitch * Math.PI) / 180) * o.dist, 2)));
  }
  const lo = Math.min(...out), hi = Math.max(...out);
  return out.map((v) => (v - lo) / (hi - lo));
}
