import { cross, length, mix, normalize, scale, smooth, sub, TAU, type V3 } from "./math";

/** The tools an aircraft is built with: skins laid over points, things turned on a lathe, wing sections, propellers. */

/** What a surface is made of. The shader paints each one. */
export const MATERIAL = { skin: 0, carbon: 1, tube: 2, metal: 3, accent: 4, blade: 5 } as const;

export type Skin = { position: Float32Array; normal: Float32Array; paint: Float32Array; indices: Uint16Array };

type Paint = (row: number, column: number) => [u: number, v: number, side: number];

export class Surface {
  private position: number[] = [];
  private normal: number[] = [];
  private paint: number[] = [];
  private indices: number[] = [];

  /** Lays a smooth skin over a grid of points. `closed` joins the last column to the first. */
  skin(rows: V3[][], material: number, { closed = false, outward = 1, paint = (() => [0, 0, 0]) as Paint } = {}) {
    const start = this.position.length / 3;
    const across = rows[0].length;
    const at = (row: number, column: number) => {
      const line = rows[Math.min(rows.length - 1, Math.max(0, row))];
      return line[closed ? (column + across) % across : Math.min(across - 1, Math.max(0, column))];
    };
    const columns = closed ? across + 1 : across;
    for (let row = 0; row < rows.length; row++) {
      for (let column = 0; column < columns; column++) {
        const p = at(row, column);
        let n = cross(sub(at(row, column + 1), at(row, column - 1)), sub(at(row + 1, column), at(row - 1, column)));
        // Where a row closes to a point there is no way across it: lean on the row beside it.
        if (length(n) < 1e-10) {
          const beside = row === 0 ? 1 : row - 1;
          n = cross(sub(at(beside, column + 1), at(beside, column - 1)), sub(at(beside + 1, column), at(beside - 1, column)));
        }
        this.position.push(...p);
        this.normal.push(...scale(normalize(n), outward));
        this.paint.push(material, ...paint(row, column));
      }
    }
    for (let row = 0; row < rows.length - 1; row++)
      for (let column = 0; column < columns - 1; column++) {
        const a = start + row * columns + column;
        this.indices.push(a, a + 1, a + columns, a + 1, a + columns + 1, a + columns);
      }
    return this;
  }

  /** Something turned on a lathe about an axis: `profile` is distance along it, then radius. */
  lathe(from: V3, axis: V3, profile: [along: number, radius: number][], material: number, sides = 14, paint: [number, number, number] = [0, 0, 0]) {
    const w = normalize(axis);
    const u = normalize(cross(Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], w));
    const v = cross(w, u);
    const ring = ([along, radius]: [number, number]) =>
      Array.from({ length: sides }, (_, n): V3 => {
        const a = (n / sides) * TAU;
        const [c, s] = [Math.cos(a) * radius, Math.sin(a) * radius];
        return [0, 1, 2].map((k) => from[k] + w[k] * along + u[k] * c + v[k] * s) as V3;
      });
    // Every straight run gets its own rows, so corners stay corners.
    for (let n = 0; n < profile.length - 1; n++)
      this.skin([ring(profile[n]), ring(profile[n + 1])], material, { closed: true, paint: () => paint });
    return this;
  }

  /** A box with softened corners, lying along z. */
  pod([x, y, z]: V3, [w, h, l]: V3, material: number) {
    const sides = 20;
    const rows = [-1, -0.94, -0.8, 0, 0.8, 0.94, 1].map((t) => {
      const swell = t === -1 || t === 1 ? 0.001 : Math.abs(t) > 0.9 ? 0.86 : 1;
      return Array.from({ length: sides }, (_, n): V3 => {
        const a = (n / sides) * TAU;
        const round = (c: number) => Math.sign(c) * Math.abs(c) ** 0.45;
        return [x + (round(Math.cos(a)) * w * swell) / 2, y + (round(Math.sin(a)) * h * swell) / 2, z + (t * l) / 2];
      });
    });
    return this.skin(rows, material, { closed: true });
  }

  done(): Skin {
    return {
      position: new Float32Array(this.position),
      normal: new Float32Array(this.normal),
      paint: new Float32Array(this.paint),
      indices: new Uint16Array(this.indices),
    };
  }
}

/** Height of a wing section above and below its chord line, at `x` along the chord: the NACA four-digit shape. */
function section(x: number, thickness: number, camber: number) {
  const half = 5 * thickness * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const at = 0.4;
  const line = x < at ? (camber / at ** 2) * (2 * at * x - x * x) : (camber / (1 - at) ** 2) * (1 - 2 * at + 2 * at * x - x * x);
  return [line + half, line - half];
}

export type Station = { at: number; lead: number; chord: number; rise: number; thickness: number; camber?: number; twist?: number };

