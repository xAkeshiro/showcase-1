import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { SiteId } from '../lib/content';

export const INK = '#0b0c0f';
export const BLUE = '#0000ff';
export const PAPER = '#f3f4f6';

/** The thing floating over a stop. grow runs 0 to 1 as it assembles; t is seconds. */
export interface Mark {
  group: THREE.Group;
  update(t: number, grow: number, dt: number): void;
  /** a click, in the mark's own units */
  poke?(p: THREE.Vector3): void;
  /** where its underside is, in its own units, for the stem to stop at */
  foot?: number;
}

const out = (x: number) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 4);
const span = (x: number, a: number, b: number) => (x - a) / (b - a);

/** a small photo studio: soft boxes in a pale room, so dark things have edges */
export function studio(gl: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#6d7178');
  const box = (w: number, h: number, x: number, y: number, z: number, i: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  box(9, 5, 0, 9, 1, 9);
  box(2, 11, -8, 1, 5, 7);
  box(1.2, 11, 8, 2, 3, 11);
  box(14, 2.5, 0, -7, 6, 1.6);
  box(12, 9, 0, 0, -10, 0.25);
  const pm = new THREE.PMREMGenerator(gl);
  const env = pm.fromScene(s, 0.03).texture;
  pm.dispose();
  return env;
}

export async function loadMarks(): Promise<Record<SiteId, Mark>> {
  const { scene } = await new GLTFLoader().loadAsync('/v4/marks.glb');
  const mats: Record<string, THREE.Material> = {
    ink: new THREE.MeshStandardMaterial({ color: '#0a0b0e', roughness: 0.3, metalness: 0.1 }),
    blue: new THREE.MeshStandardMaterial({ color: BLUE, emissive: BLUE, emissiveIntensity: 0.55, roughness: 0.4 }),
    metal: new THREE.MeshStandardMaterial({ color: '#c9ced6', roughness: 0.2, metalness: 1 }),
    plate: new THREE.MeshStandardMaterial({ color: '#dfe3e9', roughness: 0.36, metalness: 1 }),
  };
  const parts = new Map<string, THREE.Object3D>();
  scene.traverse((o) => {
    parts.set(o.name, o);
    const m = o as THREE.Mesh;
    if (m.isMesh) m.material = mats[(m.material as THREE.Material).name] ?? mats.ink;
  });
  const part = (n: string) => {
    const o = parts.get(n)!;
    o.removeFromParent();
    return o;
  };

  // ---- the K: three pieces that come in along its own 45 degree cuts
  const k = new THREE.Group();
  const ks = [part('k0'), part('k1'), part('k2')];
  const way = [new THREE.Vector3(1, 1, 0), new THREE.Vector3(-1, -1, 0), new THREE.Vector3(1, -1, 0)];
  k.add(...ks);
  const kikaru: Mark = {
    group: k,
    update(t, grow) {
      // every seven seconds the cuts open and shut again
      const c = (t % 7) / 7;
      const open = grow >= 1 ? Math.pow(Math.sin(Math.PI * Math.min(Math.max(span(c, 0.62, 0.84), 0), 1)), 2) : 0;
      ks.forEach((o, i) => {
        const g = out(span(grow, i * 0.14, 0.72 + i * 0.14));
        o.position.copy(way[i]).multiplyScalar((1 - g) * 2.4 + open * [0.2, 0.06, 0.2][i]);
        o.visible = grow > i * 0.14;
      });
      k.rotation.set(0.08, -0.42 + Math.sin(t * 0.45) * 0.26 + (1 - out(grow)) * 1.4, 0);
    },
  };

  // ---- the member badge
  const sh = new THREE.Group();
  const rim = part('sh_rim'), plate = part('sh_plate'), stars = part('sh_stars'), wl = part('sh_wingL'), wr = part('sh_wingR');
  sh.add(rim, plate, stars, wl, wr);
  const platinum: Mark = {
    group: sh,
    update(t, grow) {
      const a = out(span(grow, 0, 0.6)), b = out(span(grow, 0.25, 0.85)), c = out(span(grow, 0.5, 1));
      rim.scale.setScalar(a);
      plate.scale.setScalar(a);
      plate.position.z = (1 - b) * -0.8;
      wl.position.x = (1 - b) * 0.9;
      wr.position.x = -(1 - b) * 0.9;
      wl.visible = wr.visible = b > 0.02;
      stars.scale.setScalar(Math.max(c, 0.001));
      stars.position.z = (1 - c) * 1.2;
      sh.rotation.set(0.04, Math.sin(t * 0.5) * 0.55 + (1 - a) * 2.4, 0);
    },
  };

  // ---- first and second place: two steps of a podium, each number opening
  // along its cut in turn
  const nu = new THREE.Group();
  const block = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const steps = [{ n: 1, x: -0.62, h: 0.92 }, { n: 2, x: 0.62, h: 0.42 }].map(({ n, x, h }) => {
    const g = new THREE.Group(), stand = new THREE.Mesh(block, mats.ink), edge = new THREE.Mesh(block, mats.blue);
    const num = new THREE.Group(), pair = [part(`n${n}a`), part(`n${n}b`)];
    num.add(...pair);
    num.scale.setScalar(0.66);
    g.add(stand, edge, num);
    g.position.set(x, -1.3, 0);
    nu.add(g);
    return { h, stand, edge, num, pair, mid: n === 1 ? 0.05 : 0.65 };
  });
  const cyberpatriot: Mark = {
    group: nu,
    foot: 1.3,
    update(t, grow) {
      const c = (t % 6) / 6;
      steps.forEach(({ h, stand, edge, num, pair, mid }, n) => {
        const up = out(span(grow, n * 0.14, 0.55 + n * 0.14)), tall = Math.max(h * up, 0.001);
        stand.scale.set(1.16, tall, 0.62);
        edge.scale.set(1.16, 0.045, 0.62);
        edge.position.y = tall;
        num.position.set(-mid * 0.66, tall + 0.045 + 0.66, 0);
        const x = span(c, 0.3 + n * 0.3, 0.52 + n * 0.3);
        const open = grow >= 1 && x > 0 && x < 1 ? Math.pow(Math.sin(Math.PI * x), 2) : 0;
        pair.forEach((o, i) => {
          const g = out(span(grow, 0.2 + n * 0.16 + i * 0.08, 0.76 + n * 0.16 + i * 0.08));
          o.position.set(1, 1, 0).multiplyScalar((i ? -1 : 1) * ((1 - g) * 2 + open * 0.16));
          o.visible = grow > 0.2 + n * 0.16 + i * 0.08;
        });
      });
      nu.rotation.set(0.06, -0.3 + Math.sin(t * 0.45) * 0.24 + (1 - out(grow)) * 1.2, 0);
    },
  };

  // ---- four event signs, one for each association. They turn in sequence
  const pa = new THREE.Group();
  const sign = part('panel');
  const signs = [0, 1, 2, 3].map((i) => {
    const o = sign.clone();
    o.position.x = (i - 1.5) * 0.78;
    pa.add(o);
    return o;
  });
  const seattle: Mark = {
    group: pa,
    update(t, grow) {
      const c = (t % 6.4) / 0.8;
      signs.forEach((o, i) => {
        const g = out(span(grow, i * 0.13, 0.6 + i * 0.13));
        const turn = c - i * 0.5, back = turn - 4;
        const half = (x: number) => { const k = Math.min(Math.max(x, 0), 1); return k * k * (3 - 2 * k); };
        o.rotation.y = 0.5 + (half(turn) + half(back)) * Math.PI + (1 - g) * 2.4;
        o.position.y = (1 - g) * -1.6;
        o.scale.setScalar(Math.max(g, 0.001));
        o.visible = g > 0;
      });
      pa.rotation.set(0.05, Math.sin(t * 0.4) * 0.16, 0);
    },
  };

  // ---- one star, made three ways: drawn, laid out, modelled
  const cr = new THREE.Group();
  const STAGE = [2.6, 2.6, 4.6], LOOP = STAGE[0] + STAGE[1] + STAGE[2];
  const tip = [[0, 1], [1, 0], [0, -1], [-1, 0]], IN = 0.13;
  const path = new THREE.CurvePath<THREE.Vector3>();
  const shape = new THREE.Shape().moveTo(0, 1);
  tip.forEach(([x, y], i) => {
    const [X, Y] = tip[(i + 1) % 4];
    path.add(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, y, 0), new THREE.Vector3((x + X) * IN, (y + Y) * IN, 0), new THREE.Vector3(X, Y, 0)));
    shape.quadraticCurveTo((x + X) * IN, (y + Y) * IN, X, Y);
  });
  const flatInk = new THREE.MeshBasicMaterial({ color: INK, side: THREE.DoubleSide }), flatBlue = new THREE.MeshBasicMaterial({ color: BLUE });
  const wire = new THREE.TubeGeometry(path, 240, 0.017, 6, false), drawn = new THREE.Mesh(wire, flatBlue);
  const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), flatInk);
  // the same outline with a raised middle: eight facets that catch the light
  const pts = path.getSpacedPoints(96), solidPos: number[] = [];
  for (const z of [1, -1])
    for (let i = 0; i < 96; i++) {
      const a = pts[i], b = pts[i + 1], [p, q] = z > 0 ? [b, a] : [a, b];
      solidPos.push(0, 0, 0.3 * z, p.x, p.y, 0, q.x, q.y, 0);
    }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(solidPos, 3));
  sg.computeVertexNormals();
  const solid = new THREE.Mesh(sg, mats.ink);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const bar = (w: number, h: number, x: number, y: number, m = flatBlue) => {
    const b = new THREE.Mesh(box, m);
    b.scale.set(w, h, 0.012);
    b.position.set(x, y, 0.02);
    b.userData = { w, h };
    return b;
  };
  // the pen tool's handles, then the frame it is laid out in
  const pen = tip.flatMap(([x, y]) => [bar(x ? 0.012 : 0.62, x ? 0.62 : 0.012, x, y), bar(0.09, 0.09, x, y), ...[-0.31, 0.31].map((d) => bar(0.055, 0.055, x ? x : d, x ? d : y))]);
  const E = 1.16;
  const frame = [bar(2 * E, 0.012, 0, E), bar(2 * E, 0.012, 0, -E), bar(0.012, 2 * E, E, 0), bar(0.012, 2 * E, -E, 0), bar(2 * E, 0.007, 0, 0), bar(0.007, 2 * E, 0, 0), ...[-1, 1].flatMap((x) => [-1, 1].map((y) => bar(0.11, 0.11, x * E, y * E)))];
  cr.add(drawn, fill, solid, ...pen, ...frame);
  const pop = (list: THREE.Mesh[], k: (i: number) => number) => list.forEach((b, i) => {
    const g = out(k(i));
    b.visible = g > 0.01;
    b.scale.set(b.userData.w * g, b.userData.h * g, 0.012);
  });
  let clock = 0;
  const craft: Mark = {
    group: cr,
    foot: 1.3,
    poke() {
      // on to the next way of making it
      const at = clock % LOOP;
      clock += (at < STAGE[0] ? STAGE[0] : at < STAGE[0] + STAGE[1] ? STAGE[0] + STAGE[1] : LOOP) - at;
    },
    update(t, grow, dt) {
      if (grow <= 0.02) clock = 0;
      clock += dt;
      const s = (clock || 7.4) % LOOP;
      const a = s / STAGE[0], b = (s - STAGE[0]) / STAGE[1], c = (s - STAGE[0] - STAGE[1]) / STAGE[2];
      const rise = Math.min(Math.max(c / 0.3, 0), 1), fall = Math.min(Math.max((c - 0.86) / 0.14, 0), 1);
      const deep = out(rise) * (1 - fall * fall * (3 - 2 * fall));
      wire.setDrawRange(0, Math.floor(Math.min(Math.max(a * 1.5, 0), 1) * 240) * 36);
      drawn.visible = c < 0;
      pop(pen, (i) => (b < 0 ? (a - 0.08 - Math.floor(i / 4) * 0.13) * 3 : 1 - b * 5));
      pop(frame, (i) => (c < 0 ? (b - 0.12 - i * 0.03) * 2.4 : 1 - c * 8));
      fill.visible = b > 0 && deep < 0.02;
      fill.scale.setScalar(Math.max(out(b * 2.2), 0.001));
      solid.visible = deep >= 0.02;
      solid.scale.z = Math.max(deep, 0.02);
      // flat work faces you; the model turns
      const turn = Math.min(Math.max((c - 0.05) / 0.88, 0), 1);
      solid.rotation.y = turn * turn * (3 - 2 * turn) * Math.PI * 2;
      cr.rotation.set(0, Math.sin(t * 0.5) * 0.12, 0);
      cr.scale.multiplyScalar(0.001 + out(grow));
    },
  };

  // ---- 13 by 8 points: a grid by code, a star by hand, and back
  const wv = new THREE.Group();
  const N = 13 * 8, TILT = 0.62;
  const field = new THREE.InstancedMesh(new THREE.SphereGeometry(0.062, 14, 10), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.32 }), N);
  field.frustumCulled = false;
  wv.add(field);
  const ink = new THREE.Color('#0a0b0e'), blue = new THREE.Color(BLUE), mix = new THREE.Color(), m4 = new THREE.Matrix4(), hit = new THREE.Vector3();
  for (let i = 0; i < N; i++) field.setColorAt(i, ink);
  // the star's points, ring inside ring, stood upright against the tilt of the grid
  const starAt: THREE.Vector3[] = [];
  for (const [n, k] of [[44, 1], [32, 0.7], [18, 0.42], [9, 0.18], [1, 0]])
    for (const p of path.getSpacedPoints(n).slice(0, n)) starAt.push(p.clone().multiplyScalar(k * 1.22).add(new THREE.Vector3(0, 0.22, 0)).applyAxisAngle(new THREE.Vector3(1, 0, 0), -TILT));
  // each point of the grid takes the free place nearest its own direction
  const order = Array.from({ length: N }, (_, i) => ({ i, a: Math.atan2(3.5 - Math.floor(i / 13), (i % 13) - 6) })).sort((p, q) => p.a - q.a);
  const spot = starAt.map((p, j) => ({ j, a: Math.atan2(p.y, p.x) })).sort((p, q) => p.a - q.a);
  const place: THREE.Vector3[] = [], core: number[] = [];
  order.forEach((o, k) => { place[o.i] = starAt[spot[k].j]; core[o.i] = spot[k].j >= 94 ? 1 : 0; });
  let since = 0, beat = 0;
  const from = new THREE.Vector2(0, 0);
  const artCode: Mark = {
    group: wv,
    foot: 0.5,
    poke(p) {
      from.set(p.x, p.z);
      since = 0;
      // stay a grid long enough to watch the wave cross it
      if (beat % 11 > 3.5) beat = 0;
    },
    update(t, grow, dt) {
      since += dt;
      if (grow <= 0.02) beat = 0;
      beat += dt;
      const c = beat % 11, soft = (x: number) => { const k = Math.min(Math.max(x, 0), 1); return k * k * k * (k * (k * 6 - 15) + 10); };
      if (since > 5.5) {
        since = 0;
        from.set(Math.sin(t * 1.7) * 1.4, Math.cos(t * 2.3) * 0.8);
      }
      for (let i = 0; i < N; i++) {
        const x = ((i % 13) - 6) * 0.27, z = (Math.floor(i / 13) - 3.5) * 0.27;
        const d = Math.hypot(x - from.x, z - from.y);
        const w = d - since * 1.9;
        const wave = Math.exp(-w * w * 7) * Math.exp(-since * 0.42);
        const g = out(span(grow, 0.02 + d * 0.12, 0.5 + d * 0.12));
        const late = (i % 13) * 0.035;
        const made = soft((c - 4.6 - late) / 1.3) * (1 - soft((c - 9.2 - late) / 1.2));
        hit.set(x, wave * 0.62 + (1 - g) * -1.2, z).lerp(place[i], made);
        const s = g * (1 + wave * 0.9 * (1 - made));
        m4.makeScale(s, s, s).setPosition(hit);
        field.setMatrixAt(i, m4);
        field.setColorAt(i, mix.copy(ink).lerp(blue, Math.min(Math.max(wave * 1.6, made * core[i]), 1)));
      }
      field.instanceMatrix.needsUpdate = true;
      if (field.instanceColor) field.instanceColor.needsUpdate = true;
      wv.rotation.set(TILT, 0.24 + Math.sin(t * 0.22) * 0.16, 0);
    },
  };

  // turned to the camera first, tilted after
  for (const g of [k, sh, nu, pa, cr, wv]) g.rotation.order = 'YXZ';
  return { craft, cyberpatriot, kikaru, seattle, tokyo: platinum, 'art-code': artCode };
}
