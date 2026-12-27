import { blades, disc, MATERIAL, panel, Surface, type Skin, type Station } from "./airframe";
import { mix, smooth, type V3 } from "./math";

/**
 * CERANA, Karta's hybrid VTOL: a blended wing and body with upright carbon
 * tips, a pusher propeller, and four lift rotors on two booms. Its proportions
 * are taken from the photograph of the aircraft, and the model is the one in
 * Karta's December 2026 deck. Nose toward -z, right wing toward +x, metres
 * throughout.
 */

export type Rotor = { at: V3; turn: 1 | -1 };

const HALF = 1.02;
const NOSE = -0.66;
const TAIL = 0.47;
const BOOM = 0.415;
/** The bend of the upright tips, how far they lean from flat, and how tall they stand. */
const TIP = { bend: 0.055, lean: 82 * (Math.PI / 180), tall: 0.25 };
/** The legs: where on the boom each pair starts, and where its feet are along the body. */
const LEGS = [
  [-0.17, -0.15],
  [0.36, 0.43],
] as const;
const [HIP, LEG] = [-0.04, 0.215];

/** Tip to tip. */
export const SPAN = 2 * (HALF + TIP.bend * Math.sin(TIP.lean) + TIP.tall * Math.cos(TIP.lean));
/** Half the size of the box that holds it, for its shadow. */
export const REACH = 1.2;
/** How far the feet it stands on are below its middle. */
export const FEET = LEG - HIP;

/** Where its feet stand, and the outermost points of its outline seen from above: the upright tips and the turning propellers. */
export const STANDS = [1, -1].flatMap((side) => LEGS.map(([, z]): [x: number, z: number] => [side * (BOOM + 0.04), z]));
export const OUTLINE = [1, -1].flatMap((side): [x: number, z: number, round: number][] => [
  [(side * SPAN) / 2, 0.25, 0],
  [(side * SPAN) / 2, 0.45, 0],
  [side * BOOM, -0.71, 0.21],
  [side * BOOM, 0.615, 0.21],
]);

/** The propeller behind that pushes, and the four that lift. `turn` is the way each spins: neighbours turn against each other. */
export const PUSHER: V3 = [0, 0.028, TAIL + 0.058];
export const LIFTERS: Rotor[] = [
  { at: [-BOOM, 0.008, -0.71], turn: 1 },
  { at: [BOOM, 0.008, -0.71], turn: -1 },
  { at: [-BOOM, 0.008, 0.615], turn: -1 },
  { at: [BOOM, 0.008, 0.615], turn: 1 },
];

/** Port red, starboard green and a white one on its back, as on every aircraft that flies in poor light. */
export const LAMPS: { at: V3; colour: V3; blink?: boolean }[] = [
  { at: [-HALF - 0.046, 0.056, 0.246], colour: [1, 0.1, 0.05] },
  { at: [HALF + 0.046, 0.056, 0.246], colour: [0.08, 0.95, 0.42] },
  { at: [0, 0.112, 0.2], colour: [1, 0.96, 0.9], blink: true },
];

/** Half width, height above and depth below the middle line of the body, along its length. */
const BODY: [z: number, w: number, up: number, down: number, mid: number][] = [
  [NOSE, 0, 0, 0, -0.028],
  [-0.645, 0.02, 0.017, 0.018, -0.027],
  [-0.61, 0.041, 0.036, 0.036, -0.025],
  [-0.55, 0.064, 0.057, 0.054, -0.021],
  [-0.46, 0.084, 0.076, 0.069, -0.015],
  [-0.36, 0.097, 0.089, 0.078, -0.01],
  [-0.24, 0.103, 0.096, 0.082, -0.005],
  [-0.1, 0.1, 0.097, 0.08, 0],
  [0.05, 0.088, 0.09, 0.07, 0.004],
  [0.18, 0.072, 0.077, 0.055, 0.009],
  [0.3, 0.056, 0.06, 0.04, 0.016],
  [0.39, 0.044, 0.046, 0.032, 0.022],
  [0.44, 0.038, 0.038, 0.03, 0.026],
  [TAIL, 0.034, 0.034, 0.03, 0.028],
];

/** Which pair of measured stations a place lies between. */
const span = (rows: number[][], at: number) => {
  const next = rows.findIndex((row) => row[0] > at);
  return next < 0 ? rows.length - 2 : Math.max(0, next - 1);
};

