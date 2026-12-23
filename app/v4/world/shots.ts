import { stops, type StopId } from '../lib/content';
import { course, type LatLon } from '../lib/geo';

/**
 * One camera position per stop. az is the side the camera stands on (0 = south
 * of the subject, 90 = east), sx and sy place the subject on the screen.
 */
export interface Shot {
  at: LatLon;
  /** height of the point looked at, km above the sea; default is the ground */
  y?: number;
  dist: number; az: number; pitch: number; fov: number;
  sx: number; sy: number;
  /** size of the mark and how high it floats, as a share of dist */
  size?: number; lift?: number;
  /** height of the building that stands here, as a share of dist */
  tower?: number;
  /** how far one can see, in lengths of dist */
  fog?: number;
  /** the ground that turns blue: middle and radius in km, when it is not the subject */
  blue?: { at: LatLon; r: number };
  /** the same shot on a tall screen */
  tall?: Partial<Omit<Shot, 'tall'>>;
}

export const shots: Record<StopId, Shot> = {
  island: { at: [21.47, -157.98], y: 0, dist: 138, az: -16, pitch: 36, fov: 30, sx: 0.6, sy: 0.42, fog: 60, tall: { dist: 300, az: -12, pitch: 50, sx: 0.48, sy: 0.37 } },
  craft: { at: [21.5069, -158.1428], dist: 19, az: -128, pitch: 17, fov: 32, sx: 0.67, sy: 0.72, size: 0.088, lift: 0.17, tall: { sx: 0.5, sy: 0.5, dist: 27, size: 0.058, lift: 0.155 } },
  cyberpatriot: { at: [21.2829, -157.6865], dist: 10.5, az: 24, pitch: 24, fov: 32, sx: 0.67, sy: 0.72, size: 0.08, lift: 0.19, tall: { sx: 0.5, sy: 0.52, dist: 16, size: 0.054, lift: 0.16 } },
  kikaru: { at: [21.2597, -157.8118], dist: 11, az: -22, pitch: 17, fov: 32, sx: 0.67, sy: 0.7, size: 0.085, lift: 0.17, tall: { sx: 0.5, sy: 0.53, dist: 16, size: 0.058, lift: 0.155 } },
  seattle: { at: [47.6205, -122.3493], dist: 62, az: -134, pitch: 13, fov: 32, sx: 0.61, sy: 0.73, tower: 0.3, size: 0.08, lift: 0.17, fog: 3.4, blue: { at: [46.8523, -121.7603], r: 26 }, tall: { az: -142, pitch: 11, sx: 0.29, sy: 0.53, dist: 92, size: 0.042, lift: 0.13, tower: 0.205 } },
  tokyo: { at: [35.6586, 139.7454], dist: 62, az: 98, pitch: 14, fov: 32, sx: 0.76, sy: 0.72, tower: 0.31, size: 0.085, lift: 0.17, fog: 3.4, blue: { at: [35.3606, 138.7274], r: 24 }, tall: { az: 101, pitch: 11, sx: 0.72, sy: 0.53, dist: 92, size: 0.043, lift: 0.12, tower: 0.215 } },
  'art-code': { at: [38.5816, -121.4944], dist: 62, az: -66, pitch: 14, fov: 32, sx: 0.66, sy: 0.74, size: 0.1, lift: 0.17, fog: 3.4, blue: { at: [38.78, -120.2], r: 40 }, tall: { az: -72, pitch: 11, sx: 0.46, sy: 0.5, dist: 92, size: 0.05, lift: 0.12 } },
  likes: { at: [21.3069, -157.8583], y: 1.6, dist: 6, az: 10, pitch: 4, fov: 46, sx: 0.6, sy: 0.6 },
  contact: { at: [21.3069, -157.8583], y: 40, dist: 39, az: 0, pitch: -89, fov: 64, sx: 0.64, sy: 0.46, tall: { sx: 0.5, sy: 0.33, fov: 76 } },
};

/** which way to turn, in degrees clockwise from straight ahead, to face the next stop */
export function heading(from: StopId, to: StopId) {
  if (to === 'likes') return 90;
  if (to === 'island') return 180;
  if (to === 'contact' || from === 'likes') return 0;
  const { bearing } = course(shots[from].at, shots[to].at);
  return Math.round(((bearing + shots[from].az + 540) % 360) - 180);
}
export const sites = stops.filter((s) => s.at);
