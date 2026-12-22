import * as THREE from 'three';
import { MAP, HONOLULU, toKm } from '../lib/geo';
import type { Slug, StopId } from '../lib/content';
import { BLUE, INK, PAPER, loadMarks, studio, type Mark } from './marks';
import { EX, plateFrag, quadVert, starFrag, starVert, terrainFrag, terrainVert, veil } from './shaders';
import { shots, type Shot } from './shots';

interface Pose { x: number; y: number; z: number; dist: number; az: number; pitch: number; fov: number; sx: number; sy: number; fog: number }
interface Flight { from: Pose; to: Pose; t: number; time: number; hump: number }
export interface Handlers {
  /** the map is on screen and starts to draw itself */
  ready(): void;
  /** the brightest named star near the top of the Honolulu sky */
  zenith(name: string): void;
  /** height under the pointer in metres, or null; x and y are css pixels */
  trace(h: number | null, x: number, y: number): void;
}

const D = Math.PI / 180;
const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const SITES: Slug[] = ['kikaru', 'platinum-safety', 'asterism', 'wavelet'];
const linear = (hex: string) => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };

export class World {
  private gl: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(30, 1, 0.1, 5000);
  private terrain!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private stars?: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private figures?: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private sky = new THREE.Group();
  private marks?: Record<Slug, Mark>;
  private stems = new Map<Slug, THREE.Mesh>();
  private grow: Record<string, number> = {};
  private heights!: Uint16Array;
  private quad = { scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mat: null as THREE.ShaderMaterial | null, on: false, t: 0 };