/** Smooth between the measured stations: a cubic that never overshoots much. */
function bodyAt(z: number) {
  const n = span(BODY, z);
  const at = (k: number) => BODY[Math.min(BODY.length - 1, Math.max(0, k))];
  const [a, b, c, d] = [at(n - 1), at(n), at(n + 1), at(n + 2)];
  const t = Math.min(1, Math.max(0, (z - b[0]) / (c[0] - b[0] || 1)));
  const value = (k: number) => {
    const m0 = ((c[k] - a[k]) / (c[0] - a[0] || 1)) * (c[0] - b[0]);
    const m1 = ((d[k] - b[k]) / (d[0] - b[0] || 1)) * (c[0] - b[0]);
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m1;
  };
  return { w: Math.max(0, value(1)), up: Math.max(0, value(2)), down: Math.max(0, value(3)), mid: value(4) };
}

/** The wing in plan and in section, by the distance out from the middle. */
const WING: [x: number, lead: number, chord: number, rise: number, thick: number][] = [
  [0, -0.31, 0.72, 0.006, 0.125],
  [0.1, -0.262, 0.655, 0.006, 0.125],
  [0.2, -0.186, 0.545, 0.007, 0.124],
  [0.3, -0.112, 0.438, 0.009, 0.122],
  [0.4, -0.046, 0.352, 0.012, 0.12],
  [0.5, 0.012, 0.288, 0.016, 0.118],
  [0.62, 0.066, 0.25, 0.021, 0.114],
  [0.8, 0.142, 0.222, 0.029, 0.108],
  [0.95, 0.205, 0.202, 0.036, 0.104],
  [HALF, 0.236, 0.19, 0.0395, 0.1],
];

function wingAt(x: number) {
  const n = span(WING, x);
  const at = (k: number) => WING[Math.min(WING.length - 1, Math.max(0, k))];
  const [a, b, c, d] = [at(n - 1), at(n), at(n + 1), at(n + 2)];
  const t = Math.min(1, Math.max(0, (x - b[0]) / (c[0] - b[0])));
  const value = (k: number) => {
    const m0 = ((c[k] - a[k]) / (c[0] - a[0] || 1)) * (c[0] - b[0]);
    const m1 = ((d[k] - b[k]) / (d[0] - b[0] || 1)) * (c[0] - b[0]);
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m1;
  };
  return { lead: value(1), chord: value(2), rise: value(3), thick: value(4) };
}

const half = (x: number, thickness: number) =>
  5 * thickness * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1036 * x ** 4);
