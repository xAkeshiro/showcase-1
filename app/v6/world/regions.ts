import * as THREE from 'three';
import { maps, toKm, type LatLon, type MapId } from '../../v4/lib/geo';
import { BRIDGE, NEEDLE, TOWER, places } from '../lib/camera';
import { california, craft, cyber, kikaru, seattle, tokyo } from '../lib/content';
import { ground } from './ground';
import { K, ONE, TWO, box, building, light, lines, night, pass, path, reveal, slab, solid, starPath, starShape, starSolid, stillWaves, tone, type Uniform } from './models';
import { terrainFrag, terrainVert } from './shaders';

const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const smooth = (x: number) => { const k = clamp(x); return k * k * k * (k * (k * 6 - 15) + 10); };
/** a stretch of the scroll, eased out: 0 before a, 1 after b */
const part = (q: number, a: number, b: number) => 1 - Math.pow(1 - clamp((q - a) / (b - a)), 1.8);
const UP = new THREE.Vector3(0, 1, 0);

export interface Moment {
  t: number; dt: number; still: boolean;
  /** which side the camera is on, in radians */
  az: number;
  /** how far a stop has been scrolled: 0 before it, 1 after it */
  q(id: string): number;
}
/** a point beside something: a place, and an offset to the right of it and up, in km */
export interface Spot { at: THREE.Vector3; right: number; up: number }
export interface Region {
  scene: THREE.Scene;
  terrain: THREE.ShaderMaterial;
  wave: Uniform<THREE.Vector4[]>;
  spots: Map<string, Spot[]>;
  /** the ground under each stop, for the ring that runs out when something is scanned */
  feet: Map<string, THREE.Vector3>;
  heightAt(x: number, z: number): number;
  update(m: Moment): void;
  /** a line of sight; true if it met something that answers */
  tap?(ray: THREE.Ray): boolean;
}

async function land(id: MapId): Promise<Region & { stand(at: LatLon): THREE.Vector3 }> {
  const m = maps[id], { tex, heights } = await ground(id), scene = new THREE.Scene(), home = id === 'oahu', wave = stillWaves();
  const heightAt = (x: number, z: number) => {
    const i = Math.round(x / m.km + m.ox), j = Math.round(z / m.km + m.oy);
    return i < 0 || j < 0 || i >= m.w || j >= m.h ? 0 : Math.max(heights[j * m.w + i] - 6000, 0) * 0.001 * m.ex;
  };
  const terrain = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: terrainVert, fragmentShader: terrainFrag, side: THREE.DoubleSide, transparent: true,
    uniforms: {
      uMap: { value: tex }, uMapSize: { value: new THREE.Vector2(m.w, m.h) }, uGeo: { value: new THREE.Vector3(m.ox, m.oy, m.km) }, uTall: { value: new THREE.Vector2(m.ex, m.top) },
      uFocus: { value: new THREE.Vector2() }, uReach: { value: home ? 92 : 150 }, uEven: { value: home ? 0 : 0.3 },
      uPass: pass, uNight: night, uLight: light, uStep: { value: 50 }, uPx: { value: 1 }, uSoft: { value: 0 }, uLow: { value: home ? 0 : 1 },
      uSea: { value: home ? new THREE.Vector2(0.66, 3800) : id === 'tokyo' ? new THREE.Vector2(0.6, 900) : new THREE.Vector2(0.55, 240) },
      uFog: { value: new THREE.Vector2(1e4, 2e4) }, uPulse: { value: new THREE.Vector4() }, uRound: { value: home ? new THREE.Vector4(-7, 3, 36, 56) : new THREE.Vector4(0, 0, 1e4, 2e4) }, uWave: wave, uWaveSize: { value: home ? 24 : 60 },
    },
  });
  const side = Math.min(window.innerWidth, window.innerHeight) < 600 ? 260 : 360, mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, side, side), terrain);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    scene, terrain, wave, spots: new Map(), feet: new Map(), heightAt, update() {},
    stand: (at) => { const [x, z] = toKm(id, at); return new THREE.Vector3(x, heightAt(x, z), z); },
  };
}

