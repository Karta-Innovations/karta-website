import { compiled, mesh, picture, program, type GL } from "./gl";
import { clamp, mix, normalize, TAU, type M4, type V3 } from "./math";

/**
 * The SkyAnchor module as a solid, in millimetres: across, up, and toward the
 * viewer, from the middle of its face.
 *
 * Drawn from the product photographs and the printed size, 114 x 100 x 51 mm.
 * They show the face alone, so the face is what is modelled: the sides are the
 * plain outline carried back, and the scene never turns it far enough to show
 * the back.
 */

const [HALF_WIDE, HALF_TALL, DEEP] = [57, 42.5, 43];
const LENS: [number, number] = [32.6, -20.4];
const SCREWS: [number, number][] = [[8.8, 38.2], [53, -0.4], [15.2, -38.6]];

/** The face is folded: a crease stands out at the left edge and dies away before the lens. */
const FOLD = /* glsl */ `
float rise(vec2 p) {
  float crease = -15.6 - (p.x + 57.0) * 0.072;
  float s = clamp((34.0 - p.x) / 91.0, 0.0, 1.0);
  float out_ = 7.5 * s * s * s * (s * (s * 6.0 - 15.0) + 10.0);
  float t = p.y > crease ? (p.y - crease) / (42.5 - crease) : (crease - p.y) / (crease + 42.5);
  return out_ * (1.0 - t);
}`;
function rise(x: number, y: number) {
  const crease = -15.6 - (x + 57) * 0.072;
  const s = clamp((34 - x) / 91);
  const out = 7.5 * s ** 3 * (s * (s * 6 - 15) + 10);
  return out * (1 - (y > crease ? (y - crease) / (42.5 - crease) : (crease - y) / (crease + 42.5)));
}

/** What each surface is made of. */
const FACE = 0;
const SIDE = 1;
const LUG = 2;
const RING = 3;
const BARREL = 4;
const DOME = 5;
const GLASS = 6;

type Solid = { position: number[]; normal: number[]; kind: number[]; indices: number[] };
const empty = (): Solid => ({ position: [], normal: [], kind: [], indices: [] });

/** Joins rows of points into a skin. Every row has the same number of points. */
function skin(solid: Solid, rows: { at: V3; normal: V3 }[][], kind: number) {
  const first = solid.kind.length;
  const wide = rows[0].length;
  for (const row of rows)
    for (const { at, normal } of row) {
      solid.position.push(...at);
      solid.normal.push(...normal);
      solid.kind.push(kind);
    }
  for (let y = 0; y < rows.length - 1; y++)
    for (let x = 0; x < wide - 1; x++) {
      const a = first + y * wide + x;
      solid.indices.push(a, a + wide, a + 1, a + 1, a + wide, a + wide + 1);
    }
}

/** The outline of the face, each point with the direction it looks out in, ending where it began. */
function outline(): { x: number; y: number; nx: number; ny: number }[] {
  const corners = [
    { x: HALF_WIDE, y: HALF_TALL, r: 1.6, from: 0 },
    { x: -HALF_WIDE, y: HALF_TALL, r: 1.6, from: 0.25 },
    { x: -HALF_WIDE, y: -HALF_TALL, r: 1.6, from: 0.5 },
    { x: HALF_WIDE, y: -HALF_TALL, r: 23, from: 0.75 },
  ];
  const round = corners.flatMap(({ x, y, r, from }) =>
    Array.from({ length: r > 9 ? 30 : 7 }, (_, n) => {
      const a = (from + (0.25 * n) / (r > 9 ? 29 : 6)) * TAU;
      return { x: x - Math.sign(x) * r + Math.cos(a) * r, y: y - Math.sign(y) * r + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a) };
    }),
  );
  const all: typeof round = [];
  round.forEach((point, n) => {
    const next = round[(n + 1) % round.length];
    const steps = Math.max(1, Math.round(Math.hypot(next.x - point.x, next.y - point.y) / 4));
    for (let k = 0; k < steps; k++) all.push({ ...point, x: mix(point.x, next.x, k / steps), y: mix(point.y, next.y, k / steps) });
  });
  return [...all, all[0]];
}

