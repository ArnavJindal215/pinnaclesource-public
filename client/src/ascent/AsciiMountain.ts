const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const COMMON = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`;

const SHADE = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec3 uRo;
uniform vec3 uTa;
uniform float uAspect;
uniform float uShift;
uniform float uLift;
uniform float uTime;
uniform vec3 uSun;
uniform float uBuild;
uniform float uCloud;
uniform vec3 uSummit;
uniform vec2 uGrid;
${COMMON}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float ridged(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    float n = 1.0 - abs(noise(p) * 2.0 - 1.0);
    s += a * n * n;
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return s;
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.02 + vec2(5.2, 1.3); a *= 0.5; }
  return s;
}
float terrain(vec2 p) {
  float d = length(p * vec2(1.0, 1.15));
  float massif = 3.7 * exp(-d * d * 0.16);
  float r = ridged(p * 0.42 + vec2(3.1, 1.7));
  float h = massif * (0.45 + 0.75 * r) + 0.6 * r - 0.25;
  float L = length(p);
  if (L > 8.0) h += 5.2 * smoothstep(8.0, 20.0, L) * pow(ridged(p * 0.16 + vec2(7.3, 2.9)), 1.4);
  return h;
}
float shadow(vec3 p, vec3 l) {
  float res = 1.0, t = 0.08;
  for (int i = 0; i < 18; i++) {
    vec3 q = p + l * t;
    float h = q.y - terrain(q.xz);
    res = min(res, 8.0 * h / t);
    if (res < 0.02 || q.y > 4.6) break;
    t += clamp(h, 0.06, 0.55);
  }
  return clamp(res, 0.0, 1.0);
}
float clouds(vec3 ro, vec3 rd, float tMax) {
  const float y0 = 1.55, y1 = 2.15;
  float tA, tB;
  if (abs(rd.y) < 1e-4) {
    if (ro.y < y0 || ro.y > y1) return 0.0;
    tA = 0.0; tB = tMax;
  } else {
    float t0 = (y0 - ro.y) / rd.y, t1 = (y1 - ro.y) / rd.y;
    tA = max(min(t0, t1), 0.0); tB = min(max(t0, t1), tMax);
  }
  if (tB <= tA) return 0.0;
  float acc = 0.0, span = min(tB - tA, 7.0);
  for (int i = 0; i < 4; i++) {
    float t = tA + span * (float(i) + 0.5) / 4.0;
    vec3 q = ro + rd * t;
    float h = (q.y - y0) / (y1 - y0);
    float prof = smoothstep(0.0, 0.35, h) * smoothstep(1.0, 0.55, h);
    float n = fbm(q.xz * 0.26 + vec2(uTime * 0.012, uTime * 0.004));
    acc += smoothstep(0.42, 0.78, n) * prof * span * 0.085;
  }
  return clamp(acc * uCloud, 0.0, 1.0);
}
void main() {
  vec3 ro = uRo;
  vec3 fw = normalize(uTa - ro);
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(rt, fw);
  vec2 q = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0);
  q.x -= uShift;
  q.y -= uLift;
  vec3 rd = normalize(fw * 1.9 + q.x * rt + q.y * up);

  float t = 0.12, hit = -1.0;
  vec3 p = ro;
  for (int i = 0; i < 100; i++) {
    p = ro + rd * t;
    float h = p.y - terrain(p.xz);
    if (h < 0.002 * t) { hit = t; break; }
    t += max(0.022, h * 0.42);
    if (t > 48.0) break;
  }
  float cloud = clouds(ro, rd, hit > 0.0 ? hit : 48.0);

  if (hit < 0.0) {
    vec2 cell = floor(vUv * uGrid);
    float r = hash(cell * 1.37 + 3.1);
    float star = step(0.994, r) * (0.7 + 0.3 * sin(uTime * 0.5 + r * 40.0)) * smoothstep(-0.05, 0.25, rd.y);
    outColor = vec4(star, 0.0, 0.0, cloud);
    return;
  }
  float peak = step(length(p.xz - uSummit.xz), 0.16) * step(uSummit.y - 0.3, p.y);

  if (p.y > uBuild) {
    const float LVL = 0.3;
    float k = p.y / LVL;
    float dist = abs(k - floor(k + 0.5)) * LVL;
    float contour = 1.0 - smoothstep(0.02, 0.045, dist);
    outColor = vec4(contour, 0.6, peak, cloud);
    return;
  }

  vec2 e = vec2(0.035, 0.0);
  vec3 n = normalize(vec3(terrain(p.xz - e.xy) - terrain(p.xz + e.xy), 2.0 * e.x,
                          terrain(p.xz - e.yx) - terrain(p.xz + e.yx)));
  float dif = clamp(dot(n, uSun), 0.0, 1.0);
  float sh = dif > 0.01 ? shadow(p + n * 0.02, uSun) : 0.0;
  float snow = smoothstep(1.7, 2.6, p.y + n.y * 0.4);
  float rim = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0) * 0.22;
  float lum = 0.05 + 1.1 * dif * sh * (0.6 + 0.4 * snow) + 0.12 * snow + rim;
  lum = pow(clamp(lum, 0.0, 1.0), 0.78);
  lum *= mix(0.38, 1.0, smoothstep(-0.2, 1.5, p.y));
  lum *= mix(0.22, 1.0, exp(-0.05 * hit));

  float front = step(uBuild - p.y, 0.075) * step(0.02, uBuild);
  outColor = vec4(clamp(lum, 0.0, 1.0), 1.0, max(peak, front * 0.5), cloud);
}`;