  private pose!: Pose;
  private flight: Flight | null = null;
  private stop: StopId = 'island';
  private opened = false;
  private w = 1; private h = 1;
  private dpr = 1; private slow = 0; private fast = 0;
  private ptr = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, over: false };
  private raf = 0; private last = 0; private t = 0;
  private draw = 0; private pulse = 9;
  private traceA = 0; private traceH = 0;
  private asleep = false; private dead = false; private still: boolean;
  private anchors = new Map<string, { el: HTMLElement; p: THREE.Vector3 }>();
  private v = new THREE.Vector3();
  private named: Record<string, string> = {};
  private dirs: THREE.Vector3[] = [];
  private veil = { value: new THREE.Vector4() }; private moved = -1e9;
  private pick = -1; private skyAt = 60;
  /** follows the star overhead */
  zenithEl: HTMLElement | null = null;

  constructor(private canvas: HTMLCanvasElement, private on: Handlers, opts: { still: boolean }) {
    this.still = opts.still;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.gl.setClearColor(PAPER, 1);
    this.scene.environment = studio(this.gl);
    this.scene.add(this.sky);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.resize();
    this.pose = this.poseOf('island');
  }

  async load(first: StopId) {
    this.stop = first;
    this.pose = this.poseOf(first);
    const [map, bin, figures] = await Promise.all([
      fetch('/v4/oahu.webp').then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })),
      fetch('/v4/stars.bin').then((r) => r.arrayBuffer()),
      fetch('/v4/sky.json').then((r) => r.json() as Promise<{ named: Record<string, string>; lines: number[] }>),
    ]);
    if (this.dead) return;
    this.addTerrain(map);
    this.addSky(new Int16Array(bin), figures);
    this.pose = this.poseOf(first);
    this.draw = this.still ? 1 : 0;
    this.last = performance.now();
    this.on.ready();
    this.wake();
    const marks = await loadMarks();
    if (this.dead) return;
    this.marks = marks;
    for (const s of SITES) {
      const stem = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: BLUE }));
      this.stems.set(s, stem);
      marks[s].group.visible = stem.visible = false;
      this.scene.add(marks[s].group, stem);
    }
    if (this.still) this.wake();
  }

  // ------------------------------------------------------------------ setup

  private addTerrain(img: ImageBitmap) {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0);
    img.close();
    const px = g.getImageData(0, 0, c.width, c.height).data;
    const n = c.width * c.height;
    const half = new Uint16Array(8192), shore = new Uint16Array(256);
    for (let i = 0; i < 8192; i++) half[i] = THREE.DataUtils.toHalfFloat(i - 6000);
    for (let i = 0; i < 256; i++) shore[i] = THREE.DataUtils.toHalfFloat(i / 255);
    const data = new Uint16Array(n * 2);
    this.heights = new Uint16Array(n);
    for (let i = 0, p = 0; i < n; i++, p += 4) {
      const q = (px[p] << 8) | px[p + 1];
      this.heights[i] = q;
      data[i * 2] = half[q];
      data[i * 2 + 1] = shore[px[p + 2]];
    }
    const tex = new THREE.DataTexture(data, c.width, c.height, THREE.RGFormat, THREE.HalfFloatType);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;

    const side = Math.min(window.innerWidth, window.innerHeight) < 600 ? 300 : 440;
    const geo = new THREE.PlaneGeometry(2, 2, side, side);
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: terrainVert,
      fragmentShader: terrainFrag,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex }, uMapSize: { value: new THREE.Vector2(MAP.w, MAP.h) }, uGeo: { value: new THREE.Vector3(MAP.ox, MAP.oy, MAP.km) },
        uFocus: { value: new THREE.Vector2() }, uReach: { value: 100 }, uEven: { value: 1 },
        uPaper: { value: linear(PAPER) }, uInk: { value: linear(INK) }, uBlue: { value: linear(BLUE) },
        uStep: { value: 50 }, uPx: { value: 1 }, uDraw: { value: 0 }, uSoft: { value: 0 },
        uSite: { value: new THREE.Vector4() }, uPulse: { value: new THREE.Vector3() }, uPulseA: { value: 0 },
        uTrace: { value: new THREE.Vector2() }, uFog: { value: new THREE.Vector2(1e5, 2e5) }, uVeil: this.veil,
      },
    });
    this.terrain = new THREE.Mesh(geo, mat);
    this.terrain.frustumCulled = false;
    this.scene.add(this.terrain);
  }

  private addSky(bin: Int16Array, sky: { named: Record<string, string>; lines: number[] }) {
    const eq = (ra: number, dec: number) => new THREE.Vector3(Math.cos(dec * D) * Math.cos(ra * D), Math.cos(dec * D) * Math.sin(ra * D), Math.sin(dec * D));
    const n = bin.length / 3;
    const pos = new Float32Array(n * 3), mag = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const v = eq(bin[i * 3] / 90, bin[i * 3 + 1] / 180);
      if (i < 120) this.dirs.push(v);
      v.toArray(pos, i * 3);
      mag[i] = bin[i * 3 + 2] / 100;
    }
    this.named = sky.named;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('mag', new THREE.BufferAttribute(mag, 1));
    this.stars = new THREE.Points(g, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: starVert, fragmentShader: starFrag, transparent: true, depthWrite: false,
      uniforms: { uInk: { value: linear(INK) }, uBlue: { value: linear(BLUE) }, uDpr: { value: 1 }, uPick: { value: -1 }, uGain: { value: 1 }, uA: { value: 1 }, uVeil: this.veil },
    }));
    const l = new Float32Array((sky.lines.length / 2) * 3);
    for (let i = 0; i < sky.lines.length / 2; i++) eq(sky.lines[i * 2], sky.lines[i * 2 + 1]).toArray(l, i * 3);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(l, 3));
    this.figures = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0, depthWrite: false }));
    this.figures.material.onBeforeCompile = (s) => {
      s.uniforms.uVeil = this.veil;
      s.fragmentShader = s.fragmentShader.replace('void main() {', `${veil}\nvoid main() {`).replace('#include <opaque_fragment>', 'diffuseColor.a *= 1.0 - veil();\n#include <opaque_fragment>');
    };
    this.stars.frustumCulled = this.figures.frustumCulled = false;
    this.stars.renderOrder = 2; this.figures.renderOrder = 1;
    this.sky.add(this.figures, this.stars);
    this.sky.matrixAutoUpdate = false;
    this.turnSky();
  }

  /** put the stars where they are over Honolulu right now */
  private turnSky() {
    const days = Date.now() / 86400000 + 2440587.5 - 2451545;
    const L = ((280.46061837 + 360.98564736629 * days + HONOLULU.lon) % 360) * D, F = HONOLULU.lat * D;
    const s = Math.sin(L), c = Math.cos(L), S = Math.sin(F), C = Math.cos(F);
    // rows: east, up, south
    this.sky.matrix.set(-s, c, 0, 0, C * c, C * s, S, 0, S * c, S * s, -C, 0, 0, 0, 0, 1);
    let best = -1, top = -1;
    for (const k of Object.keys(this.named)) {
      const i = +k;
      if (i >= this.dirs.length) continue;
      const up = this.v.copy(this.dirs[i]).applyMatrix4(this.sky.matrix).y - i * 0.0007;
      if (up > top) { top = up; best = i; }
    }
    if (this.stars) this.stars.material.uniforms.uPick.value = best;
    this.pick = best;
    if (best >= 0) this.on.zenith(this.named[best]);
  }

  // ----------------------------------------------------------------- places

  private heightAt(x: number, z: number) {
    if (!this.heights) return 0;
    const px = x / MAP.km + MAP.ox - 0.5, py = z / MAP.km + MAP.oy - 0.5;
    const i = Math.floor(px), j = Math.floor(py);
    if (i < 0 || j < 0 || i >= MAP.w - 1 || j >= MAP.h - 1) return 0;
    const f = px - i, g = py - j, k = j * MAP.w + i, H = this.heights;
    const a = lerp(H[k], H[k + 1], f), b = lerp(H[k + MAP.w], H[k + MAP.w + 1], f);
    return Math.max(lerp(a, b, g) - 6000, 0);
  }
  private shot(id: StopId): Shot {
    const s = shots[id];
    return this.w / this.h < 0.9 && s.tall ? { ...s, ...s.tall } : s;
  }
  /** how far across the words reach */
  private get edge() { return this.w / this.h < 0.9 ? -1 : clamp(500 / this.w, 0.3, 0.5); }
  private poseOf(id: StopId, open = false): Pose {
    const s = this.shot(id);
    const [x, z] = toKm(...s.at);
    const y = s.y ?? this.heightAt(x, z) * 0.001 * EX;
    const p: Pose = { x, y, z, dist: s.dist, az: s.az, pitch: s.pitch, fov: s.fov, sx: s.sx, sy: s.sy, fog: id === 'island' ? 60 : id === 'places' ? 0.36 : 1.75 };
    if (this.w / this.h >= 0.9 && (id === 'roots' || SITES.includes(id as Slug))) p.sx += clamp(1.55 - this.w / this.h, 0, 0.5) * 0.16;
    if (id === 'island') p.dist *= Math.max(1, (this.w / this.h < 0.9 ? 0.5 : 1.6) / (this.w / this.h));
    if (open) {
      const tall = this.w / this.h < 0.9;
      p.y += s.dist * (s.lift ?? 0.17); p.dist *= tall ? 1.3 : 0.68; p.sx = tall ? 0.5 : 0.2; p.sy = tall ? 0.2 : 0.5; p.pitch *= 0.5; p.az += 14;
    }
    return p;
  }

  // ---------------------------------------------------------------- control

  go(id: StopId, open = false, cut = false) {
    if (!this.terrain) { this.stop = id; this.opened = open; this.pose = this.poseOf(id, open); return; }
    const to = this.poseOf(id, open), from = { ...this.pose };
    const same = id === this.stop;
    const wasPlate = this.stop === 'taste';
    this.stop = id;
    this.opened = open;
    this.wake();
    if (cut || this.still) { this.pose = to; this.flight = null; this.land(same); return; }
    if (wasPlate) Object.assign(from, this.poseOf('taste'));
    to.az = from.az + ((((to.az - from.az) % 360) + 540) % 360) - 180;
    const far = Math.hypot(to.x - from.x, to.z - from.z);
    const zoom = Math.abs(Math.log(to.dist / from.dist));
    this.flight = { from, to, t: 0, time: same ? 1.3 : clamp(1.7 + zoom * 0.22 + far * 0.006, 1.7, 2.6), hump: clamp((far / (from.dist + to.dist)) * 0.55, 0, 1.4) };
  }
  private land(quiet: boolean) {
    if (!quiet && SITES.concat('roots' as Slug).includes(this.stop as Slug)) this.pulse = 0;
  }
  pointer(x: number, y: number, over: boolean) {
    this.ptr.tx = x / this.w; this.ptr.ty = y / this.h; this.ptr.over = over; this.moved = performance.now();
  }
  leave() { this.ptr.over = false; this.ptr.tx = this.ptr.ty = 0.5; }
  /** a click on the canvas: true if it landed on the current mark */
  tap(x: number, y: number) {
    const m = this.marks?.[this.stop as Slug];
    if (!m || (this.grow[this.stop] ?? 0) < 0.6) return false;
    const s = this.shot(this.stop), r = m.group.scale.x * 2.1;
    this.v.copy(m.group.position).project(this.cam);
    const cx = (this.v.x * 0.5 + 0.5) * this.w, cy = (0.5 - this.v.y * 0.5) * this.h;
    const per = this.h / (2 * Math.tan((s.fov * D) / 2) * this.cam.position.distanceTo(m.group.position));
    if (Math.hypot(x - cx, y - cy) > r * per) return false;
    if (m.poke) {
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.cam);
      const inv = m.group.matrixWorld.clone().invert();
      const local = ray.ray.clone().applyMatrix4(inv);
      const hit = local.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
      if (hit) m.poke(hit);
    }
    return true;
  }
  /** keep an element on a point of the map */
  anchor(key: string, el: HTMLElement | null, lat = 0, lon = 0, up = 0) {
    if (!el) { this.anchors.delete(key); return; }
    const [x, z] = toKm(lat, lon);
    this.anchors.set(key, { el, p: new THREE.Vector3(x, up, z) });
  }
  plate(on: boolean) {
    this.quad.on = on;
    if (on) {
      this.quad.t = 0;
      if (!this.quad.mat) {
        this.quad.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: quadVert, fragmentShader: plateFrag, depthTest: false,
          uniforms: { uRes: { value: new THREE.Vector2() }, uPtr: { value: new THREE.Vector2(0.5, 0.5) }, uT: { value: 0 }, uPx: { value: 1 }, uIn: { value: 0 }, uVeil: this.veil, uInk: { value: linear(INK) }, uBlue: { value: linear(BLUE) }, uPaper: { value: linear(PAPER) } } });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.quad.mat);
        m.frustumCulled = false;
        this.quad.scene.add(m);
      }
      this.wake();
    }
  }
  /** stop drawing while something opaque covers the map */
  sleep(on: boolean) { this.asleep = on; if (!on) this.wake(); }

  resize() {
    this.w = window.innerWidth; this.h = window.innerHeight;
    this.gl.setPixelRatio(this.dpr);
    this.gl.setSize(this.w, this.h, false);
    if (this.terrain) { if (!this.flight) this.pose = this.poseOf(this.stop, this.opened); else this.flight.to = { ...this.poseOf(this.stop, this.opened), az: this.flight.to.az }; this.wake(); }
  }
  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.gl.dispose();
  }

  // ------------------------------------------------------------------ frame

  private wake() {
    if (this.raf || this.dead || !this.terrain) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }
  private frame = (now: number) => {
    this.raf = 0;
    if (this.dead) return;
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    if (!document.hidden && !(this.asleep && !this.quad.on)) {
      this.adapt(dt);
      if (this.quad.on) this.renderPlate(dt); else this.render(dt);
    }
    if (this.still && !this.flight) { this.renderStill(); return; }
    if (this.asleep && !this.quad.on) return;
    this.raf = requestAnimationFrame(this.frame);
  };
  /** with reduced motion one settled picture is enough */
  private renderStill() {
    for (const s of SITES) this.grow[s] = s === this.stop ? 1 : 0;
    this.pulse = 9;
    this.render(0);
  }
  /** trade resolution for smoothness on slower machines */
  private adapt(dt: number) {
    if (dt > 0.026) { this.slow++; this.fast = 0; } else { this.fast++; if (this.fast > 30) this.slow = 0; }
    if (this.slow > 14 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.5); this.slow = 0; this.resize(); }
  }
  private renderPlate(dt: number) {
    const u = this.quad.mat!.uniforms;
    this.quad.t += this.still ? 0 : dt;
    const k = 1 - Math.exp(-dt * (this.quad.t < 0.1 ? 60 : 4)), t = this.quad.t;
    const tall = this.w / this.h < 0.9;
    if (performance.now() - this.moved > 2500) {
      // left alone, the hill wanders by itself
      this.ptr.tx = (tall ? 0.5 : 0.68) + 0.12 * Math.sin(t * 0.5); this.ptr.ty = (tall ? 0.34 : 0.46) + 0.12 * Math.sin(t * 0.8 + 1);
    }
    this.veil.value.set(0.92, this.edge, this.w * this.dpr, this.h * this.dpr);
    this.ptr.x += (this.ptr.tx - this.ptr.x) * k; this.ptr.y += (this.ptr.ty - this.ptr.y) * k;
    u.uRes.value.set(this.w * this.dpr, this.h * this.dpr);
    u.uPtr.value.set(this.ptr.x, 1 - this.ptr.y);
    u.uT.value = this.quad.t + 3; u.uPx.value = this.dpr * 1.2; u.uIn.value = this.still ? 1 : clamp(this.quad.t / 1.4);
    this.gl.render(this.quad.scene, this.quad.cam);
  }

  private render(dt: number) {
    this.t += dt;
    this.draw = Math.min(this.draw + dt / 2.6, 1);
    const f = this.flight;
    if (f) {
      f.t = Math.min(f.t + dt / f.time, 1);
      const e = ease(f.t), a = f.from, b = f.to, p = this.pose;
      p.x = lerp(a.x, b.x, e); p.y = lerp(a.y, b.y, e); p.z = lerp(a.z, b.z, e);
      p.dist = Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), e)) * (1 + f.hump * Math.sin(Math.PI * e));
      p.az = lerp(a.az, b.az, e); p.pitch = lerp(a.pitch, b.pitch, e); p.fov = lerp(a.fov, b.fov, e);
      p.sx = lerp(a.sx, b.sx, e); p.sy = lerp(a.sy, b.sy, e); p.fog = Math.exp(lerp(Math.log(a.fog), Math.log(b.fog), e));
      if (f.t >= 1) { this.flight = null; this.land(false); }
    }
    const k = 1 - Math.exp(-dt * 4), P = this.ptr;
    P.x += (P.tx - P.x) * k; P.y += (P.ty - P.y) * k;

    // the camera, leaning a little towards the pointer
    const p = this.pose, up = this.stop === 'contact', flat = this.stop === 'places';
    const lean = flat ? 0 : up ? 5 : 6;
    const az = (p.az + (P.x - 0.5) * lean + (flat || this.still ? 0 : Math.sin(this.t * 0.16) * 1.6)) * D;
    const pitch = clamp(p.pitch + (P.y - 0.5) * lean * 0.5, -89.9, 89.9) * D;
    const cp = Math.cos(pitch), c = this.cam;
    c.position.set(p.x + Math.sin(az) * cp * p.dist, p.y + Math.sin(pitch) * p.dist, p.z + Math.cos(az) * cp * p.dist);
    const back = this.v.set(Math.sin(az) * cp, Math.sin(pitch), Math.cos(az) * cp);
    const right = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az));
    const top = new THREE.Vector3().crossVectors(back, right);
    c.matrix.makeBasis(right, top, back).setPosition(c.position);
    c.quaternion.setFromRotationMatrix(c.matrix);
    // never through the ground
    const floor = this.heightAt(c.position.x, c.position.z) * 0.001 * EX + 0.12;
    if (c.position.y < floor) c.position.y = floor;
    c.fov = p.fov; c.aspect = this.w / this.h;
    c.near = Math.max(p.dist * 0.02, 0.02); c.far = p.dist * 12 + 400;
    c.setViewOffset(this.w, this.h, (0.5 - p.sx) * this.w, (0.5 - p.sy) * this.h, this.w, this.h);
    c.updateMatrixWorld();
    this.scene.environmentRotation.y = az;   // the studio travels with the camera

    const u = this.terrain.material.uniforms;
    const wide = smooth(35, 120, p.dist);
    this.terrain.visible = p.dist < 1500;
    u.uFocus.value.set(p.x * (1 - wide), p.z * (1 - wide));
    u.uReach.value = 92; u.uEven.value = wide;
    u.uStep.value = clamp(p.dist * 1.9, 16, 96);
    u.uPx.value = this.dpr * lerp(1.25, 1.05, wide);
    u.uDraw.value = this.draw; u.uSoft.value = wide * 1.1;
    u.uFog.value.set(p.dist * p.fog * 0.55, p.dist * p.fog * 2);
    const words = this.opened || this.stop === 'island' || flat ? 0 : up ? 0.9 : 1, V = this.veil.value;
    V.set(this.still ? words : V.x + (words - V.x) * (1 - Math.exp(-dt * 2.6)), this.edge, this.w * this.dpr, this.h * this.dpr);
    this.moveMarks(dt);
    this.tracePointer(dt, k);

    if (this.t > this.skyAt) { this.skyAt = this.t + 60; this.turnSky(); }
    if (this.stars && this.figures) {
      const r = c.far * 0.9;
      // same turn, scaled to sit just inside the far plane, around the camera
      const e = this.sky.matrix.elements, n = Math.hypot(e[0], e[1], e[2]);
      for (let i = 0; i < 11; i++) if (i % 4 !== 3) e[i] = (e[i] / n) * r;
      e[12] = c.position.x; e[13] = c.position.y; e[14] = c.position.z;
      this.sky.matrixWorldNeedsUpdate = true;
      const s = this.stars.material.uniforms, look = smooth(0, -50, p.pitch);
      s.uDpr.value = this.dpr; s.uGain.value = lerp(1.15, 1.35, look); s.uA.value = p.pitch > 60 ? 0 : smooth(0.4, 1, this.draw);
      this.figures.material.opacity = look * 0.2;
      this.figures.visible = look > 0.01;
    }
    this.gl.render(this.scene, c);
    this.placeAnchors();
  }

  private moveMarks(dt: number) {
    const u = this.terrain.material.uniforms, f = this.flight;
    let lit = 0;
    if (this.marks)
      for (const s of SITES) {
        const here = s === this.stop && (!f || f.t > 0.52);
        const g = (this.grow[s] = clamp((this.grow[s] ?? 0) + (here ? dt / 1.5 : -dt / 0.4)));
        const { group } = this.marks[s], stem = this.stems.get(s)!;
        group.visible = stem.visible = g > 0;
        if (!g) continue;
        const shot = this.shot(s), [x, z] = toKm(...shots[s].at);
        const base = this.heightAt(x, z) * 0.001 * EX, lift = shot.dist * (shot.lift ?? 0.17), size = shot.dist * (shot.size ?? 0.09);
        group.position.set(x, base + lift + Math.sin(this.t * 0.9) * size * 0.05, z);
        group.scale.setScalar(size * (here ? 1 : g));
        // the mark always faces the camera, then does its own turning
        this.marks[s].update(this.t, here ? g : 1, this.still ? 0 : dt);
        group.rotation.y += Math.atan2(this.cam.position.x - x, this.cam.position.z - z);
        const top = lift - size * (s === 'wavelet' ? 0.5 : 1.25), long = top * smooth(0, 0.4, g), thin = shot.dist * 0.0011;
        stem.position.set(x, base + long / 2, z);
        stem.scale.set(thin, Math.max(long, 1e-4), thin);
        lit = Math.max(lit, g);
      }
    const id = this.stop, near = id === 'roots' || SITES.includes(id as Slug);
    const e = u.uSite.value as THREE.Vector4;
    const want = near && (!f || f.t > 0.5) ? 1 : 0;
    if (want) { const [x, z] = toKm(...shots[id].at); if (e.x !== x || e.y !== z) { e.set(x, z, this.shot(id).dist * 0.16, 0); } }
    e.w = clamp(e.w + (want ? dt / 0.9 : -dt / 0.4));
    if (this.still) e.w = want;
    this.pulse += dt;
    const [px, pz] = toKm(...shots[id].at), k = this.pulse / 1.7;
    u.uPulse.value.set(px, pz, (1 - Math.pow(1 - Math.min(k, 1), 3)) * this.shot(id).dist * 0.9);
    u.uPulseA.value = k < 1 ? Math.pow(1 - k, 1.4) : 0;
  }

  /** find the ground under the pointer by walking along the view ray */
  private tracePointer(dt: number, k: number) {
    const P = this.ptr, u = this.terrain.material.uniforms;
    let h = -1;
    if (P.over && !this.flight && this.draw >= 1 && !this.opened && this.pose.dist < 400 && this.pose.pitch > 0) {
      const c = this.cam;
      const d = this.v.set(P.tx * 2 - 1, 1 - P.ty * 2, 0.5).unproject(c).sub(c.position).normalize();
      if (d.y < -0.01) {
        const o = c.position, tall = 1.3 * EX;
        let s = Math.max((tall - o.y) / d.y, 0);
        const end = -o.y / d.y, step = (end - s) / 90;
        for (let i = 0; i < 90; i++, s += step) {
          const x = o.x + d.x * s, z = o.z + d.z * s, g = this.heightAt(x, z);
          if (o.y + d.y * s <= g * 0.001 * EX) { h = g; break; }
        }
      }
    }
    const on = h > 3;
    if (on) this.traceH += (h - this.traceH) * (this.traceA < 0.05 ? 1 : Math.min(k * 3, 1));
    this.traceA = clamp(this.traceA + (on ? dt * 5 : -dt * 3));
    u.uTrace.value.set(this.traceH, this.traceA);
    this.on.trace(on ? Math.round(this.traceH) : null, P.tx * this.w, P.ty * this.h);
  }

  private placeAnchors() {
    if (this.zenithEl && this.pick >= 0 && this.pose.pitch < 0) {
      this.v.copy(this.dirs[this.pick]).applyMatrix4(this.sky.matrix).project(this.cam);
      this.zenithEl.style.transform = `translate3d(${((this.v.x * 0.5 + 0.5) * this.w).toFixed(1)}px, ${((0.5 - this.v.y * 0.5) * this.h).toFixed(1)}px, 0)`;
    }
    for (const { el, p } of this.anchors.values()) {
      this.v.copy(p);
      this.v.y = p.y + this.heightAt(p.x, p.z) * 0.001 * EX;
      this.v.project(this.cam);
      const x = (this.v.x * 0.5 + 0.5) * this.w, y = (0.5 - this.v.y * 0.5) * this.h;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
  }
}
