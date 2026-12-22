import { nameInk } from './dyes';
import { inks, type Cloth, type Inks } from './inks';

/**
 * One full-screen quad of printed cloth. Slow folds move through it, the
 * pointer sends ripples across it, and a label woven from the DOM is sewn on.
 * Changing the print lays the new one down ink by ink, the way it is screened.
 */
const QUAD = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;

// height in r, previous height in g
const WAVE = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D s;uniform vec2 px;uniform vec4 drop[4];uniform float asp;
void main(){vec4 c=texture(s,v);
float n=texture(s,v+vec2(px.x,0.)).r+texture(s,v-vec2(px.x,0.)).r+texture(s,v+vec2(0.,px.y)).r+texture(s,v-vec2(0.,px.y)).r;
float h=(n*.5-c.g)*.982;
for(int i=0;i<4;i++){vec2 d=(v-drop[i].xy)*vec2(asp,1.);h+=drop[i].w*exp(-dot(d,d)/(drop[i].z*drop[i].z));}
o=vec4(clamp(h,-2.,2.),c.r,0.,1.);}`;

const DRAW = `#version 300 es
precision highp float;in vec2 v;out vec4 o;
uniform vec2 res;uniform float t,tile,p,sew,wave,hasA;uniform vec3 from;uniform vec2 shift;uniform vec4 box;
uniform sampler2D A,B,L,M,S;uniform vec3 ink[8];uniform vec3 raw;
float folds(vec2 q){
  q+=.07*vec2(sin(q.y*2.7+t*.19),sin(q.x*2.1-t*.15));
  float a=sin(q.x*4.6+q.y*1.9-t*.36),b=sin(q.x*2.3-q.y*2.6+t*.24+1.3),c=sin(q.x*8.2+q.y*3.4-t*.47+1.6*b);
  return .62*pow(.5+.5*a,1.8)+.42*(.5+.5*b)+.13*c;}