const GLYPHS = `#version 300 es
precision highp float;
out vec4 outColor;
uniform sampler2D uShade;
uniform sampler2D uAtlas;
uniform sampler2D uCode;
uniform vec2 uGrid;
uniform vec2 uCell;
uniform vec2 uRes;
uniform float uAtlasN;
uniform float uRamp[16];
uniform float uRampN;
uniform vec2 uMouse;
uniform float uLens;
uniform float uTime;
uniform vec4 uPulse[4];
uniform float uDot;
uniform float uPeak;
uniform vec3 uInk;
uniform vec3 uRoute;
uniform vec3 uBg;
uniform vec4 uSafe;
uniform float uSafeK;
uniform vec4 uHush[3];
uniform float uPeakOn;
uniform float uTick;
uniform vec2 uBolt;
uniform float uStrike;
uniform float uSeed;
uniform float uDim;
${COMMON}
float glyph(float idx, vec2 f) {
  return texture(uAtlas, vec2((idx + f.x) / uAtlasN, 1.0 - f.y)).r;
}
void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 cell = floor(fc / uCell);
  vec2 f = fract(fc / uCell);
  vec2 cc = (cell + 0.5) * uCell;
  vec2 suv = (cell + 0.5) / uGrid;
  vec4 s = texture(uShade, suv);
  float lum = s.r;
  bool ground = s.g > 0.3;
  bool built = s.g > 0.8;

  vec2 sp = cc / uRes;
  float keep = mix(1.0 - uSafeK, 1.0, smoothstep(0.5, 1.2, length((sp - uSafe.xy) / uSafe.zw)));

  float dm = length(cc - uMouse);
  float lens = 1.0 - smoothstep(uLens * 0.8, uLens, dm);
  float rim = smoothstep(uLens * 0.62, uLens * 0.92, dm) * lens;

  float wave = 0.0;
  for (int i = 0; i < 4; i++) {
    float age = uTime - uPulse[i].z;
    if (age < 0.0 || age > 5.0) continue;
    float d = length(cc - uPulse[i].xy);
    float r = age * uPulse[i].w;
    float width = uCell.y * 5.0;
    float ring = 1.0 - smoothstep(0.0, width, abs(d - r));
    float trail = d < r ? exp(-(r - d) / (width * 5.0)) * 0.45 : 0.0;
    float life = 1.0 - smoothstep(2.5, 5.0, age);
    wave = max(wave, (ring + trail) * life);
  }
  wave = min(wave, 1.0);

  float rndGlyph = 1.0 + floor(hash(cell + floor(uTime * 3.0)) * 93.0);
  float code = floor(texture(uCode, suv).r * 255.0 + 0.5);
  float gutter = step(127.5, code);
  code -= gutter * 128.0;
  float cloud = s.a;
  vec3 col = uInk;
  float a = 0.0;
  float bright = 0.0;

  if (s.b > 0.75) {
    a = glyph(uPeak, f); col = uRoute; bright = mix(0.45, 1.0, uPeakOn);
  } else if (lens > 0.01) {
    a = glyph(rim > 0.35 ? rndGlyph : code, f);
    col = mix(uInk, uRoute, ground ? 0.92 : 0.55);
    bright = (built ? 0.42 + 0.85 * lum : 0.42) * lens * (1.0 - 0.6 * gutter);
    cloud *= 1.0 - lens;
  } else if (s.b > 0.3) {
    a = glyph(uRamp[int(uRampN * 0.8)], f); col = uRoute; bright = min(1.0, 0.85 + 0.5 * uTick);
  } else if (built) {
    float lit = smoothstep(0.08, 0.92, lum);
    float k = clamp(lit, 0.0, 0.999) * uRampN;
    bool skyline = texture(uShade, (cell + vec2(0.5, 1.5)) / uGrid).g < 0.3;
    if (skyline) {
      a = glyph(uRamp[int(max(k, uRampN * 0.55))], f);
      bright = max(0.62, 0.3 + 0.95 * lit) * keep;
    } else if (lit > 0.035) {
      a = glyph(uRamp[int(k)], f);
      bright = (0.36 + 1.0 * lit) * keep;
    } else {
      a = glyph(uRamp[1], f) * mod(cell.x + cell.y, 2.0);
      bright = 0.26 * keep;
    }
  } else if (ground) {
    bool skyline = texture(uShade, (cell + vec2(0.5, 1.5)) / uGrid).g < 0.3;
    if (skyline) { a = glyph(62.0, f); bright = 0.62 * keep; }
    else if (lum > 0.5) { a = glyph(13.0, f); bright = 0.5 * keep; }
    else { a = glyph(uRamp[1], f) * step(3.5, mod(cell.x + cell.y * 2.0, 6.0)); bright = 0.12 * keep; }
  } else if (lum > 0.01) {
    a = glyph(uRamp[1], f); bright = lum * 0.65 * keep;
  }

  float behind = a * bright * (1.0 - cloud * 0.92);
  if (cloud > 0.03) {
    float body = smoothstep(0.16, 0.85, cloud);
    float ck = clamp(body, 0.0, 0.999) * 5.0;
    float front = body > 0.02 ? glyph(uRamp[1 + int(ck)], f) * (0.28 + 0.62 * body) * mix(0.75, 1.0, keep) : 0.0;
    if (front > behind) { col = uInk; a = front; bright = 1.0; }
    else { a = behind; bright = 1.0; }
  } else {
    a = a * bright; bright = 1.0;
  }

  float hush = 0.0;
  for (int i = 0; i < 3; i++) {
    vec4 r = uHush[i];
    if (r.z <= r.x) continue;
    float away = length(max(max(r.xy - cc, cc - r.zw), 0.0));
    hush = max(hush, 1.0 - smoothstep(0.0, uCell.y * 3.0, away));
  }
  if (wave > 0.02) {
    float w = wave * (1.0 - 0.88 * hush);
    float show = w * (ground ? 1.0 : 0.35) * (1.0 - 0.55 * gutter);
    a = max(a * (1.0 - w * 0.6), glyph(code, f) * show);
    col = mix(col, uRoute, w * 0.85 * (1.0 - hush));
  }
  float lit = clamp(a * bright, 0.0, 1.0);
  lit = min(1.0, lit * (1.0 + 0.7 * uStrike));
  vec3 outc = mix(uBg, col, lit);
  if (uStrike > 0.01 && uBolt.x > -0.5 && cell.y > uBolt.y) {
    float u = cell.y - uBolt.y;
    float k1 = u / 5.0, k2 = u / 2.0;
    float n1 = mix(hash(vec2(floor(k1), uSeed)), hash(vec2(floor(k1) + 1.0, uSeed)), fract(k1)) - 0.5;
    float n2 = mix(hash(vec2(floor(k2), uSeed + 7.0)), hash(vec2(floor(k2) + 1.0, uSeed + 7.0)), fract(k2)) - 0.5;
    float reach = smoothstep(0.0, 10.0, u);
    float bx = uBolt.x + (n1 * 16.0 + n2 * 4.0) * reach;
    float u2 = u + 1.0, k1b = u2 / 5.0, k2b = u2 / 2.0;
    float m1 = mix(hash(vec2(floor(k1b), uSeed)), hash(vec2(floor(k1b) + 1.0, uSeed)), fract(k1b)) - 0.5;
    float m2 = mix(hash(vec2(floor(k2b), uSeed + 7.0)), hash(vec2(floor(k2b) + 1.0, uSeed + 7.0)), fract(k2b)) - 0.5;
    float slope = uBolt.x + (m1 * 16.0 + m2 * 4.0) * smoothstep(0.0, 10.0, u2) - bx;
    float dx = cell.x - floor(bx + 0.5);
    if (abs(dx) < 0.5 || (abs(slope) > 1.2 && dx * slope > 0.0 && abs(dx) < abs(slope))) {
      float idx = slope > 0.4 ? 15.0 : slope < -0.4 ? 60.0 : 92.0;
      float g = glyph(idx, f) * uStrike * mix(0.35, 1.0, keep);
      outc = mix(outc, vec3(1.0, 0.98, 0.94), clamp(g * 1.2, 0.0, 1.0));
    }
  }
  outColor = vec4(mix(uBg, outc, uDim), 1.0);
}`;

