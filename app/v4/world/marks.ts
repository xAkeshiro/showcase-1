import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Slug } from '../lib/content';

export const INK = '#0b0c0f';
export const BLUE = '#0000ff';
export const PAPER = '#f3f4f6';

/** One project's mark. grow runs 0 to 1 as it assembles; t is seconds. */
export interface Mark {
  group: THREE.Group;
  update(t: number, grow: number, dt: number): void;
  /** a click, in the mark's own units */
  poke?(p: THREE.Vector3): void;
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

export async function loadMarks(): Promise<Record<Slug, Mark>> {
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

  // ---- a constellation of one star, filled and outlined
  const as = new THREE.Group();
  const star = part('star') as THREE.Mesh;
  const nodes: [number, number, number, number, boolean][] = [
    [0, 0, 0, 1, true],
    [1.55, 0.72, -0.2, 0.3, true],
    [2.05, -0.35, 0.3, 0.2, false],
    [-1.5, 0.62, 0.25, 0.24, false],
    [-2.0, -0.42, -0.2, 0.34, true],
    [-0.75, -1.12, 0.3, 0.18, false],
    [0.95, -1.05, -0.1, 0.26, true],
  ];
  const sm = nodes.map(([x, y, z, s, filled], i) => {
    const m = star.clone();
    m.material = i === 4 ? mats.blue : filled ? mats.ink : mats.plate;
    m.position.set(x, y, z);
    m.userData.s = s;
    as.add(m);
    return m;
  });
  const links = [[3, 0], [0, 1], [1, 2], [0, 6], [0, 5], [5, 4], [4, 3]];
  const lp = new Float32Array(links.length * 6);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(lp, 3).setUsage(THREE.DynamicDrawUsage));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: INK }));
  lines.frustumCulled = false;
  as.add(lines);
  const asterism: Mark = {
    group: as,
    update(t, grow) {
      sm.forEach((m, i) => {
        const g = out(span(grow, i ? 0.25 + i * 0.07 : 0, i ? 0.6 + i * 0.07 : 0.6));
        m.scale.setScalar(Math.max(g * m.userData.s, 0.0001));
        m.rotation.y = (i % 2 ? -1 : 1) * t * (i ? 0.7 : 0.45) + (1 - g) * 3;
      });
      links.forEach(([a, b], i) => {
        const g = out(span(grow, 0.45 + i * 0.05, 0.75 + i * 0.05));
        const A = sm[a].position, B = sm[b].position;
        lp.set([A.x, A.y, A.z, A.x + (B.x - A.x) * g, A.y + (B.y - A.y) * g, A.z + (B.z - A.z) * g], i * 6);
      });
      lg.attributes.position.needsUpdate = true;
      as.rotation.set(0, Math.sin(t * 0.28) * 0.5, 0);
    },
  };

  // ---- 13 by 8 points, as in the study
  const wv = new THREE.Group();
  const N = 13 * 8;
  const field = new THREE.InstancedMesh(new THREE.SphereGeometry(0.062, 14, 10), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.32 }), N);
  field.frustumCulled = false;
  wv.add(field);
  const ink = new THREE.Color('#0a0b0e'), blue = new THREE.Color(BLUE), mix = new THREE.Color(), m4 = new THREE.Matrix4(), hit = new THREE.Vector3();
  for (let i = 0; i < N; i++) field.setColorAt(i, ink);
  let since = 0;
  const from = new THREE.Vector2(0, 0);
  const wavelet: Mark = {
    group: wv,
    poke(p) {
      from.set(p.x, p.z);
      since = 0;
    },
    update(t, grow, dt) {
      since += dt;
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
        hit.set(x, wave * 0.62 + (1 - g) * -1.2, z);
        const s = g * (1 + wave * 0.9);
        m4.makeScale(s, s, s).setPosition(hit);
        field.setMatrixAt(i, m4);
        field.setColorAt(i, mix.copy(ink).lerp(blue, Math.min(wave * 1.6, 1)));
      }
      field.instanceMatrix.needsUpdate = true;
      if (field.instanceColor) field.instanceColor.needsUpdate = true;
      wv.rotation.set(0.62, 0.3 + Math.sin(t * 0.22) * 0.16, 0);
    },
  };

  return { kikaru, 'platinum-safety': platinum, asterism, wavelet };
}