/** one star, made three ways: drawn, then laid out, then modelled. It floats over Mount Kaʻala */
function star() {
  const g = new THREE.Group(), soft = tone(0, stillWaves()), hard = solid({ mid: 1 });
  const flat = new THREE.Mesh(new THREE.ShapeGeometry(starShape, 40), soft), model = new THREE.Mesh(starSolid(), hard);
  const whole = new THREE.Group(), outline = lines(path(starPath.getSpacedPoints(200)), 1.9);
  whole.add(flat, model, outline);
  const sq = (x: number, y: number, r: number) => [x - r, y - r, 0, x + r, y - r, 0, x + r, y - r, 0, x + r, y + r, 0, x + r, y + r, 0, x - r, y + r, 0, x - r, y + r, 0, x - r, y - r, 0];
  const pens = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([x, y]) => {
    const a = x ? [0, -0.36, 0, 0.36] : [-0.36, 0, 0.36, 0], o = new THREE.Group();
    o.add(lines([a[0], a[1], 0, a[2], a[3], 0, ...sq(0, 0, 0.05), ...sq(a[0], a[1], 0.028), ...sq(a[2], a[3], 0.028)], 1.5));
    o.position.set(x, y, 0);
    return o;
  });
  const ui = new THREE.Group(), W = 1.32, H = 1, u: number[] = [];
  const rect = (x0: number, y0: number, x1: number, y1: number) => u.push(x0, y0, 0, x1, y0, 0, x1, y0, 0, x1, y1, 0, x1, y1, 0, x0, y1, 0, x0, y1, 0, x0, y0, 0);
  rect(-W, -H, W, H); u.push(-W, H - 0.18, 0, W, H - 0.18, 0, 0.02, H - 0.18, 0, 0.02, -H, 0);
  for (let i = 0; i < 3; i++) rect(-W + 0.08 + i * 0.11, H - 0.115, -W + 0.13 + i * 0.11, H - 0.065);
  for (const [y, w] of [[0.3, 1], [0.16, 1], [0.02, 0.66]]) u.push(0.17, y, 0, 0.17 + w, y, 0);
  const wire = lines(u, 1.5), ink = new THREE.MeshBasicMaterial({ color: 0xff0000 });
  const button = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.2), ink), title = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.15), ink);
  button.position.set(0.43, -0.42, 0); title.position.set(0.59, 0.54, 0);
  ui.add(wire, button, title);
  g.add(whole, ui, ...pens);
  let turn = 0;
  return {
    g,
    update({ dt, still, az }: Moment, q: number) {
      g.visible = q > 0.1;
      const drawn = clamp((q - 0.14) / 0.12), a = 1 - smooth((q - 0.4) / 0.05), b = smooth((q - 0.42) / 0.08) - smooth((q - 0.62) / 0.06), c = smooth((q - 0.64) / 0.08);
      g.rotation.y = az;
      reveal(outline, drawn);
      soft.uniforms.uFade.value = smooth((q - 0.22) / 0.1);
      pens.forEach((o, i) => { const k = part(q, 0.13 + i * 0.03, 0.18 + i * 0.03) * a; o.visible = k > 0.02; o.scale.setScalar(Math.max(k, 0.001)); });
      whole.scale.setScalar(1 - b * 0.46);
      whole.position.set(-0.65 * b, -0.09 * b, 0);
      model.visible = c > 0.02; flat.visible = !model.visible; model.scale.z = Math.max(c, 0.02); outline.visible = c < 0.5;
      // once it is a model it turns by itself; on the way back it unwinds to face you
      if (still) turn = 0.6; else if (c < 0.02) turn = -0.5; else if (c > 0.999) { turn += dt * 0.6; if (turn > Math.PI) turn -= Math.PI * 2; }
      whole.rotation.set(c * 0.2, c * turn, 0);
      ui.visible = b > 0.01; reveal(wire, b * 1.05);
      title.scale.x = button.scale.x = Math.max(smooth((b - 0.5) * 2), 0.001);
    },
  };
}