const SOURCE = `def climb(route, altitude=0):
    for camp in route:
        altitude += camp.gain
        if altitude >= camp.height:
            print(f"{camp.name}: {altitude} m")
    return altitude

class Camp:
    def __init__(self, name, height, gain):
        self.name = name
        self.height = height
        self.gain = gain

route = [
    Camp("The Foothills", 0, 0),
    Camp("The Sacred Grove", 900, 900),
    Camp("Titans' Ridge", 1800, 900),
    Camp("The Cloud Gates", 2900, 1100),
    Camp("Hall of the Gods", 4100, 1200),
]

summit = climb(route)
assert summit == 4100, "keep going"

def tests_pass(answer, expected):
    return all(a == b for a, b in zip(answer, expected))

for pitch in range(3):
    if not tests_pass(attempt(), expected[pitch]):
        retry()
`;


export type V3 = [number, number, number];
const fract = (x: number) => x - Math.floor(x);
const hash = (x: number, y: number) => {
  let px = fract(x * 123.34), py = fract(y * 456.21);
  const d = px * (px + 45.32) + py * (py + 45.32);
  px += d; py += d;
  return fract(px * py);
};
const vnoise = (x: number, y: number) => {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
};
const ridged = (x: number, y: number) => {
  let s = 0, a = 0.5;
  for (let i = 0; i < 5; i++) {
    const n = 1 - Math.abs(vnoise(x, y) * 2 - 1);
    s += a * n * n;
    x = x * 2.03 + 1.7; y = y * 2.03 + 9.2; a *= 0.5;
  }
  return s;
};
const terrain = (x: number, z: number) => {
  const d = Math.hypot(x, z * 1.15);
  const massif = 3.7 * Math.exp(-d * d * 0.16);
  const r = ridged(x * 0.42 + 3.1, z * 0.42 + 1.7);
  return massif * (0.45 + 0.75 * r) + 0.6 * r - 0.25;
};
const SUMMIT: V3 = (() => {
  let best: V3 = [0, terrain(0, 0), 0];
  for (let x = -2; x <= 2; x += 0.025) {
    for (let z = -2; z <= 2; z += 0.025) {
      const h = terrain(x, z);
      if (h > best[1]) best = [x, h, z];
    }
  }
  return best;
})();

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const pol = (a: number, r: number, y: number, o: V3 = [0, 0, 0]): V3 => [o[0] + Math.sin(a) * r, o[1] + y, o[2] + Math.cos(a) * r];
const A0 = 0.55;
const S = SUMMIT;
const KEYS: Array<{ ro: V3; ta: V3 }> = [
  { ro: pol(A0, 6.6, 0.75), ta: [0, 1.45, 0] },
  { ro: pol(A0 + 0.2, 8.4, 1.15), ta: [S[0] * 0.6, 2.05, S[2] * 0.6] },
  { ro: pol(A0 + 0.42, 8.3, 1.2), ta: [S[0] * 0.6, 2.15, S[2] * 0.6] },
  { ro: pol(A0 + 0.64, 8.1, 1.25), ta: [S[0] * 0.6, 2.25, S[2] * 0.6] },
  { ro: pol(A0 + 0.86, 7.9, 1.3), ta: [S[0] * 0.6, 2.35, S[2] * 0.6] },
  { ro: pol(A0 + 1.05, 7.7, 1.35), ta: [S[0] * 0.6, 2.45, S[2] * 0.6] },
];
const cr = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
const along = (pick: (k: { ro: V3; ta: V3 }) => V3, p: number): V3 => {
  const x = Math.min(1, Math.max(0, p)) * (KEYS.length - 1);
  const i = Math.min(Math.floor(x), KEYS.length - 2);
  const u = x - i;
  const P = (j: number) => pick(KEYS[Math.min(KEYS.length - 1, Math.max(0, j))]);
  const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
  return [cr(a[0], b[0], c[0], d[0], u), cr(a[1], b[1], c[1], d[1], u), cr(a[2], b[2], c[2], d[2], u)];
};
const ease = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };

