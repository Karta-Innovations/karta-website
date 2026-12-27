import { compiled, nextFrame, program, screen, type GL } from "./gl";

/**
 * The lie of the land. The graphics card draws it once, from a formula, when a
 * scene opens: a square of the Deccan five kilometres across whose edges meet,
 * so it can repeat for ever. Nothing is downloaded, and none of it is a real place.
 */
export const LAND_SIZE = 5120;
export const HIGHEST = 170;
/** How high the water in the tanks stands. */
export const WATER_LEVEL = 10;

/** Set by hand, like a stage. Hills: middle, radius, height. Tanks: middle, half length, half width, turn. Villages: middle, radius. Metres. */
const HILLS = [
  [1050, 2150, 620, 128],
  [560, 1700, 380, 74],
  [1500, 2720, 330, 52],
  [4080, 1180, 640, 118],
  [4560, 1760, 400, 66],
  [3820, 640, 330, 48],
  [980, 4340, 470, 82],
  [4380, 3700, 600, 142],
  [3900, 4180, 300, 58],
  [200, 700, 360, 56],
  [2080, 4720, 240, 34],
] as const;
const TANKS = [
  [2560, 1180, 620, 330, 0.25],
  [2950, 3560, 360, 210, -0.5],
  [1700, 380, 240, 130, 0.9],
  [350, 3150, 260, 150, 0.2],
] as const;
export const VILLAGES = [
  [2010, 1900, 120],
  [3420, 1760, 150],
  [2240, 3180, 110],
  [3260, 2620, 95],
  [1640, 1120, 90],
  [3620, 2980, 130],
  [2700, 4400, 140],
  [640, 3780, 110],
  [4700, 2560, 120],
] as const;

const list = (values: readonly (readonly number[])[], width: number) =>
  values.map((row) => `vec${width}(${row.map((x) => x.toFixed(3)).join(", ")})`).join(", ");

/** Noise that wraps at the edges of the square. Whole-number hashing, because phones round sines differently. */
const NOISE = /* glsl */ `
const float SIZE = ${LAND_SIZE.toFixed(1)};
const float PI = 3.14159265;

float chance(ivec2 cell, int seed) {
  uvec3 q = uvec3(uvec2(cell), uint(seed)) * uvec3(1597334673U, 3812015801U, 2798796415U);
  uint n = (q.x ^ q.y ^ q.z) * 1597334673U;
  n = (n ^ (n >> 15)) * 2246822519U;
  return float((n ^ (n >> 13)) >> 8) / 16777215.0;
}
ivec2 around(ivec2 cell, int cells) { return ((cell % cells) + cells) % cells; }

/* Smooth noise from about -1 to 1, repeating every cells. */
float wander(vec2 p, int cells, int seed) {
  vec2 q = p * float(cells);
  ivec2 i = ivec2(floor(q));
  vec2 f = fract(q), w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float s[4];
  for (int n = 0; n < 4; n++) {
    ivec2 o = ivec2(n & 1, n >> 1);
    float a = chance(around(i + o, cells), seed) * 2.0 * PI;
    s[n] = dot(vec2(cos(a), sin(a)), f - vec2(o));
  }
  return mix(mix(s[0], s[1], w.x), mix(s[2], s[3], w.x), w.y) * 1.6;
}
float layers(vec2 p, int cells, int count, int seed) {
  float sum = 0.0, size = 0.55;
  for (int n = 0; n < count; n++) { sum += wander(p, cells, seed + n) * size; cells *= 2; size *= 0.5; }
  return sum;
}
/* The short way from one place to another, round the edge if need be, in metres. */
vec2 way(vec2 from, vec2 to) { vec2 d = to - from; return d - SIZE * round(d / SIZE); }
vec2 turned(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x + s * v.y, c * v.y - s * v.x); }
`;