/** two steps and their numbers, on Koko Crater */
function podium() {
  const g = new THREE.Group(), front = solid({ mid: 1 });
  const steps = ([[ONE, -0.31, 0.46, 0.05], [TWO, 0.31, 0.21, 0.65]] as const).map(([parts, x, h, mid], at) => {
    const step = box(0.58, h, 0.4, solid({ mid: 0.42 })), num = new THREE.Group();
    step.position.x = x; num.position.x = x - mid * 0.32;
    const pair = parts.map((p) => { const o = slab(p, 0.42, front); num.add(o); return o; });
    g.add(step, num);
    return { step, h, num, pair, at };
  });
  return {
    g,
    update({ t, still, az }: Moment, q: number) {
      g.visible = q > 0.2;
      g.rotation.y = az - 0.32 + (still ? 0 : Math.sin(t * 0.4) * 0.3);
      for (const { step, h, num, pair, at } of steps) {
        const k = part(q, 0.24 + at * 0.18, 0.4 + at * 0.18), n = part(q, 0.32 + at * 0.18, 0.54 + at * 0.18);
        step.visible = k > 0.01; step.scale.y = Math.max(k, 0.001); step.position.y = (h * k) / 2;
        num.visible = n > 0.01; num.scale.setScalar(0.32 * Math.max(n, 0.001)); num.position.y = h * k + 0.32 * n;
        pair[0].position.set((1 - n) * 0.9, (1 - n) * 0.9, 0); pair[1].position.set((n - 1) * 0.9, (n - 1) * 0.9, 0);
      }
    },
  };
}

/** Eden's K, over Diamond Head */
function kay() {
  const g = new THREE.Group(), mat = solid({ mid: 1 }), ks = K.map((p) => { const o = slab(p, 0.44, mat, 1.9); g.add(o); return o; }), way = [[1, 1], [-1, -1], [1, -1]] as const;
  let face = -0.5;
  return {
    g,
    update({ t, dt, still, az }: Moment, q: number) {
      g.visible = q > 0.12;
      const c = (q - 0.64) / 0.22, open = c > 0 && c < 1 ? Math.pow(Math.sin(Math.PI * c), 2) : 0;
      ks.forEach((o, i) => { const k = part(q, 0.14 + i * 0.07, 0.34 + i * 0.07), f = (1 - k) * 4 + open * [0.34, 0.1, 0.34][i]; o.visible = k > 0.01; o.position.set(way[i][0] * f, way[i][1] * f, 0); });
      face = still ? -0.4 : q < 0.13 ? -0.7 : face + dt * 0.3;
      g.rotation.y = az + face;
      g.position.y = g.userData.y + (still ? 0 : Math.sin(t * 0.9) * 0.05);
    },
  };
}

async function oahu(): Promise<Region> {
  const r = await land('oahu'), a = star(), b = podium(), c = kay();
  const kaala = r.stand(places.KAALA), koko = r.stand(places.KOKO), head = r.stand(places.DIAMOND);
  const stem = (at: THREE.Vector3, h: number) => { const l = lines([0, 0, 0, 0, 1, 0], 1.8); l.position.copy(at); l.scale.y = h; r.scene.add(l); return l; };
  const s1 = stem(kaala, 1.35), s2 = stem(head, 0.75);
  a.g.position.set(kaala.x, kaala.y + 3.2, kaala.z); a.g.scale.setScalar(1.72);
  b.g.position.copy(koko); b.g.scale.setScalar(1.55);
  c.g.position.set(head.x, head.y + 1.85, head.z); c.g.scale.setScalar(0.86); c.g.userData.y = head.y + 1.85;
  r.scene.add(a.g, b.g, c.g);
  const up = (v: THREE.Vector3, y: number) => new THREE.Vector3(v.x, v.y + y, v.z);
  r.spots.set(craft.id, [1.15, 0.15, -0.85].map((y) => ({ at: up(kaala, 3.2), right: 2.55, up: y })));
  r.spots.set(kikaru.id, [{ at: up(head, 1.85), right: 1.15, up: 0.95 }, { at: up(head, 1.85), right: 1.3, up: -0.3 }, { at: head, right: 1.0, up: 0.05 }]);
  r.feet.set(craft.id, kaala).set(cyber.id, koko).set(kikaru.id, head);
  r.update = (m) => {
    a.update(m, m.q(craft.id)); b.update(m, m.q(cyber.id)); c.update(m, m.q(kikaru.id));
    s1.scale.y = 1.35 * Math.max(part(m.q(craft.id), 0.1, 0.18), 0.001); s2.scale.y = 0.75 * Math.max(part(m.q(kikaru.id), 0.1, 0.2), 0.001);
  };
  return r;
}

