/**
 * Draws the marks and the thin lines round what they make, straight in
 * WebGL2. Everything is in css pixels, y down. A mark that has somewhere to be
 * goes there the way the K is cut: first at 45 degrees, then straight.
 */
import { BAND, GAP, GROUNDS, wipe, type Ground } from '../lib/cut';
import { build, FINE, formIds, N, SIDE, type Form, type FormId } from './forms';

const COMMON = /* glsl */ `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec2 uView;
uniform vec3 uWipe;               // how far the new ground has come, old ground, new ground (0 black, 1 blue, 2 paper)
/** the ground changes along one 45 degree cut, with a clean gap in it */
float cut(vec2 p) {
  float L = uView.x + uView.y, d = p.x + p.y, gap = L * ${GAP}, lead = gap + L * ${BAND}, e = uWipe.x * (L + lead + 2.0) - lead - 1.0;
  return max(1.0 - smoothstep(e - 0.7, e + 0.7, d), smoothstep(e + gap - 0.7, e + gap + 0.7, d) * (1.0 - smoothstep(e + lead - 0.7, e + lead + 0.7, d)));
}
vec3 one(float g, vec3 black, vec3 blue, vec3 paper) { return g < 0.5 ? black : g < 1.5 ? blue : paper; }
vec3 ground(float g) { return one(g, vec3(0.0196, 0.0235, 0.047), vec3(0.0, 0.0, 1.0), vec3(0.9686, 0.9647, 0.949)); }
/** what is printed on each: white, white, and one blue on paper */
vec3 ink(float g) { return one(g, vec3(1.0), vec3(1.0), vec3(0.0, 0.0, 1.0)); }
vec3 accent(float g) { return one(g, vec3(0.16, 0.22, 1.0), vec3(1.0), vec3(0.0, 0.0, 1.0)); }
/** a form's own place on the screen: middle, pixels to one unit, distance between its marks */
uniform vec4 uAtA, uAtB;
uniform mat3 uTurnA, uTurnB;
vec3 stand(vec3 p, mat3 r, vec4 at) { p = r * p; float k = 1.0 / (1.0 - p.z * 0.16); return vec3(at.x + p.x * at.z * k, at.y - p.y * at.z * k, p.z); }
`;
const markVert = COMMON + /* glsl */ `
uniform sampler2DArray uPos, uNor;
uniform ivec2 uForm;
uniform float uT, uDpr, uTime, uScan, uSwell;
uniform vec3 uClearA, uClearB;    // the grid makes room for the form: half its size, and how pointed it is
uniform vec2 uSky;                // clouds in the grid behind each form, 0 to 1
uniform vec3 uHand;               // the pointer, and how much it is there
uniform vec4 uWords[2];           // boxes with words in them: the grid keeps out
out float vAng, vPx, vAlpha, vFat; out vec3 vCol;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float value(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float puffs(vec2 p) { return value(p) * 0.52 + value(p * 2.1 + 3.7) * 0.29 + value(p * 4.3 + 9.1) * 0.19; }

uniform float uWay;               // how far along the way one is, from -1 to 1
uniform bool uSolid;              // first the marks are laid down as one surface, so they hide what is behind them
struct Mark { vec3 at; float size, alpha, blue, cover, spin, fat, cell; };
Mark mark(int form, mat3 r, vec4 at, float sky, vec3 clear, float g) {
  bool paper = g > 1.5;
  ivec3 t = ivec3(gl_VertexID % ${SIDE}, gl_VertexID / ${SIDE}, form);
  vec4 a = texelFetch(uPos, t, 0), n = texelFetch(uNor, t, 0);
  Mark m; m.spin = 0.0; m.fat = 0.0; m.cell = 1.0;
  if (n.w > 1.5 && n.w < 2.5) {
    // on the grid: never closer than 15 pixels, whatever the screen; the others share a place
    float most = min(a.y, uView.x * uView.y / 225.0), cols = max(floor(sqrt(most * uView.x / uView.y)), 1.0), rows = max(floor(most / cols), 1.0);
    float share = cols * rows / a.y, k = floor(a.x * share); bool lone = a.x < 0.5 || floor((a.x - 1.0) * share) < k;
    vec2 c = vec2(mod(k, cols), floor(k / cols)), g = uView / vec2(cols, rows);
    m.at = vec3((c + 0.5) * g, -2.2); m.cover = 0.0;
    vec2 q = m.at.xy / uView.y;
    float puff = puffs(q * vec2(2.1, 3.4) + vec2(uTime * 0.018, 0.0)), cloud = smoothstep(0.42, 0.74, puff + (q.y - 0.5) * 0.16);
    m.size = min(g.x, g.y) * mix(0.3, 0.12 + 0.86 * cloud, sky);
    m.alpha = lone ? mix(paper ? 0.2 : 0.24, 0.18 + 0.6 * cloud, sky) : 0.0; m.blue = 0.0;
    for (int i = 0; i < 2; i++) { vec4 b = uWords[i]; vec2 o = max(max(b.xy - m.at.xy, m.at.xy - b.zw), 0.0); m.alpha *= smoothstep(4.0, 110.0, length(o)); }
    m.alpha *= smoothstep(46.0, 130.0, m.at.y);
    if (clear.y > 0.0) { vec2 e = abs(m.at.xy - at.xy) / clear.xy; m.alpha *= smoothstep(0.86, 1.3, pow(pow(e.x, clear.z) + pow(e.y, clear.z), 1.0 / clear.z)); }
    float near = exp(-dot(m.at.xy - uHand.xy, m.at.xy - uHand.xy) / 9000.0) * uHand.z;
    m.size *= 1.0 + near * 0.9; m.alpha = min(m.alpha * (1.0 + near * 1.6), 1.0);
  } else {
    if (n.w > 7.5) {
      // the way: bold behind, faint ahead
      float past = smoothstep(uWay + 0.004, uWay - 0.004, n.x);
      m.at = stand(a.xyz, r, at); m.size = at.z * at.w * a.w * mix(0.62, 1.15, past); m.alpha = mix(0.42, 1.0, past); m.cover = 0.0; m.blue = 0.0;
      return m;
    }
    if (n.w > 6.5) {
      // bits of the drawing come loose at the rim, and drift off
      float life = fract(uTime * 0.03 + n.y), far = 1.0 - pow(1.0 - life, 3.0);
      a.xy *= 1.0 + (0.04 + n.z * 0.3) * far; a.z += life * 0.22 * n.z - 0.05;
      m.at = stand(a.xyz, r, at); m.size = at.z * at.w * (0.7 + 2.0 * n.z * n.z) * sin(3.14159 * life); m.cover = 0.0; m.spin = n.x * life * 2.4; m.blue = 0.0; m.alpha = 1.0;
      return m;
    }
    m.at = stand(a.xyz, r, at);
    vec3 f = r * n.xyz;
    m.cell = n.w > 5.5 ? a.w : n.w > 0.5 && n.w < 1.5 ? ${FINE} : 1.0;
    m.cover = n.w > 5.5 ? at.z * at.w * a.w * 1.8 : a.w > 0.14 || n.w > 0.5 ? at.z * at.w * 1.4 * (n.w < 1.5 ? m.cell : 1.0) : 0.0;
    // how far its arms may fill in: solid where the form has straight sides, open enough to stay a mark elsewhere
    m.fat = !paper ? 0.2 : n.w > 4.5 && n.w < 5.5 ? 1.0 : n.w > 0.5 && n.w < 1.5 ? 0.8 : n.w > 3.5 && n.w < 4.5 ? 0.45 : 0.72;
    float full = at.z * at.w, light = clamp(dot(f, normalize(vec3(-0.5, 0.55, 0.72))), 0.0, 1.0), size;
    // white marks on a dark ground are light, so more of them is brighter; ink on paper is shadow
    if (n.w < 1.5) size = a.w * (paper ? mix(n.w > 0.5 ? 1.16 : 0.62, 1.3, smoothstep(0.3, 0.95, 1.0 - light)) : mix(0.2, 1.06, light * light * (1.6 - 0.6 * light)));
    else if (n.w < 3.5) size = paper ? 0.14 + 1.3 * a.w : 0.24 + 0.5 * a.w;
    else if (n.w < 4.5) { float d = dot(f, normalize(vec3(-0.74, 0.36, 0.57))); size = paper ? 0.13 + 0.82 * smoothstep(0.68, -0.15, d) : 0.16 + 0.85 * smoothstep(0.62, 0.98, d); }
    else if (n.w < 5.5) size = a.w * (paper ? 1.24 : 0.8);
    else size = a.w * (paper ? mix(0.4, 1.15, smoothstep(0.2, 0.7, 1.0 - light)) : mix(0.22, 0.95, light * light));
    m.size = full * size * smoothstep(0.0, 0.16, f.z) * (1.0 + m.at.z * 0.12);
    // it is read once from top to bottom when it is finished
    float y = (m.at.y - at.y) / at.z, line = exp(-pow((y - uScan) * 9.0, 2.0));
    m.size *= 1.0 + line * 0.55; m.alpha = 1.0; m.blue = (n.w > 0.5 && n.w < 1.5) || (n.w > 2.5 && n.w < 3.5) ? 1.0 - line * 0.6 : 0.0;
    vec2 d = m.at.xy - uHand.xy; float l = length(d) + 0.01;
    m.at.xy += d / l * exp(-l * l / 5200.0) * 30.0 * uHand.z;
  }
  return m;
}
void main() {
  Mark a = mark(uForm.x, uTurnA, uAtA, uSky.x, uClearA, uWipe.y), b = mark(uForm.y, uTurnB, uAtB, uSky.y, uClearB, uWipe.z);
  // the change crosses the screen along the cut
  float turnUp = (a.at.x + a.at.y) / (uView.x + uView.y), rise = 0.9;
  float t = clamp(uT * (1.0 + rise) - turnUp * rise, 0.0, 1.0); t = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  vec2 d = b.at.xy - a.at.xy, w = abs(d); float dia = min(w.x, w.y), way = t * (dia * 1.41421 + max(w.x, w.y) - dia), first = min(way / 1.41421, dia);
  vec2 p = a.at.xy + sign(d) * first + (w.x > w.y ? vec2(sign(d.x), 0.0) : vec2(0.0, sign(d.y))) * max(way - dia * 1.41421, 0.0);
  float going = sin(t * 3.14159) * step(6.0, w.x + w.y), size = mix(a.size, b.size, t), blue = mix(a.blue, b.blue, t);
  size = mix(size, max(size, 4.0), going) * uSwell;
  vAng = going * 0.785398 + mix(a.spin, b.spin, t); vAlpha = mix(a.alpha, b.alpha, smoothstep(0.25, 0.95, t));
  // as a mark outgrows its place its arms fill in, until the ink is solid
  vFat = mix(a.fat, b.fat, t) * (1.0 - going) * smoothstep(0.72, 1.18, size / mix(uAtA.z * uAtA.w * a.cell, uAtB.z * uAtB.w * b.cell, t));
  float on = cut(p); vCol = mix(mix(ink(uWipe.y), accent(uWipe.y), blue), mix(ink(uWipe.z), accent(uWipe.z), blue), on);
  float z = -mix(a.at.z, b.at.z, t) * 0.36;
  if (uSolid) {
    float c = mix(a.cover, b.cover, t) * (1.0 - going);
    vPx = c * uDpr; gl_PointSize = max(vPx, 1.0); gl_Position = c < 1.0 ? vec4(2, 2, 2, 1) : vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, z + 0.03, 1.0); return;
  }
  vPx = size * uDpr; gl_PointSize = clamp(vPx * 1.5 + 2.0, 1.0, 200.0);
  gl_Position = vPx < 0.35 || vAlpha < 0.01 ? vec4(2, 2, 2, 1) : vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, z, 1.0);
}`;
const markFrag = /* glsl */ `#version 300 es
precision highp float;
uniform bool uSolid;
uniform vec3 uKind;               // what a mark is, what it is becoming, how far
in float vAng, vPx, vAlpha, vFat; in vec3 vCol; out vec4 o;
float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return max(d.x, d.y); }
float shape(float k, vec2 p) {
  float r = vPx * 0.5;
  if (k < 0.5) { float w = max(r * mix(0.26, 0.9, vFat), 0.5); return min(box(p, vec2(r, w)), box(p, vec2(w, r))); }
  if (k < 1.5) return length(p) - r * 0.82;
  if (k < 2.5) return box(p, vec2(r * 1.02, max(r * 0.34, 0.5)));
  return box(p, vec2(r * 0.74));
}
void main() {
  if (uSolid) { o = vec4(0.0); return; }
  vec2 p = (gl_PointCoord - 0.5) * (vPx * 1.5 + 2.0); float c = cos(vAng), s = sin(vAng); p = mat2(c, -s, s, c) * p;
  float a = clamp(0.5 - mix(shape(uKind.x, p), shape(uKind.y, p), uKind.z), 0.0, 1.0) * vAlpha;
  if (a < 0.004) discard;
  o = vec4(vCol * a, a);
}`;
const lineVert = COMMON + /* glsl */ `
in vec3 aA, aB, aOrder;
uniform float uDraw, uFade;
out float vA, vSide, vWide; out vec3 vCol;
void main() {
  vec3 a = stand(aA, uTurnA, uAtA), b = stand(aB, uTurnA, uAtA);
  int v = gl_VertexID % 6; float end = (v == 1 || v == 2 || v == 4) ? 1.0 : 0.0, side = (v == 2 || v == 4 || v == 5) ? 1.0 : -1.0;
  float on = clamp((uDraw * 1.35 - aOrder.x) / 0.35, 0.0, 1.0);
  vWide = aOrder.z;
  vec2 d = b.xy - a.xy, n = normalize(vec2(-d.y, d.x) + 1e-5), p = mix(a.xy, a.xy + d * on, end) + n * side * (vWide * 0.5 + 0.6);
  vSide = side * (vWide * 0.5 + 0.6);
  vA = uFade * step(0.001, on) * (aOrder.y == 0.0 ? 1.0 : smoothstep(-0.02, 0.1, aOrder.y * uTurnA[2].z)) * mix(0.16, 0.95, smoothstep(-0.4, 0.3, mix(a.z, b.z, end)) + (aOrder.z != 1.25 ? 1.0 : 0.0));
  vCol = mix(ink(uWipe.y), ink(uWipe.z), cut(p));
  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, -mix(a.z, mix(a.z, b.z, on), end) * 0.36 + 0.004, 1.0);
}`;
const lineFrag = /* glsl */ `#version 300 es
precision highp float; uniform float uDpr; in float vA, vSide, vWide; in vec3 vCol; out vec4 o;
void main() { float a = clamp((vWide * 0.5 - abs(vSide)) * uDpr + 0.5, 0.0, 1.0) * min(vA, 1.0); o = vec4(vCol * a, a); }`;
const groundVert = `#version 300 es
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }`;
const groundFrag = COMMON + `uniform float uDpr; out vec4 o; void main() { vec2 p = vec2(gl_FragCoord.x / uDpr, uView.y - gl_FragCoord.y / uDpr); o = vec4(mix(ground(uWipe.y), ground(uWipe.z), cut(p)), 1.0); }`;

