import * as THREE from 'three';
import { printFrag, quadVert } from './shaders';

/** shared by every material: which of the two passes is running, and the light */
export const pass = { value: 0 };
export const light = { value: new THREE.Vector3() };
/** objects on this layer are line work only */
export const LINES = 1;

export interface Picture {
  scene?: THREE.Scene;
  camera?: THREE.OrthographicCamera;
  /** css pixels between two marks on a wide screen */
  cell: number;
  /** t and dt in seconds; still means one settled picture */
  update?(t: number, dt: number, still: boolean): void;
  /** pointer in clip space, or null when it leaves */
  point?(x: number, y: number): void;
  tap?(x: number, y: number): void;
  drag?(dx: number): void;
  /** the size in css pixels, before the first picture and after a resize */
  size?(w: number, h: number, dpr: number): void;
  set?(value: number): void;
  dispose?(): void;
}
interface Plate {
  el: HTMLCanvasElement; ctx: CanvasRenderingContext2D; pic: Picture | null;
  w: number; h: number; seen: boolean; near: boolean; t: number; grown: number;
  ptr: THREE.Vector3; over: boolean; dirty: boolean; off(): void;
}
const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const INK = new THREE.Vector3(0, 0, 1);

/**
 * One WebGL canvas, kept off the page, prints every figure and hands each
 * picture to a plain canvas. Those scroll with the page like any image.
 */
export class Press {
  private gl: THREE.WebGLRenderer;
  private tone = new THREE.WebGLRenderTarget(4, 4, { samples: 4, generateMipmaps: false });
  private crisp = new THREE.WebGLRenderTarget(4, 4, { samples: 4, generateMipmaps: false });
  private quad = new THREE.Scene();
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mat: THREE.ShaderMaterial;
  private plates = new Map<HTMLCanvasElement, Plate>();
  private raf = 0; private last = 0; private slow = 0; private dead = false;
  private dpr = Math.min(window.devicePixelRatio || 1, 2);
  private kinds = new THREE.Vector4(1, 0, 0, 0); private want = 0; private swap = 1;
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private eyes: IntersectionObserver;
  private sizes: ResizeObserver;

