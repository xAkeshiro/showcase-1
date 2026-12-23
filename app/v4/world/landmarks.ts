import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { SiteId } from '../lib/content';
import { BLUE, INK } from './marks';

/**
 * A real structure standing on the map: the towers are one unit tall, the
 * bridge one unit long. Each is drawn up out of the ground behind a blue edge
 * at 45 degrees, the angle of the K, and the towers are cut once the same way.
 */
export interface Landmark {
  group: THREE.Group;
  /** degrees it is turned away from the camera */
  yaw: number;
  /** rise runs 0 to 1; t is seconds */
  update(t: number, rise: number, dt: number): void;
  /** a click on or in this box, in its own units */
  box?: THREE.Box3;
  poke?(p: THREE.Vector3): void;
}

const GAP = 0.0075;
const smooth = (x: number) => { const k = Math.min(Math.max(x, 0), 1); return k * k * k * (k * (k * 6 - 15) + 10); };

export async function loadLandmarks(): Promise<Partial<Record<SiteId, Landmark>>> {
  const { scene } = await new GLTFLoader().loadAsync('/v4/landmarks.glb');
  const looks: Record<string, () => THREE.MeshStandardMaterial> = {
    ink: () => new THREE.MeshStandardMaterial({ color: '#0a0b0e', roughness: 0.36, metalness: 0.1 }),
    blue: () => new THREE.MeshStandardMaterial({ color: BLUE, emissive: BLUE, emissiveIntensity: 0.55, roughness: 0.4 }),
    metal: () => new THREE.MeshStandardMaterial({ color: '#c9ced6', roughness: 0.2, metalness: 1 }),
    plate: () => new THREE.MeshStandardMaterial({ color: '#dfe3e9', roughness: 0.4, metalness: 0.9 }),
  };
  /** a model that is only there behind the rising edge, and on its own side of the cut */
  const piece = (name: string, uRise: { value: number }, cut?: { at: number; side: number }) => {
    const o = scene.getObjectByName(name)!.clone();
    const over = cut ? `(vAt.y - vAt.x - ${cut.at.toFixed(4)}) * ${cut.side.toFixed(1)}` : '1.0';
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = looks[(m.material as THREE.Material).name]();
      mat.flatShading = true;
      mat.side = THREE.DoubleSide;
      mat.onBeforeCompile = (s) => {
        s.uniforms.uRise = uRise;
        s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vAt;\nvoid main() {\n  vAt = position;');
        s.fragmentShader = s.fragmentShader
          .replace('void main() {', `varying vec3 vAt;
            uniform float uRise;
            void main() {
              // both edges run at 45 degrees, from lower left to upper right
              float over = ${over}, under = uRise - (vAt.y - vAt.x);
              if (over < 0.0 || under < 0.0) discard;`)
          .replace('#include <opaque_fragment>', `
            float edge = max(step(over, 0.0055), step(under, 0.02) * step(uRise, 1.2));
            outgoingLight = mix(outgoingLight, vec3(0.0, 0.0, 1.0), edge);
            #include <opaque_fragment>`);
      };
      mat.customProgramCacheKey = () => `landmark ${over}`;
      m.material = mat;
    });
    return o;
  };
  /** the edge starts under the lowest corner and ends past the highest */
  const edge = (rise: number, from: number, to: number) => (rise >= 1 ? 9 : from + (1 - Math.pow(1 - rise, 2.2)) * (to - from));

  const tower = (name: string, at: number): Landmark => {
    const group = new THREE.Group(), uRise = { value: 0 };
    const low = piece(name, uRise, { at, side: -1 }), high = piece(name, uRise, { at, side: 1 });
    group.add(low, high);
    return {
      group,
      yaw: 0,
      update(t, rise) {
        uRise.value = edge(rise, -0.24, 1.24);
        // every eight seconds the upper part slides along the cut for a moment
        const c = ((t % 8) / 8 - 0.62) / 0.24;
        const open = rise >= 1 && c > 0 && c < 1 ? Math.pow(Math.sin(Math.PI * c), 2) : 0;
        high.position.set(-1, 1, 0).multiplyScalar(GAP + open * 0.03);
      },
    };
  };
  return { tokyo: tower('tokyo_tower', 0.592), seattle: tower('space_needle', 0.5), 'art-code': bridge(piece, edge) };
}

/**
 * Sacramento's Tower Bridge over a river of points. A touch sends a wave
 * through the river, and the bridge lifts its road to let it pass.
 */
function bridge(
  piece: (name: string, uRise: { value: number }) => THREE.Object3D,
  edge: (rise: number, from: number, to: number) => number,
): Landmark {
  const group = new THREE.Group(), uRise = { value: 0 };
  const span = piece('bridge_span', uRise);
  group.add(piece('bridge', uRise), span);

  const NX = 19, NZ = 25, STEP = 0.043, N = NX * NZ;
  const river = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0068, 9, 7), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.32 }), N);
  river.frustumCulled = false;
  group.add(river);
  const ink = new THREE.Color(INK), blue = new THREE.Color(BLUE), mix = new THREE.Color(), m4 = new THREE.Matrix4();
  for (let i = 0; i < N; i++) river.setColorAt(i, ink);
  // the road takes UP seconds to rise, waits until DOWN, and is shut at SHUT
  const from = new THREE.Vector2(0.1, 0.42), UP = 1.6, DOWN = 4.4, SHUT = 6.2, REST = 12;
  let road = 0, age = 0;
  const wave = (x: number, z: number) => {
    from.set(x, z);
    age = 0;
    // carry on from wherever the road is, so that it never jumps
    if (road >= SHUT) road = 0;
    else if (road > DOWN) road = UP * (1 - (road - DOWN) / (SHUT - DOWN));
    else if (road > UP) road = UP;
  };
  return {
    group,
    yaw: 27,
    box: new THREE.Box3(new THREE.Vector3(-0.5, -0.02, -0.55), new THREE.Vector3(0.5, 0.22, 0.55)),
    poke: (p) => wave(p.x, p.z),
    update(t, rise, dt) {
      uRise.value = edge(rise, -0.52, 0.76);
      if (rise >= 1) { road += dt; age += dt; } else road = age = 0;
      if (road > REST) wave(Math.sin(t * 1.7) * 0.2, 0.42);
      span.position.y = (21.3 / 225) * (smooth(road / UP) - smooth((road - DOWN) / (SHUT - DOWN)));
      for (let i = 0; i < N; i++) {
        const x = ((i % NX) - (NX - 1) / 2) * STEP, z = (Math.floor(i / NX) - (NZ - 1) / 2) * STEP;
        const d = Math.hypot(x - from.x, z - from.y), w = (d - age * 0.3) / STEP;
        const lift = rise >= 1 ? Math.exp(-w * w * 0.32) * Math.exp(-age * 0.24) : 0;
        // the points arrive with the edge that draws the bridge
        const g = rise >= 1 ? 1 : smooth((uRise.value + x + 0.1) * 6);
        const s = g * (1 + lift * 0.75);
        m4.makeScale(s, s, s).setPosition(x, 0.006 + lift * 0.034, z);
        river.setMatrixAt(i, m4);
        river.setColorAt(i, mix.copy(ink).lerp(blue, Math.min(lift * 1.7, 1)));
      }
      river.instanceMatrix.needsUpdate = true;
      river.instanceColor!.needsUpdate = true;
    },
  };
}