export interface Spot { x: number; y: number; unit: number; ground: Ground; sky: number }
export interface Frame {
  a: FormId; b: FormId; t: number; // between two forms
  at: (id: FormId, second: boolean) => Spot;
  words: [number, number, number, number][];
  way: number; // how far along the way one is, from -1 to 1
}
const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const smooth = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };

export class Marks {
  private gl: WebGL2RenderingContext;
  private prog: Record<'mark' | 'line' | 'ground', { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null }>;
  private pos: WebGLTexture; private nor: WebGLTexture;
  private empty: WebGLVertexArrayObject;
  private forms = new Map<FormId, Form & { vao: WebGLVertexArrayObject; count: number; layer: number }>();
  private yaw = new Map<FormId, { at: number; seen: number }>();
  private w = 1; private h = 1; private dpr = 1; private time = 0; private frames = 0; private slow = 0; private cap = 2;
  private hand = { x: -999, y: -999, on: 0, want: 0 };
  private push = 0; private lean = 0; private held: { x: number; y: number } | null = null; private spin = 0;
  private kind = { from: 0, to: 0, k: 1 };
  private scan = -9; private whole: FormId | null = null; private drawn = 0; private swell = 0;
  private words: number[][] = [[-999, -999, -999, -999], [-999, -999, -999, -999]];