  constructor() {
    this.gl = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'high-performance' });
    this.gl.setPixelRatio(1);
    this.gl.setClearColor(0, 0);
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: quadVert, fragmentShader: printFrag, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.NoBlending, toneMapped: false,
      uniforms: {
        uTone: { value: this.tone.texture }, uCrisp: { value: this.crisp.texture }, uSize: { value: new THREE.Vector2() },
        uToneScale: { value: new THREE.Vector2() }, uCrispScale: { value: new THREE.Vector2() }, uCell: { value: 10 }, uPx: { value: 1 },
        uKinds: { value: this.kinds }, uIn: { value: 0 }, uPtr: { value: new THREE.Vector3() }, uInk: { value: INK }, uField: { value: 0 }, uT: { value: 0 },
      },
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    m.frustumCulled = false;
    this.quad.add(m);
    this.eyes = new IntersectionObserver((list) => {
      for (const e of list) { const p = this.plates.get(e.target as HTMLCanvasElement); if (p) { p.near = e.isIntersecting; p.dirty = true; } }
      this.wake();
    }, { rootMargin: '60px 0px' });
    document.addEventListener('visibilitychange', this.back);
    this.sizes = new ResizeObserver((list) => { for (const e of list) this.fit(this.plates.get(e.target as HTMLCanvasElement)); this.wake(); });
  }

  /** hang a figure; the picture may arrive later */
  hang(el: HTMLCanvasElement, make: () => Promise<Picture>, value?: number) {
    const p: Plate = { el, ctx: el.getContext('2d')!, pic: null, w: 0, h: 0, seen: false, near: false, t: 0, grown: 0, ptr: new THREE.Vector3(), over: false, dirty: true, off: () => {} };
    this.plates.set(el, p);
    let from: number | null = null, moved = 0;
    const at = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] as const; };
    const move = (e: PointerEvent) => {
      const [x, y] = at(e);
      p.ptr.x = x * p.w; p.ptr.y = (1 - y) * p.h; p.over = e.pointerType === 'mouse';
      p.pic?.point?.(x * 2 - 1, 1 - y * 2);
      if (from !== null) { p.pic?.drag?.((e.clientX - from) / el.clientWidth); moved += Math.abs(e.clientX - from); from = e.clientX; }
      p.dirty = true; this.wake();
    };
    const down = (e: PointerEvent) => { from = e.clientX; moved = 0; if (e.pointerType === 'mouse') el.setPointerCapture(e.pointerId); };
    const up = (e: PointerEvent) => { if (from !== null && moved < 6) { const [x, y] = at(e); p.pic?.tap?.(x * 2 - 1, 1 - y * 2); p.dirty = true; this.wake(); } from = null; };
    const leave = () => { p.over = false; from = null; this.wake(); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', leave); el.addEventListener('pointercancel', leave);
    p.off = () => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerdown', down); el.removeEventListener('pointerup', up);
      el.removeEventListener('pointerleave', leave); el.removeEventListener('pointercancel', leave);
      p.pic?.dispose?.();
    };
    this.sizes.observe(el);
    this.eyes.observe(el);
    // a figure is only made when the page gets close to it
    const soon = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      soon.disconnect();
      make().then((pic) => {
        if (this.dead || !this.plates.has(el)) { pic.dispose?.(); return; }
        p.pic = pic;
        if (value !== undefined) pic.set?.(value);
        this.fit(p);
        this.wake();
      }, (err) => { console.info('v5: figure not drawn', err); el.dataset.failed = ''; });
    }, { rootMargin: '900px 0px' });
    soon.observe(el);
    return () => { soon.disconnect(); this.eyes.unobserve(el); this.sizes.unobserve(el); p.off(); this.plates.delete(el); };
  }
  set(el: HTMLCanvasElement, value: number) { const p = this.plates.get(el); if (p) { p.pic?.set?.(value); p.dirty = true; this.wake(); } }
  /** what the whole page is printed with */
  screen(i: number) {
    if (i === this.want) return;
    this.want = i;
    this.swap = this.still ? 1 : 0;
    if (this.still) this.kinds.set(0, 0, 0, 0).setComponent(i, 1);
    for (const p of this.plates.values()) p.dirty = true;
    this.wake();
  }
  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    document.removeEventListener('visibilitychange', this.back);
    this.eyes.disconnect(); this.sizes.disconnect();
    for (const p of this.plates.values()) p.off();
    this.plates.clear();
    this.tone.dispose(); this.crisp.dispose(); this.gl.dispose();
  }

  private fit(p?: Plate) {
    if (!p) return;
    const r = p.el.getBoundingClientRect(), w = Math.round(r.width * this.dpr), h = Math.round(r.height * this.dpr);
    if (!w || !h) return;
    if (w !== p.el.width || h !== p.el.height) { p.el.width = w; p.el.height = h; }
    p.w = w; p.h = h; p.dirty = true;
    p.pic?.size?.(r.width, r.height, this.dpr);
  }
  /** the page is looked at again */
  private back = () => { if (!document.hidden) this.wake(); };
  private wake() {
    if (this.raf || this.dead) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }
  private frame = (now: number) => {
    this.raf = 0;
    if (this.dead || document.hidden) return;
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    if (this.swap < 1) {
      // the old marks shrink away, the new ones grow
      this.swap = Math.min(this.swap + dt / 0.7, 1);
      const s = this.swap, k = this.kinds;
      const old = [k.x, k.y, k.z, k.w].findIndex((v, i) => v > 0 && i !== this.want);
      if (s < 0.5 && old >= 0) k.setComponent(old, Math.max(1 - s * 2, 0.0001));
      else { k.set(0, 0, 0, 0).setComponent(this.want, Math.max((s - 0.5) * 2, 0.0001)); if (s >= 1) k.setComponent(this.want, 1); }
    }
    let busy = false;
    for (const p of this.plates.values()) {
      if (!p.near || !p.pic || !p.w) continue;
      if (this.still) { if (p.dirty) { p.grown = 1; this.print(p, 0); } continue; }
      this.print(p, dt);
      busy = true;
    }
    if (busy) {
      if (dt > 0.028) this.slow++; else this.slow = Math.max(this.slow - 0.25, 0);
      if (this.slow > 18 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.5); this.slow = 0; for (const p of this.plates.values()) this.fit(p); }
    }
    if (busy || this.swap < 1) this.raf = requestAnimationFrame(this.frame);
  };

  private print(p: Plate, dt: number) {
    const { gl, mat } = this, u = mat.uniforms, pic = p.pic!, { w, h } = p;
    p.t += dt;
    p.dirty = false;
    // it prints itself once enough of it is on screen
    if (!p.seen) { const r = p.el.getBoundingClientRect(); p.seen = r.top < innerHeight * 0.82 && r.bottom > innerHeight * 0.1; }
    if (p.seen) p.grown = this.still ? 1 : Math.min(p.grown + dt / 1.9, 1);
    pic.update?.(p.t, dt, this.still);

    const cell = pic.cell * this.dpr;
    const cw = gl.domElement.width, ch = gl.domElement.height;
    if (cw < w || ch < h) { gl.setSize(Math.max(cw, w), Math.max(ch, h), false); }
    if (pic.scene && pic.camera) {
      const tw = Math.ceil((w / cell) * 2), th = Math.ceil((h / cell) * 2);
      if (this.tone.width < tw || this.tone.height < th) this.tone.setSize(Math.max(this.tone.width, tw), Math.max(this.tone.height, th));
      if (this.crisp.width < w || this.crisp.height < h) this.crisp.setSize(Math.max(this.crisp.width, w), Math.max(this.crisp.height, h));
      const go = (rt: THREE.WebGLRenderTarget, i: number, a: number, b: number) => {
        pass.value = i;
        rt.viewport.set(0, 0, a, b); rt.scissor.set(0, 0, a, b); rt.scissorTest = true;
        gl.setRenderTarget(rt);
        gl.clear();
        pic.camera!.layers.set(0);
        if (i) pic.camera!.layers.enable(LINES);
        gl.render(pic.scene!, pic.camera!);
      };
      go(this.tone, 0, tw, th);
      go(this.crisp, 1, w, h);
      u.uToneScale.value.set(tw / this.tone.width, th / this.tone.height);
      u.uCrispScale.value.set(w / this.crisp.width, h / this.crisp.height);
      u.uField.value = 0;
    } else u.uField.value = 1;

    u.uSize.value.set(w, h); u.uCell.value = cell; u.uPx.value = this.dpr; u.uT.value = p.t;
    u.uIn.value = pic.scene ? p.grown : clamp(p.grown * 1.5);
    const P = u.uPtr.value as THREE.Vector3, k = 1 - Math.exp(-dt * 9);
    p.ptr.z += ((p.over ? 1 : 0) - p.ptr.z) * (this.still ? 1 : k);
    P.copy(p.ptr);
    gl.setRenderTarget(null);
    gl.setViewport(0, 0, w, h);
    gl.clear();
    gl.render(this.quad, this.flat);
    p.ctx.clearRect(0, 0, w, h);
    p.ctx.drawImage(gl.domElement, 0, gl.domElement.height - h, w, h, 0, 0, w, h);
  }
}
