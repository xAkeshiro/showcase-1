import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { SiteId } from '../lib/content';
import { BLUE } from './marks';

/**
 * A real building standing on the map, one unit tall. It is cut once at 45
 * degrees, like the K: rise draws it up out of the ground behind a blue edge,
 * and now and then the upper part slides along the cut.
 */
export interface Landmark {
  group: THREE.Group;
  /** rise runs 0 to 1; t is seconds */
  update(t: number, rise: number): void;
}

/** where the cut crosses the middle of each, as a share of the height */
const PARTS: { site: SiteId; name: string; cut: number }[] = [
  { site: 'tokyo', name: 'tokyo_tower', cut: 0.592 },
  { site: 'seattle', name: 'space_needle', cut: 0.5 },
];
const GAP = 0.0075, REACH = 0.24;

export async function loadLandmarks(): Promise<Partial<Record<SiteId, Landmark>>> {
  const { scene } = await new GLTFLoader().loadAsync('/v4/landmarks.glb');
  const out: Partial<Record<SiteId, Landmark>> = {};
  for (const { site, name, cut } of PARTS) {
    const group = new THREE.Group(), uRise = { value: 0 };
    const looks: Record<string, () => THREE.MeshStandardMaterial> = {
      ink: () => new THREE.MeshStandardMaterial({ color: '#0a0b0e', roughness: 0.36, metalness: 0.1 }),
      blue: () => new THREE.MeshStandardMaterial({ color: BLUE, emissive: BLUE, emissiveIntensity: 0.55, roughness: 0.4 }),
      metal: () => new THREE.MeshStandardMaterial({ color: '#c9ced6', roughness: 0.2, metalness: 1 }),
      plate: () => new THREE.MeshStandardMaterial({ color: '#dfe3e9', roughness: 0.4, metalness: 0.9 }),
    };
    // the same model twice: what is under the cut, and what is over it
    const halves = [-1, 1].map((side) => {
      const half = scene.getObjectByName(name)!.clone();
      half.traverse((o) => {
        const m = o as THREE.Mesh;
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
                float over = (vAt.y - vAt.x - ${cut.toFixed(4)}) * ${side.toFixed(1)}, under = uRise - (vAt.y - vAt.x);
                if (over < 0.0 || under < 0.0) discard;`)
            .replace('#include <opaque_fragment>', `
              float edge = max(step(over, 0.0055), step(under, 0.02) * step(uRise, 1.2));
              outgoingLight = mix(outgoingLight, vec3(0.0, 0.0, 1.0), edge);
              #include <opaque_fragment>`);
        };
        mat.customProgramCacheKey = () => `landmark${cut}${side}`;
        m.material = mat;
      });
      group.add(half);
      return half;
    });
    out[site] = {
      group,
      update(t, rise) {
        const k = 1 - Math.pow(1 - rise, 2.2);
        uRise.value = rise >= 1 ? 9 : -REACH + k * (1.24 + REACH);
        // shut while it rises, then every eight seconds it opens for a moment
        const c = ((t % 8) / 8 - 0.62) / 0.24;
        const open = rise >= 1 && c > 0 && c < 1 ? Math.pow(Math.sin(Math.PI * c), 2) : 0;
        halves[1].position.set(-1, 1, 0).multiplyScalar(GAP + open * 0.03);
      },
    };
  }
  return out;
}
