/**
 * Everything on /v5 is printed in one ink. A scene is drawn twice: once small,
 * as plain tone, and once sharp, as line work. The last shader turns the tone
 * into marks (plus, dot, line or square) and lays the lines on top.
 */

/** disk units: the drawn ground is a disk of radius 1, y is up */
const ground = /* glsl */ `
  uniform sampler2D uMap;          // r = metres, g = shoreline (0.5 at the water's edge)
  uniform vec2 uMapSize;
  uniform vec3 uGeo;               // map pixel at the map's origin, km per pixel
  uniform vec2 uAt;                // middle of the disk, km from the map's origin
  uniform float uR;                // km in one unit
  uniform float uEx;               // how much taller than life
  vec2 toUv(vec2 p) { return ((p * uR + uAt) / uGeo.z + uGeo.xy) / uMapSize; }
  float up(float h) { return max(h, 0.0) * 0.001 * uEx / uR; }
`;

export const groundVert = /* glsl */ `
  ${ground}
  uniform float uDeep;
  in float down;                   // 0 on the land, 1 at the foot of the side
  out vec2 vP; out float vDown;
  void main() {
    vP = position.xz; vDown = down;
    float y = mix(up(textureLod(uMap, toUv(position.xz), 0.0).r), -uDeep, step(0.5, down));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, y, position.z, 1.0);
  }
`;

const waves = /* glsl */ `
  uniform vec4 uWave[4];           // x, z, age in seconds, strength
  float ripple(vec2 p) {
    float w = 0.0;
    for (int i = 0; i < 4; i++) {
      float d = distance(p, uWave[i].xy), a = uWave[i].z, r = (d - a * 0.42) * 11.0;
      w += uWave[i].w * exp(-r * r) * exp(-a * 0.9) * smoothstep(0.0, 0.12, a);
    }
    return w;
  }
`;

export const groundFrag = /* glsl */ `
  precision highp float;
  ${ground}
  ${waves}
  uniform float uPass, uStep, uPx, uSea, uDeep, uFull;
  uniform vec3 uLight;
  in vec2 vP; in float vDown;
  out vec4 outColor;
  // b-spline filtering, so that close-ups have smooth lines
  vec2 soft(vec2 uv) {
    vec2 st = uv * uMapSize - 0.5, i = floor(st), f = st - i, f2 = f * f, f3 = f2 * f;
    vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3;
    vec2 g0 = w0 + w1, g1 = w2 + w3, a = (i - 0.5 + w1 / g0) / uMapSize, b = (i + 1.5 + w3 / g1) / uMapSize;
    return g0.y * (g0.x * textureLod(uMap, a, 0.0).rg + g1.x * textureLod(uMap, vec2(b.x, a.y), 0.0).rg)
         + g1.y * (g0.x * textureLod(uMap, vec2(a.x, b.y), 0.0).rg + g1.x * textureLod(uMap, b, 0.0).rg);
  }
  float stroke(float f, float w) {
    float d = max(fwidth(f), 1e-6);
    return (1.0 - smoothstep(w * 0.5 - 0.5, w * 0.5 + 0.5, abs(fract(f - 0.5) - 0.5) / d)) * (1.0 - smoothstep(0.2, 0.5, d));
  }
  void main() {
    if (vDown > 0.0) {
      // the cut side: it dissolves downwards in tone, with the layers ruled in
      if (uPass < 0.5) { outColor = vec4(0.95 * (1.0 - pow(vDown, 0.7)), 0.0, 0.0, 1.0); return; }
      outColor = vec4(1.0 - smoothstep(0.0, 1.0, vDown / max(fwidth(vDown), 1e-4) / (uPx * 1.6)), 1.0, 0.0, 1.0);
      return;
    }
    vec2 uv = toUv(vP), px = uv * uMapSize;
    float foot = max(length(dFdx(px)), length(dFdy(px)));
    float lod = max(log2(max(foot, 1.0)), 0.0);
    vec2 m = mix(soft(uv), textureLod(uMap, uv, lod).rg, smoothstep(0.8, 1.8, foot));
    float h = m.x, land = smoothstep(0.47, 0.53, m.y);
    if (uPass < 0.5) {
      // tone: the shaded side of the hills, and water that darkens with depth
      float e = max(foot * 1.7, 1.4), l = max(log2(e), 0.0);
      vec2 d = e / uMapSize;
      float gx = textureLod(uMap, uv + vec2(d.x, 0.0), l).r - textureLod(uMap, uv - vec2(d.x, 0.0), l).r;
      float gz = textureLod(uMap, uv + vec2(0.0, d.y), l).r - textureLod(uMap, uv - vec2(0.0, d.y), l).r;
      vec3 n = normalize(vec3(-gx * 0.001 * uEx, 2.0 * e * uGeo.z, -gz * 0.001 * uEx));
      float shade = smoothstep(0.62, -0.1, dot(n, uLight)) * 0.95;
      float sea = mix(0.1, uSea, pow(clamp(-h / uFull, 0.0, 1.0), 0.55));
      sea = clamp(sea + ripple(vP) * 0.75, 0.0, 1.0);
      outColor = vec4(mix(sea, shade, land), 0.0, 0.0, 1.0);
      return;
    }
    float f = h / uStep;
    float line = stroke(f, uPx) * 0.62 * step(0.6, f);
    line = max(line, stroke(f / 5.0, uPx * 1.7) * step(0.6, f / 5.0));
    float coast = 1.0 - smoothstep(uPx * 0.8 - 0.5, uPx * 0.8 + 0.5, abs(m.y - 0.5) / max(fwidth(m.y), 1e-5));
    outColor = vec4(max(line * land, coast), 1.0, 0.0, 1.0);
  }
`;