const PLACES = /* glsl */ `
const vec4 HILLS[${HILLS.length}] = vec4[](${list(HILLS, 4)});
const vec4 TANKS[${TANKS.length}] = vec4[](${list(TANKS.map((t) => t.slice(0, 4)), 4)});
const float TURNS[${TANKS.length}] = float[](${TANKS.map((t) => t[4].toFixed(3)).join(", ")});
const vec3 VILLAGES[${VILLAGES.length}] = vec3[](${list(VILLAGES, 3)});

/* How deep inside a tank a place is: above 0 is water, and 1 is its middle. */
float tank(vec2 at, vec2 p) {
  float most = -9.0;
  float shore = layers(p, 9, 5, 40);
  for (int n = 0; n < ${TANKS.length}; n++) {
    vec2 d = turned(way(TANKS[n].xy, at), TURNS[n]) / TANKS[n].zw;
    /* One side is the bund, a straight bank people built. The others follow the ground. */
    float r = length(d) + shore * 0.62 * smoothstep(0.75, -0.2, d.y);
    r = max(r, (d.y - 0.62) * 2.2 + 0.62);
    most = max(most, 1.0 - r);
  }
  return most;
}
`;

const SHAPE = /* glsl */ `
${NOISE}
${PLACES}
in vec2 vPlace;
out vec4 shape;
void main() {
  vec2 p = vPlace, at = p * SIZE;
  float swell = layers(p, 3, 4, 1);
  float height = 17.0 + 13.0 * swell;
  float bend = layers(p, 11, 5, 7), rock = 0.0, cells = 26.0, size = 0.5;
  /* Ridges and gullies, finer and finer, each rougher where the last one stood high. */
  float carry = 1.0;
  for (int n = 0; n < 6; n++) {
    float ridge = 1.0 - abs(wander(p + bend * 0.004, int(cells), 20 + n));
    ridge *= ridge;
    rock += ridge * size * carry;
    carry = clamp(ridge * 1.5, 0.0, 1.0);
    cells *= 2.0; size *= 0.52;
  }
  float hill = 0.0;
  for (int n = 0; n < ${HILLS.length}; n++) {
    float r = length(way(HILLS[n].xy, at)) / HILLS[n].z * (1.0 + 0.42 * bend);
    float rise = smoothstep(1.0, 0.1, r);
    hill = max(hill, HILLS[n].w * rise * rise * (0.62 + 0.38 * rise));
  }
  hill *= 0.72 + 0.52 * rock;
  height += hill;
  float in_ = tank(at, p);
  float level = ${(WATER_LEVEL + 1).toFixed(1)};
  height = mix(height, level + 2.6, smoothstep(-0.32, -0.03, in_) * smoothstep(24.0, 6.0, hill));
  height = mix(height, level - 1.0, smoothstep(-0.015, 0.02, in_));
  float grain = (chance(ivec2(gl_FragCoord.xy), 3) - 0.5) / 1023.0;
  shape = vec4(height / ${HIGHEST.toFixed(1)} + grain, smoothstep(-0.006, 0.012, in_), clamp(hill / 40.0, 0.0, 1.0), 1.0);
}`;

