import type * as T from 'three';

/**
 * The live half of the hero: the black star and its two broken frames.
 *
 * The backdrop and foreground are Cycles renders. This scene uses the same
 * camera, sun and fog as Blender so the model drops into the picture, and it
 * only draws the part of the picture the emblem can reach (see VIEW).
 */

// from the Blender scene (scene.py), converted from Z-up to Y-up
const EMBLEM = [19.6, 17.6, -62] as const;
const CAMERA = { y: 2.6, pitch: 9.5, yaw: -3, lens: 31, sensor: 36 };
/** share of the 16:9 picture covered by the canvas: x, y, width, height */
export const VIEW = { x: 0.46, y: 0, w: 0.52, h: 0.84 };

const vert = /* glsl */ `
  uniform float uScale;
  varying vec3 vP; varying vec3 vN; varying vec3 vL; varying vec3 vW; varying float vAO;
  void main() {
    vP = position * uScale;
    vL = normal;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vAO = color.r;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const frag = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec3 uBase; uniform float uGloss; uniform float uGrain; uniform vec2 uFog; uniform float uFogMax; uniform float uTile; uniform mat4 uTurn; uniform float uScale;
  varying vec3 vP; varying vec3 vN; varying vec3 vL; varying vec3 vW; varying float vAO;

  const vec3 FOG = vec3(0.6105, 0.6376, 0.6724);
  const vec3 SKY = vec3(0.4564, 0.4910, 0.5395);
  const vec3 SUN = normalize(vec3(-0.485, 0.616, 0.621));

  // concrete.webp: rg = surface slope, b = stain. Projected from three sides.
  vec3 weights(vec3 n) {
    vec3 b = pow(abs(n), vec3(4.0));
    return b / (b.x + b.y + b.z);
  }
  vec3 toSRGB(vec3 c) {
    return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }
  void main() {
    vec3 l = normalize(vL), w = weights(l), p = vP * uTile;
    vec3 tx = texture2D(uTex, p.zy).rgb, ty = texture2D(uTex, p.xz).rgb, tz = texture2D(uTex, p.xy).rgb;
    float stain = dot(vec3(tx.b, ty.b, tz.b), w);
    vec3 slope = vec3(0.0, tx.g - 0.5, tx.r - 0.5) * w.x + vec3(ty.r - 0.5, 0.0, ty.g - 0.5) * w.y + vec3(tz.rg - 0.5, 0.0) * w.z;
    vec3 n = normalize(vN + mat3(uTurn) * slope * (uGrain / uScale));

    vec3 v = normalize(cameraPosition - vW);
    float ao = mix(0.35, 1.0, vAO);
    vec3 base = uBase * (0.35 + 1.3 * stain);
    float ndl = max(dot(n, SUN), 0.0);
    vec3 hemi = mix(FOG * 0.55, SKY * 1.15, n.y * 0.5 + 0.5);
    vec3 col = base * (hemi * ao + vec3(0.83, 0.80, 0.76) * ndl * mix(0.6, 1.0, vAO));

    // sky reflected in the faces, plus a tight highlight
    vec3 r = reflect(-v, n);
    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
    float rough = clamp(1.0 - uGloss * (0.8 + 0.4 * stain), 0.05, 1.0);
    vec3 env = mix(FOG, SKY, smoothstep(0.0, 0.7, r.y));
    col += env * fres * (1.0 - rough) * ao * 0.6;
    vec3 hv = normalize(v + SUN);
    col += vec3(1.0, 0.97, 0.92) * pow(max(dot(n, hv), 0.0), mix(12.0, 140.0, uGloss)) * uGloss * 0.2 * ndl;

    float d = distance(cameraPosition, vW);
    float a = pow(clamp((d - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0), 0.62);
    float low = clamp(exp(-vW.y / 9.0), 0.0, 1.0) * 0.4;
    float f = (1.0 - (1.0 - a) * (1.0 - low)) * uFogMax;
    gl_FragColor = vec4(toSRGB(mix(col, FOG, f)), 1.0);
  }
`;

export interface EmblemHandle {
  /** pointer in -1..1 */
  point: (x: number, y: number) => void;
  /** 0..1 how far the hero has scrolled away */
  scroll: (p: number) => void;
  run: (on: boolean) => void;
  dispose: () => void;
}

