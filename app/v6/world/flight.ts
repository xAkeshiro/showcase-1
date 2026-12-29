import * as THREE from 'three';
import { maps, type MapId } from '../../v4/lib/geo';
import { Path, fromKm } from '../lib/camera';
import { cover, find, indexOf, light as mood, scan, scenes, type Mood } from '../lib/scenes';
import { LINES, light, night, pass, rule } from './models';
import { regions, type Region } from './regions';
import { cloudFrag, flatVert, printFrag, skyFrag, skyVert } from './shaders';

const D = Math.PI / 180;
const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const smooth = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const rgb = (hex: string) => { const n = parseInt(hex, 16); return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
/** ground, ink of the marks, ink of the lines, how dark, how much the horizon glows */
const MOODS: Record<Mood, { bg: THREE.Vector3; tone: THREE.Vector3; line: THREE.Vector3; night: number; glow: number }> = {
  day: { bg: rgb('f7f6f2'), tone: rgb('0000ff'), line: rgb('0000ff'), night: 0, glow: 0 },
  dusk: { bg: rgb('0000ff'), tone: rgb('ffffff'), line: rgb('ffffff'), night: 1, glow: 0.62 },
  night: { bg: rgb('05060c'), tone: rgb('3a40ff'), line: rgb('f4f5ff'), night: 1, glow: 0.5 },
};
const ORDER: MapId[] = ['oahu', 'seattle', 'tokyo', 'sacramento'];
const LIGHT = new THREE.Vector3(-0.74, 0.62, 0.26).normalize(), UP = new THREE.Vector3(0, 1, 0);

export interface Fix { lat: number; lon: number; alt: number }

/** One camera, four places. The scroll position is all it needs to know. */
export class Flight {
  private gl: THREE.WebGLRenderer;
  private tone = new THREE.WebGLRenderTarget(4, 4, { samples: 4, generateMipmaps: false });
  private crisp = new THREE.WebGLRenderTarget(4, 4, { samples: 4, generateMipmaps: false });
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private cam = new THREE.PerspectiveCamera(32, 1, 0.1, 5000);
  private sky: { scene: THREE.Scene; u: Record<string, THREE.IUniform> };
  private cloud: { scene: THREE.Scene; u: Record<string, THREE.IUniform> };
  private print: { scene: THREE.Scene; u: Record<string, THREE.IUniform> };
  private here = new Map<MapId, Region>();
  private asked = new Set<MapId>();
  private path = new Path();
  private w = 1; private h = 1; private dpr = 1; private tall = false; private mid = 0; private cap = 3.2e6;
  private kinds = new THREE.Vector4(1, 0, 0, 0); private want = 0; private swap = 1;
  private ptr = new THREE.Vector3(); private over = false; private lean = new THREE.Vector4();
  private t = 0; private seen = 0; private clear = 0; private slow = 0; private dead = false;
  private pulse = 9; private last = '';
  private now: Region | null = null;
  fix: Fix = { lat: 0, lon: 0, alt: 0 };

  constructor(private canvas: HTMLCanvasElement, private still: boolean, private ready: () => void) {
    this.gl = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: false, powerPreference: 'high-performance' });
    this.gl.setPixelRatio(1);
    this.gl.setClearColor(0, 0);
    this.gl.autoClear = false;
    const quad = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blend = false) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, transparent: blend, blending: blend ? THREE.NormalBlending : THREE.NoBlending }));
      m.frustumCulled = false;
      return { scene: new THREE.Scene().add(m), u: uniforms };
    };
    this.sky = quad(skyVert, skyFrag, { uPass: pass, uNight: night, uBack: { value: new THREE.Matrix4() }, uGlow: { value: 0 }, uT: { value: 0 }, uFar: { value: 0 } });
    this.cloud = quad(flatVert, cloudFrag, { uNight: night, uCover: { value: 0 }, uRim: { value: 0 }, uFly: { value: 0 }, uAspect: { value: 1 }, uClear: { value: 0 } }, true);
    this.print = quad(flatVert, printFrag, {
      uTone: { value: this.tone.texture }, uCrisp: { value: this.crisp.texture }, uSize: { value: new THREE.Vector2() }, uCell: { value: 11 }, uPx: { value: 1 }, uT: { value: 0 }, uNight: night,
      uKinds: { value: this.kinds }, uIn: { value: 0 }, uPtr: { value: this.ptr }, uVeil: { value: new THREE.Vector3() },
      uBlue: { value: new THREE.Vector3() }, uBg: { value: new THREE.Vector3() }, uToneInk: { value: new THREE.Vector3() }, uLineInk: { value: new THREE.Vector3() },
    });
  }
  dispose() {
    this.dead = true;
    for (const r of this.here.values()) r.scene.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh) { q.geometry.dispose(); (q.material as THREE.Material).dispose(); } });
    this.tone.dispose(); this.crisp.dispose(); this.gl.dispose();
  }
  /** css pixels; mid is where the words begin when they are under the picture, as a share of the height, or 0 */
  view(w: number, h: number, mid: number) {
    this.mid = mid; this.tall = mid > 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2, Math.max(Math.sqrt(this.cap / (w * h)), 1));
    this.w = w; this.h = h;
    const W = Math.round(w * this.dpr), H = Math.round(h * this.dpr), cell = clamp(Math.max(w, h * 0.8) / 122, 7, 14) * this.dpr;
    this.gl.setSize(W, H, false);
    this.crisp.setSize(W, H);
    this.tone.setSize(Math.ceil((W / cell) * 2), Math.ceil((H / cell) * 2));
    this.print.u.uSize.value.set(W, H); this.print.u.uCell.value = cell; this.print.u.uPx.value = this.dpr;
    this.cloud.u.uAspect.value = w / h;
    for (const r of this.here.values()) rule(r.scene, w, h, this.dpr);
  }
  private ask(id?: MapId) {
    if (!id || this.asked.has(id)) return;
    this.asked.add(id);
    regions[id]().then((r) => {
      if (this.dead) return;
      rule(r.scene, this.w, this.h, this.dpr);
      this.here.set(id, r);
      // the path follows the ground, so it is drawn again with every new map
      this.path = new Path((m, x, z) => this.here.get(m)?.heightAt(x, z) ?? 0);
      this.ready();
    }, (e) => { console.info('v6: place not loaded', id, e); setTimeout(() => this.asked.delete(id), 2000); });
  }

  /** p is the scroll position in screen heights; haze covers everything during a jump, and is either coming or going */
  render(p: number, dt: number, haze: number, coming: boolean) {
    const [i, q] = find(p), s = scenes[i], { pose, map } = this.path.at(p, this.tall), u = this.print.u;
    this.t += dt;
    const near = ORDER.indexOf(map);
    this.ask(map);
    if (this.here.has(map)) { this.ask(ORDER[near + 1]); if (this.here.has(ORDER[near + 1] ?? map)) this.ask(ORDER.find((o) => !this.asked.has(o))); }
    const r = this.here.get(map) ?? null;
    this.now = r;
    // it opens on a bare grid; then the clouds are there, and then they part
    this.seen = this.still ? 1 : clamp(this.seen + (this.t > 0.25 ? dt / 1.1 : 0));
    this.clear = r ? (this.still ? 1 : clamp(this.clear + dt / 1.9)) : 0;

    // ---- the light. A jump can land in another one: that change hides behind the blue as well
    const l = mood(i, q), rush = haze > 0 ? clamp(haze * 1.35 - 0.1) : 0, blue = Math.max(l.blue, rush), a = MOODS[l.mood];
    u.uBg.value.copy(a.bg); u.uLineInk.value.copy(a.line); u.uToneInk.value.copy(a.tone);
    if (l.mood === 'night') u.uToneInk.value.lerp(MOODS.day.tone, blue);
    u.uBlue.value.set(blue, l.mood === 'dusk' ? 0 : 1, (rush > l.blue ? coming : l.up) ? 1 : 0);
    night.value = a.night;
    this.sky.u.uGlow.value = s.kind === 'kit' || s.kind === 'hello' ? 0.12 : a.glow;

    // ---- the camera: on its path, breathing a little, leaning towards the pointer
    const L = this.lean, e = 1 - Math.exp(-dt * 3);
    L.x += (L.z - L.x) * e; L.y += (L.w - L.y) * e;
    const calm = this.still ? 0 : 1, az = (pose.az + L.x * 5 + calm * Math.sin(this.t * 0.17) * 2.6) * D, pitch = clamp(pose.pitch - L.y * 2.2 + calm * Math.sin(this.t * 0.23 + 1) * 0.5, -88, 88) * D;
    const c = this.cam, cp = Math.cos(pitch), back = new THREE.Vector3(Math.sin(az) * cp, Math.sin(pitch), Math.cos(az) * cp), right = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az));
    c.position.set(pose.x, pose.y, pose.z).addScaledVector(back, pose.dist);
    c.matrix.makeBasis(right, new THREE.Vector3().crossVectors(back, right), back);
    c.quaternion.setFromRotationMatrix(c.matrix);
    if (r) c.position.y = Math.max(c.position.y, r.heightAt(c.position.x, c.position.z) + 0.25);
    // on short phones the picture has less room above the words, so everything in it is smaller
    c.zoom = this.tall && s.kind !== 'clouds' ? clamp((this.mid - 84 / this.h) / 0.4, 0.5, 1) : 1;
    c.fov = pose.fov; c.aspect = this.w / this.h; c.near = Math.max(pose.dist * 0.02, 0.05); c.far = pose.dist * 12 + 500;
    c.setViewOffset(this.w, this.h, (0.5 - pose.sx) * this.w, (0.5 - (this.tall && s.kind !== 'clouds' ? pose.sy * (this.mid / 0.54) : pose.sy)) * this.h, this.w, this.h);
    c.updateMatrixWorld();
    light.value.copy(LIGHT).applyAxisAngle(UP, az);
    const [lat, lon] = fromKm(map, c.position.x, c.position.z);
    this.fix = { lat, lon, alt: (c.position.y / maps[map].ex) * 1000 };

    // ---- the place
    if (r) {
      const m = maps[map], g = r.terrain.uniforms, grain = m.km / maps.oahu.km, wide = smooth(35 * grain, 120 * grain, pose.dist), home = map === 'oahu';
      if (home) { g.uFocus.value.set(pose.x * (1 - wide), pose.z * (1 - wide)); g.uEven.value = wide; } else g.uFocus.value.set(pose.x * 0.6, pose.z * 0.6);
      g.uStep.value = clamp(pose.dist * m.step, 16, home ? 110 : 420);
      g.uPx.value = this.dpr * (wide > 0.5 ? 1.05 : 1.2); g.uSoft.value = home ? wide * 1.1 : 0;
      g.uFog.value.set(pose.dist * (home ? 1.5 : 1.9), pose.dist * (home ? 5 : 6) + 30);
      const n = s.kind === 'stop' ? r.spots.get(s.id)?.length ?? 1 : 0, key = n && q > 0.14 ? `${i}:${scan(q, n)[0]}` : '';
      if (key !== this.last) { this.last = key; if (key) this.pulse = 0; }
      this.pulse += dt;
      const foot = r.feet.get(s.id), x = this.pulse / 1.6;
      g.uPulse.value.set(foot?.x ?? 0, foot?.z ?? 0, (1 - Math.pow(1 - Math.min(x, 1), 3)) * pose.dist * 0.75, foot && x < 1 && !this.still ? Math.pow(1 - x, 1.3) : 0);
      for (const w of r.wave.value) w.z += dt;
      r.update({ t: this.t, dt, still: this.still, az, q: (id) => { const j = indexOf(id); return i === j ? q : i > j ? 1 : 0; } });
    }

    // ---- sky and clouds
    const view = c.matrixWorldInverse.clone().setPosition(0, 0, 0);
    this.sky.u.uBack.value.copy(c.projectionMatrix).multiply(view).invert();
    this.sky.u.uT.value = this.still ? 0 : this.t;
    // the open sea is dark from high up, and quiet behind things that are looked at closely
    this.sky.u.uFar.value = map === 'oahu' ? 0.05 + 0.15 * smooth(24, 75, pose.dist) : 0.05;
    const thick = cover(i, q), arriving = 1 - smooth(0, 1, this.clear);
    this.cloud.u.uCover.value = Math.max(thick, arriving, smooth(0, 0.7, haze));
    this.cloud.u.uRim.value = s.kind === 'clouds' ? 0.9 * smooth(0, 0.12, q) * (1 - smooth(0.88, 1, q)) : 0;
    this.cloud.u.uFly.value = p * 0.62 + (this.still ? 0 : this.t * 0.012);
    this.cloud.u.uClear.value = s.kind === 'clouds' ? smooth(0.55, 0.9, thick) : 0;

    const { gl } = this;
    for (const n of [0, 1]) {
      pass.value = n;
      gl.setRenderTarget(n ? this.crisp : this.tone);
      gl.clear();
      gl.render(this.sky.scene, this.flat);
      if (r) { c.layers.set(0); if (n) c.layers.enable(LINES); gl.render(r.scene, c); }
      if (!n) gl.render(this.cloud.scene, this.flat);
    }

    // ---- print
    this.ptr.z += ((this.over ? 1 : 0) - this.ptr.z) * (this.still ? 1 : 1 - Math.exp(-dt * 9));
    if (this.swap < 1) this.turnMarks(dt);
    u.uT.value = this.still ? 3 : this.t; u.uIn.value = this.seen;
    const words = s.kind === 'clouds' ? 0 : s.kind === 'hello' ? 0.85 : 1;
    u.uVeil.value.set(words, this.tall ? this.mid - 1 : clamp((s.kind === 'hero' ? 620 : 560) / this.w, 0.3, 0.48), (this.tall ? 52 : 86) * this.dpr);
    gl.setRenderTarget(null);
    gl.setViewport(0, 0, this.canvas.width, this.canvas.height);
    gl.render(this.print.scene, this.flat);

    // trade resolution for smoothness on slower machines
    if (dt > 0.028) this.slow++; else this.slow = Math.max(this.slow - 0.25, 0);
    if (this.slow > 20 && this.dpr > 1) { this.cap = Math.max(this.cap * 0.55, this.w * this.h); this.slow = 0; this.view(this.w, this.h, this.mid); }
  }

  /** where the points of a stop are on the screen, in css pixels */
  spots(id: string): { x: number; y: number }[] {
    const list = this.now?.spots.get(id);
    if (!list) return [];
    const right = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 0);
    return list.map((o) => { const v = o.at.clone().addScaledVector(right, o.right); v.y += o.up; v.project(this.cam); return { x: (v.x * 0.5 + 0.5) * this.w, y: (0.5 - v.y * 0.5) * this.h }; });
  }

  // ------------------------------------------------------------ the reader's hands
  point(x: number, y: number, over: boolean) {
    this.over = over;
    this.ptr.x = x * this.dpr; this.ptr.y = (this.h - y) * this.dpr;
    if (over) { this.lean.z = (x / this.w) * 2 - 1; this.lean.w = (y / this.h) * 2 - 1; }
  }
  leave() { this.over = false; this.lean.z = this.lean.w = 0; }
  tap(x: number, y: number) {
    const r = this.now;
    if (!r) return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.cam);
    if (r.tap?.(ray.ray)) return;
    // anywhere else, a ring runs through the water
    const hit = ray.ray.intersectPlane(new THREE.Plane(UP, 0), new THREE.Vector3());
    if (hit) { const w = r.wave.value.reduce((a, b) => (b.z > a.z ? b : a)); w.set(hit.x, hit.z, 0, 1); }
  }
  /** what everything is printed with: plus, dot, line or square */
  marks(i: number) {
    if (i === this.want) return;
    this.want = i; this.swap = this.still ? 1 : 0;
    if (this.still) this.kinds.set(0, 0, 0, 0).setComponent(i, 1);
  }
  private turnMarks(dt: number) {
    this.swap = Math.min(this.swap + dt / 0.7, 1);
    const s = this.swap, k = this.kinds, old = [k.x, k.y, k.z, k.w].findIndex((v, i) => v > 0 && i !== this.want);
    if (s < 0.5 && old >= 0) k.setComponent(old, Math.max(1 - s * 2, 0.0001));
    else k.set(0, 0, 0, 0).setComponent(this.want, s >= 1 ? 1 : Math.max((s - 0.5) * 2, 0.0001));
  }
}