async function city(map: MapId, id: string, name: string, cut: number, at: LatLon, tall: number, heights: [number, number, number], out: [number, number, number]): Promise<Region> {
  const r = await land(map), rise = { value: 0 }, o = await building(name, solid({ rise, cut })), foot = r.stand(at);
  o.position.copy(foot); o.scale.setScalar(tall);
  r.scene.add(o);
  r.spots.set(id, heights.map((h, i) => ({ at: foot, right: out[i] * tall, up: h * tall })));
  r.feet.set(id, foot);
  let side = 0;
  r.update = (m) => {
    const q = m.q(id), k = clamp((q - 0.02) / 0.36);
    rise.value = k >= 1 ? 9 : -0.24 + k * 1.48;
    // it keeps its best side to the first view of it; after that the camera moves round
    if (!side) side = m.az;
    o.rotation.y = side;
  };
  return r;
}

/** the bridge, over a river that answers a touch */
async function bay(): Promise<Region> {
  const r = await land('sacramento'), rise = { value: 0 }, mat = solid({ rise }), g = new THREE.Group(), waves = stillWaves(), foot = r.stand(BRIDGE);
  const span = await building('bridge_span', mat);
  g.add(await building('bridge', mat), span);
  const bend = (z: number) => 0.2 * Math.sin(z * 2.2) - 0.02, half = (z: number) => 0.28 + 0.05 * Math.cos(z * 2.7 + 2.4), strip: number[] = [], idx: number[] = [], N = 90;
  for (let i = 0; i <= N; i++) { const z = -1.7 + (i / N) * 3.4; strip.push(bend(z) - half(z), 0.004, z, bend(z) + half(z), 0.004, z); if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const water = new THREE.BufferGeometry();
  water.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3)); water.setIndex(idx);
  const river = tone(1, waves);
  g.add(new THREE.Mesh(water, river));
  g.position.set(foot.x, foot.y + 0.5, foot.z); g.scale.setScalar(33); g.rotation.y = (-66 + 26) * (Math.PI / 180);
  r.scene.add(g);
  r.feet.set(california.id, foot);
  let road = 9, next = 0, was = 0;
  const flood = (x: number, z: number) => { waves.value[next].set(x, z, 0, 1); next = (next + 1) % 4; };
  r.tap = (ray) => {
    const local = ray.clone().applyMatrix4(g.matrixWorld.clone().invert()), hit = local.intersectPlane(new THREE.Plane(UP, 0), new THREE.Vector3());
    if (!hit || Math.abs(hit.x) > 0.6 || Math.abs(hit.z) > 1.4) return false;
    flood(hit.x, hit.z);
    // carry on from wherever the road is, so that it never jumps
    if (road > 6.4) road = 0; else if (road > 4.4) road = 1.6 * (1 - (road - 4.4) / 2); else if (road > 1.6) road = 1.6;
    return true;
  };
  r.update = (m) => {
    const q = m.q(california.id), k = clamp((q - 0.02) / 0.34);
    rise.value = k >= 1 ? 9 : -0.52 + k * 1.28;
    river.uniforms.uFade.value = k;
    if (was < 0.44 && q >= 0.44) flood(0, 0.75);
    was = q; road += m.dt;
    for (const w of waves.value) w.z += m.dt;
    span.position.y = (21.3 / 225) * Math.max(smooth(road / 1.6) - smooth((road - 4.4) / 2), smooth((q - 0.42) / 0.1) - smooth((q - 0.72) / 0.09));
  };
  return r;
}

export const regions: Record<MapId, () => Promise<Region>> = {
  oahu,
  seattle: () => city('seattle', seattle.id, 'space_needle', 0.5, NEEDLE, 18.8, [0.82, 0.5, 0.16], [0.16, 0.08, 0.13]),
  tokyo: () => city('tokyo', tokyo.id, 'tokyo_tower', 0.592, TOWER, 19.4, [0.74, 0.44, 0.1], [0.05, 0.09, 0.17]),
  sacramento: bay,
};