/** A shape turned on a lathe about the lens. The profile goes from [radius, height] to [radius, height]. */
function lathe(solid: Solid, profile: [number, number][], kind: number, soft = false) {
  const steps = 72;
  const slopes = profile.slice(1).map(([r, z], n) => normalize([z - profile[n][1], 0, profile[n][0] - r]) as V3);
  for (let n = 0; n < profile.length - 1; n++) {
    const ends = soft
      ? [normalize([slopes[n][0] + (slopes[n - 1]?.[0] ?? slopes[n][0]), 0, slopes[n][2] + (slopes[n - 1]?.[2] ?? slopes[n][2])]), normalize([slopes[n][0] + (slopes[n + 1]?.[0] ?? slopes[n][0]), 0, slopes[n][2] + (slopes[n + 1]?.[2] ?? slopes[n][2])])]
      : [slopes[n], slopes[n]];
    skin(
      solid,
      [0, 1].map((end) =>
        Array.from({ length: steps + 1 }, (_, k) => {
          const a = (k / steps) * TAU;
          const [r, z] = profile[n + end];
          return {
            at: [LENS[0] + Math.cos(a) * r, LENS[1] + Math.sin(a) * r, z] as V3,
            normal: [Math.cos(a) * ends[end][0], Math.sin(a) * ends[end][0], ends[end][2]] as V3,
          };
        }),
      ),
      kind,
    );
  }
}

/** A bent bar for the screws to go through: `up` is 1 for the lugs on top and -1 for those below. */
function lug(solid: Solid, left: number, right: number, up: number) {
  const [foot, top] = [HALF_TALL - 1, HALF_TALL + 6.4];
  /** One side of it, foot to top, with the bend rounded. The other side is the same, turned round. */
  const bend: [number, number][] = [[0, foot], [3.1, top - 2.4], [3.5, top - 1.7], [4.1, top - 0.95], [4.9, top - 0.35], [5.9, top - 0.05], [7, top]];
  const path: [number, number][] = [...bend.map(([x, y]) => [left + x, y] as [number, number]), ...bend.map(([x, y]) => [right - x, y] as [number, number]).reverse()];
  const half = 1.25;
  const sides = path.map(([x, y], n) => {
    const [ax, ay] = path[Math.max(0, n - 1)];
    const [bx, by] = path[Math.min(path.length - 1, n + 1)];
    const long = Math.hypot(bx - ax, by - ay);
    return { x, y, nx: -(by - ay) / long, ny: (bx - ax) / long };
  });
  const [front, back] = [-13, -19];
  const at = (k: number, side: number, z: number): V3 => [sides[k].x + sides[k].nx * half * side, (sides[k].y + sides[k].ny * half * side) * up, z];
  const row = (side: number, z: number, normal: (k: number) => V3) => sides.map((_, k) => ({ at: at(k, side, z), normal: normal(k) }));
  const out = (side: number) => (k: number): V3 => [sides[k].nx * side, sides[k].ny * side * up, 0];
  skin(solid, [row(1, front, () => [0, 0, 1]), row(-1, front, () => [0, 0, 1])], LUG);
  skin(solid, [row(1, front, out(1)), row(1, back, out(1))], LUG);
  skin(solid, [row(-1, front, out(-1)), row(-1, back, out(-1))], LUG);
  skin(solid, [row(1, back, () => [0, 0, -1]), row(-1, back, () => [0, 0, -1])], LUG);
}

