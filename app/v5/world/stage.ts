import * as THREE from 'three';
import type { FigId } from '../lib/content';
import { find, scenes, sea } from '../lib/scenes';
import { printFrag, quadVert } from './shaders';

/** shared by every material: which of the two passes is running, and the light */
export const pass = { value: 0 };
export const light = { value: new THREE.Vector3() };
/** objects on this layer are line work only */
export const LINES = 1;

/** the whole canvas, and the box in it that the drawing has to fit, in css pixels */
export interface View { w: number; h: number; dpr: number; cx: number; cy: number; bw: number; bh: number }
export interface Picture {
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  /** t and dt in seconds; q is how far its scene has been scrolled, 0 to 1 */
  update(t: number, dt: number, still: boolean, q: number): void;
  view(v: View): void;
  /** clip space */
  point?(x: number, y: number): void;
  tap?(x: number, y: number): void;
  drag?(dx: number): void;
  /** it comes on: start turning from its best side */
  enter?(): void;
}
const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);

/** One canvas that never moves. The scroll position decides what is printed on it. */
export class Stage {
  private gl: THREE.WebGLRenderer;
  private tone = new THREE.WebGLRenderTarget(4, 4, { samples: 4, generateMipmaps: false });
  private crisp = new THREE.WebGLRenderTarget(4, 4, { samples: 4, generateMipmaps: false });
  private quad = new THREE.Scene();
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mat: THREE.ShaderMaterial;
  private pics = new Map<FigId, Picture>();
  private asked = new Set<FigId>();
  private grown = new Map<FigId, number>();
  private v: View = { w: 1, h: 1, dpr: 1, cx: 0, cy: 0, bw: 1, bh: 1 };
  private kinds = new THREE.Vector4(1, 0, 0, 0); private want = 0; private swap = 1;
  private ptr = new THREE.Vector3(); private over = false;
  private now: Picture | null = null; private shown: Picture | null = null;
  private t = 0; private slow = 0; private cap = 3.4e6; private dead = false;

