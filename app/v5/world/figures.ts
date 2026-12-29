import * as THREE from 'three';
import { maps, toKm, type LatLon, type MapId } from '../../v4/lib/geo';
import type { FigId } from '../lib/content';
import { ground } from './ground';
import { K, ONE, TWO, box, building, lines, path, plusShape, rule, slab, solid, starPath, starShape, starSolid, stillWaves, tone, type Uniform } from './models';
import { groundFrag, groundVert } from './shaders';
import { light, pass, type Picture } from './press';

const D = Math.PI / 180;
const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const smooth = (x: number) => { const k = clamp(x); return k * k * k * (k * (k * 6 - 15) + 10); };
const out = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const LIGHT = new THREE.Vector3(-0.74, 0.62, 0.26).normalize();

interface DiskSpec {
  map: MapId;
  mid: LatLon;
  /** km from the middle to the rim */
  r: number;
  /** how much taller than life, and metres between lines */
  ex: number; step: number;
  /** compass direction one looks in */
  look: number;
  /** how dark the deepest water prints, and the depth in metres where it gets there */
  sea?: number; full?: number;
  /** camera height in degrees, half the width it must hold, and how far up it looks */
  tilt?: number; hold?: [w: number, h: number]; lift?: number;
  cell?: number;
}

/** a round piece of real ground on a turntable */
async function disk(s: DiskSpec) {
  const m = maps[s.map], { tex, heights } = await ground(s.map);
  const at = toKm(s.map, s.mid), scene = new THREE.Scene(), turn = new THREE.Group();
  scene.add(turn);
  const wave = stillWaves(), deep = 0.2, own: Uniform<THREE.Vector3> = { value: new THREE.Vector3() };

  // rings of points, close enough together for the hills to keep their shape
  const A = 300, R = 150, pos: number[] = [], down: number[] = [], idx: number[] = [];
  for (let j = 0; j <= R + 1; j++) for (let i = 0; i < A; i++) {
    const a = (i / A) * Math.PI * 2, r = Math.min(j / R, 1);
    pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    down.push(j > R ? 1 : 0);
  }
  for (let j = 0; j <= R; j++) for (let i = 0; i < A; i++) {
    const a = j * A + i, b = j * A + ((i + 1) % A), c = a + A, d = b + A;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('down', new THREE.Float32BufferAttribute(down, 1));
  g.setIndex(idx);
  const px: Uniform<number> = { value: 1 };
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: groundVert, fragmentShader: groundFrag, side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: tex }, uMapSize: { value: new THREE.Vector2(m.w, m.h) }, uGeo: { value: new THREE.Vector3(m.ox, m.oy, m.km) },
      uAt: { value: new THREE.Vector2(...at) }, uR: { value: s.r }, uEx: { value: s.ex }, uDeep: { value: deep }, uStep: { value: s.step },
      uSea: { value: s.sea ?? 0.6 }, uFull: { value: s.full ?? 1000 }, uPass: pass, uPx: px, uLight: own, uWave: wave,
    },
  });
  const land = new THREE.Mesh(g, mat);
  land.frustumCulled = false;
  turn.add(land);

  // the compass ring: a mark every ten degrees, a longer one at the quarters
  const ring: number[] = path(Array.from({ length: 121 }, (_, i) => new THREE.Vector3(Math.cos(i * 3 * D) * 1.12, 0, Math.sin(i * 3 * D) * 1.12)));
  for (let i = 0; i < 36; i++) { const c = Math.cos(i * 10 * D), z = Math.sin(i * 10 * D), l = i % 9 ? 1.145 : 1.2; ring.push(c * 1.12, 0, z * 1.12, c * l, 0, z * l); }
  const compass = lines(ring, 0.9);
  compass.position.y = -deep * 0.5;
  turn.add(compass);

  const unit = (p: LatLon) => { const [x, z] = toKm(s.map, p); return new THREE.Vector2((x - at[0]) / s.r, (z - at[1]) / s.r); };
  const heightAt = (p: THREE.Vector2) => {
    const x = Math.round((p.x * s.r + at[0]) / m.km + m.ox), y = Math.round((p.y * s.r + at[1]) / m.km + m.oy);
    return (Math.max((heights[clamp(y, 0, m.h - 1) * m.w + clamp(x, 0, m.w - 1)] ?? 6000) - 6000, 0) * 0.001 * s.ex) / s.r;
  };

  const tilt = (s.tilt ?? 33) * D, hold = s.hold ?? [1.2, 0.98], cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  let lean = 0, leanTo = 0, spin = 0, speed = 0, next = 0;
  const waveAt = (x: number, z: number, strength = 1) => { wave.value[next].set(x, z, 0, strength); next = (next + 1) % 4; };
  const ray = new THREE.Raycaster();
  /** where a click meets the plane of the sea, in disk units */
  const hit = (x: number, y: number) => {
    ray.setFromCamera(new THREE.Vector2(x, y), cam);
    const p = ray.ray.applyMatrix4(turn.matrixWorld.clone().invert()).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    return p && Math.hypot(p.x, p.z) < 1 ? p : null;
  };
  const pic: Picture = {
    scene, camera: cam, cell: s.cell ?? 9,
    size(w, h, dpr) {
      const k = w / h, hh = Math.max(hold[1], hold[0] / k);
      cam.left = -hh * k; cam.right = hh * k; cam.top = hh; cam.bottom = -hh;
      cam.updateProjectionMatrix();
      px.value = dpr * 1.05;
      // smaller pictures get finer marks
      pic.cell = clamp(w / 62, 7, s.cell ?? 11);
      rule(scene, w, h, dpr);
    },
    update(t, dt, still) {
      lean += (leanTo - lean) * (1 - Math.exp(-dt * 3));
      spin += speed * dt; speed *= Math.exp(-dt * 4);
      turn.rotation.y = (s.look + (still ? 0 : Math.sin(t * 0.22) * 9) + lean * 7 + spin) * D;
      const y = s.lift ?? 0.1;
      cam.position.set(0, y + Math.sin(tilt) * 10, Math.cos(tilt) * 10);
      cam.lookAt(0, y, 0);
      light.value.copy(LIGHT);
      own.value.copy(LIGHT).applyAxisAngle(new THREE.Vector3(0, 1, 0), -turn.rotation.y);
      for (const v of wave.value) v.z += dt;
    },
    point(x) { leanTo = x; },
    // it follows the hand, then coasts a little: speed is in degrees a second
    drag(dx) { spin += dx * 130; speed = clamp(dx * 800, -100, 100); },
    tap(x, y) { const p = hit(x, y); if (p) waveAt(p.x, p.z); },
    dispose() { scene.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh) { q.geometry.dispose(); (q.material as THREE.Material).dispose(); } }); },
  };
  return { pic, scene, turn, unit, heightAt, hit, waveAt, wave, look: s.look };
}
type Disk = Awaited<ReturnType<typeof disk>>;