const SPECIALS = ["•", "▲"];
const RAMP_POOL = " .,:;-~=+*<>!?/|()[]{}#%&@";

export interface MountainShot {
  dist: number; height: number; look: number;
  az?: number;
  at: [number, number];
}
export interface MountainOptions {
  shot?: MountainShot;
  safe?: boolean;
  accent?: [number, number, number];
  dim?: number;
  cloud?: number;
  storm?: boolean;
}

export interface MountainEvents {
  onSun?: (azimuth: number, elevation: number) => void;
  onCamp?: (index: number) => void;
}

const LAYERS = 41;

export class AsciiMountain {
  static supported(): boolean {
    try {
      const c = document.createElement("canvas");
      return !!c.getContext("webgl2");
    } catch { return false; }
  }

  private gl: WebGL2RenderingContext;
  private shade!: WebGLProgram;
  private glyphs!: WebGLProgram;
  private vao!: WebGLVertexArrayObject;
  private fbo!: WebGLFramebuffer;
  private shadeTex: WebGLTexture | null = null;
  private codeTex: WebGLTexture | null = null;
  private atlasTex: WebGLTexture | null = null;
  private u: Record<string, WebGLUniformLocation | null> = {};

  private w = 0; private h = 0; private dpr = 1;
  private cols = 0; private rows = 0; private cw = 0; private ch = 0;
  private atlasN = 0; private ramp: number[] = [];
  private dot = 0; private peak = 0;