  constructor(private canvas: HTMLCanvasElement, private still: boolean) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no WebGL2');
    this.gl = gl;
    const make = (v: string, f: string) => {
      const p = gl.createProgram()!;
      for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('v7: ' + gl.getShaderInfoLog(s)); }
      gl.bindAttribLocation(p, 0, 'aA'); gl.bindAttribLocation(p, 1, 'aB'); gl.bindAttribLocation(p, 2, 'aOrder');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('v7: ' + gl.getProgramInfoLog(p));
      const seen = new Map<string, WebGLUniformLocation | null>();
      return { p, u: (n: string) => { if (!seen.has(n)) seen.set(n, gl.getUniformLocation(p, n)); return seen.get(n)!; } };
    };
    this.prog = { mark: make(markVert, markFrag), line: make(lineVert, lineFrag), ground: make(groundVert, groundFrag) };
    const tex = () => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA32F, SIDE, SIDE, formIds.length); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
    this.pos = tex(); this.nor = tex();
    this.empty = gl.createVertexArray()!;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** a form is worked out the first time it is needed, or when there is a moment */
  private form(id: FormId): Form & { vao: WebGLVertexArrayObject; count: number; layer: number } {
    const have = this.forms.get(id);
    if (have) return have;
    const { gl } = this, f = build(id);
    // a place whose file is still on its way: the plain grid holds it for now
    if (!f) return this.form('field');
    const layer = formIds.indexOf(id);
    for (const [t, d] of [[this.pos, f.pos], [this.nor, f.nor]] as const) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, SIDE, SIDE, 1, gl.RGBA, gl.FLOAT, d); }
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, f.lines, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 3, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, o); gl.vertexAttribDivisor(i, 1); });
    gl.bindVertexArray(null);
    const made = { ...f, vao, count: f.lines.length / 9, layer };
    this.forms.set(id, made);
    return made;
  }
  /** work out one more form; false when all are there */
  prepare() { const id = formIds.find((f) => !this.forms.has(f) && !this.late.has(f)); if (id && this.form(id).layer !== formIds.indexOf(id)) this.late.add(id); return !!id; }
  /** a place's file has come */
  arrived(id: FormId) { this.late.delete(id); this.form(id); }
  private late = new Set<FormId>();

  view(w: number, h: number) {
    this.w = w; this.h = h; this.dpr = Math.min(devicePixelRatio || 1, this.cap);
    this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
  }
  point(x: number, y: number, mouse: boolean) {
    if (this.held) { const d = (x - this.held.x) * 0.008; this.push += d; this.spin = this.spin * 0.6 + d * 24; this.lean = clamp(this.lean + (y - this.held.y) * 0.004, -0.5, 0.5); this.held = { x, y }; }
    if (this.hand.on < 0.02) { this.hand.x = x; this.hand.y = y; }
    this.hand.want = mouse || this.held ? 1 : 0; this.target = [x, y];
  }
  private target: [number, number] = [-999, -999];
  grab(x: number, y: number) { this.held = { x, y }; this.spin = 0; }
  drop() { this.held = null; }
  leave() { this.held = null; this.hand.want = 0; }
  marks(k: number) { this.kind = { from: this.kind.k > 0.5 ? this.kind.to : this.kind.from, to: k, k: this.still ? 1 : 0 }; }

  private turn(id: FormId, f: Form, dt: number): number[] {
    const y = this.yaw.get(id), free = id !== 'route';
    let at = y && this.frames - y.seen < 3 ? y.at : f.turn ? (f.face ? -0.4 : -0.5) : -1.1;
    if (!this.still) at += dt * (f.turn || f.sway[1]);
    if (this.still) at = f.turn && !f.face ? 0.45 : 0;
    this.yaw.set(id, { at, seen: this.frames });
    const a = (f.turn ? at : Math.sin(at) * f.sway[0]) + (free ? this.push : 0) + f.face, p = f.tilt[0] + (free ? this.lean + (this.still ? 0 : Math.sin(this.time * 0.43) * 0.05) : 0), r = f.tilt[1];
    const [ca, sa, cp, sp, cr, sr] = [Math.cos(a), Math.sin(a), Math.cos(p), Math.sin(p), Math.cos(r), Math.sin(r)];
    // things that lie down turn about their own upright; the rest about the screen's
    const mul = (m: number[], n: number[]) => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => m[i * 3] * n[j] + m[i * 3 + 1] * n[j + 3] + m[i * 3 + 2] * n[j + 6]));
    const Rz = [cr, -sr, 0, sr, cr, 0, 0, 0, 1], Rx = [1, 0, 0, 0, cp, -sp, 0, sp, cp], Ry = [ca, 0, sa, 0, 1, 0, -sa, 0, ca], Rs = [ca, -sa, 0, sa, ca, 0, 0, 0, 1];
    const m = f.flat ? mul(Rx, mul(Rz, Rs)) : mul(Rx, mul(Rz, Ry));
    return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
  }

  render(f: Frame, dt: number) {
    const { gl, w, h } = this;
    this.time += this.still ? 0 : dt; this.frames++;
    // a slow machine gets fewer pixels, not fewer frames
    if (!this.still && this.frames > 40) { this.slow = dt > 0.034 ? this.slow + 1 : Math.max(this.slow - 0.5, 0); if (this.slow > 24 && this.dpr > 1) { this.cap = Math.max(this.dpr - 0.5, 1); this.slow = 0; this.view(w, h); } }
    const ease = (k: number) => (this.still ? 1 : 1 - Math.exp(-dt * k));
    this.hand.x += (this.target[0] - this.hand.x) * ease(14); this.hand.y += (this.target[1] - this.hand.y) * ease(14); this.hand.on += (this.hand.want - this.hand.on) * ease(6);
    if (!this.held) { this.push += this.spin * dt; this.spin *= 1 - ease(2.6); this.lean *= 1 - ease(3); this.push -= this.push * ease(0.8); }
    this.kind.k = Math.min(this.kind.k + dt * 2.6, 1); this.swell = Math.min(this.swell + dt * 1.6, 1);
    for (let i = 0; i < 2; i++) { const n = f.words[i] ?? [-999, -999, -999, -999], o = this.words[i]; for (let c = 0; c < 4; c++) o[c] += (n[c] - o[c]) * (n[0] < -900 || o[0] < -900 ? 1 : ease(9)); }

    const same = f.a === f.b && f.a !== 'field';
    if (same) f = { ...f, t: 0 };
    const A = this.form(f.a), B = this.form(f.b), Pa = f.at(f.a, false), Pb = f.at(f.b, true), Ra = this.turn(f.a, A, dt), Rb = f.a === f.b ? Ra : this.turn(f.b, B, dt);
    // once it is whole: its lines are drawn, and it is read from top to bottom
    const here = f.t < 0.02 ? f.a : f.t > 0.98 ? f.b : null;
    if (here !== this.whole) { this.whole = here; if (here) { this.scan = -1.5; this.drawn = this.drawn > 0.9 ? 1 : 0; } }
    if (here) { this.scan = this.still ? 9 : this.scan + dt * 2.6; this.drawn = this.still ? 1 : Math.min(this.drawn + dt * 1.25, 1); } else this.drawn = Math.max(this.drawn - dt * 5, 0);

    gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT);
    const share = (p: { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null }) => {
      gl.useProgram(p.p); gl.uniform2f(p.u('uView'), w, h); gl.uniform1f(p.u('uDpr'), this.dpr);
      gl.uniform3f(p.u('uWipe'), Pa.ground === Pb.ground ? 0 : wipe(f.t), GROUNDS.indexOf(Pa.ground), GROUNDS.indexOf(Pb.ground));
      gl.uniform4f(p.u('uAtA'), Pa.x, Pa.y, Pa.unit, A.gap); gl.uniform4f(p.u('uAtB'), Pb.x, Pb.y, Pb.unit, B.gap);
      gl.uniformMatrix3fv(p.u('uTurnA'), false, Ra); gl.uniformMatrix3fv(p.u('uTurnB'), false, Rb);
    };
    gl.bindVertexArray(this.empty);
    share(this.prog.ground); gl.drawArrays(gl.TRIANGLES, 0, 3);

    const m = this.prog.mark; share(m);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.pos); gl.uniform1i(m.u('uPos'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.nor); gl.uniform1i(m.u('uNor'), 1); gl.activeTexture(gl.TEXTURE0);
    gl.uniform2i(m.u('uForm'), A.layer, B.layer); gl.uniform1f(m.u('uT'), f.t); gl.uniform1f(m.u('uTime'), this.time); gl.uniform1f(m.u('uScan'), here ? this.scan : 9); gl.uniform1f(m.u('uSwell'), this.still ? 1 : smooth(this.swell));
    for (const [n, F, P, id] of [['uClearA', A, Pa, f.a], ['uClearB', B, Pb, f.b]] as const) gl.uniform3f(m.u(n), F.half[0] * P.unit, id === 'route' ? 0 : F.half[1] * P.unit, 2.6);
    gl.uniform2f(m.u('uSky'), Pa.sky, Pb.sky); gl.uniform3f(m.u('uHand'), this.hand.x, this.hand.y, this.still ? 0 : this.hand.on); gl.uniform4fv(m.u('uWords'), this.words.flat()); gl.uniform3f(m.u('uKind'), this.kind.from, this.kind.to, smooth(this.kind.k));
    gl.uniform1f(m.u('uWay'), f.way);
    gl.enable(gl.DEPTH_TEST); gl.colorMask(false, false, false, false); gl.uniform1i(m.u('uSolid'), 1); gl.drawArrays(gl.POINTS, 0, N);
    gl.colorMask(true, true, true, true); gl.depthMask(false); gl.uniform1i(m.u('uSolid'), 0); gl.drawArrays(gl.POINTS, 0, N);

    // the lines belong to whichever form is whole, or was last
    const lead = f.t < 0.5 ? A : B, l = this.prog.line;
    if (lead.count && this.drawn > 0) {
      share(l);
      const P = lead === A ? Pa : Pb;
      gl.uniform4f(l.u('uAtA'), P.x, P.y, P.unit, lead.gap); gl.uniformMatrix3fv(l.u('uTurnA'), false, lead === A ? Ra : Rb);
      gl.uniform1f(l.u('uDraw'), here ? smooth(this.drawn) : 1); gl.uniform1f(l.u('uFade'), here ? 1 : this.drawn);
      gl.bindVertexArray(lead.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, lead.count); gl.bindVertexArray(null);
    }
    gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
  }
  get busy() { return this.kind.k < 1; }
  dispose() {
    const { gl } = this;
    gl.deleteTexture(this.pos); gl.deleteTexture(this.nor);
    for (const { p } of Object.values(this.prog)) gl.deleteProgram(p);
    for (const f of this.forms.values()) gl.deleteVertexArray(f.vao);
  }
}