const LOOK = /* glsl */ `
${NOISE}
${PLACES}
in vec2 vPlace;
uniform sampler2D uShape;
out vec4 look;

/* Colour in rgb. Alpha says what grows or lies there: under 0.5 how likely a tree is, over 0.5 how wet the ground is. */
void main() {
  vec2 p = vPlace, at = p * SIZE;
  vec4 shape = textureLod(uShape, p, 0.0);
  float water = shape.g, stony = shape.b;

  /* Each village's land is laid out its own way. Find whose land this is, and how near the edge of it. */
  vec2 bent = at + 46.0 * vec2(layers(p, 5, 3, 50), layers(p, 5, 3, 60));
  const int LANDS = 6;
  vec2 cell = bent / SIZE * float(LANDS);
  ivec2 home = ivec2(floor(cell)), whose = home;
  float near = 9.0, next = 9.0;
  vec2 from = vec2(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 c = home + ivec2(x, y), w = around(c, LANDS);
    vec2 middle = vec2(c) + 0.15 + 0.7 * vec2(chance(w, 70), chance(w, 71));
    float d = length(cell - middle);
    if (d < near) { next = near; near = d; whose = w; from = cell - middle; } else next = min(next, d);
  }
  float edge = (next - near) * SIZE / float(LANDS) * 0.5;
  float lie = chance(whose, 72) * PI;
  vec2 plot = turned(from * SIZE / float(LANDS), lie) / vec2(mix(74.0, 118.0, chance(whose, 73)), mix(34.0, 56.0, chance(whose, 74)));
  float row = floor(plot.y);
  plot.x += chance(ivec2(int(row) + 500, whose.x * 7 + whose.y), 75);
  ivec2 which = ivec2(floor(plot)) + 900 + whose * 97;
  vec2 inside = fract(plot);
  float a = chance(which, 76), b = chance(which, 77), c = chance(which, 78);
  float border = min(min(inside.x, 1.0 - inside.x) * 95.0, min(inside.y, 1.0 - inside.y) * 44.0);

  vec3 soil = a < 0.13 ? vec3(0.6, 0.34, 0.22) : a < 0.22 ? vec3(0.44, 0.27, 0.19) : a < 0.34 ? vec3(0.74, 0.62, 0.36) : a < 0.56 ? vec3(0.36, 0.54, 0.2) : a < 0.8 ? vec3(0.23, 0.43, 0.17) : a < 0.92 ? vec3(0.45, 0.6, 0.24) : vec3(0.84, 0.69, 0.18);
  soil *= 0.8 + 0.42 * b;
  float furrow = sin((c > 0.5 ? inside.y * 44.0 : inside.x * 95.0) * 2.0 * PI / 7.0);
  soil *= 1.0 + 0.06 * furrow;

  /* Below the tanks the plots are flooded for rice, and hold the sky. */
  float near_ = tank(at, p);
  float paddy = step(0.36, c) * smoothstep(-0.75, -0.6, near_) * smoothstep(-0.03, -0.06, near_) * step(0.52, a + 0.35 * b) * (1.0 - smoothstep(0.02, 0.08, stony));
  paddy *= smoothstep(1.6, 3.4, border);

  float wild = clamp(smoothstep(0.12, 0.5, layers(p, 7, 4, 80)) + smoothstep(0.03, 0.12, stony) + smoothstep(-0.05, -0.012, near_), 0.0, 1.0);
  float patchy = layers(p, 60, 4, 90);
  vec3 scrub = vec3(0.33, 0.41, 0.2) * (0.95 + 0.5 * patchy);
  vec3 ground = mix(soil, scrub, wild);
  paddy *= 1.0 - step(0.5, wild);
  float rocky = smoothstep(0.25, 0.75, stony + 0.42 * layers(p, 80, 4, 95));
  ground = mix(ground, vec3(0.56, 0.47, 0.43) * (0.85 + 0.7 * patchy), rocky * 0.8);

  float hedge = smoothstep(3.2, 0.6, border) * (1.0 - wild);
  ground *= 1.0 - 0.42 * hedge;
  float track = smoothstep(5.2, 3.6, abs(edge));
  ground = mix(ground, vec3(0.74, 0.58, 0.42), track * (1.0 - rocky) * 0.9);

  /* Roofs: small, close together, thinning toward the edge of the village. */
  float built = 0.0;
  for (int n = 0; n < ${VILLAGES.length}; n++) {
    vec2 d = way(VILLAGES[n].xy, at);
    float share_ = 1.0 - length(d) / VILLAGES[n].z;
    if (share_ <= 0.0) continue;
    built = max(built, smoothstep(0.0, 0.3, share_));
    vec2 q = turned(d, float(n) * 1.7) / vec2(15.0, 12.0);
    ivec2 h = ivec2(floor(q)) + 300;
    vec2 e = abs(fract(q) - 0.5);
    float roof = step(e.x, 0.36) * step(e.y, 0.32) * step(chance(h, 100 + n), 0.35 + share_ * 0.7);
    float tone = chance(h, 120 + n);
    ground = mix(ground, vec3(0.5, 0.42, 0.34) * 0.8, 0.5 * smoothstep(0.0, 0.25, share_));
    ground = mix(ground, tone < 0.45 ? vec3(0.62, 0.36, 0.26) : tone < 0.8 ? vec3(0.78, 0.76, 0.72) : vec3(0.4, 0.44, 0.52), roof);
  }

  /* Trees: along the plots, round the water, in groves, and thinly on the hills. */
  float grove = smoothstep(0.22, 0.62, layers(p, 13, 3, 85));
  float lined = smoothstep(6.0, 1.0, border) * step(0.6, chance(which, 79));
  float trees = 0.75 * grove + 0.34 * lined + 0.6 * smoothstep(-0.1, -0.03, near_) * step(near_, -0.012) + 0.2 * smoothstep(0.02, 0.3, stony) + 0.3 * built;
  trees = clamp(trees, 0.0, 1.0) * (1.0 - track) * (1.0 - paddy) * step(near_, -0.012);

  /* From far off, single trees are only a darker grain in the ground. */
  ivec2 crown = ivec2(floor(at / 7.0));
  float leaf = step(1.0 - trees * 0.55, chance(crown, 86));
  ground = mix(ground, vec3(0.13, 0.17, 0.1), leaf * 0.7 * (1.0 - water));

  float wet = max(water, paddy * 0.62);
  look = vec4(sqrt(clamp(ground, 0.0, 1.0)), wet > 0.02 ? 0.5 + 0.5 * wet : trees * 0.49);
}`;