function build() {
  const solid = empty();
  const edge = outline();
  const bevel = 0.75;
  const rings = 30;
  const face = Array.from({ length: rings + 1 }, (_, k) =>
    edge.map(({ x, y, nx, ny }) => {
      const [px, py] = [(x - nx * bevel) * (k / rings), (y - ny * bevel) * (k / rings)];
      return { at: [px, py, rise(px, py)] as V3, normal: [0, 0, 1] as V3 };
    }),
  );
  skin(solid, face, FACE);
  const lip = (inset: number, down: number, normal: (n: (typeof edge)[number]) => V3) =>
    edge.map((n) => ({ at: [n.x - n.nx * inset, n.y - n.ny * inset, rise(n.x - n.nx * bevel, n.y - n.ny * bevel) - down] as V3, normal: normal(n) }));
  const slant = ({ nx, ny }: (typeof edge)[number]): V3 => [nx * 0.707, ny * 0.707, 0.707];
  skin(solid, [lip(bevel, 0, slant), lip(0, bevel, slant)], SIDE);
  const outward = ({ nx, ny }: (typeof edge)[number]): V3 => [nx, ny, 0];
  skin(solid, [lip(0, bevel, outward), edge.map((n) => ({ at: [n.x, n.y, -DEEP] as V3, normal: outward(n) }))], SIDE);
  skin(solid, [edge.map((n) => ({ at: [n.x, n.y, -DEEP] as V3, normal: [0, 0, -1] as V3 })), edge.map(() => ({ at: [0, 0, -DEEP] as V3, normal: [0, 0, -1] as V3 }))], SIDE);
  for (const up of [1, -1]) {
    lug(solid, -46.4, -16.4, up);
    lug(solid, 1, 32.2, up);
  }
  lathe(solid, [[17.3, -0.5], [17.1, 1.7], [16.7, 2.35], [16.1, 2.6], [15.5, 2.5], [15.1, 2], [14.9, 0.6]], RING, true);
  lathe(solid, [[14.9, 0.6], [14.2, -1.2], [13.4, -1.4], [13, -2.8], [12, -3], [11.4, -4.6], [10, -4.9], [9.4, -6.4], [8.6, -6.4], [8.2, -5], [6.6, -4.7]], BARREL);
  const cap = (radius: number, foot: number, high: number, steps: number): [number, number][] => {
    const ball = (radius * radius + high * high) / (2 * high);
    return Array.from({ length: steps + 1 }, (_, n) => {
      const r = radius * (1 - n / steps);
      return [r, foot + high - ball + Math.sqrt(ball * ball - r * r)];
    });
  };
  lathe(solid, cap(6.6, -4.7, 1.7, 10), GLASS, true);
  const dome = empty();
  lathe(dome, cap(14.9, 0.9, 5.4, 18), DOME, true);
  return { solid, dome };
}

const VERTEX = /* glsl */ `
in vec3 position;
in vec3 normal;
in float kind;
uniform mat4 uModel, uView;
out vec3 vAt, vNormal, vPlace;
out float vKind;
void main() {
  vec4 world = uModel * vec4(position, 1.0);
  vAt = world.xyz;
  vPlace = position;
  vNormal = mat3(uModel) * normal;
  vKind = kind;
  gl_Position = uView * world;
}`;

