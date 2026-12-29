import * as THREE from 'three';
import { maps, toKm, type LatLon, type MapId } from '../../v4/lib/geo';
import type { FigId } from '../lib/content';
import { ground } from './ground';
import { K, ONE, TWO, box, building, lines, path, plusShape, reveal, rule, slab, solid, starPath, starShape, starSolid, stillWaves, tone, type Uniform } from './models';
import { groundFrag, groundVert } from './shaders';
import { light, pass, type Picture, type View } from './stage';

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
  /** how much closer one gets while its scene is scrolled */
  near?: number;
}
/** everything turns by itself: degrees a second, and how far before its best side it starts */
const SPIN = 10, EARLY = 34;
/** fit a box of the canvas around the middle of a camera's view */
function frame(cam: THREE.OrthographicCamera, v: View, hold: [number, number], near = 1) {
  const k = Math.min(v.bw / (2 * hold[0]), v.bh / (2 * hold[1])) * near;
  cam.left = -v.cx / k; cam.right = (v.w - v.cx) / k; cam.top = v.cy / k; cam.bottom = -(v.h - v.cy) / k;
  cam.updateProjectionMatrix();
}
/** a stretch of the scroll, eased out: 0 before a, 1 after b */
const part = (q: number, a: number, b: number) => 1 - Math.pow(1 - clamp((q - a) / (b - a)), 1.8);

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
  let lean = 0, leanTo = 0, spin = -EARLY, speed = 0, next = 0, look: View | null = null, near = 0;
  const waveAt = (x: number, z: number, strength = 1) => { wave.value[next].set(x, z, 0, strength); next = (next + 1) % 4; };
  const ray = new THREE.Raycaster();
  /** where a click meets the plane of the sea, in disk units */
  const hit = (x: number, y: number) => {
    ray.setFromCamera(new THREE.Vector2(x, y), cam);
    const p = ray.ray.applyMatrix4(turn.matrixWorld.clone().invert()).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    return p && Math.hypot(p.x, p.z) < 1 ? p : null;
  };
  const pic: Picture = {
    scene, camera: cam,
    view(v) {
      look = v; near = 0;
      px.value = v.dpr * 1.05;
      rule(scene, v.w, v.h, v.dpr);
    },
    enter() { spin = -EARLY; speed = 0; },
    update(_t, dt, still, q) {
      const z = 1 + ((s.near ?? 1.12) - 1) * smooth(q) * (look && look.w < 700 ? 0.25 : 1);
      if (look && z !== near) { near = z; frame(cam, look, hold, z); }
      lean += (leanTo - lean) * (1 - Math.exp(-dt * 3));
      spin = still ? 0 : spin + (SPIN + speed) * dt; speed *= Math.exp(-dt * 4);
      turn.rotation.y = (s.look + lean * 5 + spin) * D;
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
  };
  return { pic, scene, turn, unit, heightAt, hit, waveAt, wave, look: s.look };
}
type Disk = Awaited<ReturnType<typeof disk>>;

/** run something before every picture */
function also(d: Disk, f: (t: number, dt: number, still: boolean, q: number) => void): Picture {
  const { update } = d.pic;
  d.pic.update = (t, dt, still, q) => { update(t, dt, still, q); f(t, dt, still, q); };
  return d.pic;
}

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
  const d = await disk({ map: 'oahu', mid: [21.475, -157.97], r: 40, ex: 3.4, step: 60, look: 58, sea: 0.66, full: 4200, tilt: 43, hold: [1.24, 1.0], lift: 0.02, near: 1.3 });
  // bits of the drawing come loose at the rim, and drift back
  const N = 60, bits = new THREE.InstancedMesh(plusShape(), solid(), N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  bits.frustumCulled = false;
  d.scene.add(bits);
  const seed = Array.from({ length: N }, (_, i) => { const r = (k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }; return [r(1), r(2), r(3), r(4)]; });
  return also(d, (t, _, still, scroll) => {
    seed.forEach(([a, b, c, s], i) => {
      // scrolling pulls more of it loose
      const life = still ? c : (t * 0.03 + c) % 1, far = out(life) * (0.08 + b * 0.3) * (1 + scroll * 1.5);
      const ang = (92 + a * 52) * D, r = 1.0 + far;
      v.set(Math.cos(ang) * r, -0.1 + life * (0.1 + s * 0.25), Math.sin(ang) * r);
      e.set(-0.9 + life * 1.4 * (s - 0.5), life * 2 * (b - 0.5), Math.PI / 4 + life * 3 * (a - 0.5));
      sc.setScalar((0.018 + s * 0.03) * Math.sin(Math.PI * clamp(life * 1.02)) * (1 + scroll * 0.7));
      bits.setMatrixAt(i, m.compose(v, q.setFromEuler(e), sc));
    });
    bits.instanceMatrix.needsUpdate = true;
  });
}

