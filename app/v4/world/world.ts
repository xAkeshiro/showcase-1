import * as THREE from 'three';
import { course, maps, toKm, type LatLon, type MapDef, type MapId } from '../lib/geo';
import { mapOf, type SiteId, type StopId } from '../lib/content';
import { loadLandmarks, type Landmark } from './landmarks';
import { BLUE, INK, PAPER, loadMarks, studio, type Mark } from './marks';
import { plateFrag, quadVert, starFrag, starVert, terrainFrag, terrainVert, veil } from './shaders';
import { shots, sites, type Shot } from './shots';

interface Pose { x: number; y: number; z: number; dist: number; az: number; pitch: number; fov: number; sx: number; sy: number; fog: number }
interface Flight { from: Pose; to: Pose; t: number; time: number; hump: number }
interface Ground { tex: THREE.DataTexture; heights: Uint16Array }
interface Anchor { el: HTMLElement; map: MapId; x: number; z: number; up: number; far?: { to: THREE.Vector2; at: [number, number]; tall: [number, number] }; turn: number }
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
const SITES = sites.map((s) => s.id as SiteId);
const ORDER: MapId[] = ['oahu', 'seattle', 'tokyo', 'sacramento'];
/** leaving one map for another: lines wiped, then open sea, in seconds */
const WIPE = 0.8, SEA = 0.55;
const linear = (hex: string) => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };

export class World {
  private gl: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(30, 1, 0.1, 5000);
  private terrain!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private stars?: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private figures?: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private sky = new THREE.Group();
  private marks?: Partial<Record<SiteId, Mark>>;
  private landmarks: Partial<Record<SiteId, Landmark>> = {};
  private stems = new Map<SiteId, THREE.Mesh>();
  private grow: Record<string, number> = {};
  private rise: Record<string, number> = {};
  private map: MapId = 'oahu';
  private grounds = new Map<MapId, Ground>();
  private coming = new Map<MapId, Promise<void>>();
  private trip: { t: number; from: Pose; draw: number } | null = null;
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
  private anchors = new Map<string, Anchor>();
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

  private get m(): MapDef { return maps[this.map]; }