const camber = (x: number) => (x < 0.4 ? (0.018 / 0.16) * (0.8 * x - x * x) : (0.018 / 0.36) * (0.2 + 0.8 * x - x * x));
/** The nearer of two shapes, with a fillet of size `k` where they meet. */
const join = (a: number, b: number, k: number) => {
  if (k < 1e-5) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
/** About how far a point is outside an ellipse, or inside it if negative. */
const oval = (x: number, y: number, w: number, h: number) => {
  const near = Math.hypot(x / w, y / h);
  const steep = Math.hypot(x / (w * w), y / (h * h));
  return steep < 1e-9 ? -Math.min(w, h) : (near * (near - 1)) / steep;
};

/** How high the skin is above a place on the plan, and how low below it: the slice there is the body's oval and the wing's slab, melted together. */
function heights(x: number, z: number): [number, number] {
  const wing = wingAt(x);
  const c = (z - wing.lead) / wing.chord;
  const inWing = c >= 0 && c <= 1;
  const body = bodyAt(z);
  const hasBody = body.w > 1e-5 && z >= NOSE && z <= TAIL;
  const middle = inWing ? wing.rise + camber(c) * wing.chord : body.mid;
  const thick = inWing ? half(c, wing.thick) * wing.chord : 0;
  const k = inWing ? 0.1 * smooth(0, 0.22, c) * smooth(1, 0.72, c) : 0;
  const field = (y: number) => {
    const slab = inWing ? Math.abs(y - middle) - thick : 9;
    const hull = hasBody ? oval(x, y - body.mid, body.w, y > body.mid ? body.up : body.down) : 9;
    return join(slab, hull, k);
  };
  const base = inWing ? middle : body.mid;
  const search = (way: 1 | -1) => {
    // From inside the shape, go out until the air begins.
    let [inside, outside] = [base, base + way * 0.16];
    if (field(inside) > 0) return base;
    for (let n = 0; n < 16; n++) {
      const m = (inside + outside) / 2;
      if (field(m) < 0) inside = m;
      else outside = m;
    }
    return inside;
  };
  return [search(1), search(-1)];
}

/** The edge of the plan at a distance out: where the skin begins and ends along z. */
function edges(x: number): [number, number] {
  const wing = wingAt(x);
  let [from, to] = [wing.lead, wing.lead + wing.chord];
  const widest = BODY.reduce((most, row) => Math.max(most, row[1]), 0);
  if (x < widest) {
    // Search forward and back from the widest place for where the body is just this wide.
    const search = (a: number, b: number) => {
      for (let n = 0; n < 24; n++) {
        const m = (a + b) / 2;
        if (bodyAt(m).w > x) a = m;
        else b = m;
      }
      return (a + b) / 2;
    };
    from = Math.min(from, search(-0.24, NOSE));
    to = Math.max(to, x < BODY[BODY.length - 1][1] ? TAIL : search(-0.24, TAIL));
  }
  return [from, to];
}

/** The surfaces at the back of each wing, which roll it and pitch it: between two places on the span, hinged along `z = at + slope * |x|`. */
export const ELEVON = { from: 0.47, to: 0.93, at: 0.128, slope: 0.2 };

export type Part = "body" | "pushBlades" | "liftBlades" | "pushDisc" | "liftDisc";

export function buildCerana(fine = 1): Record<Part, Skin> {
  const body = new Surface();
  const stations: number[] = [];
  const lay = (from: number, to: number, step: number) => {
    const count = Math.max(1, Math.round(((to - from) / step) * fine));
    for (let n = 0; n < count; n++) stations.push(mix(from, to, n / count));
  };
  lay(0, 0.105, 0.0062);
  lay(0.105, 0.2, 0.0095);
  lay(0.2, ELEVON.from, 0.0225);
  // Two stations a hair apart make the ends of the elevons, so the surface can move between them.
  stations.push(ELEVON.from, ELEVON.from + 0.0025);
  lay(ELEVON.from + 0.03, ELEVON.to - 0.0025, 0.03);
  stations.push(ELEVON.to - 0.0025, ELEVON.to);
  lay(ELEVON.to + 0.03, HALF, 0.03);
  stations.push(HALF);

  const along = Math.round(46 * fine);
  /** The skin above and below, worked out for the right half. The left one is its mirror image. */
  const faces = ([0, 1] as const).map((face) =>
    stations.map((x) => {
      const [from, to] = edges(x);
      return Array.from({ length: along + 1 }, (_, n) => {
        const t = n / along;
        // Close together at the front, where it is round, and a little at the back.
        const s = 0.5 * (1 - Math.cos(Math.PI * t)) * 0.72 + 0.28 * t * t * (3 - 2 * t);
        const z = mix(from, to, s);
        const y = n === 0 ? (heights(x, from + 1e-5)[0] + heights(x, from + 1e-5)[1]) / 2 : heights(x, Math.min(z, to - 1e-6))[face];
        return [x, y, z] as V3;
      });
    }),
  );
  for (const side of [1, -1] as const) {
    for (const face of [0, 1] as const) {
      const rows = faces[face].map((line) => line.map(([x, y, z]): V3 => [side * x, y, z]));
      body.skin(rows, MATERIAL.skin, {
        outward: (side * (face === 0 ? 1 : -1)) as 1 | -1,
        paint: (r, c) => [side * stations[r], rows[r][c][2], face === 0 ? 1 : -1],
      });
    }
    // The back of the body, closed off behind the motor.
    const last = stations.filter((x) => x < BODY[BODY.length - 1][1]);
    if (last.length > 1)
      body.skin([last.map((x): V3 => [side * x, heights(x, TAIL - 1e-6)[0], TAIL]), last.map((x): V3 => [side * x, heights(x, TAIL - 1e-6)[1], TAIL])], MATERIAL.metal, { outward: side as 1 | -1 });

    // The upright tip: the wing turns up through a tight bend and stands, swept back, in bare carbon.
    const tip = wingAt(HALF);
    const { bend, lean, tall } = TIP;
    const turn = Array.from({ length: 9 }, (_, n) => n / 8);
    const rise = [0.1, 0.2, 0.32, 0.44, 0.56, 0.67, 0.77, 0.85, 0.91, 0.955, 0.985, 1];
    const line: { s: Station; x: number; y: number; angle: number }[] = [];
    for (const t of turn) {
      const a = lean * t;
      line.push({
        s: { at: t * 0.1, lead: tip.lead + 0.012 * t, chord: tip.chord * (1 + 0.02 * t), rise: 0, thickness: mix(0.1, 0.085, t), camber: 0.012 * (1 - t) },
        x: HALF + bend * Math.sin(a),
        y: tip.rise + bend * (1 - Math.cos(a)),
        angle: a,
      });
    }
    const foot = line[line.length - 1];
    for (const t of rise) {
      const run = tall * t;
      // The front edge curves back and over the top. The back edge stands straight.
      const full = tip.chord * 1.02;
      const chord = full * (1 - 0.34 * t ** 1.7) * Math.sqrt(Math.max(0.02, 1 - Math.max(0, (t - 0.55) / 0.46) ** 2.6));
      line.push({
        s: { at: 0.1 + t, lead: tip.lead + 0.012 + (full - chord) + 0.016 * t, chord, rise: 0, thickness: mix(0.085, 0.06, t) },
        x: foot.x + Math.cos(lean) * run,
        y: foot.y + Math.sin(lean) * run,
        angle: lean,
      });
    }
    const place = (s: Station) => {
      const { x, y, angle } = line.find((one) => one.s === s)!;
      return (z: number, up: number): V3 => [side * (x - Math.sin(angle) * up), y + Math.cos(angle) * up, z];
    };
    panel(body, { stations: line.map((one) => one.s), from: 0, to: 1, material: MATERIAL.carbon, place, outward: side });

    // Boom, its fairings, motors and legs.
    const x = side * BOOM;
    const y = -0.028;
    body.lathe([x, y, -0.735], [0, 0, 1], [[0, 0], [0.002, 0.0125], [1.375, 0.0125], [1.377, 0]], MATERIAL.tube, 18);
    body.pod([x, y + 0.004, 0.1], [0.04, 0.04, 0.33], MATERIAL.skin);
    for (const z of [-0.71, 0.615]) {
      body.pod([x, y + 0.004, z], [0.042, 0.034, 0.075], MATERIAL.tube);
      body.lathe([x, y + 0.02, z], [0, 1, 0], [[0, 0.0235], [0.004, 0.0255], [0.021, 0.0255], [0.026, 0.0215], [0.026, 0.0075], [0.035, 0.0065], [0.035, 0]], MATERIAL.metal, 26);
    }
    for (const [z, to] of LEGS) {
      body.pod([x, y - 0.012, z], [0.03, 0.03, 0.045], MATERIAL.tube);
      const down: V3 = [side * 0.04, -LEG, to - z];
      const run = Math.hypot(...down);
      body.lathe([x, HIP, z], down, [[0, 0.0062], [run, 0.005], [run, 0]], MATERIAL.tube, 10);
    }
  }

  // The motor behind the body, with its red ring, and a small aerial on the spine.
  body.lathe([0, 0.028, TAIL - 0.004], [0, 0, 1], [[0, 0.034], [0.006, 0.034], [0.006, 0.0285], [0.012, 0.0285]], MATERIAL.accent, 28);
  body.lathe([0, 0.028, TAIL + 0.008], [0, 0, 1], [[0, 0.0285], [0.034, 0.0285], [0.039, 0.022], [0.039, 0]], MATERIAL.metal, 28);
  body.lathe([0, 0.028, TAIL + 0.072], [0, 0, 1], [[0, 0.0165], [0.012, 0.0145], [0.026, 0.0075], [0.031, 0]], MATERIAL.metal, 20);
  body.lathe([0, 0.083, 0.13], [0, 1, 0.35], [[0, 0.0045], [0.01, 0.0034], [0.09, 0.0022], [0.09, 0]], MATERIAL.tube, 8);

  const push = blades(0.215, 0.036, (r, across, up): V3 => [r, across, up]);
  push.lathe([0, 0, -0.012], [0, 0, 1], [[0, 0.0165], [0.026, 0.0165], [0.026, 0]], MATERIAL.metal, 18);
  const lift = blades(0.21, 0.036, (r, across, up): V3 => [across, up, r]);
  lift.lathe([0, -0.007, 0], [0, 1, 0], [[0, 0.014], [0.014, 0.014], [0.018, 0.008], [0.021, 0]], MATERIAL.metal, 16);

  return {
    body: body.done(),
    pushBlades: push.done(),
    liftBlades: lift.done(),
    pushDisc: disc(0.215, (x, y): V3 => [x, y, 0.004]).done(),
    liftDisc: disc(0.21, (x, y): V3 => [x, 0.003, y]).done(),
  };
}