async function koko() {
  const d = await disk({ map: 'oahu', mid: [21.2815, -157.6885], r: 3.6, ex: 1.35, step: 20, look: -24, sea: 0.6, full: 220, hold: [1.24, 1.12], lift: 0.3 });
  const g = new THREE.Group(), front = solid({ mid: 1 }), nums: { stage: THREE.Group; h: number; num: THREE.Group; pair: THREE.Group[]; at: number }[] = [];
  for (const [i, [parts, x, h, mid]] of ([[ONE, -0.31, 0.46, 0.05], [TWO, 0.31, 0.21, 0.65]] as const).entries()) {
    const stage = box(0.58, h, 0.4, solid({ mid: 0.42 }));
    stage.position.set(x, h / 2, 0);
    const num = new THREE.Group();
    num.scale.setScalar(0.32);
    num.position.set(x - mid * 0.32, h + 0.32, 0);
    const pair = parts.map((p) => { const o = slab(p, 0.42, front); num.add(o); return o; });
    g.add(stage, num);
    nums.push({ stage, h, num, pair, at: i });
  }
  stand(d, g, [21.2829, -157.6865], 0.92, 18);
  return also(d, (_t, _d, _s, q) => {
    // first one step and its number, then the other
    for (const { stage, h, num, pair, at } of nums) {
      const k = part(q, 0.14 + at * 0.2, 0.32 + at * 0.2), n = part(q, 0.24 + at * 0.2, 0.46 + at * 0.2);
      stage.visible = k > 0.01; stage.scale.y = Math.max(k, 0.001); stage.position.y = (h * k) / 2;
      num.visible = n > 0.01; num.scale.setScalar(0.32 * Math.max(n, 0.001));
      num.position.y = h * k + 0.32 * n;
      pair[0].position.set((1 - n) * 0.9, (1 - n) * 0.9, 0);
      pair[1].position.set((n - 1) * 0.9, (n - 1) * 0.9, 0);
    }
  });
}

async function diamond() {
  const d = await disk({ map: 'oahu', mid: [21.2635, -157.806], r: 3.4, ex: 1.7, step: 20, look: 18, sea: 0.6, full: 300, hold: [1.24, 1.1], lift: 0.34 });
  const g = new THREE.Group(), mat = solid({ mid: 1 });
  const ks = K.map((p) => { const o = slab(p, 0.44, mat, 1.8); g.add(o); return o; });
  const way = [[1, 1], [-1, -1], [1, -1]] as const;
  let face = -0.9;
  const holder = new THREE.Group();
  holder.add(g);
  stand(d, holder, [21.2597, -157.8118], 0.44, 0);
  const stem = lines([0, 0, 0, 0, 1, 0], 1.8);
  holder.add(stem);
  return also(d, (t, dt, still, q) => {
    // the pieces come in along the cuts; later the cuts open and shut once
    const c = (q - 0.66) / 0.24, open = c > 0 && c < 1 ? Math.pow(Math.sin(Math.PI * c), 2) : 0;
    g.position.y = 1.85 + (still ? 0 : Math.sin(t * 0.9) * 0.05);
    stem.scale.y = 0.78 * Math.max(part(q, 0.1, 0.22), 0.001);
    ks.forEach((o, i) => {
      const k = part(q, 0.16 + i * 0.09, 0.4 + i * 0.09);
      o.visible = k > 0.01;
      const f = (1 - k) * 2.6 + open * [0.34, 0.1, 0.34][i];
      o.position.set(way[i][0] * f, way[i][1] * f, 0);
    });
    // on top of the turning ground, a slow turn of its own
    face = still ? -0.4 : q < 0.1 ? -0.9 : face + dt * 0.24;
    g.rotation.y = face;
  });
}

