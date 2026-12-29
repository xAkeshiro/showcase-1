/**
 * A scene is drawn twice: small, as plain tone, and sharp, as line work. The
 * last shader prints the tone in marks and lays the lines over it. The tone
 * picture carries: r = how much ink, g = how much cloud is in front.
 * Distances are kilometres, heights metres. uNight is 0 on paper, 1 on a dark
 * ground, where lines and light are bright instead of dark.
 */

const noise = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float value(vec2 p) {
    vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float puffs(vec2 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 5; i++) { s += a * value(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= 0.5; }
    return s;
  }
`;

const map = /* glsl */ `
  uniform sampler2D uMap;          // r = height, g = shoreline (0.5 at the water's edge)
  uniform vec2 uMapSize;           // pixels
  uniform vec3 uGeo;               // map pixel at the world origin, km per pixel
  uniform vec2 uTall;              // how much taller than life, highest metre
  vec2 toUv(vec2 km) { return (km / uGeo.z + uGeo.xy) / uMapSize; }
`;

export const terrainVert = /* glsl */ `
  ${map}
  uniform vec2 uFocus; uniform float uReach, uEven;
  out vec2 vKm;
  void main() {
    // the grid is dense where the camera looks and loose far away
    vec2 a = abs(position.xy), w = position.xy * mix(a * a * 0.96 + 0.04, vec2(1.0), uEven) * uReach + uFocus;
    vKm = w;
    gl_Position = projectionMatrix * viewMatrix * vec4(w.x, max(textureLod(uMap, toUv(w), 0.0).r, 0.0) * 0.001 * uTall.x, w.y, 1.0);
  }
`;

export const terrainFrag = /* glsl */ `
  precision highp float;
  ${map}
  uniform float uPass, uNight, uStep, uPx, uSoft, uLow;
  uniform vec2 uSea;               // tone of the deepest water, and the depth where it gets there
  uniform vec2 uFog;               // start, end distance
  uniform vec4 uRound;             // the map fades in a circle: middle, start and end in km
  uniform vec3 uLight;
  uniform vec4 uPulse;             // x, z, radius, strength
  uniform vec4 uWave[4];           // x, z, age, strength
  uniform float uWaveSize;
  in vec2 vKm;
  out vec4 outColor;
  vec2 soft(vec2 uv) {
    vec2 st = uv * uMapSize - 0.5, i = floor(st), f = st - i, f2 = f * f, f3 = f2 * f;
    vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3;
    vec2 g0 = w0 + w1, g1 = w2 + w3, a = (i - 0.5 + w1 / g0) / uMapSize, b = (i + 1.5 + w3 / g1) / uMapSize;
    return g0.y * (g0.x * textureLod(uMap, a, 0.0).rg + g1.x * textureLod(uMap, vec2(b.x, a.y), 0.0).rg)
         + g1.y * (g0.x * textureLod(uMap, vec2(a.x, b.y), 0.0).rg + g1.x * textureLod(uMap, b, 0.0).rg);
  }
  float stroke(float f, float w) {
    float d = max(fwidth(f), 1e-6);
    return (1.0 - smoothstep(w * 0.5 - 0.5, w * 0.5 + 0.5, abs(fract(f - 0.5) - 0.5) / d)) * (1.0 - smoothstep(0.16, 0.42, d));
  }
  // lines every s metres, where s doubles as the camera leaves; every fourth is heavy
  float contours(float h, out float heavy) {
    float l = log2(uStep), n = floor(l), t = l - n, s = exp2(n);
    float fine = stroke(h / s, uPx) * (1.0 - t) * step(0.6, h / s);
    heavy = mix(stroke(h / (s * 4.0), uPx * 1.7) * step(0.6, h / (s * 4.0)), stroke(h / (s * 8.0), uPx * 1.7) * step(0.6, h / (s * 8.0)), t);
    return max(fine, stroke(h / (s * 2.0), uPx) * step(0.6, h / (s * 2.0)));
  }
  void main() {
    vec2 uv = toUv(vKm), px = uv * uMapSize;
    float foot = max(length(dFdx(px)), length(dFdy(px))), lod = max(log2(max(foot, 1.0)), 0.0) + uSoft;
    vec2 m = mix(soft(uv), textureLod(uMap, uv, lod).rg, clamp(max(smoothstep(0.8, 1.8, foot), min(uSoft, 1.0)), 0.0, 1.0));
    float h = m.x, land = smoothstep(0.47, 0.53, m.y);
    // the map ends in haze, at its edges and in the distance
    vec2 e = min(uv, 1.0 - uv);
    float fade = smoothstep(0.0, 0.08, min(e.x * 1.33, e.y)) * (1.0 - smoothstep(uRound.z, uRound.w, distance(vKm, uRound.xy))) * (1.0 - smoothstep(uFog.x, uFog.y, 1.0 / gl_FragCoord.w));
    float ping = 0.0;
    for (int i = 0; i < 4; i++) { float d = distance(vKm, uWave[i].xy) / uWaveSize, r = (d - uWave[i].z * 0.42) * 11.0; ping += uWave[i].w * exp(-r * r) * exp(-uWave[i].z * 0.9) * smoothstep(0.0, 0.12, uWave[i].z); }
    if (uPass < 0.5) {
      float k = max(foot * 1.4, 1.4), l = max(log2(k), 0.0);
      vec2 d = k / uMapSize;
      float gx = textureLod(uMap, uv + vec2(d.x, 0.0), l).r - textureLod(uMap, uv - vec2(d.x, 0.0), l).r;
      float gz = textureLod(uMap, uv + vec2(0.0, d.y), l).r - textureLod(uMap, uv - vec2(0.0, d.y), l).r;
      vec3 n = normalize(vec3(-gx * 0.001 * uTall.x, 2.0 * k * uGeo.z, -gz * 0.001 * uTall.x));
      float shade = smoothstep(0.6, -0.12, dot(n, uLight));
      float sea = mix(0.1, uSea.x, pow(clamp(-h / uSea.y, 0.0, 1.0), 0.55));
      // on paper the shaded side is inked; at night the lit side glows a little
      float t = mix(mix(sea, sea * 0.72, uNight), mix(shade * 0.7, (1.0 - shade) * smoothstep(0.0, 0.5, 1.0 - n.y) * 0.5, uNight), land);
      outColor = vec4(clamp(t + ping * 0.8, 0.0, 1.0), 0.0, 0.0, fade);
      return;
    }
    float heavy, fine = contours(h, heavy);
    float low = uLow * stroke(log2(max(h - 0.5, 1.0) / 5.0), uPx) * step(7.5, h) * step(h, 100.0);
    float coast = 1.0 - smoothstep(uPx * 0.9 - 0.5, uPx * 0.9 + 0.5, abs(m.y - 0.5) / max(fwidth(m.y), 1e-5));
    float line = max(max(max(fine * 0.5, low * 0.4), heavy * 0.9) * land, coast);
    // a ring runs out over the ground when something is scanned
    float r = distance(vKm, uPulse.xy), w = max(fwidth(r), 1e-5);
    line = max(line, uPulse.w * (1.0 - smoothstep(uPx - 0.5, uPx + 0.5, abs(r - uPulse.z) / w)));
    outColor = vec4(line, 1.0, 0.0, fade);
  }
`;

/** the sky behind everything: a gradient, clouds lying at one height, a glow at the horizon */
export const skyVert = /* glsl */ `
  uniform mat4 uBack;              // clip space back to a direction
  out vec3 vDir;
  void main() { vec4 d = uBack * vec4(position.xy, 1.0, 1.0); vDir = d.xyz / d.w; gl_Position = vec4(position.xy, 0.99999, 1.0); }
`;
export const skyFrag = /* glsl */ `
  precision highp float;
  ${noise}
  uniform float uPass, uNight, uGlow, uT, uFar;
  in vec3 vDir;
  out vec4 outColor;
  void main() {
    if (uPass > 0.5) { outColor = vec4(0.0, 1.0, 1.0, 1.0); return; }
    vec3 d = normalize(vDir);
    float e = max(d.y, 0.0), a = atan(d.x, d.z) + uT * 0.0012;
    // cumulus: heaps standing on one level, their outline broken up by smaller puffs
    float heap = 0.0, body = 0.0;
    for (int k = 0; k < 2; k++) {
      float f = float(k), w = a * (5.2 + f * 3.1) + f * 11.7;
      float tall = (0.02 + 0.105 * pow(value(vec2(w, 3.0 + f)), 2.0) + 0.022 * value(vec2(w * 3.7, 8.0))) * (1.0 - f * 0.45), foot = 0.012 + f * 0.052;
      float rough = puffs(vec2(a * 21.0, e * 26.0) + f * 5.0), edge = foot + tall - e + (rough - 0.48) * 0.036;
      float in_ = smoothstep(0.0, 0.004, edge) * smoothstep(foot - 0.004, foot + 0.003, e + (rough - 0.5) * 0.008);
      // bright on top and on the left, inked below and to the right
      float lit = clamp(0.95 - smoothstep(0.004, 0.055 + tall * 0.6, edge) * 0.62 + (rough - puffs(vec2(a * 21.0 + 0.7, e * 26.0 - 0.8) + f * 5.0)) * 1.5, 0.0, 1.0);
      body = mix(body, lit, in_); heap = max(heap, in_);
    }
    // thin cloud high up
    vec2 p = d.xz / (e + 0.1) * 1.15 + vec2(uT * 0.008, uT * 0.003);
    float n = puffs(p), high = smoothstep(0.5, 0.66, n) * smoothstep(0.16, 0.3, e) * (1.0 - heap);
    body = mix(body, clamp((n - puffs(p + vec2(0.16, -0.12))) * 3.2 + 0.5, 0.0, 1.0), high); heap = max(heap, high);
    // on paper: a blue sky with white clouds, over water that runs to the horizon
    float day = d.y < 0.0 ? uFar * smoothstep(0.0, -0.05, d.y) + uFar * 0.35 : mix(mix(0.1, 0.6, smoothstep(0.0, 0.1, e)), (1.0 - body) * 0.42, heap);
    // in the dark: the horizon glows, and the clouds catch some of it
    float dark = mix(uGlow * (d.y < 0.0 ? exp(d.y * 26.0) * 0.5 : exp(-e * 11.0)), (0.08 + uGlow * 0.75 * exp(-e * 5.0)) * body, heap * 0.8);
    outColor = vec4(mix(day, dark, uNight), 0.0, 0.0, 1.0);
  }
`;

/** clouds the camera flies through: three layers that grow and pass */
export const cloudFrag = /* glsl */ `
  precision highp float;
  ${noise}
  uniform float uCover, uRim, uFly, uNight, uAspect, uClear;
  in vec2 vNdc;
  out vec4 outColor;
  void main() {
    vec2 p = vNdc * vec2(uAspect, 1.0) * 0.5;
    float far = length(vNdc * vec2(0.8, 1.0)), amount = clamp(uCover + uRim * smoothstep(0.55, 1.35, far), 0.0, 1.0);
    if (amount < 0.004) discard;
    float cov = 0.0, tone = 0.0;
    for (int k = 0; k < 3; k++) {
      float u = uFly + float(k) / 3.0, ph = fract(u), id = floor(u) * 3.0 + float(k);
      vec2 q = p * mix(4.2, 0.7, ph) + vec2(id * 7.31, id * 3.17);
      float n = puffs(q * 1.5), under = clamp((n - puffs(q * 1.5 + vec2(-0.13, 0.17))) * 3.4 + 0.4, 0.0, 1.0);
      float a = smoothstep(0.86 - amount * 0.72, 1.0 - amount * 0.66, n) * sin(3.14159 * ph);
      tone = mix(tone, under, a); cov = 1.0 - (1.0 - cov) * (1.0 - a);
    }
    cov = max(cov, smoothstep(0.72, 0.98, uCover));
    float t = mix((1.0 - tone) * 0.4, tone * 0.62, uNight);
    // quiet in the middle, where the words are
    t *= mix(1.0, smoothstep(0.25, 1.15, length(vNdc * vec2(0.85, 1.25))), uClear);
    outColor = vec4(t, 1.0, 0.0, cov);
  }
`;
export const flatVert = /* glsl */ `out vec2 vNdc; void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** buildings and marks: a lit side and a side in shadow */
export const solidVert = /* glsl */ `
  out vec3 vAt; out vec3 vPos;
  void main() { vAt = position; vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
export const solidFrag = /* glsl */ `
  precision highp float;
  uniform float uPass, uNight, uRise, uCut, uMid;
  uniform vec3 uLight;
  in vec3 vAt; in vec3 vPos;
  out vec4 outColor;
  void main() {
    // drawn up behind an edge at 45 degrees, and cut once at the same angle
    float s = vAt.y - vAt.x;
    if (s > uRise || abs(s - uCut) < 0.0065) discard;
    vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
    float l = dot(n, uLight), dark = step(l, uMid > 0.0 ? 0.08 : 0.5), mid = (1.0 - smoothstep(0.3, 0.75, l)) * uMid;
    // at night it is the other way round: the lit side is bright
    float ink = mix(dark, 1.0 - dark, uNight);
    if (s > uRise - 0.02 && uRise < 1.5) ink = 1.0;
    outColor = uPass < 0.5 ? vec4(max(ink, mix(mid, (1.0 - mid) * uMid * 0.8, uNight)), 0.0, 0.0, 1.0) : vec4(ink, uMid > 0.0 ? 1.0 : 0.0, 0.0, 1.0);
  }
`;
/** flat tone: the star before it is a model (0), and a river (1) */
export const flatFrag = /* glsl */ `
  precision highp float;
  uniform float uPass, uNight, uKind, uFade;
  uniform vec4 uWave[4];
  in vec3 vAt; in vec3 vPos;
  out vec4 outColor;
  void main() {
    float t;
    if (uKind < 0.5) t = clamp(1.12 - length(vAt.xy) * 1.15, 0.06, 1.0);
    else {
      t = 0.4;
      for (int i = 0; i < 4; i++) { float r = (distance(vAt.xz, uWave[i].xy) - uWave[i].z * 0.34) * 12.0; t += uWave[i].w * 0.8 * exp(-r * r) * exp(-uWave[i].z * 0.8) * smoothstep(0.0, 0.12, uWave[i].z); }
      t *= 1.0 - smoothstep(0.9, 1.7, abs(vAt.z));
    }
    outColor = uPass < 0.5 ? vec4(clamp(t, 0.0, 1.0) * uFade, 0.0, 0.0, 1.0) : vec4(0.0, 1.0, 0.0, 1.0);
  }
`;

export const printFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uTone, uCrisp;
  uniform vec2 uSize;              // pixels
  uniform float uCell, uPx, uT, uNight;
  uniform vec4 uKinds;             // how much of each mark: plus, dot, line, square
  uniform float uIn;               // 0 = nothing but a grid of small marks, 1 = printed
  uniform vec3 uPtr;               // pixels, strength
  uniform vec3 uVeil;              // how much the ground behind the words is cleared, where they end (on tall screens: how high they reach, below 0), height of the bar below
  uniform vec3 uBg, uToneInk, uLineInk;
  uniform vec3 uBlue;              // how far to solid blue, the tone that is solid blue here, 1 while it is coming
  out vec4 outColor;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float reveal(vec2 p) { float d = length((p - 0.5 * uSize) / uSize.y), k = clamp(uIn * 2.3 - d, 0.0, 1.0); return k * k * (3.0 - 2.0 * k); }
  float veil(vec2 p) {
    vec2 s = p / uSize;
    float bar = 1.0 - smoothstep(uVeil.z * 0.82, uVeil.z * 1.55, p.y);
    return max(bar, uVeil.x * (1.0 - (uVeil.y < 0.0 ? smoothstep(-uVeil.y - 0.012, 0.072 - uVeil.y, s.y) * (1.0 - smoothstep(0.88, 0.96, s.y)) : smoothstep(uVeil.y * 0.8, uVeil.y + 0.17, s.x))));
  }
  // it rises from below, and leaves upwards
  float flood(vec2 p) { float y = p.y / uSize.y, k = clamp(uBlue.x * 1.75 - (uBlue.z > 0.5 ? y : 1.0 - y) * 0.75, 0.0, 1.0); return k * k * (3.0 - 2.0 * k); }
  float toneAt(vec2 p, float sky) {
    float t = texture(uTone, p / uSize).r;
    // stars, in a dark sky: single marks that come and go
    float star = hash(floor(p / uCell * 2.0) + 7.0);
    t = max(t, sky * uNight * step(0.986, star) * (0.1 + 0.34 * pow(0.5 + 0.5 * sin(uT * (0.5 + star * 40.0 - 39.0) * 1.7 + star * 900.0), 4.0)));
    vec2 d = (p - uPtr.xy) / (uPx * 80.0);
    t += uPtr.z * 0.34 * exp(-dot(d, d)) * step(0.004, t);
    return mix(mix(0.03, clamp(t, 0.0, 1.0) * (1.0 - veil(p)), reveal(p)), uBlue.y, flood(p));
  }
  float inside(float d) { return clamp(0.5 - d, 0.0, 1.0); }
  void main() {
    vec2 p = gl_FragCoord.xy;
    vec4 c = texture(uCrisp, p / uSize);
    float cloud = texture(uTone, p / uSize).g, k = reveal(p), blue = flood(p), ink = 0.0, open = max(max(c.g, cloud), max(1.0 - k, step(0.001, blue)));
    if (open > 0.0) {
      // two square lattices, one in the gaps of the other
      for (int i = 0; i < 2; i++) {
        vec2 o = vec2(float(i) * 0.5), m = (floor(p / uCell - o) + 0.5 + o) * uCell, q = abs(p - m);
        float t = toneAt(m, c.b);
        if (t < 0.0015) continue;
        if (uKinds.x > 0.0) { float a = uCell * 0.76 * pow(t, 0.62) * uKinds.x, b = a / 3.0; ink = max(ink, inside(min(max(q.x - a, q.y - b), max(q.x - b, q.y - a)))); }
        if (uKinds.y > 0.0) ink = max(ink, inside(length(q) - uCell * 0.54 * sqrt(t) * uKinds.y));
        if (uKinds.w > 0.0) ink = max(ink, inside(max(q.x, q.y) - uCell * 0.5 * sqrt(t) * uKinds.w));
      }
      if (uKinds.z > 0.0) { float g = uCell * 0.62, y = (floor(p.y / g) + 0.5) * g, t = toneAt(vec2(p.x, y), c.b); ink = max(ink, inside(abs(p.y - y) - g * 0.52 * t * uKinds.z) * step(0.004, t)); }
      ink *= open;
    }
    float line = c.r * (1.0 - cloud) * k * (1.0 - veil(p)) * (1.0 - smoothstep(0.2, 0.75, blue));
    outColor = vec4(mix(mix(uBg, uToneInk, ink), uLineInk, line), 1.0);
  }
`;