const RELIEF = /* glsl */ `
in vec2 vPlace;
uniform sampler2D uShape, uLook;
uniform float uTexel;
out vec4 relief;
const float SIZE = ${LAND_SIZE.toFixed(1)};
float heightAt(vec2 p, float lod) { return textureLod(uShape, p, lod).r * ${HIGHEST.toFixed(1)}; }

/* The slope in rg, how open to the sky in b, and in alpha how low the sun can go before a hill hides it. */
void main() {
  vec2 p = vPlace;
  float e = uTexel, m = e * SIZE;
  float l = heightAt(p - vec2(e, 0), 0.6), r = heightAt(p + vec2(e, 0), 0.6), n = heightAt(p - vec2(0, e), 0.6), s = heightAt(p + vec2(0, e), 0.6);
  vec2 slope = vec2(l - r, n - s) / (2.0 * m);
  float here = heightAt(p, 1.0);
  float open_ = 1.0;
  for (int k = 0; k < 5; k++) {
    float lod = 2.0 + float(k) * 1.25;
    open_ -= clamp((heightAt(p, lod) - here) / (m * exp2(lod) * 0.9), 0.0, 0.5) * 0.95;
  }
  open_ -= 0.28 * smoothstep(0.1, 0.4, textureLod(uLook, p, 1.5).a) * step(textureLod(uLook, p, 0.0).a, 0.5);
  /* The sun is always over the same edge of the square, so the horizon that way can be worked out now. */
  float rise = 0.0;
  float reach = 14.0;
  for (int k = 0; k < 44; k++) {
    float lod = clamp(log2(reach * 0.12 / m), 0.0, 5.0);
    rise = max(rise, (heightAt(p + vec2(0, -reach / SIZE), lod) - here - 0.6) / reach);
    reach *= 1.11;
  }
  relief = vec4(slope * 0.5 + 0.5, clamp(open_, 0.0, 1.0), clamp(rise * 2.0, 0.0, 1.0));
}`;

const VERTEX = /* glsl */ `
in vec2 corner;
out vec2 vPlace;
void main() { vPlace = corner * 0.5 + 0.5; gl_Position = vec4(corner, 0.0, 1.0); }`;

export type Ground = {
  /** Height in red, water in green, bare rock in blue. */
  shape: WebGLTexture;
  /** Colour, and in alpha what grows there or how wet it is. */
  look: WebGLTexture;
  relief: WebGLTexture;
};

/** Draws the land in three passes, a frame apart, so nothing on the page waits for it. */
export async function drawGround(gl: GL, size: number): Promise<Ground> {
  const cover = screen(gl);
  const buffer = gl.createFramebuffer();
  const paints = [SHAPE, LOOK, RELIEF].map((fragment) => program(gl, VERTEX, fragment, ["corner"]));
  await compiled(gl, ...paints);
  const make = async (format: number, paint: (typeof paints)[number], from: Record<string, WebGLTexture>) => {
    await nextFrame();
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, Math.log2(size) + 1, format, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    paint.use();
    paint.set({ uTexel: 1 / size });
    Object.entries(from).forEach(([name, source], unit) => paint.texture(name, unit, source));
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, size, size);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    cover.draw();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    return texture;
  };
  const shape = await make(gl.RGB10_A2, paints[0], {});
  const look = await make(gl.RGBA8, paints[1], { uShape: shape });
  const relief = await make(gl.RGBA8, paints[2], { uShape: shape, uLook: look });
  const sharper = gl.getExtension("EXT_texture_filter_anisotropic");
  if (sharper)
    for (const texture of [look, relief]) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameterf(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
  gl.deleteFramebuffer(buffer);
  return { shape, look, relief };
}
