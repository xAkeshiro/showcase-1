/** Ground drawn as contour lines. All distances are kilometres, heights metres. */

/** paper laid behind the words: from the left on wide screens, from below on tall ones */
export const veil = /* glsl */ `
  uniform vec4 uVeil;              // strength, where the words end (below 0 on tall screens), screen size in pixels
  float veil() {
    vec2 s = gl_FragCoord.xy / uVeil.zw;
    return uVeil.x * (1.0 - (uVeil.y < 0.0 ? smoothstep(0.41, 0.5, s.y) * (1.0 - smoothstep(0.85, 0.93, s.y)) : smoothstep(uVeil.y * 0.86, uVeil.y + 0.19, s.x)));
  }
`;

const common = /* glsl */ `
  uniform sampler2D uMap;          // r = height in metres, g = shoreline (0.5 at the water's edge)
  uniform vec2 uMapSize;           // pixels
  uniform vec3 uGeo;               // map pixel at the world origin, km per pixel
  uniform vec2 uTall;              // how much taller than life the ground stands, its highest metre
  vec2 toUv(vec2 km) { return (km / uGeo.z + uGeo.xy) / uMapSize; }
`;

export const terrainVert = /* glsl */ `
  ${common}
  uniform vec2 uFocus; uniform float uReach; uniform float uEven;
  out vec2 vKm;
  void main() {
    // the grid is dense where the camera looks and loose far away
    vec2 a = abs(position.xy);
    vec2 w = position.xy * mix(a * a * 0.96 + 0.04, vec2(1.0), uEven) * uReach + uFocus;
    vKm = w;
    float h = textureLod(uMap, toUv(w), 0.0).r;
    gl_Position = projectionMatrix * viewMatrix * vec4(w.x, max(h, 0.0) * 0.001 * uTall.x, w.y, 1.0);
  }
`;