/** buildings and marks: lit faces stay paper, faces in shadow are solid ink */
export const solidVert = /* glsl */ `
  out vec3 vAt; out vec3 vN;
  void main() {
    vAt = position;
    #ifdef USE_INSTANCING
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    #else
    vec4 w = modelMatrix * vec4(position, 1.0);
    #endif
    vN = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
export const solidFrag = /* glsl */ `
  precision highp float;
  uniform float uPass, uRise, uCut, uMid;
  uniform vec3 uLight;
  in vec3 vAt; in vec3 vN;
  out vec4 outColor;
  void main() {
    // drawn up behind an edge at 45 degrees, and cut once at the same angle
    float s = vAt.y - vAt.x;
    if (s > uRise || abs(s - uCut) < 0.0065) discard;
    vec3 n = normalize(cross(dFdx(vN), dFdy(vN)));
    float l = dot(n, uLight);
    // fine work is ink with a lit edge; big shapes have a halftone side as well
    float dark = step(l, uMid > 0.0 ? 0.08 : 0.5), mid = (1.0 - smoothstep(0.3, 0.75, l)) * uMid;
    if (s > uRise - 0.02 && uRise < 1.5) dark = 1.0;
    outColor = uPass < 0.5 ? vec4(max(dark, mid), 0.0, 0.0, 1.0) : vec4(dark, uMid > 0.0 ? 1.0 : 0.0, 0.0, 1.0);
  }
`;

/** flat areas of plain tone: the star before it is a model, and the river */
export const flatFrag = /* glsl */ `
  precision highp float;
  ${waves}
  uniform float uPass, uKind, uFade;
  in vec3 vAt; in vec3 vN;
  out vec4 outColor;
  void main() {
    if (uKind > 0.5 && length(vN.xz) > 0.992) discard;   // the river ends with the disk
    float t = uKind < 0.5 ? 1.12 - length(vAt.xy) * 1.15 : 0.34 + ripple(vN.xz) * 0.8;
    outColor = uPass < 0.5 ? vec4(clamp(t, 0.06, 1.0) * uFade, 0.0, 0.0, 1.0) : vec4(0.0, 1.0, 0.0, 1.0);
  }
