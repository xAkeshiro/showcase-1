import * as THREE from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { flatFrag, solidFrag, solidVert } from './shaders';
import { LINES, light, pass } from './stage';

type Pt = [number, number];
export type Uniform<T> = { value: T };

/** rise: how much of it is drawn, along 45 degrees. mid: halftone on its half-lit faces, 0 for fine things */
export function solid(o: { rise?: Uniform<number>; cut?: number; mid?: number } = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: solidVert, fragmentShader: solidFrag, side: THREE.DoubleSide,
    uniforms: { uPass: pass, uLight: light, uRise: o.rise ?? { value: 9 }, uCut: { value: o.cut ?? 99 }, uMid: { value: o.mid ?? 0 } },
  });
}
/** kind 0 is the star's soft tone, kind 1 is water */
export function tone(kind: 0 | 1, wave: Uniform<THREE.Vector4[]>) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: solidVert, fragmentShader: flatFrag, side: THREE.DoubleSide,
    uniforms: { uPass: pass, uKind: { value: kind }, uFade: { value: 1 }, uWave: wave },
  });
}
export const stillWaves = (): Uniform<THREE.Vector4[]> => ({ value: [0, 1, 2, 3].map(() => new THREE.Vector4(9, 9, 99, 0)) });

/** crisp lines with a real width; css pixels */
export function lines(points: number[], width: number) {
  const g = new LineSegmentsGeometry();
  g.setPositions(points);
  const m = new LineMaterial({ color: 0xff0000, linewidth: width, toneMapped: false });
  const l = new LineSegments2(g, m);
  l.layers.set(LINES);
  l.frustumCulled = false;
  l.userData.width = width;
  return l;
}
/** show only the first part of a set of lines, 0 to 1 */
export const reveal = (l: THREE.Object3D, k: number) => { const g = (l as LineSegments2).geometry as THREE.InstancedBufferGeometry; g.instanceCount = Math.round(g.attributes.instanceStart.count * Math.min(Math.max(k, 0), 1)); };
/** line widths are in device pixels, so they follow the size of the picture */
export function rule(root: THREE.Object3D, w: number, h: number, dpr: number) {
  root.traverse((o) => {
    const l = o as LineSegments2;
    if (!l.isLineSegments2) return;
    l.material.resolution.set(w * dpr, h * dpr);
    l.material.linewidth = l.userData.width * dpr;
  });
}
export const path = (pts: THREE.Vector3[], closed = false) => {
  const out: number[] = [];
  for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) out.push(...pts[i].toArray(), ...pts[(i + 1) % pts.length].toArray());
  return out;
};

/** a flat outline given thickness, with its edges inked */
export function slab(pts: Pt[], depth: number, mat: THREE.Material, width = 1.6) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
  const o = new THREE.Group();
  o.add(new THREE.Mesh(g, mat), lines(Array.from(new THREE.EdgesGeometry(g, 20).attributes.position.array), width));
  return o;
}
export function box(w: number, h: number, d: number, mat: THREE.Material, width = 1.6) {
  const g = new THREE.BoxGeometry(w, h, d), o = new THREE.Group();
  o.add(new THREE.Mesh(g, mat), lines(Array.from(new THREE.EdgesGeometry(g).attributes.position.array), width));
  return o;
}

// ---- Eden's Kikaru K, from the original drawing, two units tall
const px = (l: Pt[]) => l.map(([x, y]) => [(x - 745) / 433, (593 - y) / 433] as Pt);
export const K = [
  px([[214, 160], [360, 160], [214, 306]]),
  px([[214, 436], [361, 292], [361, 628], [800, 160], [1020, 160], [214, 1012]]),
  px([[786, 536], [1276, 1026], [1004, 1026], [654, 668]]),
];
// ---- 1 and 2, cut once like the K
const G = 0.05;
export const ONE: Pt[][] = [
  [[0, -0.5 + G], [0.5, G], [0.5, 1], [0.1, 1], [-0.4, 0.5], [-0.4, -0.05], [0, 0.35]],
  [[0, -1], [0.5, -1], [0.5, -G], [0, -0.5 - G]],
];
export const TWO: Pt[][] = [
  [[0, 0.54], [0.19 - G, 0.54], [0.65 - G, 1], [0, 1]],
  [[0.65 + G, 1], [0.19 + G, 0.54], [0.84, 0.54], [0.84, 0.29], [0, -0.55], [0, -1], [1.3, -1], [1.3, -0.54], [0.71, -0.54], [1.3, 0.05], [1.3, 0.7], [1, 1]],
];

// ---- the four-point star: its outline, and the same outline raised in the middle
const TIP: Pt[] = [[0, 1], [1, 0], [0, -1], [-1, 0]], IN = 0.13;
export const starPath = new THREE.CurvePath<THREE.Vector3>();
export const starShape = new THREE.Shape().moveTo(0, 1);
TIP.forEach(([x, y], i) => {
  const [X, Y] = TIP[(i + 1) % 4];
  starPath.add(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, y, 0), new THREE.Vector3((x + X) * IN, (y + Y) * IN, 0), new THREE.Vector3(X, Y, 0)));
  starShape.quadraticCurveTo((x + X) * IN, (y + Y) * IN, X, Y);
});
export function starSolid(raise = 0.34) {
  const p = starPath.getSpacedPoints(96), out: number[] = [];
  for (const z of [1, -1]) for (let i = 0; i < 96; i++) {
    const [a, b] = z > 0 ? [p[i + 1], p[i]] : [p[i], p[i + 1]];
    out.push(0, 0, raise * z, a.x, a.y, 0, b.x, b.y, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return g;
}

/** a plus with thickness: the bits that come loose from a drawing */
export function plusShape(k = 1 / 3) {
  const a = 1, b = k, p: Pt[] = [[-b, -a], [b, -a], [b, -b], [a, -b], [a, b], [b, b], [b, a], [-b, a], [-b, b], [-a, b], [-a, -b], [-b, -b]];
  return new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.5, bevelEnabled: false }).translate(0, 0, -0.25);
}

// ---- the buildings are v4's own models
let parts: Promise<THREE.Group> | null = null;
export async function building(name: string, mat: THREE.Material) {
  parts ??= new GLTFLoader().loadAsync('/v4/landmarks.glb').then((g) => g.scene, (e) => { parts = null; throw e; });
  const o = (await parts).getObjectByName(name)!.clone();
  o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) m.material = mat; });
  return o;
}
