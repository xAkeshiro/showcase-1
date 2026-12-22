/** Where things are. Map pixels come from art/v4/oahu.py (zoom 11 web tiles). */
const TILE = { x: 121, y: 896 };
export const MAP = { w: 2048, h: 1536, ox: 1112, oy: 716, km: 0.0711 };

/** latitude and longitude to kilometres east and south of the middle of Oahu */
export function toKm(lat: number, lon: number): [number, number] {
  const r = (lat * Math.PI) / 180;
  const px = (((lon + 180) / 360) * 2048 - TILE.x) * 256;
  const py = (((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * 2048 - TILE.y) * 256;
  return [(px - MAP.ox) * MAP.km, (py - MAP.oy) * MAP.km];
}

export const HONOLULU = { lat: 21.3069, lon: -157.8583 };

/** great-circle distance (km) and first bearing (degrees from north) */
export function course(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = Math.PI / 180;
  const p1 = a.lat * R, p2 = b.lat * R, dl = (b.lon - a.lon) * R;
  const c = Math.acos(Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dl));
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return { km: 6371 * c, bearing: (Math.atan2(y, x) / R + 360) % 360 };
}