  private raf = 0;
  private visible = true;
  private running = false;
  private dirty = true;
  private t0 = performance.now();
  private frozenT = 6;
  private sun = { az: 0, el: 0.55 };
  private sunTo = { az: 0, el: 0.55 };
  private pointer: { x: number; y: number } | null = null;
  private par = { x: 0, y: 0 };
  private parTo = { x: 0, y: 0 };
  private pulses: Array<{ x: number; y: number; t: number }> = [];
  private hush: Array<{ left: number; top: number; right: number; bottom: number } | null> = [];
  private climb = 0;
  private buildTo = 0;
  private build = 0;
  private layer = 0;
  private campAt = 0;
  private tick = 0;
  private knock = 0;
  private summitCss: { x: number; y: number } | null = null;
  private cam: { ro: V3; fw: V3; rt: V3; up: V3; shift: number; lift: number; aspect: number } | null = null;
  private ro: ResizeObserver;
  private io: IntersectionObserver;
  private lastSun = "";

  constructor(private canvas: HTMLCanvasElement, private reduce: boolean, private events: MountainEvents = {},
              private camps: number[] = [0, 0.22, 0.44, 0.71, 1],
              private opts: MountainOptions = {}) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2 unavailable");
    this.gl = gl;
    this.shade = this.program(VERT, SHADE);
    this.glyphs = this.program(VERT, GLYPHS);

    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    for (const prog of [this.shade, this.glyphs]) {
      const loc = gl.getAttribLocation(prog, "aPos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    }
    this.fbo = gl.createFramebuffer()!;

    for (const name of ["uRo", "uTa", "uAspect", "uShift", "uLift", "uTime", "uSun", "uBuild", "uCloud", "uSummit", "uGrid"]) this.u[`s.${name}`] = gl.getUniformLocation(this.shade, name);
    for (const name of ["uShade", "uAtlas", "uCode", "uGrid", "uCell", "uRes", "uAtlasN", "uRamp", "uRampN", "uMouse",
                        "uLens", "uTime", "uPulse", "uDot", "uPeak", "uInk", "uRoute", "uBg", "uSafe", "uSafeK",
                        "uPeakOn", "uTick", "uHush", "uBolt", "uStrike", "uSeed", "uDim"]) {
      this.u[`g.${name}`] = gl.getUniformLocation(this.glyphs,
        name === "uRamp" || name === "uPulse" || name === "uHush" ? `${name}[0]` : name);
    }

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.kick(); });
    this.io.observe(canvas);
    document.addEventListener("visibilitychange", this.kick);
    this.resize();
  }

  setPointer(p: { x: number; y: number } | null) {
    this.pointer = p;
    if (p) {
      const r = this.canvas.getBoundingClientRect();
      const nx = Math.min(1, Math.max(0, p.x / r.width));
      const ny = Math.min(1, Math.max(0, p.y / r.height));
      this.sunTo = { az: (nx - 0.5) * 2.4, el: 0.85 - ny * 0.6 };
      this.parTo = { x: nx * 2 - 1, y: ny * 2 - 1 };
    } else {
      this.parTo = { x: 0, y: 0 };
    }
    this.dirty = true;
    this.kick();
  }

  pulse(x: number, y: number) {
    if (this.reduce) return;
    this.pulses.push({ x, y, t: this.now() });
    if (this.pulses.length > 4) this.pulses.shift();
    this.dirty = true;
    this.kick();
  }

  setHush(boxes: Array<{ left: number; top: number; right: number; bottom: number } | null>) {
    const same = boxes.length === this.hush.length && boxes.every((b, i) => {
      const o = this.hush[i];
      return b === o || (!!b && !!o && Math.abs(b.left - o.left) < 1 && Math.abs(b.top - o.top) < 1
        && Math.abs(b.right - o.right) < 1 && Math.abs(b.bottom - o.bottom) < 1);
    });
    if (same) return;
    this.hush = boxes.slice(0, 3);
    if (this.pulses.length) { this.dirty = true; this.kick(); }
  }

  setClimb(p: number) {
    this.climb = Math.min(1, Math.max(0, p));
    this.dirty = true;
    this.kick();
  }

  setAccent(rgb: [number, number, number]) {
    this.opts = { ...this.opts, accent: rgb };
    this.dirty = true;
    this.kick();
  }

  setShot(shot: MountainShot) {
    this.opts = { ...this.opts, shot };
    this.dirty = true;
    this.kick();
  }

  summit() { return this.summitCss; }

  static readonly peakHeight = S[1];

  project(p: V3): { x: number; y: number } | null {
    const c = this.cam;
    if (!c || !this.w) return null;
    const v = sub(p, c.ro);
    const z = dot(v, c.fw);
    if (z <= 0) return null;
    const qx = (1.9 * dot(v, c.rt)) / z + c.shift, qy = (1.9 * dot(v, c.up)) / z + c.lift;
    return { x: ((qx / c.aspect + 1) / 2) * this.w / this.dpr, y: (1 - (qy + 1) / 2) * this.h / this.dpr };
  }

  pick(x: number, y: number): V3 | null {
    const c = this.cam;
    if (!c || !this.w) return null;
    const qx = ((x * this.dpr) / this.w * 2 - 1) * c.aspect - c.shift;
    const qy = (1 - (y * this.dpr) / this.h * 2) - c.lift;
    const rd = norm([c.fw[0] * 1.9 + qx * c.rt[0] + qy * c.up[0], c.fw[1] * 1.9 + qx * c.rt[1] + qy * c.up[1], c.fw[2] * 1.9 + qx * c.rt[2] + qy * c.up[2]]);
    let t = 0.12;
    for (let i = 0; i < 220; i++) {
      const p: V3 = [c.ro[0] + rd[0] * t, c.ro[1] + rd[1] * t, c.ro[2] + rd[2] * t];
      const h = p[1] - terrain(p[0], p[2]);
      if (h < 0.002 * t) return p;
      t += Math.max(0.022, h * 0.42);
      if (t > 48) break;
    }
    return null;
  }

  setBuild(f: number) {
    this.buildTo = Math.round(Math.min(1, Math.max(0, f)) * LAYERS) / LAYERS;
    if (this.reduce) this.build = this.buildTo;
    this.dirty = true;
    this.kick();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.running = false;
    this.ro.disconnect();
    this.io.disconnect();
    document.removeEventListener("visibilitychange", this.kick);
    const gl = this.gl;
    [this.shadeTex, this.codeTex, this.atlasTex].forEach((t) => t && gl.deleteTexture(t));
    gl.deleteFramebuffer(this.fbo);
    gl.deleteProgram(this.shade);
    gl.deleteProgram(this.glyphs);
  }

  private program(vs: string, fs: string) {
    const gl = this.gl;
    const make = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, make(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, "aPos");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
    return p;
  }

  private tex(filter: number) {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  private resize() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(6e6 / (r.width * r.height)));
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    const narrow = r.width < 760;
    const cw = Math.max(5, Math.round((narrow ? 6.4 : 7.6) * dpr));
    const ch = Math.max(9, Math.round((narrow ? 11.5 : 13.5) * dpr));
    const gridChanged = cw !== this.cw || ch !== this.ch;
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = w; this.canvas.height = h;
    this.cw = cw; this.ch = ch;
    this.cols = Math.ceil(w / cw); this.rows = Math.ceil(h / ch);

    const gl = this.gl;
    if (!this.shadeTex) this.shadeTex = this.tex(gl.NEAREST);
    gl.bindTexture(gl.TEXTURE_2D, this.shadeTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.cols, this.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shadeTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    this.buildCode();
    if (gridChanged || !this.atlasTex) this.buildAtlas();
    this.dirty = true;
    this.kick();
  }

  private buildAtlas() {
    const chars: string[] = [];
    for (let c = 32; c <= 126; c++) chars.push(String.fromCharCode(c));
    chars.push(...SPECIALS);
    const n = chars.length;
    const cv = document.createElement("canvas");
    cv.width = this.cw * n; cv.height = this.ch;
    const ctx = cv.getContext("2d", { willReadFrequently: true })!;
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `500 ${Math.round(this.ch * 0.74)}px "JetBrains Mono", ui-monospace, monospace`;
    chars.forEach((c, i) => ctx.fillText(c, i * this.cw + this.cw / 2, this.ch * 0.54));

    const ink = (i: number) => {
      const d = ctx.getImageData(i * this.cw, 0, this.cw, this.ch).data;
      let s = 0; for (let k = 0; k < d.length; k += 4) s += d[k];
      return s;
    };
    const pool = Array.from(new Set(RAMP_POOL.split(""))).map((c) => ({ i: c.charCodeAt(0) - 32, ink: ink(c.charCodeAt(0) - 32) }));
    pool.sort((a, b) => a.ink - b.ink);
    const max = pool[pool.length - 1].ink || 1;
    const R = 12;
    const ramp: number[] = [];
    for (let k = 0; k < R; k++) {
      const target = (k / (R - 1)) * max;
      let best = pool[0];
      for (const g of pool) if (Math.abs(g.ink - target) < Math.abs(best.ink - target)) best = g;
      ramp.push(best.i);
    }
    ramp[0] = 0;
    this.ramp = ramp;
    this.atlasN = n;
    this.dot = n - 2;
    this.peak = n - 1;

    const gl = this.gl;
    if (!this.atlasTex) this.atlasTex = this.tex(gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  }

  private buildCode() {
    const { cols, rows } = this;
    const lines = SOURCE.split("\n");
    const data = new Uint8Array(cols * rows);
    const COL = 54, GAP = 4;
    for (let r = 0; r < rows; r++) {
      const row = rows - 1 - r;
      for (let c = 0; c < cols; c++) {
        const k = Math.floor(c / (COL + GAP));
        const x = c - k * (COL + GAP);
        const n = (r + k * 13) % lines.length;
        let ch = " ", dim = 0;
        if (x < 3) { ch = String(n + 1).padStart(3, " ")[x]; dim = 128; }
        else if (x >= 4 && x < COL) ch = lines[n][x - 4] ?? " ";
        const code = ch.charCodeAt(0);
        data[row * cols + c] = (code >= 32 && code <= 126 ? code - 32 : 0) + dim;
      }
    }
    const gl = this.gl;
    if (!this.codeTex) this.codeTex = this.tex(gl.NEAREST);
    gl.bindTexture(gl.TEXTURE_2D, this.codeTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cols, rows, 0, gl.RED, gl.UNSIGNED_BYTE, data);
  }

  private now() { return this.reduce ? this.frozenT : (performance.now() - this.t0) / 1000; }

  private kick = () => {
    if (this.running || !this.visible) return;
    if (this.reduce && !this.dirty) return;
    this.running = true;
    this.raf = requestAnimationFrame(this.frame);
  };

  private frame = () => {
    this.running = false;
    if (!this.visible) return;
    const t = this.now();

    const k = this.reduce ? 1 : 0.075;
    this.sun.az += (this.sunTo.az - this.sun.az) * k;
    this.sun.el += (this.sunTo.el - this.sun.el) * k;
    this.par.x += (this.parTo.x - this.par.x) * (this.reduce ? 1 : 0.06);
    this.par.y += (this.parTo.y - this.par.y) * (this.reduce ? 1 : 0.06);

    this.build += (this.buildTo - this.build) * (this.reduce ? 1 : 0.24);
    const layer = Math.round(this.buildTo * LAYERS);
    if (layer !== this.layer) { if (layer > this.layer) this.tick = 1; this.layer = layer; }
    let camp = 0;
    this.camps.forEach((c, i) => { if (this.buildTo >= c - 1e-6) camp = i; });
    if (camp > this.campAt) { this.knock = 1; this.events.onCamp?.(camp); }
    this.campAt = camp;
    this.tick *= 0.86;
    this.knock *= 0.9;

    this.draw(t);
    this.dirty = false;
    if (!this.reduce) { this.running = true; this.raf = requestAnimationFrame(this.frame); }
  };

  private draw(t: number) {
    const gl = this.gl;
    const shot = this.opts.shot;
    const ro = shot ? pol(shot.az ?? A0, shot.dist, shot.height) : along((k) => k.ro, this.climb);
    const ta: V3 = shot ? [0, shot.look, 0] : along((k) => k.ta, this.climb);
    const lean = this.par.x * 0.14;
    const dx = ro[0] - ta[0], dz = ro[2] - ta[2];
    ro[0] = ta[0] + dx * Math.cos(lean) - dz * Math.sin(lean);
    ro[2] = ta[2] + dx * Math.sin(lean) + dz * Math.cos(lean);
    ro[1] += -this.par.y * 0.16;
    ro[1] -= Math.sin(this.knock * Math.PI) * 0.035 * this.knock;

    const camAz = Math.atan2(ro[0] - ta[0], ro[2] - ta[2]);
    const az = camAz + 0.95 + this.sun.az;
    const el = this.sun.el * (1 - 0.35 * this.climb);
    const sun = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
    const label = `${Math.round(((az * 180) / Math.PI % 360 + 360) % 360)}|${Math.round((el * 180) / Math.PI)}`;
    if (label !== this.lastSun) {
      this.lastSun = label;
      const [a, b] = label.split("|").map(Number);
      this.events.onSun?.(a, b);
    }

    const aspect = this.w / this.h;
    const fw = norm(sub(ta, ro));
    const rt = norm(cross(fw, [0, 1, 0]));
    const up = cross(rt, fw);
    const v = sub(S, ro);
    const sz = dot(v, fw);
    const qs = [1.9 * dot(v, rt) / sz, 1.9 * dot(v, up) / sz];
    let shift: number, lift: number;
    if (shot) {
      shift = (shot.at[0] * 2 - 1) * aspect - qs[0];
      lift = (1 - shot.at[1]) * 2 - 1 - qs[1];
    } else {
      shift = 0.95 * Math.min(1, Math.max(0, aspect - 0.8)) * (1 - ease(0.02, 0.24, this.climb));
      lift = 0.24 * ease(0.06, 0.2, this.climb);
    }
    const sxp = ((qs[0] + shift) / aspect + 1) / 2 * this.w;
    const syp = ((qs[1] + lift) + 1) / 2 * this.h;
    this.summitCss = sz > 0 ? { x: sxp / this.dpr, y: (this.h - syp) / this.dpr } : null;
    this.cam = { ro: [ro[0], ro[1], ro[2]], fw, rt, up, shift, lift, aspect };
    gl.bindVertexArray(this.vao);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.cols, this.rows);
    gl.useProgram(this.shade);
    gl.uniform3f(this.u["s.uRo"], ro[0], ro[1], ro[2]);
    gl.uniform3f(this.u["s.uTa"], ta[0], ta[1], ta[2]);
    gl.uniform1f(this.u["s.uAspect"], aspect);
    gl.uniform1f(this.u["s.uShift"], shift);
    gl.uniform1f(this.u["s.uLift"], lift);
    gl.uniform1f(this.u["s.uTime"], t);
    gl.uniform3f(this.u["s.uSun"], sun[0], sun[1], sun[2]);
    const buildH = -0.3 + (S[1] + 0.35) * this.build;
    gl.uniform1f(this.u["s.uBuild"], buildH);
    gl.uniform1f(this.u["s.uCloud"], this.opts.cloud ?? 0.9);

    gl.uniform3f(this.u["s.uSummit"], S[0], S[1], S[2]);
    gl.uniform2f(this.u["s.uGrid"], this.cols, this.rows);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.glyphs);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadeTex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.codeTex);
    gl.uniform1i(this.u["g.uShade"], 0);
    gl.uniform1i(this.u["g.uAtlas"], 1);
    gl.uniform1i(this.u["g.uCode"], 2);
    gl.uniform2f(this.u["g.uGrid"], this.cols, this.rows);
    gl.uniform2f(this.u["g.uCell"], this.cw, this.ch);
    gl.uniform2f(this.u["g.uRes"], this.w, this.h);
    gl.uniform1f(this.u["g.uAtlasN"], this.atlasN);
    const ramp = new Float32Array(16); this.ramp.forEach((v, i) => { ramp[i] = v; });
    gl.uniform1fv(this.u["g.uRamp"], ramp);
    gl.uniform1f(this.u["g.uRampN"], this.ramp.length);
    const m = this.pointer ? [this.pointer.x * this.dpr, this.h - this.pointer.y * this.dpr] : [-1e5, -1e5];
    gl.uniform2f(this.u["g.uMouse"], m[0], m[1]);
    gl.uniform1f(this.u["g.uLens"], (this.w < 760 * this.dpr ? 58 : 84) * this.dpr);
    gl.uniform1f(this.u["g.uTime"], t);
    const pulses = new Float32Array(16).fill(-100);
    this.pulses.forEach((p, i) => {
      pulses[i * 4] = p.x * this.dpr; pulses[i * 4 + 1] = this.h - p.y * this.dpr;
      pulses[i * 4 + 2] = p.t; pulses[i * 4 + 3] = 300 * this.dpr;
    });
    gl.uniform4fv(this.u["g.uPulse"], pulses);
    const hush = new Float32Array(12);
    this.hush.forEach((b, i) => {
      if (!b) return;
      hush[i * 4] = b.left * this.dpr; hush[i * 4 + 1] = this.h - b.bottom * this.dpr;
      hush[i * 4 + 2] = b.right * this.dpr; hush[i * 4 + 3] = this.h - b.top * this.dpr;
    });
    gl.uniform4fv(this.u["g.uHush"], hush);
    gl.uniform1f(this.u["g.uDot"], this.dot);
    gl.uniform1f(this.u["g.uPeak"], this.peak);
    gl.uniform1f(this.u["g.uPeakOn"], ease(0.96, 1, this.build));
    gl.uniform1f(this.u["g.uTick"], this.tick);
    gl.uniform3f(this.u["g.uInk"], 0.937, 0.925, 0.902);
    const ac = this.opts.accent ?? [0.886, 0.439, 0.247];
    gl.uniform3f(this.u["g.uRoute"], ac[0], ac[1], ac[2]);
    gl.uniform3f(this.u["g.uBg"], 0.043, 0.043, 0.047);
    const wide = aspect > 1.1;
    const intro = wide ? [0.3, 0.34, 0.44, 0.36] : [0.5, 0.3, 0.75, 0.34];
    const cap = [0.5, 0.21, wide ? 0.3 : 0.55, 0.1];
    const m2 = ease(0.02, 0.12, this.climb);
    const zone = intro.map((v, i) => v + (cap[i] - v) * m2);
    gl.uniform4f(this.u["g.uSafe"], zone[0], zone[1], zone[2], zone[3]);
    gl.uniform1f(this.u["g.uSafeK"], this.opts.safe === false ? 0 : 0.78 - 0.33 * m2);
    const period = 8.5, ph = t % period, seed = Math.floor(t / period);
    const env = ph < 0.09 ? ph / 0.09 : ph < 0.16 ? 1 - (ph - 0.09) / 0.07 * 0.8 : ph < 0.24 ? 0.2 + (ph - 0.16) / 0.08 * 0.8 : Math.max(0, 1 - (ph - 0.24) / 0.5);
    const strike = this.reduce || this.opts.storm === false ? 0 : env * ease(0.96, 1, this.build);
    gl.uniform1f(this.u["g.uStrike"], strike);
    gl.uniform1f(this.u["g.uSeed"], (seed * 7.31) % 97);
    if (sz > 0) gl.uniform2f(this.u["g.uBolt"], Math.floor(sxp / this.cw), Math.floor(syp / this.ch));
    else gl.uniform2f(this.u["g.uBolt"], -100, -100);
    gl.uniform1f(this.u["g.uDim"], this.opts.dim ?? 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
