import * as THREE from 'three';
import { maps, type MapId } from '../../v4/lib/geo';

export interface Ground { tex: THREE.DataTexture; heights: Uint16Array }
const coming = new Map<MapId, Promise<Ground>>();

/** the height maps are v4's: metres = R * 256 + G - 6000, B is the shoreline */
export function ground(id: MapId): Promise<Ground> {
  let p = coming.get(id);
  if (!p) {
    p = load(id);
    p.catch(() => coming.delete(id));
    coming.set(id, p);
  }
  return p;
}

async function load(id: MapId): Promise<Ground> {
  const res = await fetch(maps[id].file);
  if (!res.ok) throw new Error(`${id}: ${res.status}`);
  const img = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  img.close();
  const px = g.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height;
  const half = new Uint16Array(12288), shore = new Uint16Array(256);
  for (let i = 0; i < 12288; i++) half[i] = THREE.DataUtils.toHalfFloat(i - 6000);
  for (let i = 0; i < 256; i++) shore[i] = THREE.DataUtils.toHalfFloat(i / 255);
  const data = new Uint16Array(n * 2), heights = new Uint16Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const q = (px[p] << 8) | px[p + 1];
    heights[i] = q;
    data[i * 2] = half[q];
    data[i * 2 + 1] = shore[px[p + 2]];
  }
  const tex = new THREE.DataTexture(data, c.width, c.height, THREE.RGFormat, THREE.HalfFloatType);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return { tex, heights };
}