  async load(first: StopId, open = false) {
    this.stop = first;
    this.opened = open;
    this.map = mapOf(first);
    this.pose = this.poseOf(first);
    const [, bin, figures] = await Promise.all([
      this.ground(this.map),
      fetch('/v4/stars.bin').then((r) => r.arrayBuffer()),
      fetch('/v4/sky.json').then((r) => r.json() as Promise<{ named: Record<string, string>; lines: number[] }>),
    ]);
    if (this.dead) return;
    if (!this.grounds.has(this.map)) throw new Error('no map');
    this.addTerrain();
    this.addSky(new Int16Array(bin), figures);
    // the visitor may already have moved on while this was loading
    if (this.stop !== 'likes' && mapOf(this.stop) !== this.map) { await this.ground(mapOf(this.stop)); if (this.dead) return; this.swap(mapOf(this.stop)); }
    this.pose = this.poseOf(this.stop, this.opened);
    this.draw = this.still ? 1 : 0;
    this.last = performance.now();
    this.on.ready();
    this.wake();
    // where a landmark is missing, its mark stands in for it
    const [marks, landmarks] = await Promise.all([loadMarks(), loadLandmarks().catch(() => ({}))]);
    if (this.dead) return;
    this.landmarks = landmarks;
    for (const l of Object.values<Landmark>(landmarks)) { l.group.visible = false; this.scene.add(l.group); }
    this.marks = marks;
    for (const s of SITES) {
      const mark = marks[s];
      if (!mark) continue;
      const stem = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: BLUE }));
      this.stems.set(s, stem);
      mark.group.visible = stem.visible = false;
      this.scene.add(mark.group, stem);
    }
    if (this.still) this.wake();
    void this.rest();
  }
  /** the other maps come in quietly, one at a time */
  private async rest() {
    for (const id of ORDER) {
      await new Promise((r) => setTimeout(r, 400));
      if (this.dead) return;
      await this.ground(id);
    }
  }

  // ------------------------------------------------------------------ setup

  /** fetch and unpack a map; safe to ask for again */
  private ground(id: MapId): Promise<void> {
    if (this.grounds.has(id)) return Promise.resolve();
    let p = this.coming.get(id);
    if (!p) {
      p = this.unpack(id).then(
        (g) => { if (this.dead) g.tex.dispose(); else { this.grounds.set(id, g); this.gl.initTexture(g.tex); } },
        // offline for a moment: let the next request try again
        () => new Promise<void>((r) => setTimeout(() => { this.coming.delete(id); r(); }, 1500)),
      );
      this.coming.set(id, p);
    }
    return p;
  }

  private async unpack(id: MapId): Promise<Ground> {
    const res = await fetch(maps[id].file);
    if (!res.ok) throw new Error(`${id}: ${res.status}`);
    const img = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0);
    img.close();
    const px = g.getImageData(0, 0, c.width, c.height).data;
    const n = c.width * c.height;
    const half = new Uint16Array(12288), shore = new Uint16Array(256);
    for (let i = 0; i < 12288; i++) half[i] = THREE.DataUtils.toHalfFloat(i - 6000);
    for (let i = 0; i < 256; i++) shore[i] = THREE.DataUtils.toHalfFloat(i / 255);
    const data = new Uint16Array(n * 2);
    const heights = new Uint16Array(n);
    for (let i = 0, p = 0; i < n; i++, p += 4) {
      const q = (px[p] << 8) | px[p + 1];
      heights[i] = q;
      data[i * 2] = half[q];
      data[i * 2 + 1] = shore[px[p + 2]];
    }
    const tex = new THREE.DataTexture(data, c.width, c.height, THREE.RGFormat, THREE.HalfFloatType);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return { tex, heights };
  }

  private addTerrain() {
    const side = Math.min(window.innerWidth, window.innerHeight) < 600 ? 300 : 440;
    const geo = new THREE.PlaneGeometry(2, 2, side, side);
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: terrainVert,
      fragmentShader: terrainFrag,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: null }, uMapSize: { value: new THREE.Vector2() }, uGeo: { value: new THREE.Vector3() }, uTall: { value: new THREE.Vector2() },
        uMid: { value: new THREE.Vector2() }, uGrid: { value: new THREE.Vector2() }, uDeep: { value: 16 }, uLow: { value: 0 },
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
    this.swap(this.map);
  }

  /** put another map under the camera */
  private swap(id: MapId) {
    this.map = id;
    const m = this.m, u = this.terrain.material.uniforms, home = id === 'oahu';
    u.uMap.value = this.grounds.get(id)!.tex;
    u.uMapSize.value.set(m.w, m.h);
    u.uGeo.value.set(m.ox, m.oy, m.km);
    u.uTall.value.set(m.ex, m.top);
    u.uGrid.value.set(27.83 * Math.cos(m.home[0] * D), 27.83);
    u.uMid.value.set(home ? -1 : 0, home ? 3 : 0);
    u.uDeep.value = home ? 16 : 2;
    u.uLow.value = home ? 0 : 1;
    u.uSite.value.w = 0; u.uPulseA.value = 0; this.pulse = 9;
    for (const s of SITES) if (mapOf(s) !== id) this.grow[s] = this.rise[s] = 0;
    this.turnSky();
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

  /** put the stars where they are over this place right now */
  private turnSky() {
    const days = Date.now() / 86400000 + 2440587.5 - 2451545;
    const L = ((280.46061837 + 360.98564736629 * days + this.m.home[1]) % 360) * D, F = this.m.home[0] * D;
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
    if (best >= 0 && this.map === 'oahu') this.on.zenith(this.named[best]);
  }

  // ----------------------------------------------------------------- places

  private heightAt(x: number, z: number) {
    const H = this.grounds.get(this.map)?.heights, MAP = this.m;
    if (!H) return 0;
    const px = x / MAP.km + MAP.ox - 0.5, py = z / MAP.km + MAP.oy - 0.5;
    const i = Math.floor(px), j = Math.floor(py);
    if (i < 0 || j < 0 || i >= MAP.w - 1 || j >= MAP.h - 1) return 0;
    const f = px - i, g = py - j, k = j * MAP.w + i;
    const a = lerp(H[k], H[k + 1], f), b = lerp(H[k + MAP.w], H[k + MAP.w + 1], f);
    return Math.max(lerp(a, b, g) - 6000, 0);
  }
  /** the ground as drawn, in km */
  private groundAt(x: number, z: number) { return this.heightAt(x, z) * 0.001 * this.m.ex; }
  private shot(id: StopId): Shot {
    const s = shots[id];
    return this.w / this.h < 0.9 && s.tall ? { ...s, ...s.tall } : s;
  }
  /** how far across the words reach */
  private get edge() { return this.w / this.h < 0.9 ? -1 : clamp(500 / this.w, 0.3, 0.5); }
  private poseOf(id: StopId, open = false): Pose {
    const s = this.shot(id);
    const [x, z] = toKm(this.map, s.at);
    const y = s.y ?? this.groundAt(x, z);
    const p: Pose = { x, y, z, dist: s.dist, az: s.az, pitch: s.pitch, fov: s.fov, sx: s.sx, sy: s.sy, fog: s.fog ?? 1.75 };
    if (this.w / this.h >= 0.9 && SITES.includes(id as SiteId)) p.sx += clamp(1.55 - this.w / this.h, 0, 0.5) * 0.16;
    if (id === 'island') p.dist *= Math.max(1, (this.w / this.h < 0.9 ? 0.5 : 1.6) / (this.w / this.h));
    if (open) {
      const tall = this.w / this.h < 0.9;
      p.y += s.dist * (s.lift ?? 0.17); p.dist *= tall ? 1.3 : 0.68; p.sx = tall ? 0.5 : 0.2; p.sy = tall ? 0.2 : 0.5; p.pitch *= 0.5; p.az += 14;
    }
    return p;
  }

  // ---------------------------------------------------------------- control

  go(id: StopId, open = false) {
    const was = this.stop, map = mapOf(id);
    this.stop = id;
    this.opened = open;
    if (id === 'likes') return;   // the plates cover the map; it stays as it is
    if (!this.terrain) { if (map === this.map) this.pose = this.poseOf(id, open); return; }
    this.wake();
    if (this.still) {
      void this.ground(map).then(() => {
        if (this.dead || this.stop !== id || !this.grounds.has(map)) return;
        if (map !== this.map) this.swap(map);
        this.pose = this.poseOf(id, this.opened);
        this.wake();
      });
      return;
    }
    if (map !== this.map) {
      // under the plates nobody sees the old map go
      if (was === 'likes' && this.grounds.has(map)) { this.arrive(); return; }
      this.trip ??= { t: 0, from: { ...this.pose }, draw: this.draw };
      this.flight = null;
      void this.ground(map);
      return;
    }
    this.trip = null;   // changed their mind before the lines were gone
    if (was === 'likes') { this.arrive(); return; }
    const to = this.poseOf(id, open), from = { ...this.pose };
    const same = id === was;
    to.az = from.az + ((((to.az - from.az) % 360) + 540) % 360) - 180;
    const reach = Math.hypot(to.x - from.x, to.z - from.z), far = reach * (0.0711 / this.m.km);
    const zoom = Math.abs(Math.log(to.dist / from.dist));
    this.flight = { from, to, t: 0, time: same ? 1.3 : clamp(1.7 + zoom * 0.22 + far * 0.006, 1.7, 2.6), hump: clamp((reach / (from.dist + to.dist)) * 0.55, 0, 1.4) };
  }
  /** come down on the current stop from above, with its map drawing itself */
  private arrive() {
    const map = mapOf(this.stop), sky = this.stop === 'contact';
    if (map !== this.map) this.swap(map);
    this.trip = null;
    const to = this.poseOf(this.stop, this.opened);
    const from = sky ? this.poseOf('likes') : { ...to, dist: to.dist * 1.9, pitch: to.pitch + 16, az: to.az - 34 };
    this.pose = { ...from };
    this.draw = sky ? 1 : 0;
    this.flight = { from, to, t: 0, time: 2.5, hump: 0 };
  }
  private land(quiet: boolean) {
    if (!quiet && SITES.includes(this.stop as SiteId)) this.pulse = 0;
  }
  pointer(x: number, y: number, over: boolean) {
    this.ptr.tx = x / this.w; this.ptr.ty = y / this.h; this.ptr.over = over; this.moved = performance.now();
  }
  leave() { this.ptr.over = false; this.ptr.tx = this.ptr.ty = 0.5; }
  /** the line of sight through a pixel, in the units of a group */
  private rayInto(group: THREE.Object3D, x: number, y: number) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.cam);
    return ray.ray.applyMatrix4(group.matrixWorld.clone().invert());
  }
  /** a click on the canvas: true if it landed on the current mark */
  tap(x: number, y: number) {
    const tower = this.landmarks[this.stop as SiteId];
    if (tower && (this.rise[this.stop] ?? 0) > 0.6) {
      if (tower.box) {
        const ray = this.rayInto(tower.group, x, y), hit = new THREE.Vector3();
        if (!ray.intersectBox(tower.box, hit)) return false;
        tower.box.clampPoint(ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit) ?? hit, hit);
        tower.poke?.(hit);
        return true;
      }
      const foot = this.v.copy(tower.group.position).project(this.cam), fx = (foot.x * 0.5 + 0.5) * this.w, fy = (0.5 - foot.y * 0.5) * this.h;
      this.v.copy(tower.group.position); this.v.y += tower.group.scale.y; this.v.project(this.cam);
      const ty = (0.5 - this.v.y * 0.5) * this.h, half = Math.max((fy - ty) * 0.14, 24);
      return Math.abs(x - fx) < half && y > ty - 8 && y < fy + 12;
    }
    const m = this.marks?.[this.stop as SiteId];
    if (!m || (this.grow[this.stop] ?? 0) < 0.6) return false;
    const s = this.shot(this.stop), r = m.group.scale.x * 2.1;
    this.v.copy(m.group.position).project(this.cam);
    const cx = (this.v.x * 0.5 + 0.5) * this.w, cy = (0.5 - this.v.y * 0.5) * this.h;
    const per = this.h / (2 * Math.tan((s.fov * D) / 2) * this.cam.position.distanceTo(m.group.position));
    if (Math.hypot(x - cx, y - cy) > r * per) return false;
    if (m.poke) {
      const hit = this.rayInto(m.group, x, y).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
      if (hit) m.poke(hit);
    }
    return true;
  }
  /** keep an element on a point of a map */
  anchor(key: string, el: HTMLElement | null, map: MapId = 'oahu', at: LatLon = [0, 0], up = 0) {
    if (!el) { this.anchors.delete(key); return; }
    const [x, z] = toKm(map, at);
    this.anchors.set(key, { el, map, x, z, up, turn: 0 });
  }
  /** an element off the coast of Oahu that points somewhere far away; places are km east and north */
  signpost(key: string, el: HTMLElement | null, to: LatLon, at: [number, number], tall: [number, number]) {
    if (!el) { this.anchors.delete(key); return; }
    const b = course(maps.oahu.home, to).bearing * D, [x, z] = toKm('oahu', shots.island.at);
    this.anchors.set(key, { el, map: 'oahu', x, z, up: 0, far: { to: new THREE.Vector2(Math.sin(b), -Math.cos(b)), at, tall }, turn: 1e9 });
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
    const here = this.stop !== 'likes' && mapOf(this.stop) === this.map;
    if (this.terrain && !here) this.wake();
    else if (this.terrain) { if (!this.flight) this.pose = this.poseOf(this.stop, this.opened); else this.flight.to = { ...this.poseOf(this.stop, this.opened), az: this.flight.to.az }; this.wake(); }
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
    for (const s of SITES) {
      const here = s === this.stop && mapOf(s) === this.map, stands = !!this.landmarks[s] && !this.opened;
      this.grow[s] = here && !stands ? 1 : 0;
      this.rise[s] = here && stands ? 1 : 0;
    }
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
    const trip = this.trip;
    if (trip) {
      // rise, wipe the lines, cross some open sea, and come down on the next map
      trip.t += dt;
      const e = clamp(trip.t / WIPE);
      this.draw = trip.draw * (1 - e);
      this.pose.dist = trip.from.dist * Math.exp(e * e * 0.55);
      this.pose.pitch = trip.from.pitch + (trip.from.pitch > 0 ? e * e * 12 : 0);
      if (trip.t > WIPE + SEA) { if (this.grounds.has(mapOf(this.stop))) this.arrive(); else void this.ground(mapOf(this.stop)); }
    } else this.draw = Math.min(this.draw + dt / 2.6, 1);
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
    const p = this.pose, up = this.stop === 'contact';
    const lean = up ? 5 : 6;
    const az = (p.az + (P.x - 0.5) * lean + (this.still ? 0 : Math.sin(this.t * 0.16) * 1.6)) * D;
    const pitch = clamp(p.pitch + (P.y - 0.5) * lean * 0.5, -89.9, 89.9) * D;
    const cp = Math.cos(pitch), c = this.cam;
    c.position.set(p.x + Math.sin(az) * cp * p.dist, p.y + Math.sin(pitch) * p.dist, p.z + Math.cos(az) * cp * p.dist);
    const back = this.v.set(Math.sin(az) * cp, Math.sin(pitch), Math.cos(az) * cp);
    const right = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az));
    const top = new THREE.Vector3().crossVectors(back, right);
    c.matrix.makeBasis(right, top, back).setPosition(c.position);
    c.quaternion.setFromRotationMatrix(c.matrix);
    // never through the ground
    const floor = this.groundAt(c.position.x, c.position.z) + 0.12;
    if (c.position.y < floor) c.position.y = floor;
    c.fov = p.fov; c.aspect = this.w / this.h;
    c.near = Math.max(p.dist * 0.02, 0.02); c.far = p.dist * 12 + 400;
    c.setViewOffset(this.w, this.h, (0.5 - p.sx) * this.w, (0.5 - p.sy) * this.h, this.w, this.h);
    c.updateMatrixWorld();
    this.scene.environmentRotation.y = az;   // the studio travels with the camera

    const u = this.terrain.material.uniforms;
    const m = this.m, city = this.map !== 'oahu', grain = m.km / maps.oahu.km;
    const wide = smooth(35 * grain, 120 * grain, p.dist);
    if (city) {
      // the city and the mountain behind it both need a dense grid
      const [bx, bz] = toKm(this.map, this.blueAt());
      u.uFocus.value.set((p.x + bx) / 2, (p.z + bz) / 2);
      u.uReach.value = 150; u.uEven.value = 0.3;
    } else {
      u.uFocus.value.set(p.x * (1 - wide), p.z * (1 - wide));
      u.uReach.value = 92; u.uEven.value = wide;
    }
    u.uStep.value = clamp(p.dist * m.step, 16, city ? 420 : 96);
    u.uPx.value = this.dpr * lerp(1.25, 1.05, wide);
    u.uDraw.value = this.draw; u.uSoft.value = wide * 1.1;
    u.uFog.value.set(p.dist * p.fog * 0.55, p.dist * p.fog * 2);
    const words = this.opened || this.stop === 'island' ? 0 : up ? 0.9 : 1, V = this.veil.value;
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
        const there = s === this.stop && mapOf(s) === this.map && !this.trip, tower = this.landmarks[s];
        if (tower) {
          // the building stands here until its story is opened; then the mark takes its place
          const r = (this.rise[s] = clamp((this.rise[s] ?? 0) + (there && !this.opened && (!f || f.t > 0.42) ? dt / 2 : -dt / 0.45)));
          tower.group.visible = r > 0;
          if (r) {
            const [x, z] = toKm(this.map, shots[s].at), shot = this.shot(s);
            tower.group.position.set(x, this.groundAt(x, z) - 0.02 * shot.dist * (1 - Math.min(r * 4, 1)), z);
            tower.group.scale.setScalar(shot.dist * (shot.tower ?? 0.28));
            tower.group.rotation.y = (shot.az + tower.yaw) * D;
            tower.update(this.t, r, this.still ? 0 : dt);
          }
        }
        const here = there && (!tower || this.opened) && (!f || f.t > 0.52);
        const g = (this.grow[s] = clamp((this.grow[s] ?? 0) + (here ? dt / 1.5 : -dt / 0.4)));
        const mark = this.marks[s], stem = this.stems.get(s);
        if (!mark || !stem) continue;
        const { group } = mark;
        group.visible = stem.visible = g > 0;
        if (!g) continue;
        const shot = this.shot(s), [x, z] = toKm(this.map, shots[s].at);
        const base = this.groundAt(x, z), lift = shot.dist * (shot.lift ?? 0.17), size = shot.dist * (shot.size ?? 0.09);
        group.position.set(x, base + lift + Math.sin(this.t * 0.9) * size * 0.05, z);
        group.scale.setScalar(size * (here ? 1 : g));
        // the mark always faces the camera, then does its own turning
        mark.update(this.t, here ? g : 1, this.still ? 0 : dt);
        group.rotation.y += Math.atan2(this.cam.position.x - x, this.cam.position.z - z);
        const top = lift - size * (mark.foot ?? 1.25), long = top * smooth(0, 0.4, g), thin = shot.dist * 0.0011;
        stem.position.set(x, base + long / 2, z);
        stem.scale.set(thin, Math.max(long, 1e-4), thin);
        lit = Math.max(lit, g);
      }
    const id = this.stop, here = SITES.includes(id as SiteId) && mapOf(id) === this.map && !this.trip;
    const e = u.uSite.value as THREE.Vector4;
    const want = here && (!f || f.t > 0.5) ? 1 : 0;
    if (want) {
      const [x, z] = toKm(this.map, this.blueAt());
      if (e.x !== x || e.y !== z) e.set(x, z, shots[id].blue?.r ?? this.shot(id).dist * 0.16, 0);
    }
    e.w = clamp(e.w + (want ? dt / 0.9 : -dt / 0.4));
    if (this.still) e.w = want;
    this.pulse += dt;
    if (!here) { u.uPulseA.value = 0; return; }
    const [px, pz] = toKm(this.map, shots[id].at), k = this.pulse / 1.7;
    u.uPulse.value.set(px, pz, (1 - Math.pow(1 - Math.min(k, 1), 3)) * this.shot(id).dist * 0.9);
    u.uPulseA.value = k < 1 ? Math.pow(1 - k, 1.4) : 0;
  }
  /** the ground that turns blue on this map: the mountain, or the subject itself */
  private blueAt(): LatLon {
    const id = this.stop !== 'likes' && mapOf(this.stop) === this.map ? this.stop : sites.find((s) => s.map === this.map)!.id;
    return shots[id].blue?.at ?? shots[id].at;
  }

  /** find the ground under the pointer by walking along the view ray */
  private tracePointer(dt: number, k: number) {
    const P = this.ptr, u = this.terrain.material.uniforms;
    let h = -1;
    if (P.over && !this.flight && !this.trip && this.draw >= 1 && !this.opened && this.pose.dist < 400 && this.pose.pitch > 0) {
      const c = this.cam;
      const d = this.v.set(P.tx * 2 - 1, 1 - P.ty * 2, 0.5).unproject(c).sub(c.position).normalize();
      if (d.y < -0.01) {
        const o = c.position, ex = 0.001 * this.m.ex, tall = this.m.top * ex;
        let s = Math.max((tall - o.y) / d.y, 0);
        const end = -o.y / d.y, step = (end - s) / 90;
        for (let i = 0; i < 90; i++, s += step) {
          const x = o.x + d.x * s, z = o.z + d.z * s, g = this.heightAt(x, z);
          if (o.y + d.y * s <= g * ex) { h = g; break; }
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
    for (const a of this.anchors.values()) {
      if (a.map !== this.map) continue;
      const off = a.far ? (this.w / this.h < 0.9 ? a.far.tall : a.far.at) : null;
      const ax = a.x + (off?.[0] ?? 0), az = a.z - (off?.[1] ?? 0), y = this.groundAt(ax, az) + a.up;
      this.v.set(ax, y, az).project(this.cam);
      const x = (this.v.x * 0.5 + 0.5) * this.w, h = (0.5 - this.v.y * 0.5) * this.h;
      a.el.style.transform = `translate3d(${x.toFixed(1)}px, ${h.toFixed(1)}px, 0)`;
      if (!a.far || this.stop !== 'island') continue;
      this.v.set(ax + a.far.to.x, y, az + a.far.to.y).project(this.cam);
      const turn = Math.round((Math.atan2((this.v.x * 0.5 + 0.5) * this.w - x, h - (0.5 - this.v.y * 0.5) * this.h) / D) * 2) / 2;
      if (turn !== a.turn) { a.turn = turn; a.el.style.setProperty('--turn', `${turn}deg`); }
    }
  }
}