export async function mountEmblem(host: HTMLElement, still: boolean): Promise<EmblemHandle> {
  const THREE = await import('three');
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the shader encodes sRGB itself

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  let gltf: Awaited<ReturnType<typeof loader.loadAsync>>;
  let tex: T.Texture;
  try {
    [gltf, tex] = await Promise.all([
      loader.loadAsync('/v3/emblem.glb'),
      new THREE.TextureLoader().loadAsync('/v3/concrete.webp'),
    ]);
  } catch (err) {
    renderer.dispose();
    throw err;
  }
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    (Math.atan(CAMERA.sensor / 2 / CAMERA.lens / (16 / 9)) * 360) / Math.PI,
    16 / 9,
    1,
    400,
  );
  camera.rotation.order = 'YXZ';

  const root = gltf.scene.getObjectByName('emblem') ?? gltf.scene;
  root.position.set(...EMBLEM);
  scene.add(root);
  scene.updateMatrixWorld(true);

  const mats: T.ShaderMaterial[] = [];
  root.traverse((o) => {
    const mesh = o as T.Mesh;
    if (!mesh.isMesh) return;
    const star = mesh.name.startsWith('star');
    const s = mesh.getWorldScale(new THREE.Vector3()).x;
    const m = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      vertexColors: true,
      uniforms: {
        uTex: { value: tex },
        uScale: { value: s },
        uBase: { value: new THREE.Vector3(...(star ? [0.004, 0.0045, 0.006] : [0.03, 0.034, 0.041])) },
        uGloss: { value: star ? 0.78 : 0.18 },
        uGrain: { value: star ? 0.16 : 1.3 },
        uTile: { value: star ? 0.11 : 0.1 },
        uFog: { value: new THREE.Vector2(star ? 60 : 55, star ? 620 : 430) },
        uFogMax: { value: star ? 0.16 : 0.8 },
        uTurn: { value: mesh.matrixWorld },
      },
    });
    (mesh.material as T.Material).dispose?.();
    mesh.material = m;
    mats.push(m);
  });

  const part = (name: string) => root.getObjectByName(name);
  const outer = part('frameA');
  const inner = part('frameB');
  const star = part('star');
  const o0 = outer?.rotation.z ?? 0;
  const i0 = inner?.rotation.z ?? 0;

  host.appendChild(renderer.domElement);
  const size = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.setViewOffset(w / VIEW.w, h / VIEW.h, (w / VIEW.w) * VIEW.x, (h / VIEW.h) * VIEW.y, w, h);
  };
  size();

  const aim = { x: 0, y: 0, s: 0 };
  const cur = { x: 0, y: 0, s: 0 };
  const rad = Math.PI / 180;
  let t = 0;
  let last = 0;
  let raf = 0;
  let on = false;

  const draw = () => {
    // very slow: one turn takes minutes, and the frames turn against each other
    if (outer) outer.rotation.z = o0 - t * 0.024 - cur.s * 0.5;
    if (inner) inner.rotation.z = i0 + t * 0.034 + cur.s * 0.9;
    if (star) {
      star.rotation.y = Math.sin(t * 0.16) * 0.2 + cur.x * 0.16;
      star.rotation.x = Math.sin(t * 0.11) * 0.05 + cur.y * 0.08;
    }
    root.rotation.y = cur.x * 0.07;
    root.position.y = EMBLEM[1] + Math.sin(t * 0.22) * 0.22;
    camera.position.set(cur.x * 0.5, CAMERA.y - cur.y * 0.25, 0);
    camera.rotation.set(CAMERA.pitch * rad, CAMERA.yaw * rad, 0);
    renderer.render(scene, camera);
  };
  const loop = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;
    const k = 1 - Math.exp(-dt * 3);
    cur.x += (aim.x - cur.x) * k;
    cur.y += (aim.y - cur.y) * k;
    cur.s += (aim.s - cur.s) * k * 2;
    draw();
    raf = requestAnimationFrame(loop);
  };

  draw();
  const ro = new ResizeObserver(() => {
    size();
    if (!on) draw();
  });
  ro.observe(host);

  return {
    point: (x, y) => {
      aim.x = x;
      aim.y = y;
    },
    scroll: (p) => {
      aim.s = p;
    },
    run: (next) => {
      if (still || next === on) return;
      on = next;
      cancelAnimationFrame(raf);
      if (on) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    },
    dispose: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      root.traverse((o) => (o as T.Mesh).geometry?.dispose());
      mats.forEach((m) => m.dispose());
      tex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