async function city(name: string, cut: number, spec: DiskSpec, at: LatLon, tall: number) {
  const d = await disk(spec), rise = { value: 0 };
  const o = await building(name, solid({ rise, cut }));
  stand(d, o, at, tall);
  return also(d, (_t, _d, _s, q) => { const k = clamp((q - 0.04) / 0.44); rise.value = k >= 1 ? 9 : -0.24 + k * 1.48; });
}
const seattle = () => city('space_needle', 0.5, { map: 'seattle', mid: [47.24, -122.08], r: 62, ex: 6.7, step: 260, look: 132, sea: 0.62, full: 260, tilt: 25, hold: [1.24, 1.06], lift: 0.42 }, [47.6205, -122.3493], 1.3);
const tokyo = () => city('tokyo_tower', 0.592, { map: 'tokyo', mid: [35.53, 139.27], r: 64, ex: 6.7, step: 230, look: 264, sea: 0.7, full: 1600, tilt: 25, hold: [1.24, 1.06], lift: 0.42 }, [35.6586, 139.7454], 1.36);

/** the bridge stands on its own piece of river; a touch lifts the road */
async function california() {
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
  let road = 9, next = 0, was = 0;
  const flood = (p: THREE.Vector3) => { waves.value[next].set(p.x, p.z, 0, 1); next = (next + 1) % 4; if (road > 6.4) road = 0; else if (road > 4.4) road = 1.6 * (1 - (road - 4.4) / 2); else if (road > 1.6) road = 1.6; };
  const { tap } = d.pic;
  d.pic.tap = (x, y) => {
    tap?.(x, y);
    const p = d.hit(x, y);
    if (p) flood(d.turn.localToWorld(p));
  };
  return also(d, (_t, dt, _s, q) => {
    const k = clamp((q - 0.04) / 0.36);
    rise.value = k >= 1 ? 9 : -0.52 + k * 1.28;
    (river.material as THREE.ShaderMaterial).uniforms.uFade.value = k;
    // scrolling lifts the road and sends a wave under it; so does a touch
    if (was < 0.5 && q >= 0.5) { road = 9; flood(g.localToWorld(new THREE.Vector3(0, 0, 0.5))); road = 9; }
    was = q;
    road += dt;
    for (const w of waves.value) w.z += dt;
    const touched = smooth(road / 1.6) - smooth((road - 4.4) / 2), scrolled = smooth((q - 0.48) / 0.12) - smooth((q - 0.76) / 0.1);
    span.position.y = (21.3 / 225) * Math.max(touched, scrolled);
  });
}