float height(vec2 q){return folds(q*.001)*78.+texture(S,q/res).r*wave;}
float hash(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}
float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 q=vec2(v.x,1.-v.y)*res;
  float e=5.,h=height(q);
  vec2 g=vec2(height(q+vec2(e,0.))-h,height(q+vec2(0.,e))-h)/e;
  vec2 at=q+g*34.;
  vec2 uv=(at+shift)/tile;
  vec3 col=texture(B,uv).rgb;
  float dye=1.;
  if(p<1.){
    vec3 was=mix(raw,texture(A,uv).rgb,hasA);
    float d=from.z>.5?length(q-from.xy)/length(max(from.xy,res-from.xy)):(q.x+q.y*.22)/(res.x+res.y*.22);
    d+=(noise(at*.013)-.5)*.07+(noise(at*.05)-.5)*.02;
    float best=9.;int k=0;
    for(int i=0;i<8;i++){vec3 c=col-ink[i];float m=dot(c,c);if(m<best){best=m;k=i;}}
    float run=p*1.98;
    dye=smoothstep(0.,.012,(run-.0)*1.02-d);
    float on=smoothstep(0.,.006,run-float(k)*.13-d);
    col=mix(was,mix(ink[0],col,on),dye);
  }
  // the label, sewn flat, with the cloth pulling at it a little
  vec2 lq=q+g*22.;
  vec2 c=box.xy+box.zw*.5;float grow=1.+.05*(1.-sew);
  vec2 l=(lq-c)/(box.zw*grow)+.5;
  vec2 r=abs(lq-c-vec2(5.,9.)*(1.6-.6*sew))-box.zw*.5*grow;
  float shade=1.-smoothstep(-6.,18.,max(r.x,r.y));
  col*=1.-.42*shade*sew;
  vec2 b=abs(l-.5);float edge=max((b.x-.5)*box.z,(b.y-.5)*box.w);
  float in_=(1.-smoothstep(-.6,.6,edge))*smoothstep(0.,.35,sew);
  if(in_>0.){vec3 w=mix(texture(M,l).rgb,texture(L,l).rgb,dye);w*=1.-.1*smoothstep(-7.,0.,edge);col=mix(col,w,in_);}
  // light from the upper left; shadows go toward the deep ink, never to grey
  vec3 n=normalize(vec3(-g*mix(2.3,1.5,in_),1.)),light=normalize(vec3(-.46,-.52,.78));
  float s=dot(n,light)/light.z;
  vec3 deep=mix(vec3(1.),ink[7]*.9+.12,.82);
  col*=mix(deep,vec3(1.),clamp(s*1.02,0.,1.));
  col+=(vec3(1.)-col)*clamp(s-1.02,0.,1.)*.34;
  col*=1.-.022*(noise(at*vec2(.55,.09))+noise(at*vec2(.09,.55))-1.);
  o=vec4(col,1.);}`;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const ORDER = ['g', 'a', 'b', 'c', 'd', 'e', 'f', 'h'] as const;

let sprite: Promise<Document> | undefined;
/** one figure from the print, in the given inks, as an image */
async function figure(id: string, k: Inks) {
  sprite ??= fetch('/v4/motifs.svg').then(async (r) => new DOMParser().parseFromString(await r.text(), 'image/svg+xml'));
  const s = (await sprite).getElementById(id);
  if (!s) return null;
  // these two are drawn in the light ink, which is also the colour of the label
  if (id === 'asterism' || id === 'wavelet') k = { ...k, f: nameInk(k), g: k.f };
  const body = s.innerHTML.replace(/var\(--(\w)\)/g, (_, i: keyof Inks) => k[i]);
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-140 -140 280 280" width="560" height="560">${body}</svg>`)}`;
  await img.decode();
  return img;
}

/** Copies the DOM label into a canvas, so the woven one always matches the real text. */
async function weave(el: HTMLElement, k: Inks, dpr: number) {
  const box = el.getBoundingClientRect();
  const c = document.createElement('canvas');
  const s = Math.min(dpr * 1.25, 2.5);
  c.width = Math.max(2, Math.round(box.width * s));
  c.height = Math.max(2, Math.round(box.height * s));
  const x = c.getContext('2d');
  if (!x) return c;
  x.scale(s, s);
  x.fillStyle = k.f;
  x.fillRect(0, 0, box.width, box.height);
  x.fillStyle = k.g;
  const m = Math.max(9, box.width * 0.018);
  x.fillRect(m, m, box.width - 2 * m, 3);
  x.fillRect(m, box.height - m - 3, box.width - 2 * m, 3);
  for (const f of el.querySelectorAll<SVGElement>('[data-figure]')) {
    const r = f.getBoundingClientRect();
    const img = await figure(f.dataset.figure!, k).catch(() => null);
    if (img) x.drawImage(img, r.left - box.left, r.top - box.top, r.width, r.height);
  }
  for (const t of el.querySelectorAll<HTMLElement>('[data-ink]')) {
    const st = getComputedStyle(t);
    x.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
    if ('letterSpacing' in x) x.letterSpacing = st.letterSpacing === 'normal' ? '0px' : st.letterSpacing;
    x.fillStyle = t.dataset.ink === 'n' ? nameInk(k) : k[t.dataset.ink as keyof Inks];
    const node = t.firstChild;
    if (!node) continue;
    const range = document.createRange();
    range.selectNodeContents(t);
    const r = range.getBoundingClientRect();
    const f = x.measureText(t.textContent!);
    const y = r.top - box.top + (r.height - f.fontBoundingBoxAscent - f.fontBoundingBoxDescent) / 2 + f.fontBoundingBoxAscent;
    x.fillText(t.textContent!, r.left - box.left, y);
  }
  // satin: fine horizontal floats, and four tacks of thread at the corners
  x.globalAlpha = 0.035;
  x.fillStyle = k.h;
  for (let i = 0; i < box.height; i += 3) x.fillRect(0, i, box.width, 1);
  x.globalAlpha = 1;
  x.strokeStyle = k.d;
  x.lineWidth = 2;
  for (const [cx, cy] of [[6, 6], [box.width - 6, 6], [6, box.height - 6], [box.width - 6, box.height - 6]]) {
    x.beginPath();
    x.moveTo(cx - 4, cy - 4);
    x.lineTo(cx + 4, cy + 4);
    x.moveTo(cx + 4, cy - 4);
    x.lineTo(cx - 4, cy + 4);
    x.stroke();
  }
  return c;
}

export interface ClothHandle {
  dye: (print: Cloth, x: number, y: number) => void;
  destroy: () => void;
}

export async function hang(
  { canvas, frame, label }: { canvas: HTMLCanvasElement; frame: HTMLElement; label: HTMLElement },
  { print, still, intro, live }: { print: Cloth; still: boolean; intro: boolean; live: () => void },
  signal: AbortSignal,
): Promise<ClothHandle | null> {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const small = innerWidth < 760;
  const picture = async (name: Cloth) => {
    const img = new Image();
    img.src = `/v4/${name}${small ? '-s' : ''}.webp`;
    await img.decode();
    return img;
  };
  // next/font adds a local() fallback face that rejects where Arial is missing, so ask for the real face only
  const faces = [...label.querySelectorAll('[data-ink]')].map((t) => {
    const s = getComputedStyle(t);
    return document.fonts.load(`${s.fontWeight} 20px ${s.fontFamily.split(',')[0]}`).catch(() => []);
  });
  const [first] = await Promise.all([picture(print), ...faces]);
  if (signal.aborted) return null;

  const program = (fs: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, QUAD], [gl.FRAGMENT_SHADER, fs]] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      gl.attachShader(p, sh);
    }
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || gl.getShaderInfoLog(gl.getAttachedShaders(p)![1]) || 'link');
    const cache = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (n: string) => (cache.has(n) ? cache.get(n)! : (cache.set(n, gl.getUniformLocation(p, n)), cache.get(n)!)) };
  };
  const draw = program(DRAW);
  const step = program(WAVE);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const texture = (src: TexImageSource, repeat: boolean) => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  };

  // the ripple field, when the GPU can render to half floats
  const floats = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const SW = 256;
  let SH = 144;
  let pool: { t: WebGLTexture; f: WebGLFramebuffer }[] = [];
  const fillPool = () => {
    pool.forEach((b) => (gl.deleteTexture(b.t), gl.deleteFramebuffer(b.f)));
    pool = [0, 1].map(() => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, SW, SH, 0, gl.RGBA, gl.HALF_FLOAT, null);
      for (const [k, x] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
      const f = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f };
    });
    rippling = !!floats && !still && gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  let rippling = false;

  let now: Cloth = print;
  let A: WebGLTexture | null = null;
  let B = texture(first, true);
  let L: WebGLTexture | null = null;
  let M: WebGLTexture | null = null;
  let w = 0;
  let h = 0;
  let dpr = Math.min(devicePixelRatio || 1, small ? 2 : 1.75);
  let box = [0, 0, 1, 1];
  let from = [0, 0, 0];
  let t0 = 0; // when the current print started going down
  let span = intro && !still ? 2600 : 0;
  let sewn = intro && !still ? 0 : 1;
  let clock = 14; // seconds of wind already blown, so the first frame has folds in it
  let last = 0;
  let owed = 0;
  let raf = 0;
  let showing = false;
  let slow = 0;
  const drops: number[][] = [];

  const relabel = async () => {
    const c = await weave(label, inks[now], dpr);
    if (signal.aborted) return;
    if (M && M !== L) gl.deleteTexture(M);
    M = L;
    L = texture(c, false);
    M ??= L;
  };
  const size = async () => {
    const r = frame.getBoundingClientRect();
    const lr = label.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const changed = Math.abs(r.width - w) > 0.5 || Math.abs(r.height - h) > 0.5;
    w = r.width;
    h = r.height;
    box = [lr.left - r.left, lr.top - r.top, lr.width, lr.height];
    if (changed || !pool.length) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      SH = Math.max(32, Math.round((SW * h) / w));
      fillPool();
    }
    await relabel();
    M = L;
    if (!raf) paint(performance.now());
  };

  function paint(time: number) {
    if (!gl || !L) return;
    const dt = last ? Math.min(50, time - last) : 16;
    last = time;
    if (!still) clock += dt / 1000;
    const p = span ? Math.min(1, (time - t0) / span) : 1;
    if (p >= 1 && span) {
      span = 0;
      if (A) gl.deleteTexture(A);
      A = null;
    }
    if (sewn < 1 && p > 0.3) sewn = Math.min(1, sewn + dt / 620);

    if (rippling) {
      gl.useProgram(step.p);
      gl.viewport(0, 0, SW, SH);
      gl.uniform2f(step.u('px'), 1 / SW, 1 / SH);
      gl.uniform1f(step.u('asp'), w / h);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(step.u('s'), 0);
      owed = Math.min(owed + dt, 50);
      while (owed >= 11) {
        owed -= 11;
        const d = new Float32Array(16);
        for (let i = 0; i < 4; i++) d.set(drops.shift() || [0, 0, 1, 0], i * 4);
        gl.uniform4fv(step.u('drop'), d);
        gl.bindTexture(gl.TEXTURE_2D, pool[0].t);
        gl.bindFramebuffer(gl.FRAMEBUFFER, pool[1].f);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        pool.reverse();
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    gl.useProgram(draw.p);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const k = inks[now];
    gl.uniform2f(draw.u('res'), w, h);
    gl.uniform1f(draw.u('t'), clock);
    gl.uniform1f(draw.u('tile'), small ? 620 : Math.max(860, Math.min(1180, w * 0.68)));
    gl.uniform1f(draw.u('p'), p);
    gl.uniform1f(draw.u('sew'), 1 - Math.pow(1 - sewn, 3));
    gl.uniform1f(draw.u('wave'), rippling ? 30 : 0);
    gl.uniform1f(draw.u('hasA'), A ? 1 : 0);
    gl.uniform3f(draw.u('from'), from[0], from[1], from[2]);
    gl.uniform2f(draw.u('shift'), 0, 0);
    gl.uniform4f(draw.u('box'), box[0], box[1], box[2], box[3]);
    gl.uniform3fv(draw.u('ink'), ORDER.flatMap((i) => rgb(k[i])));
    gl.uniform3f(draw.u('raw'), 0.945, 0.9, 0.82);
    [A || B, B, L, M, pool[0].t].forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(draw.u('ABLMS'[i]), i);
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // one step down in resolution if the machine is struggling, never back up
    slow = dt > 30 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 40 && dpr > 1) {
      dpr = Math.max(1, dpr * 0.7);
      slow = -400;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
  }
  const loop = (time: number) => {
    raf = requestAnimationFrame(loop);
    paint(time);
  };
  const run = () => {
    const on = showing && !document.hidden && !still;
    if (on && !raf) {
      last = 0;
      raf = requestAnimationFrame(loop);
    } else if (!on && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  // the pointer only ever writes to this list
  let px = 0;
  let py = 0;
  const poke = (e: PointerEvent, amp: number, radius: number) => {
    const r = frame.getBoundingClientRect();
    if (drops.length < 12) drops.push([(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height, radius, amp]);
  };
  const move = (e: PointerEvent) => {
    const d = Math.hypot(e.clientX - px, e.clientY - py);
    if (d < 7) return;
    px = e.clientX;
    py = e.clientY;
    poke(e, Math.min(0.16, d * 0.0035), 0.035);
  };
  const down = (e: PointerEvent) => poke(e, 0.85, 0.045);
  frame.addEventListener('pointermove', move, { passive: true });
  frame.addEventListener('pointerdown', down, { passive: true });
  const io = new IntersectionObserver(([e]) => {
    showing = e.isIntersecting;
    run();
  });
  const ro = new ResizeObserver(() => void size());
  document.addEventListener('visibilitychange', run);

  await size();
  if (signal.aborted) return null;
  t0 = performance.now();
  paint(t0);
  ro.observe(frame);
  ro.observe(label);
  io.observe(frame);
  live();

  return {
    async dye(next, x, y) {
      const img = await picture(next).catch(() => null);
      if (!img || signal.aborted) return;
      const r = frame.getBoundingClientRect();
      if (A) gl.deleteTexture(A);
      A = B;
      B = texture(img, true);
      now = next;
      from = [x - r.left, y - r.top, 1];
      await relabel();
      t0 = performance.now();
      span = still ? 0 : 1900;
      if (!raf) paint(t0);
    },
    destroy() {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', run);
      frame.removeEventListener('pointermove', move);
      frame.removeEventListener('pointerdown', down);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