const FRAGMENT = /* glsl */ `
in vec3 vAt, vNormal, vPlace;
in float vKind;
uniform mat4 uModel;
uniform vec3 uEye, uKey, uKeyColour, uRimColour, uSkyColour;
uniform float uFade;
uniform sampler2D uMarking;
out vec4 colour;
const vec2 LENS = vec2(${LENS.map((x) => x.toFixed(2)).join(", ")});
${FOLD}

float chance(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)) + 32768) * uvec2(1597334673U, 3812015801U);
  uint n = (q.x ^ q.y) * 1597334673U;
  return float(n >> 8) / 16777215.0;
}
/* The marks of the brush: long along it, fine across. */
float brushed(vec2 p) {
  float sum = 0.0, weight = 0.5;
  for (int n = 0; n < 4; n++) {
    vec2 q = p * vec2(0.05, 7.5) * exp2(float(n));
    vec2 f = fract(q), i = floor(q);
    f = f * f * (3.0 - 2.0 * f);
    sum += weight * mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y);
    weight *= 0.55;
  }
  return sum - 0.45;
}

/* One flat lamp seen in a direction, with its edges softened. */
float lamp(vec3 d, vec3 to, vec3 across, vec2 half_, vec2 soft) {
  float f = dot(d, to);
  if (f <= 0.02) return 0.0;
  vec3 up = cross(to, across);
  vec2 p = abs(vec2(dot(d, across), dot(d, up)) / f);
  vec2 e = smoothstep(half_ + soft, half_ - soft, p);
  return e.x * e.y;
}

/* The studio: a tall strip that the visitor moves, an orange one low on the right, and a grey sky all round. */
vec3 studio(vec3 d, float blur, float strip, vec3 sky) {
  vec3 across = normalize(cross(vec3(0.28, 1.0, 0.0), uKey));
  vec3 light = uKeyColour * lamp(d, uKey, across, vec2(strip, 0.95), vec2(0.03 + blur, 0.12 + blur));
  vec3 low = normalize(vec3(0.86, -0.5, 0.36));
  light += uRimColour * lamp(d, low, normalize(cross(vec3(0.0, 1.0, 0.25), low)), vec2(0.14, 0.8), vec2(0.05 + blur, 0.2 + blur));
  vec3 high = normalize(vec3(-0.7, 0.72, 0.1));
  light += sky * 3.2 * lamp(d, high, normalize(cross(vec3(0.0, 0.0, 1.0), high)), vec2(0.5, 0.22), vec2(0.1 + blur, 0.1 + blur));
  light += sky * (0.1 + 0.55 * smoothstep(-0.1, 0.95, d.y));
  return light;
}

vec3 develop(vec3 x) {
  x = x * (1.0 + x * 0.12) / (1.0 + x * 0.9);
  return mix(12.92 * x, 1.055 * pow(max(x, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, x));
}

void main() {
  vec3 view = normalize(uEye - vAt);
  mat3 turn = mat3(uModel);
  vec3 n = normalize(vNormal);
  vec2 p = vPlace.xy;
  int kind = int(vKind + 0.5);
  vec3 light = vec3(0.0);
  float alpha = 1.0;

  if (kind <= 2) {
    vec3 spread, own = vec3(0.0, 0.0, 1.0);
    float grain, near_ = 1.0, print = 0.0, gloss = 1.0;
    if (kind == 0) {
      /* The hole the lens sits in. */
      if (distance(p, LENS) < 15.2) discard;
      const float e = 0.35;
      own = normalize(vec3(rise(p - vec2(e, 0)) - rise(p + vec2(e, 0)), rise(p - vec2(0, e)) - rise(p + vec2(0, e)), 2.0 * e));
      spread = vec3(0.0, 1.0, 0.0);
      grain = brushed(p);
      /* The screws sit in their holes, the ring of the lens on the face: each keeps the light off what is next to it. */
      near_ *= smoothstep(16.6, 20.5, distance(p, LENS)) * 0.6 + 0.4;
      vec2 holes[3] = vec2[](${SCREWS.map((s) => `vec2(${s.map((x) => x.toFixed(2)).join(", ")})`).join(", ")});
      for (int k = 0; k < 3; k++) {
        vec2 q = p - holes[k];
        float r = length(q);
        if (r < 2.75) {
          vec2 a = abs(q);
          float hex = max(a.x * 0.866 + a.y * 0.5, a.y);
          float wall = smoothstep(2.0, 2.5, r);
          own = normalize(vec3(-q / max(r, 0.01) * (wall * 1.1 - 0.35 * smoothstep(1.2, 1.95, r) * (1.0 - wall)), 1.0));
          near_ *= mix(mix(0.5, 0.12, smoothstep(1.02, 0.86, hex)), 0.75, wall);
          grain = 0.0;
          spread = vec3(0.0, 0.25, 0.0);
        }
      }
      vec2 at = vec2((p.x + 50.8) / 23.06, (30.1 - p.y) / 7.6);
      if (all(greaterThan(at, vec2(0.0))) && all(lessThan(at, vec2(1.0)))) print = clamp(texture(uMarking, at).r * 1.45 - 0.08, 0.0, 1.0);
    } else {
      own = transpose(turn) * n;
      vec3 along = kind == 1 ? normalize(cross(own, vec3(0.0, 0.0, 1.0)) + 1e-4) : vec3(1.0, 0.0, 0.0);
      spread = normalize(cross(own, along));
      grain = kind == 1 ? brushed(vec2(dot(vPlace, along), vPlace.z)) : brushed(vPlace.xy) * 0.6;
      near_ = kind == 2 ? 0.8 : 1.0;
    }
    vec3 sum = vec3(0.0);
    for (int k = -4; k <= 4; k++) {
      vec3 bent = normalize(own + spread * (float(k) * 0.045 + grain * 0.05));
      sum += studio(reflect(-view, turn * bent), 0.035, 0.035, uSkyColour * vec3(0.5, 0.48, 0.34)) * (1.0 - abs(float(k)) * 0.16);
    }
    sum /= 5.8;
    vec3 m = turn * own;
    float edgeOn = pow(1.0 - max(dot(m, view), 0.0), 5.0);
    float shine = (0.17 + 0.5 * edgeOn) * (1.0 + grain * 0.55);
    light = sum * shine * near_ * vec3(0.95, 0.97, 1.02);
    light += uSkyColour * vec3(0.022, 0.02, 0.014) * near_ * (0.6 + 0.4 * m.y);
    light = mix(light, vec3(0.62) * (0.35 + 0.8 * dot(sum, vec3(0.33))) + 0.12, print);
  } else if (kind == 3) {
    light = studio(reflect(-view, n), 0.05, 0.1, uSkyColour * 0.7) * (0.13 + 0.6 * pow(1.0 - max(dot(n, view), 0.0), 5.0));
  } else if (kind == 4) {
    float r = distance(p, LENS);
    light = studio(reflect(-view, n), 0.16, 0.1, uSkyColour) * 0.026 * smoothstep(-7.0, 0.5, vPlace.z) + uSkyColour * 0.003;
    light *= 0.7 + 0.3 * sin(r * 9.0);
  } else {
    /* Glass gives back what is in front of it: the lamps, and the sky. */
    vec3 back_ = reflect(-view, n);
    float edgeOn = pow(1.0 - max(dot(n, view), 0.0), 5.0);
    float over = smoothstep(-0.035, 0.03, back_.y);
    vec3 around = mix(vec3(0.013, 0.014, 0.015), mix(uRimColour * 0.5, uSkyColour * 1.6, smoothstep(0.0, 0.34, back_.y)), over);
    around *= smoothstep(-0.3, 0.75, back_.z);
    vec3 lamps = studio(back_, 0.012, 0.1, uSkyColour * 0.8);
    if (kind == 6) {
      /* The coating of the inner glass, violet above and amber below, strongest at its rim. */
      float r = distance(p, LENS) / 6.6;
      vec3 coat = mix(vec3(0.95, 0.5, 0.25), vec3(0.4, 0.32, 0.95), smoothstep(-0.7, 0.7, back_.y));
      light = (lamps * 0.3 + around * 0.32) * coat * (0.16 + 0.42 * r * r + edgeOn) * smoothstep(0.32, 0.5, r + 0.12) + uSkyColour * 0.004;
    } else {
      float mirror = 0.06 + 0.94 * edgeOn;
      light = lamps * mirror * 2.4 + around * (0.05 + 0.8 * edgeOn);
      alpha = clamp(max(light.r, max(light.g, light.b)) * 0.9 + 0.03, 0.0, 1.0);
    }
  }
  float dither = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 180.0;
  vec3 c = develop(light) + dither;
  colour = kind == 5 ? vec4(c, alpha) * uFade : vec4(max(c, 0.0), 1.0) * uFade;
}`;