/** one star, made three ways: drawn, then laid out, then modelled */
async function craft(): Promise<Picture> {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30), wave = stillWaves();
  cam.position.z = 10;
  const soft = tone(0, wave), hard = solid({ mid: 1 });
  const flat = new THREE.Mesh(new THREE.ShapeGeometry(starShape, 40), soft), model = new THREE.Mesh(starSolid(), hard);
  const whole = new THREE.Group(), outline = lines(path(starPath.getSpacedPoints(200)), 1.8);
  whole.add(flat, model, outline);
  // the pen tool: a handle for each point, in the order the pen gets there
  const sq = (x: number, y: number, r: number) => [x - r, y - r, 0, x + r, y - r, 0, x + r, y - r, 0, x + r, y + r, 0, x + r, y + r, 0, x - r, y + r, 0, x - r, y + r, 0, x - r, y - r, 0];
  const pens = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([x, y]) => {
    const a = x ? [0, -0.36, 0, 0.36] : [-0.36, 0, 0.36, 0], o = new THREE.Group();
    o.add(lines([a[0], a[1], 0, a[2], a[3], 0, ...sq(0, 0, 0.045), ...sq(a[0], a[1], 0.024), ...sq(a[2], a[3], 0.024)], 1.5));
    o.position.set(x, y, 0);
    return o;
  });
  // a screen for it to sit in: bar, picture, title, three lines of text, a button
  const ui = new THREE.Group(), W = 1.32, H = 1, u: number[] = [];
  const rect = (x0: number, y0: number, x1: number, y1: number) => u.push(x0, y0, 0, x1, y0, 0, x1, y0, 0, x1, y1, 0, x1, y1, 0, x0, y1, 0, x0, y1, 0, x0, y0, 0);
  rect(-W, -H, W, H); u.push(-W, H - 0.18, 0, W, H - 0.18, 0, 0.02, H - 0.18, 0, 0.02, -H, 0);
  for (let i = 0; i < 3; i++) rect(-W + 0.08 + i * 0.11, H - 0.115, -W + 0.13 + i * 0.11, H - 0.065);
  for (const [y, w] of [[0.3, 1], [0.16, 1], [0.02, 0.66]]) u.push(0.17, y, 0, 0.17 + w, y, 0);
  const wire = lines(u, 1.5), button = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.2), solid()), title = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.15), solid());
  button.position.set(0.43, -0.42, 0); title.position.set(0.59, 0.54, 0);
  ui.add(wire, button, title);
  scene.add(whole, ui, ...pens);
  let leanTo = 0, lean = 0, turn = 0, look: View | null = null;
  return {
    scene, camera: cam,
    view(v) { look = v; frame(cam, look, [1.46, 1.3]); rule(scene, v.w, v.h, v.dpr); },
    update(_t, dt, still, q) {
      lean += (leanTo - lean) * (1 - Math.exp(-dt * 4));
      const drawn = clamp((q - 0.04) / 0.16), a = 1 - smooth((q - 0.34) / 0.07), b = smooth((q - 0.36) / 0.1) - smooth((q - 0.63) / 0.08), c = smooth((q - 0.65) / 0.1);
      light.value.set(-0.66, 0.62, 0.42).normalize();
      reveal(outline, drawn);
      soft.uniforms.uFade.value = smooth((q - 0.15) / 0.11);
      pens.forEach((o, i) => { const k = part(q, 0.03 + i * 0.04, 0.09 + i * 0.04) * a; o.visible = k > 0.02; o.scale.setScalar(Math.max(k, 0.001)); });
      whole.scale.setScalar(1 - b * 0.46);
      whole.position.set(-0.65 * b, -0.09 * b, 0);
      model.visible = c > 0.02; flat.visible = !model.visible;
      model.scale.z = Math.max(c, 0.02);
      outline.visible = c < 0.5;
      // once it is a model it turns by itself; on the way back it unwinds to face you
      if (still) turn = 0.6; else if (c < 0.02) turn = -0.5; else if (c > 0.999) { turn += dt * 0.6; if (turn > Math.PI) turn -= Math.PI * 2; }
      whole.rotation.set(c * 0.28, c * (turn + lean * 0.35), 0);
      ui.visible = b > 0.01;
      reveal(wire, b * 1.05);
      title.scale.x = button.scale.x = Math.max(smooth((b - 0.5) * 2), 0.001);
    },
    point(x) { leanTo = x; },
    drag(dx) { lean += dx * 4; },
  };
}

export const figures: Record<FigId, () => Promise<Picture>> = { oahu, craft, koko, diamond, seattle, tokyo, california };