  constructor(private canvas: HTMLCanvasElement, private still: boolean, private ready: () => void) {
    this.gl = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: false, powerPreference: 'high-performance' });
    this.gl.setPixelRatio(1);
    this.gl.setClearColor(0, 0);
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: quadVert, fragmentShader: printFrag, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      uniforms: {
        uTone: { value: this.tone.texture }, uCrisp: { value: this.crisp.texture }, uSize: { value: new THREE.Vector2() },
        uToneScale: { value: new THREE.Vector2(1, 1) }, uCrispScale: { value: new THREE.Vector2(1, 1) }, uCell: { value: 12 }, uSeaCell: { value: 28 }, uPx: { value: 1 },
        uKinds: { value: this.kinds }, uWipe: { value: new THREE.Vector2() }, uSea: { value: new THREE.Vector2(-9, -9) }, uScene: { value: 0 },
        uPtr: { value: this.ptr }, uInk: { value: new THREE.Vector3(0, 0, 1) }, uPaper: { value: new THREE.Vector3(247 / 255, 246 / 255, 242 / 255) }, uT: { value: 0 },
      },
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    m.frustumCulled = false;
    this.quad.add(m);
  }
  dispose() {
    this.dead = true;
    for (const p of this.pics.values()) p.scene.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh) { q.geometry.dispose(); (q.material as THREE.Material).dispose(); } });
    this.tone.dispose(); this.crisp.dispose(); this.gl.dispose();
  }

  view(v: Omit<View, 'dpr'>) {
    // sharp, but never more pixels than an ordinary graphics card likes
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.max(Math.sqrt(this.cap / (v.w * v.h)), 1));
    this.v = { ...v, dpr };
    const w = Math.round(v.w * dpr), h = Math.round(v.h * dpr), cell = clamp(v.bw / 62, 7, 12) * dpr;
    this.gl.setSize(w, h, false);
    this.crisp.setSize(w, h);
    this.tone.setSize(Math.ceil((w / cell) * 2), Math.ceil((h / cell) * 2));
    const u = this.mat.uniforms;
    u.uSize.value.set(w, h); u.uCell.value = cell; u.uPx.value = dpr;
    u.uSeaCell.value = clamp(v.w / 46, 15, 30) * dpr;
    for (const p of this.pics.values()) p.view(this.v);
  }

  /** make a figure ahead of time */
  private ask(id?: FigId) {
    if (!id || this.asked.has(id)) return;
    this.asked.add(id);
    void import('./figures').then((m) => m.figures[id]()).then((p) => {
      if (this.dead) return;
      p.view(this.v);
      this.pics.set(id, p);
      this.ready();
    }, (e) => { console.info('v5: figure not drawn', id, e); setTimeout(() => this.asked.delete(id), 2000); });
  }

  /** p is the scroll position in screen heights; veil hides everything during a jump */
  render(p: number, dt: number, veil: number) {
    const [i, q] = find(p), s = scenes[i], u = this.mat.uniforms, { w, h } = this.v;
    this.t += dt;
    // what is on now, what is next, and what was before
    for (const k of [i, i + 1, i + 2, i - 1]) this.ask(scenes[k]?.fig);
    if (this.t > 5) this.ask(scenes.find((x) => x.fig && !this.asked.has(x.fig))?.fig);

    // under the sea the next place is already waiting
    const j = s.kind === 'sea' ? (q < 0.5 ? i - 1 : i + 1) : i, at = scenes[j], k = s.kind === 'sea' ? (q < 0.5 ? 1 : 0) : q;
    const pic = at.fig ? this.pics.get(at.fig) ?? null : null;
    this.now = s.kind === 'sea' ? null : pic;
    const wet = (n: number) => scenes[n]?.kind === 'sea';
    const wipe = u.uWipe.value as THREE.Vector2;
    if (at.fig && pic) {
      const g = this.still ? 1 : Math.min((this.grown.get(at.fig) ?? 0) + dt / 1.5, 1);
      this.grown.set(at.fig, g);
      const come = j === 0 || wet(j - 1) ? 1 : clamp(k / 0.13), leave = wet(j + 1) ? 0 : clamp((k - 0.88) / 0.12);
      wipe.set(Math.min(come, g), Math.max(leave, veil));
    }
    const drawn = pic && wipe.x > 0 && wipe.y < 1;
    if (!drawn) this.shown = null;
    else if (pic !== this.shown) { this.shown = pic; pic?.enter?.(); }
    if (pic && drawn) {
      pic.update(this.t, dt, this.still, k);
      const go = (rt: THREE.WebGLRenderTarget, n: number) => {
        pass.value = n;
        this.gl.setRenderTarget(rt);
        this.gl.clear();
        pic.camera.layers.set(0);
        if (n) pic.camera.layers.enable(LINES);
        this.gl.render(pic.scene, pic.camera);
      };
      go(this.tone, 0);
      go(this.crisp, 1);
    }
    u.uScene.value = drawn ? 1 : 0;
    // during a jump the sea runs off as well
    const [top, foot] = sea(i, q);
    u.uSea.value.set(top, veil ? Math.max(foot, -0.62 + veil * 1.76) : foot);
    u.uT.value = this.still ? 0 : this.t;

    this.ptr.z += ((this.over ? 1 : 0) - this.ptr.z) * (this.still ? 1 : 1 - Math.exp(-dt * 9));
    if (this.swap < 1) this.turnMarks(dt);
    this.gl.setRenderTarget(null);
    this.gl.setViewport(0, 0, this.canvas.width, this.canvas.height);
    this.gl.render(this.quad, this.flat);

    // trade resolution for smoothness on slower machines
    if (dt > 0.028) this.slow++; else this.slow = Math.max(this.slow - 0.25, 0);
    if (this.slow > 20 && this.v.dpr > 1) { this.cap = Math.max(this.cap * 0.55, w * h); this.slow = 0; this.view(this.v); }
  }

  /** print the figure of a scene afresh */
  again(i: number) { const s = scenes[i], id = s.fig ?? scenes[i + 1]?.fig; if (id) this.grown.set(id, 0); }

  // ------------------------------------------------------------ the reader's hands
  /** css pixels */
  point(x: number, y: number, over: boolean) {
    this.over = over;
    this.ptr.x = x * this.v.dpr; this.ptr.y = (this.v.h - y) * this.v.dpr;
    this.now?.point?.((x / this.v.w) * 2 - 1, 1 - (y / this.v.h) * 2);
  }
  leave() { this.over = false; }
  tap(x: number, y: number) { this.now?.tap?.((x / this.v.w) * 2 - 1, 1 - (y / this.v.h) * 2); }
  drag(dx: number) { this.now?.drag?.(dx / this.v.bw); }

  /** what everything is printed with: plus, dot, line or square */
  marks(i: number) {
    if (i === this.want) return;
    this.want = i;
    this.swap = this.still ? 1 : 0;
    if (this.still) this.kinds.set(0, 0, 0, 0).setComponent(i, 1);
  }
  private turnMarks(dt: number) {
    // the old marks shrink away, the new ones grow
    this.swap = Math.min(this.swap + dt / 0.7, 1);
    const s = this.swap, k = this.kinds, old = [k.x, k.y, k.z, k.w].findIndex((v, i) => v > 0 && i !== this.want);
    if (s < 0.5 && old >= 0) k.setComponent(old, Math.max(1 - s * 2, 0.0001));
    else k.set(0, 0, 0, 0).setComponent(this.want, s >= 1 ? 1 : Math.max((s - 0.5) * 2, 0.0001));
  }
}