/** run something before every picture */
function also(d: Disk, f: (t: number, dt: number, still: boolean) => void): Picture {
  const { update } = d.pic;
  d.pic.update = (t, dt, still) => { update?.(t, dt, still); f(t, dt, still); };
  return d.pic;
}
/** how far something has risen: it starts once the ground is printed */
const risen = (t: number, still: boolean, wait = 1.1, time = 1.9) => (still ? 1 : 1 - Math.pow(1 - clamp((t - wait) / time), 2.2));

/** stand something on the ground, turned towards the reader */
function stand(d: Disk, o: THREE.Object3D, p: LatLon, scale: number, yaw = 0) {
  const u = d.unit(p);
  o.position.set(u.x, d.heightAt(u), u.y);
  o.scale.setScalar(scale);
  o.rotation.y = (yaw - d.look) * D;
  d.turn.add(o);
  return o;
}

async function oahu() {
  const d = await disk({ map: 'oahu', mid: [21.475, -157.97], r: 40, ex: 3.4, step: 60, look: 32, sea: 0.66, full: 4200, tilt: 43, hold: [1.24, 1.0], lift: 0.02, cell: 12.5 });
  // bits of the drawing come loose at the rim, and drift back
  const N = 60, bits = new THREE.InstancedMesh(plusShape(), solid(), N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  bits.frustumCulled = false;
  d.scene.add(bits);
  const seed = Array.from({ length: N }, (_, i) => { const r = (k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }; return [r(1), r(2), r(3), r(4)]; });
  return also(d, (t, _, still) => {
    seed.forEach(([a, b, c, s], i) => {
      const life = still ? c : (t * 0.045 + c) % 1, far = out(life) * (0.08 + b * 0.3);
      const ang = (104 + a * 52) * D, r = 1.0 + far;
      v.set(Math.cos(ang) * r, -0.1 + life * (0.1 + s * 0.25), Math.sin(ang) * r);
      e.set(-0.9 + life * 1.4 * (s - 0.5), life * 2 * (b - 0.5), Math.PI / 4 + life * 3 * (a - 0.5));
      sc.setScalar((0.018 + s * 0.03) * Math.sin(Math.PI * clamp(life * 1.02)) * (still ? 1 : clamp((t - 1) / 1.5)));
      bits.setMatrixAt(i, m.compose(v, q.setFromEuler(e), sc));
    });
    bits.instanceMatrix.needsUpdate = true;
  });
}

async function koko() {
  const d = await disk({ map: 'oahu', mid: [21.2815, -157.6885], r: 3.6, ex: 1.35, step: 20, look: -24, sea: 0.6, full: 220, hold: [1.24, 1.12], lift: 0.3 });
  const g = new THREE.Group(), front = solid({ mid: 1 }), nums: { pair: THREE.Group[]; at: number }[] = [];
  for (const [i, [parts, x, h, mid]] of ([[ONE, -0.31, 0.46, 0.05], [TWO, 0.31, 0.21, 0.65]] as const).entries()) {
    const stage = box(0.58, h, 0.4, solid({ mid: 0.42 }));
    stage.position.set(x, h / 2, 0);
    const num = new THREE.Group();
    num.scale.setScalar(0.32);
    num.position.set(x - mid * 0.32, h + 0.32, 0);
    const pair = parts.map((p) => { const o = slab(p, 0.42, front); num.add(o); return o; });
    g.add(stage, num);
    nums.push({ pair, at: i });
  }
  stand(d, g, [21.2829, -157.6865], 0.92, 18);
  return also(d, (t, _, still) => {
    const k = risen(t, still);
    g.scale.set(0.92, 0.92 * Math.max(k, 0.001), 0.92);
    g.visible = k > 0;
    for (const { pair, at } of nums) {
      const c = ((t % 7) / 7 - 0.45 - at * 0.22) / 0.2, open = !still && c > 0 && c < 1 ? Math.pow(Math.sin(Math.PI * c), 2) : 0;
      pair[0].position.set(open * 0.16, open * 0.16, 0);
      pair[1].position.set(-open * 0.05, -open * 0.05, 0);
    }
  });
}

async function diamond() {
  const d = await disk({ map: 'oahu', mid: [21.2635, -157.806], r: 3.4, ex: 1.7, step: 20, look: 18, sea: 0.6, full: 300, hold: [1.24, 1.1], lift: 0.34 });
  const g = new THREE.Group(), mat = solid({ mid: 1 });
  const ks = K.map((p) => { const o = slab(p, 0.44, mat, 1.8); g.add(o); return o; });
  const way = [[1, 1], [-1, -1], [1, -1]] as const;
  const holder = new THREE.Group();
  holder.add(g);
  stand(d, holder, [21.2597, -157.8118], 0.44, 0);
  const stem = lines([0, 0, 0, 0, 1, 0], 1.8);
  holder.add(stem);
  return also(d, (t, _, still) => {
    const c = ((t % 8) / 8 - 0.6) / 0.24, open = !still && c > 0 && c < 1 ? Math.pow(Math.sin(Math.PI * c), 2) : 0;
    g.position.y = 1.85 + (still ? 0 : Math.sin(t * 0.9) * 0.05);
    stem.scale.y = 0.78 * risen(t, still, 0.9, 0.8);
    ks.forEach((o, i) => {
      const k = still ? 1 : out((t - 1.2 - i * 0.22) / 1.1);
      o.visible = k > 0.01;
      const f = (1 - k) * 1.8 + open * [0.2, 0.06, 0.2][i];
      o.position.set(way[i][0] * f, way[i][1] * f, 0);
    });
    g.rotation.y = still ? -0.4 : -0.4 + Math.sin(t * 0.4) * 0.25;
  });
}

async function city(name: string, cut: number, spec: DiskSpec, at: LatLon, tall: number) {
  const d = await disk(spec), rise = { value: 0 };
  const o = await building(name, solid({ rise, cut }));
  stand(d, o, at, tall);
  return also(d, (t, _, still) => { const k = risen(t, still); rise.value = k >= 1 ? 9 : -0.24 + k * 1.48; });
}
const seattle = () => city('space_needle', 0.5, { map: 'seattle', mid: [47.24, -122.08], r: 62, ex: 6.7, step: 260, look: 132, sea: 0.62, full: 260, tilt: 25, hold: [1.24, 1.06], lift: 0.42 }, [47.6205, -122.3493], 1.3);
const tokyo = () => city('tokyo_tower', 0.592, { map: 'tokyo', mid: [35.53, 139.27], r: 64, ex: 6.7, step: 230, look: 264, sea: 0.7, full: 1600, tilt: 25, hold: [1.24, 1.06], lift: 0.42 }, [35.6586, 139.7454], 1.36);

/** the bridge stands on its own piece of river; a touch lifts the road */
async function sacramento() {
  const d = await disk({ map: 'sacramento', mid: [38.66, -121.2], r: 68, ex: 5.5, step: 220, look: 62, hold: [1.24, 0.77], lift: 0.06, tilt: 30 });
  const rise = { value: 0 }, mat = solid({ rise }), g = new THREE.Group(), waves = stillWaves();
  const span = await building('bridge_span', mat);
  g.add(await building('bridge', mat), span);
  // it winds from rim to rim, narrowest under the bridge
  const bend = (z: number) => 0.2 * Math.sin(z * 2.6) - 0.03, half = (z: number) => 0.27 + 0.05 * Math.cos(z * 3.1 + 2.4);
  const strip: number[] = [], idx: number[] = [], M = 60;
  for (let i = 0; i <= M; i++) { const z = -1.15 + (i / M) * 2.3; strip.push(bend(z) - half(z), 0.006, z, bend(z) + half(z), 0.006, z); if (i < M) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const water = new THREE.BufferGeometry();
  water.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3));
  water.setIndex(idx);
  const river = new THREE.Mesh(water, tone(1, waves));
  g.add(river);
  stand(d, g, [38.5805, -121.5083], 1.3, 24);
  g.position.set(0, 0.035, 0.12);
  let road = 9, next = 0;
  const flood = (p: THREE.Vector3) => { waves.value[next].set(p.x, p.z, 0, 1); next = (next + 1) % 4; if (road > 6.4) road = 0; else if (road > 4.4) road = 1.6 * (1 - (road - 4.4) / 2); else if (road > 1.6) road = 1.6; };
  const { tap } = d.pic;
  d.pic.tap = (x, y) => {
    tap?.(x, y);
    const p = d.hit(x, y);
    if (p) flood(d.turn.localToWorld(p));
  };
  return also(d, (t, dt, still) => {
    const k = risen(t, still);
    rise.value = k >= 1 ? 9 : -0.52 + k * 1.28;
    (river.material as THREE.ShaderMaterial).uniforms.uFade.value = k;
    road += dt;
    if (!still && road > 14 && k >= 1) flood(g.localToWorld(new THREE.Vector3(0, 0, 0.42)));
    for (const w of waves.value) w.z += dt;
    span.position.y = (21.3 / 225) * (smooth(road / 1.6) - smooth((road - 4.4) / 2));
  });
}