`;

export const quadVert = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const printFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uTone, uCrisp;
  uniform vec2 uSize;              // of the picture, in pixels
  uniform vec2 uToneScale, uCrispScale;
  uniform float uCell, uSeaCell, uPx;   // distance between marks, in the drawing and in the sea; one css pixel
  uniform vec4 uKinds;             // how much of each mark: plus, dot, line, square
  uniform vec2 uWipe;              // printed so far, and wiped so far, both from lower left to upper right
  uniform vec2 uSea;               // upper and lower edge of the sea, in screen heights
  uniform float uScene;            // 1 when there is a drawing to print
  uniform vec3 uPtr;               // pixels, strength
  uniform vec3 uInk, uPaper;
  uniform float uT;
  out vec4 outColor;

  float sweep(float k, vec2 p) {
    k = clamp(k * 1.7 - (p.x / uSize.x + p.y / uSize.y) * 0.35, 0.0, 1.0);
    return k * k * (3.0 - 2.0 * k);
  }
  float arrive(vec2 p) { return sweep(uWipe.x, p) * (1.0 - sweep(uWipe.y, p)); }
  float swell(vec2 p) { vec2 d = (p - uPtr.xy) / (uPx * 74.0); return uPtr.z * exp(-dot(d, d)); }
  float toneAt(vec2 p, bool deep) {
    if (deep) {
      float x = p.x / uSize.x, y = p.y / uSize.y + 0.04 * sin(x * 5.0 + uT * 0.5) + 0.025 * sin(x * 11.0 - uT * 0.35);
      float t = min((uSea.x - y) / 0.42, (y - uSea.y) / 0.42);
      return clamp(t + step(0.0, t) * swell(p) * 0.3, 0.0, 1.0);
    }
    float t = texture(uTone, p / uSize * uToneScale).r;
    return clamp(t + swell(p) * 0.42 * step(0.004, t), 0.0, 1.0) * arrive(p);
  }
  float inside(float d) { return clamp(0.5 - d, 0.0, 1.0); }   // d in pixels
  // two square lattices, one in the gaps of the other
  float marks(vec2 p, float cell, bool deep) {
    float ink = 0.0;
    for (int i = 0; i < 2; i++) {
      vec2 o = vec2(float(i) * 0.5), c = (floor(p / cell - o) + 0.5 + o) * cell;
      float t = toneAt(c, deep);
      if (t < 0.012) continue;
      vec2 q = abs(p - c);
      if (uKinds.x > 0.0) {
        // a plus grows until its arms meet the next ones; what is left are squares
        float a = cell * 0.76 * pow(t, 0.62) * uKinds.x, b = a / 3.0;
        ink = max(ink, inside(min(max(q.x - a, q.y - b), max(q.x - b, q.y - a))));
      }
      if (uKinds.y > 0.0) ink = max(ink, inside(length(q) - cell * 0.54 * sqrt(t) * uKinds.y));
      if (uKinds.w > 0.0) ink = max(ink, inside(max(q.x, q.y) - cell * 0.5 * sqrt(t) * uKinds.w));
    }
    if (uKinds.z > 0.0) {
      float g = cell * 0.62, y = (floor(p.y / g) + 0.5) * g, t = toneAt(vec2(p.x, y), deep);
      ink = max(ink, inside(abs(p.y - y) - g * 0.52 * t * uKinds.z) * step(0.012, t));
    }
    return ink;
  }
  void main() {
    vec2 p = gl_FragCoord.xy;
    float ink = 0.0;
    if (uScene > 0.5) {
      vec4 c = texture(uCrisp, p / uSize * uCrispScale);
      if (c.g > 0.0) ink = marks(p, uCell, false) * c.g;
      ink = max(ink, c.r * smoothstep(0.25, 0.7, arrive(p)));
    }
    if (uSea.x > -1.0) ink = max(ink, marks(p, uSeaCell, true));
    outColor = vec4(mix(uPaper, uInk, ink), 1.0);
  }
`;