export type Studio = {
  /** Toward the lamp the visitor moves. */
  key: V3;
  keyColour: V3;
  rimColour: V3;
  skyColour: V3;
};

export type Module = { draw(view: { matrix: M4; eye: V3; canvas: [number, number] }, model: M4, studio: Studio, fade?: number): void };

const NAMES = ["position", "normal", "kind"] as const;

export async function createModule(gl: GL): Promise<Module> {
  const paint = program(gl, VERTEX, FRAGMENT, NAMES);
  const { solid, dome } = build();
  const upload = ({ position, normal, kind, indices }: Solid) =>
    mesh(
      gl,
      NAMES,
      { position: { data: new Float32Array(position), size: 3 }, normal: { data: new Float32Array(normal), size: 3 }, kind: { data: new Float32Array(kind), size: 1 } },
      new Uint16Array(indices),
    );
  const [body, glass] = [upload(solid), upload(dome)];
  const marking = new Image();
  marking.src = "/imagery/skyanchor-marking.png";
  await marking.decode();
  const print = picture(gl, marking);
  await compiled(gl, paint);

  return {
    draw(view, model, { key, keyColour, rimColour, skyColour }, fade = 1) {
      gl.viewport(0, 0, ...view.canvas);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      paint.use();
      paint.set({ uModel: model, uView: view.matrix, uEye: view.eye, uKey: normalize(key), uKeyColour: keyColour, uRimColour: rimColour, uSkyColour: skyColour, uFade: fade });
      paint.texture("uMarking", 0, print);
      body.draw();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      glass.draw();
      gl.depthMask(true);
    },
  };
}

/** Keeps an angle within a limit the way a hand would feel it: free near the middle, stiffer toward the end. */
export const within = (angle: number, limit: number) => limit * Math.tanh(angle / limit);