/** one star, made three ways. set(0..2) picks the way */
async function craft(): Promise<Picture> {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30), wave = stillWaves();
  cam.position.z = 10;
  const soft = tone(0, wave), hard = solid({ mid: 1 });
  const flat = new THREE.Mesh(new THREE.ShapeGeometry(starShape, 40), soft), model = new THREE.Mesh(starSolid(), hard);
  const whole = new THREE.Group(), outline = lines(path(starPath.getSpacedPoints(160)), 1.8);
  whole.add(flat, model, outline);
  // the pen tool
  const pen = new THREE.Group(), tips = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const sq = (x: number, y: number, r: number) => [x - r, y - r, 0, x + r, y - r, 0, x + r, y - r, 0, x + r, y + r, 0, x + r, y + r, 0, x - r, y + r, 0, x - r, y + r, 0, x - r, y - r, 0];
  const p: number[] = [];
  for (const [x, y] of tips) { const a = x ? [x, -0.36, x, 0.36] : [-0.36, y, 0.36, y]; p.push(a[0], a[1], 0, a[2], a[3], 0, ...sq(x, y, 0.045), ...sq(a[0], a[1], 0.024), ...sq(a[2], a[3], 0.024)); }
  pen.add(lines(p, 1.5));
  // a screen for it to sit in: bar, picture, two lines of text, a button
  const ui = new THREE.Group(), W = 1.7, H = 1.12, u: number[] = [];
  const rect = (x0: number, y0: number, x1: number, y1: number) => u.push(x0, y0, 0, x1, y0, 0, x1, y0, 0, x1, y1, 0, x1, y1, 0, x0, y1, 0, x0, y1, 0, x0, y0, 0);
  rect(-W, -H, W, H); u.push(-W, H - 0.2, 0, W, H - 0.2, 0, -0.1, H - 0.2, 0, -0.1, -H, 0);
  for (let i = 0; i < 3; i++) rect(-W + 0.1 + i * 0.12, H - 0.125, -W + 0.15 + i * 0.12, H - 0.075);
  for (const [y, w] of [[0.42, 1.36], [0.28, 1.36], [0.14, 0.9]]) u.push(0.16, y, 0, 0.16 + w, y, 0);
  ui.add(lines(u, 1.5));
  const button = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.22), solid());
  button.position.set(0.47, -0.32, 0); button.rotation.x = 0;
  const title = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.16), solid());
  title.position.set(0.71, 0.66, 0);
  ui.add(button, title);
  scene.add(whole, pen, ui);
  let stage = 0, was = 0, k = 1, spin = 0, leanTo = 0, lean = 0;
  const weight = (i: number) => (i === stage ? smooth(k) : i === was ? 1 - smooth(k * 1.6) : 0);
  const pic: Picture = {
    scene, camera: cam, cell: 9,
    set(v) { if (v !== stage) { was = stage; stage = v; k = 0; } },
    size(w, h, dpr) {
      const a = w / h, hh = Math.max(1.32, 2.0 / a);
      cam.left = -hh * a; cam.right = hh * a; cam.top = hh; cam.bottom = -hh;
      cam.updateProjectionMatrix();
      pic.cell = clamp(w / 90, 8, 13);
      rule(scene, w, h, dpr);
    },
    update(t, dt, still) {
      k = still ? 1 : Math.min(k + dt / 0.9, 1);
      spin += dt; lean += (leanTo - lean) * (1 - Math.exp(-dt * 4));
      const a = weight(0), b = weight(1), c = weight(2);
      light.value.set(-0.62, 0.58, 0.53).normalize();
      whole.scale.setScalar(1 - b * 0.42);
      whole.position.set(-0.9 * b, -0.1 * b, 0);
      model.visible = c > 0.02; flat.visible = !model.visible;
      model.scale.z = Math.max(c, 0.02);
      outline.visible = c < 0.5;
      whole.rotation.set(c * 0.28, c * (still ? 0.6 : Math.sin(spin * 0.55) * 0.95 + lean * 0.4), 0);
      pen.visible = a > 0.01; pen.scale.setScalar(0.7 + a * 0.3);
      for (const o of pen.children) o.visible = a > 0.35;
      ui.visible = b > 0.01; ui.scale.set(0.9 + b * 0.1, Math.max(b, 0.001), 1);
    },
    point(x) { leanTo = x; },
    drag(dx) { lean += dx * 4; },
  };
  return pic;
}

export const figures: Record<FigId, () => Promise<Picture>> = { oahu, craft, koko, diamond, seattle, tokyo, sacramento };
/** paper turning into ink, with nothing in it */
export async function fade(): Promise<Picture> {
  const pic: Picture = { cell: 26, size(w) { pic.cell = clamp(w / 46, 15, 30); } };
  return pic;
}
