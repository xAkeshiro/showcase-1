/** Real places on real ground. Each map is a height image made by art/v4. */
export type MapId = 'oahu' | 'seattle' | 'tokyo' | 'sacramento';
export type LatLon = [lat: number, lon: number];

export interface MapDef {
  file: string;
  /** image size, and the pixel that sits at the middle of the scene */
  w: number; h: number; ox: number; oy: number;
  /** kilometres per pixel */
  km: number;
  /** web-mercator zoom, first tile, and pixels per tile in the image */
  z: number; tx: number; ty: number; per: number;
  /** where Eden was: the point journeys are measured from */
  home: LatLon;
  /** how much taller than life the ground stands, and its highest metre */
  ex: number; top: number;
  /** metres between contour lines, for every kilometre the camera is away */
  step: number;
}

const mercX = (lon: number, z: number) => ((lon + 180) / 360) * 2 ** z;
const mercY = (lat: number, z: number) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z;

/** the three mainland maps share one recipe and are centred on the city */
function city(file: string, tx: number, ty: number, down: number, home: LatLon, ex: number, top: number): MapDef {
  const z = 10, per = 128;
  return {
    file, w: 1024, h: down * per, z, tx, ty, per, home, ex, top, step: 2.1,
    ox: (mercX(home[1], z) - tx) * per, oy: (mercY(home[0], z) - ty) * per,
    km: (40075.0167 * Math.cos((home[0] * Math.PI) / 180)) / (2 ** z * per),
  };
}

export const maps: Record<MapId, MapDef> = {
  oahu: { file: '/v4/oahu.webp', w: 2048, h: 1536, ox: 1112, oy: 716, km: 0.0711, z: 11, tx: 121, ty: 896, per: 256, home: [21.3069, -157.8583], ex: 1.9, top: 1220, step: 1.9 },
  seattle: city('/v4/seattle.webp', 161, 355, 7, [47.6062, -122.3321], 4, 4320),
  tokyo: city('/v4/tokyo.webp', 904, 400, 6, [35.6895, 139.6917], 4, 3660),
  sacramento: city('/v4/sacramento.webp', 163, 389, 6, [38.5816, -121.4944], 2.8, 3200),
};

/** latitude and longitude to kilometres east and south of a map's middle */
export function toKm(map: MapId, [lat, lon]: LatLon): [number, number] {
  const m = maps[map];
  return [((mercX(lon, m.z) - m.tx) * m.per - m.ox) * m.km, ((mercY(lat, m.z) - m.ty) * m.per - m.oy) * m.km];
}

/** great-circle distance (km) and first bearing (degrees from north) */
export function course(a: LatLon, b: LatLon) {
  const R = Math.PI / 180;
  const p1 = a[0] * R, p2 = b[0] * R, dl = (b[1] - a[1]) * R;
  const c = Math.acos(Math.min(Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dl), 1));
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return { km: 6371 * c, bearing: (Math.atan2(y, x) / R + 360) % 360 };
}
