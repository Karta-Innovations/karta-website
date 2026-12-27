/** Geometry for the drawn illustrations: plain arithmetic, the same on the server and in the browser. */

export interface Place {
  x: number;
  y: number;
  /** Heading, in degrees clockwise from the right. */
  angle: number;
}

export interface Track {
  /** The line, as an SVG path. */
  d: string;
  /** The place a share of the way along it, 0 to 1. */
  at: (share: number) => Place;
}

type Point = readonly [x: number, y: number];

const STEPS = 48;
const round = (value: number) => Math.round(value * 10) / 10;

/** A smooth line through a few points (a Catmull-Rom spline, drawn as Bézier curves). */
export function track(points: readonly Point[]): Track {
  const curves = points.slice(0, -1).map((from, index) => {
    const to = points[index + 1];
    const before = points[index - 1] ?? from;
    const after = points[index + 2] ?? to;
    return [
      from,
      [from[0] + (to[0] - before[0]) / 6, from[1] + (to[1] - before[1]) / 6],
      [to[0] - (after[0] - from[0]) / 6, to[1] - (after[1] - from[1]) / 6],
      to,
    ] as const;
  });

  const samples: Point[] = [points[0]];
  for (const [a, b, c, e] of curves) {
    for (let step = 1; step <= STEPS; step++) {
      const t = step / STEPS;
      const [w0, w1, w2, w3] = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t ** 2 * (1 - t), t ** 3];
      samples.push([w0 * a[0] + w1 * b[0] + w2 * c[0] + w3 * e[0], w0 * a[1] + w1 * b[1] + w2 * c[1] + w3 * e[1]]);
    }
  }
  const along = [0];
  for (let index = 1; index < samples.length; index++) {
    const [from, to] = [samples[index - 1], samples[index]];
    along.push(along[index - 1] + Math.hypot(to[0] - from[0], to[1] - from[1]));
  }
  const length = along[along.length - 1];

  return {
    d: `M${points[0].map(round).join(" ")}${curves.map((curve) => `C${curve.slice(1).flat().map(round).join(" ")}`).join("")}`,
    at(share) {
      const distance = Math.min(1, Math.max(0, share)) * length;
      let index = 1;
      while (index < along.length - 1 && along[index] < distance) index++;
      const [from, to] = [samples[index - 1], samples[index]];
      const part = (distance - along[index - 1]) / (along[index] - along[index - 1] || 1);
      return {
        x: round(from[0] + (to[0] - from[0]) * part),
        y: round(from[1] + (to[1] - from[1]) * part),
        angle: round((Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI),
      };
    },
  };
}

/** How far `value` has got from `from` to `to`, 0 to 1, easing in and out. */
export function share(value: number, from: number, to: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}
