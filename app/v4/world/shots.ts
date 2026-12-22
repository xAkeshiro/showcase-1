import type { StopId } from '../lib/content';
import { toKm } from '../lib/geo';

/**
 * One camera position per stop. az is the side the camera stands on (0 = south
 * of the subject, 90 = east), sx and sy place the subject on the screen.
 */
export interface Shot {
  at: [lat: number, lon: number];
  /** height of the point looked at, km above the sea; default is the ground */
  y?: number;
  dist: number; az: number; pitch: number; fov: number;
  sx: number; sy: number;
  /** size of the mark and how high it floats, as a share of dist */
  size?: number; lift?: number;
  /** the same shot on a tall screen */
  tall?: Partial<Omit<Shot, 'tall'>>;
}

export const shots: Record<StopId, Shot> = {
  island: { at: [21.47, -157.98], y: 0, dist: 138, az: -16, pitch: 36, fov: 30, sx: 0.6, sy: 0.42, tall: { dist: 300, az: -12, pitch: 50, sx: 0.48, sy: 0.37 } },
  roots: { at: [21.2795, -157.6895], dist: 9.5, az: 24, pitch: 30, fov: 32, sx: 0.66, sy: 0.52, tall: { sx: 0.5, sy: 0.4, dist: 15 } },
  kikaru: { at: [21.2597, -157.8118], dist: 11, az: -22, pitch: 17, fov: 32, sx: 0.67, sy: 0.7, size: 0.085, lift: 0.17, tall: { sx: 0.5, sy: 0.53, dist: 16, size: 0.058, lift: 0.155 } },
  'platinum-safety': { at: [21.5069, -158.1428], dist: 19, az: -128, pitch: 17, fov: 32, sx: 0.67, sy: 0.72, size: 0.088, lift: 0.17, tall: { sx: 0.5, sy: 0.5, dist: 27, size: 0.058, lift: 0.155 } },
  asterism: { at: [21.5746, -158.2797], dist: 15, az: -74, pitch: 14, fov: 32, sx: 0.67, sy: 0.72, size: 0.085, lift: 0.18, tall: { sx: 0.5, sy: 0.53, dist: 22, size: 0.056, lift: 0.155 } },
  wavelet: { at: [21.6425, -158.0675], dist: 14, az: -148, pitch: 17, fov: 32, sx: 0.67, sy: 0.74, size: 0.115, lift: 0.2, tall: { sx: 0.5, sy: 0.53, dist: 20, size: 0.056, lift: 0.14 } },
  places: { at: [21.3069, -157.8583], y: 0, dist: 2400, az: 0, pitch: 89.9, fov: 30, sx: 0.66, sy: 0.5, tall: { sx: 0.5, sy: 0.35 } },
  taste: { at: [21.3069, -157.8583], y: 1.6, dist: 6, az: 10, pitch: 4, fov: 46, sx: 0.6, sy: 0.6 },
  contact: { at: [21.3069, -157.8583], y: 40, dist: 39, az: 0, pitch: -89, fov: 64, sx: 0.64, sy: 0.46, tall: { sx: 0.5, sy: 0.33, fov: 76 } },
};

/** which way to turn, in degrees clockwise from straight ahead, to face the next stop */
export function heading(from: StopId, to: StopId) {
  if (to === 'taste') return 90;
  if (to === 'island') return 180;
  if (to === 'places' || to === 'contact' || from === 'taste') return 0;
  const a = toKm(...shots[from].at), b = toKm(...shots[to].at);
  const bearing = (Math.atan2(b[0] - a[0], a[1] - b[1]) * 180) / Math.PI;
  return Math.round(((bearing + shots[from].az + 540) % 360) - 180);
}