export const terrainFrag = /* glsl */ `
  precision highp float;
  ${common}
  ${veil}
  uniform vec3 uPaper, uInk, uBlue;
  uniform float uStep;             // metres between lines, can sit between two doublings
  uniform float uPx;               // line width in device pixels
  uniform float uDraw;             // 0..1, the lines being drawn on arrival
  uniform vec4 uSite;              // x, z, radius, strength of the blue mountain
  uniform vec3 uPulse;             // x, z, radius
  uniform float uPulseA;
  uniform vec2 uTrace;             // height under the pointer, strength
  uniform vec2 uFog;               // start, end distance
  uniform vec2 uMid;               // the lines are drawn round this point
  uniform vec2 uGrid;              // km in a quarter of a degree, east and north
  uniform float uDeep;             // how much coarser the lines on the sea floor are
  uniform float uLow;              // 1 where plains get lines of their own, at 10, 20, 40 and 80 metres
  uniform float uSoft;             // extra smoothing for the wide view
  in vec2 vKm;
  out vec4 outColor;

  // b-spline filtering: the lines stay smooth however close the camera gets
  vec2 soft(vec2 uv) {
    vec2 st = uv * uMapSize - 0.5, i = floor(st), f = st - i;
    vec2 f2 = f * f, f3 = f2 * f;
    vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3;
    vec2 g0 = w0 + w1, g1 = w2 + w3;
    vec2 a = (i - 0.5 + w1 / g0) / uMapSize + 0.0, b = (i + 1.5 + w3 / g1) / uMapSize;
    vec2 p0 = a + 0.0, p1 = b;
    return g0.y * (g0.x * textureLod(uMap, vec2(p0.x, p0.y), 0.0).rg + g1.x * textureLod(uMap, vec2(p1.x, p0.y), 0.0).rg)
         + g1.y * (g0.x * textureLod(uMap, vec2(p0.x, p1.y), 0.0).rg + g1.x * textureLod(uMap, vec2(p1.x, p1.y), 0.0).rg);
  }
  float stroke(float f, float w) {
    float d = max(fwidth(f), 1e-6);
    float g = abs(fract(f - 0.5) - 0.5) / d;
    return (1.0 - smoothstep(w * 0.5 - 0.5, w * 0.5 + 0.5, g)) * (1.0 - smoothstep(0.16, 0.42, d));
  }
  // lines every s metres, where s doubles as the camera leaves; every fourth is heavy
  float contours(float h, float stepm, float w, out float heavy) {
    float l = log2(stepm), n = floor(l), t = l - n, s = exp2(n);
    // the lowest level is the shoreline's job
    float fine = stroke(h / s, w) * (1.0 - t) * step(0.6, h / s);
    float base = stroke(h / (s * 2.0), w) * step(0.6, h / (s * 2.0));
    heavy = mix(stroke(h / (s * 4.0), w * 1.7) * step(0.6, h / (s * 4.0)), stroke(h / (s * 8.0), w * 1.7) * step(0.6, h / (s * 8.0)), t);
    return max(fine, base);
  }
  void main() {
    vec2 uv = toUv(vKm);
    vec2 px = vKm / uGeo.z;
    float foot = max(length(dFdx(px)), length(dFdy(px)));
    vec2 near = soft(uv), wide = textureLod(uMap, uv, max(log2(max(foot, 1.0)), 0.0) + uSoft).rg;
    vec2 m = mix(near, wide, clamp(max(smoothstep(0.8, 1.8, foot), min(uSoft, 1.0)), 0.0, 1.0));
    float h = m.r, shore = mix(near.g, texture(uMap, uv).g, smoothstep(0.8, 1.8, foot));
    float land = smoothstep(0.49, 0.51, shore);

    float d = distance(vKm, uSite.xy);
    float blue = uSite.w * (1.0 - smoothstep(uSite.z * 0.55, uSite.z, d));

    // each level is drawn round the map, the high ones a little later
    float turn = atan(vKm.y - uMid.y, vKm.x - uMid.x) / 6.28318 + 0.5;
    float level = clamp(max(h, 0.0) / uTall.y, 0.0, 1.0);
    float drawn = smoothstep(0.0, 0.03, uDraw * 1.75 - level * 0.7 - turn - 0.02);
    float drawnSea = smoothstep(0.0, 1.0, uDraw * 2.0 - 1.0);

    float heavy, sheavy;
    float fine = contours(h, uStep, uPx, heavy);
    float sea = contours(-h, uStep * uDeep, uPx, sheavy);
    float low = uLow * stroke(log2(max(h - 0.5, 1.0) / 5.0), uPx) * step(7.5, h) * step(h, 100.0);
    float coast = 1.0 - smoothstep(uPx * 0.9 - 0.5, uPx * 0.9 + 0.5, abs(shore - 0.5) / max(fwidth(shore), 1e-5));

    vec3 n = normalize(vec3(-dFdx(h), 14.0 * foot * uGeo.z, -dFdy(h)));
    vec3 col = uPaper;
    col = mix(col, col * vec3(0.945, 0.95, 0.96), land * uDraw * clamp(0.35 + 0.65 * smoothstep(1.0, 0.2, n.y), 0.0, 1.0));

    vec3 ink = mix(uInk, uBlue, blue);
    float landLine = max(max(fine * mix(0.34, 0.9, blue), low * 0.34), heavy * mix(0.8, 1.0, blue));
    col = mix(col, ink, land * landLine * drawn);
    col = mix(col, mix(uPaper, uInk, 0.17), (1.0 - land) * max(sea * 0.55, sheavy) * drawnSea);
    col = mix(col, uInk, coast * smoothstep(0.0, 0.03, uDraw * 1.75 - turn - 0.02));

    // the graticule: a small cross on the water every quarter of a degree
    vec2 g = vKm / uGrid, gd = abs(g - floor(g + 0.5)) / max(fwidth(g), vec2(1e-6));
    float cross_ = max(step(gd.x, uPx * 0.5) * step(gd.y, uPx * 4.5), step(gd.y, uPx * 0.5) * step(gd.x, uPx * 4.5));
    col = mix(col, mix(uPaper, uInk, 0.42), cross_ * (1.0 - land) * drawnSea);

    // the height under the pointer, traced round the whole map
    float tr = abs(h - uTrace.x) / max(fwidth(h), 1e-4);
    col = mix(col, uBlue, land * uTrace.y * (1.0 - smoothstep(uPx * 1.0 - 0.5, uPx * 1.0 + 0.5, tr)) * step(2.0, uTrace.x));

    // a ring runs out over the ground when the camera lands
    float r = distance(vKm, uPulse.xy), rw = max(fwidth(r), 1e-5);
    float ring = 1.0 - smoothstep(uPx - 0.5, uPx + 0.5, abs(r - uPulse.z) / rw);
    float wake = smoothstep(uPulse.z * 0.72, uPulse.z, r) * step(r, uPulse.z);
    col = mix(col, uBlue, uPulseA * max(ring, wake * land * landLine));

    // the map ends in paper, at its edges and in the distance
    vec2 e = min(uv, 1.0 - uv);
    float fade = smoothstep(0.0, 0.07, min(e.x * 1.33, e.y)) * (1.0 - smoothstep(uFog.x, uFog.y, 1.0 / gl_FragCoord.w));
    outColor = vec4(mix(uPaper, col, fade * (1.0 - veil())), 1.0);
  }
`;