/** The ring of points round a wing at one station, over the part of the chord from `a` to `b`. */
function ring(s: Station, a: number, b: number, place: (along: number, up: number) => V3, points = 21): V3[] {
  const steps = Array.from({ length: points }, (_, n) => mix(a, b, a > 0 ? n / (points - 1) : 1 - Math.cos(((n / (points - 1)) * Math.PI) / 2)));
  const put = (x: number, side: 0 | 1) => {
    const y = section(x, s.thickness, s.camber ?? 0)[side] * s.chord;
    const pivot = (x - 0.25) * s.chord;
    const twist = s.twist ?? 0;
    return place(s.lead + 0.25 * s.chord + pivot * Math.cos(twist) + y * Math.sin(twist), s.rise + y * Math.cos(twist) - pivot * Math.sin(twist));
  };
  const top = steps.map((x) => put(x, 0)).reverse();
  const under = steps.map((x) => put(x, 1));
  // The front of a separate surface is rounded, so it can turn in its gap.
  const nose = a > 0 ? [put(a - 0.02, 0).map((v, k) => (v + put(a - 0.02, 1)[k]) / 2) as V3] : [];
  return [...top, ...nose, ...(a > 0 ? under : under.slice(1))];
}

/** How far along the chord, the same all the way out or changing with the place on the span. */
type Cut = number | ((at: Station) => number);
const cutAt = (where: Cut, s: Station) => (typeof where === "number" ? where : where(s));

export type Panel = {
  stations: Station[];
  from: Cut;
  to: Cut;
  material: number;
  place: (s: Station) => (along: number, up: number) => V3;
  outward: 1 | -1;
};

/** One panel of a wing or a tail: its skin, and flat ends where it is cut. */
export function panel(surface: Surface, { stations, from, to, material, place, outward }: Panel) {
  const rows = stations.map((s) => ring(s, cutAt(from, s), cutAt(to, s), place(s)));
  const count = rows[0].length;
  const chordAt = (row: number, column: number) => {
    const [a, b] = [cutAt(from, stations[row]), cutAt(to, stations[row])];
    const half = (count - 1) / 2;
    const t = Math.abs(column - half) / half;
    return a > 0 ? mix(a, b, t) : b * (1 - Math.cos((t * Math.PI) / 2));
  };
  const paint: Paint = (row, column) => [stations[row].at, chordAt(row, column), column < count / 2 ? 1 : -1];
  surface.skin(rows, material, { outward, paint });
  const closeWith = (line: V3[], flip: 1 | -1, row: number) => {
    const half = Math.floor(count / 2);
    const upper = line.slice(0, half + 1);
    const lower = line.slice(count - half - 1).reverse();
    const [u, v] = [stations[row].at, chordAt(row, half)];
    // The very tip is part of the wing; every other end faces into a gap.
    const side = stations[row].at > 0.28 && row > 0 && stations[row].chord < 0.08 ? 1 : 0;
    surface.skin([upper, lower], material, { outward: (outward * flip) as 1 | -1, paint: () => [u, v, side] });
  };
  closeWith(rows[0], -1, 0);
  closeWith(rows[rows.length - 1], 1, rows.length - 1);
  // The cut face behind the main panel, in front of an aileron.
  if (cutAt(to, stations[0]) < 1) {
    const back = [rows.map((line) => line[0]), rows.map((line) => line[count - 1])];
    surface.skin(back, material, { outward: -outward as 1 | -1, paint: (_, column) => [stations[column].at, cutAt(to, stations[column]), 0] });
  }
}

/** A propeller blade and its twin: twisted, widest at a third of the way out. */
export function blades(radius: number, chord: number, along: (r: number, across: number, up: number) => V3) {
  const surface = new Surface();
  for (const side of [1, -1]) {
    const rows = [0.06, 0.12, 0.2, 0.32, 0.46, 0.6, 0.74, 0.87, 0.96, 1].map((t) => {
      const width = chord * (0.32 + 0.9 * smooth(0.04, 0.3, t)) * (1 - 0.62 * smooth(0.35, 1.02, t)) * (t === 1 ? 0.3 : 1);
      const twist = mix(0.62, 0.16, smooth(0, 1, t));
      const thick = chord * mix(0.2, 0.05, t);
      return Array.from({ length: 10 }, (_, n): V3 => {
        const a = (n / 10) * TAU;
        const x = Math.cos(a) * width * 0.5;
        const y = Math.sin(a) * thick * 0.5;
        const [c, s] = [Math.cos(twist), Math.sin(twist)];
        return along(side * t * radius, side * (x * c - y * s), x * s + y * c);
      });
    });
    surface.skin(rows, MATERIAL.blade, { closed: true, outward: side as 1 | -1, paint: (row) => [row / 9, 0, 0] });
  }
  return surface;
}

/** The disc a turning propeller seems to be. `paint` carries the angle and the distance out. */
export function disc(radius: number, along: (x: number, y: number) => V3) {
  const surface = new Surface();
  const rows = [0.08, 0.4, 0.75, 1.02].map((t) =>
    Array.from({ length: 48 }, (_, n): V3 => along(Math.cos((n / 48) * TAU) * t * radius, Math.sin((n / 48) * TAU) * t * radius)),
  );
  return surface.skin(rows, MATERIAL.blade, { closed: true, paint: (row, column) => [column / 48, [0.08, 0.4, 0.75, 1.02][row], 1] });
}