export const starVert = /* glsl */ `
  in float mag;
  uniform float uDpr; uniform float uPick; uniform float uGain;
  out float vPick; out float vMag; out float vFade;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vec3 dir = normalize(w.xyz - cameraPosition);
    vFade = smoothstep(0.0, 0.12, dir.y);
    vPick = float(gl_VertexID == int(uPick + 0.5));
    vMag = mag;
    gl_Position = projectionMatrix * viewMatrix * w;
    gl_Position.z = gl_Position.w * 0.99999;
    float s = mix(2.2, 30.0, pow(clamp((5.4 - mag) / 6.4, 0.0, 1.0), 2.1)) * uGain;
    gl_PointSize = (vPick > 0.5 ? 64.0 : s) * uDpr;
  }
`;
export const starFrag = /* glsl */ `
  precision highp float;
  ${veil}
  uniform vec3 uInk, uBlue; uniform float uA;
  in float vPick; in float vMag; in float vFade; out vec4 outColor;
  void main() {
    vec2 p = abs(gl_PointCoord * 2.0 - 1.0);
    float dotty = 1.0 - smoothstep(0.55, 0.9, length(p));
    // four points with hollow sides
    float s = pow(p.x, 0.56) + pow(p.y, 0.56);
    float w = fwidth(s);
    float star = 1.0 - smoothstep(1.0 - w, 1.0 + w * 0.3, s);
    float a = vMag > 3.4 && vPick < 0.5 ? dotty : star;
    outColor = vec4(mix(uInk, uBlue, vPick), a * vFade * uA * (1.0 - veil()));
    if (outColor.a < 0.01) discard;
  }
`;

/** the contour plate: a hill that follows the pointer, in white on ink */
export const plateFrag = /* glsl */ `
  precision highp float;
  ${veil}
  uniform vec2 uRes, uPtr; uniform float uT, uPx, uIn; uniform vec3 uInk, uBlue, uPaper;
  out vec4 outColor;
  vec2 hash(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return -1.0 + 2.0 * fract(sin(p) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(dot(hash(i), f), dot(hash(i + vec2(1, 0)), f - vec2(1, 0)), u.x), mix(dot(hash(i + vec2(0, 1)), f - vec2(0, 1)), dot(hash(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y);
  }
  void main() {
    vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y, q = p;
    p += 0.12 * vec2(noise(p * 1.7 + uT * 0.05), noise(p * 1.7 + 9.0 - uT * 0.04));
    float h = noise(p * 1.25 + vec2(uT * 0.03, 4.0)) * 0.9 + noise(p * 2.7 - uT * 0.02) * 0.28;
    vec2 c = (uPtr - 0.5) * uRes / uRes.y;
    h += 0.85 * exp(-dot(q - c, q - c) * 7.0);
    float f = h * 15.0, w = fwidth(f), g = abs(fract(f - 0.5) - 0.5) / w, id = floor(f + 0.5);
    float heavy = step(abs(mod(id, 4.0)), 0.1);
    float line = 1.0 - smoothstep(uPx * mix(0.45, 1.0, heavy) - 0.5, uPx * mix(0.45, 1.0, heavy) + 0.5, g);
    float show = smoothstep(0.0, 0.15, uIn * 1.5 - (q.x + 1.0) * 0.5) * (1.0 - veil());
    vec3 col = mix(uInk, uPaper, line * mix(0.5, 1.0, heavy) * show);
    float top = smoothstep(9.0 - w, 9.0 + w, f);
    col = mix(col, uBlue, top * show * (1.0 - line));
    outColor = vec4(col, 1.0);
  }
`;
export const quadVert = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
