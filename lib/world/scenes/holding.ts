import { LIGHTS } from "../air";
import { frame, type Framed } from "../camera";
import { airborne, CRUISE, fly, roughAir, steer, type Flight } from "../flight";
import { add, clamp, follow, RAD, scale, smooth, TAU, type V3 } from "../math";
import type { MakeScene } from "../run";
import { borrow } from "../stage";
import type { Stroke } from "../strokes";

/**
 * The page that is not there. Over a map with nothing on it, the aircraft flies
 * a holding pattern, as it would while waiting to be told where to go. It
 * brings the pattern to wherever the visitor points.
 */

/** The ring it flies, and its height over the map, in metres. */
const RADIUS = 44;
const HEIGHT = 15;
/** How steeply the map is looked down on. */
const DOWN = 63 * RAD;
const FOV = 20 * RAD;
/** The bank that keeps it on the ring at cruising speed. */
const CIRCLING = Math.atan((CRUISE * CRUISE) / (RADIUS * 9.81));
/** Seconds of light left behind it. */
const TRAIL = 7;
const PAPER: V3 = [0.949, 0.957, 0.953];
const ORANGE: V3 = [1, 0.31, 0.122];

/** Clockwise round a point: straight at it from far off, then along the ring. */
function circle(flight: Flight, [x, z]: [number, number]) {
  const [dx, dz] = [flight.position[0] - x, flight.position[2] - z];
  const off = (Math.hypot(dx, dz) - RADIUS) / RADIUS;
  const course = Math.atan2(dx, -dz) + Math.PI / 2 + Math.atan(off * 1.9);
  return clamp(steer(flight, course, 30, 46 * RAD) + CIRCLING * smooth(0.9, 0.1, Math.abs(off)), -46 * RAD, 46 * RAD);
}

const makeHolding: MakeScene = async (root, light) => {
  const host = root.querySelector<HTMLElement>("[data-layer='behind']");
  const words = root.querySelector<HTMLElement>("h1");
  if (!host || !words) return null;
  const stage = borrow("clear");
  if (!stage) return null;
  const [aircraft, strokes] = await Promise.all([stage.aircraft(light ? 1024 : 2048), stage.strokes()]);
  const { gl } = stage;

  let size: [number, number] = [1, 1];
  let ratio = 1;
  let seen: Framed;
  /** Pixels of the page to a metre of the map. */
  let metre = 4;
  /** The middle of the empty part of the page, and where the visitor would like it, on the map. */
  let home: [number, number] = [0, 0];
  let wanted: [number, number] | null = null;
  let middle: [number, number] | null = null;
  let seconds = 0;
  const air = roughAir(5);
  let flight: Flight | null = null;
  let trail: { at: V3; when: number }[] = [];

  /** The place on the map under a point of the page. */
  const under = (x: number, y: number): [number, number] => {
    const way = add(seen.ahead, add(scale(seen.right, (x / host.clientWidth) * 2 - 1), scale(seen.up, 1 - (y / host.clientHeight) * 2)));
    const far = -seen.eye[1] / way[1];
    return [seen.eye[0] + way[0] * far, seen.eye[2] + way[2] * far];
  };

  const listen = new AbortController();
  const point = ({ clientX, clientY, target }: PointerEvent) => {
    const box = host.getBoundingClientRect();
    // Not over the words, or anything that can be pressed.
    const taken = words.getBoundingClientRect();
    const over = clientX < taken.right && clientY > taken.top - 40;
    wanted = over || (target as Element).closest("a, button") ? null : under(clientX - box.left, clientY - box.top);
  };
  root.addEventListener("pointermove", (event) => event.pointerType !== "touch" && point(event), { signal: listen.signal, passive: true });
  root.addEventListener("pointerdown", point, { signal: listen.signal, passive: true });
  root.addEventListener("pointerleave", (event) => event.pointerType !== "touch" && (wanted = null), { signal: listen.signal });

  return {
    resize(finer) {
      ratio = finer;
      size = stage.fit(host, ratio);
      const [width, height] = [host.clientWidth, host.clientHeight];
      const text = words.getBoundingClientRect();
      const top = text.top - host.getBoundingClientRect().top;
      const beside = width - text.right;
      // Beside the words where there is room for it, above them otherwise.
      const [x, y, room] =
        beside > 260 ? [text.right + beside * 0.5, height * 0.5, Math.min(beside * 0.52, height * 0.44)] : [width * 0.52, top * 0.54, Math.min(width * 0.46, top * 0.42)];
      metre = room / (2 * RADIUS);
      const away = height / metre / (2 * Math.tan(FOV / 2));
      seen = frame({ eye: [0, away * Math.sin(DOWN), away * Math.cos(DOWN)], target: [0, 0, 0], fov: FOV }, size);
      home = under(x, y);
    },

    frame(dt, still) {
      seconds += dt;
      const goal = wanted ?? home;
      middle = middle ? [follow(middle[0], goal[0], still ? 1e3 : 2.6, still ? 1 : dt), follow(middle[1], goal[1], still ? 1e3 : 2.6, still ? 1 : dt)] : home;
      if (!flight) {
        // It has been here a while already.
        flight = airborne([home[0], HEIGHT, home[1] - RADIUS], Math.PI / 2);
        flight.bank = CIRCLING;
        for (let k = 0; k < TRAIL * 30; k++) {
          fly(flight, { bank: circle(flight, home), climb: 0, speed: CRUISE }, air, 1 / 30, 0.5);
          if (k % 4 === 0) trail.push({ at: [...flight.position], when: k / 30 - TRAIL });
        }
      }
      if (dt) fly(flight, { bank: circle(flight, middle), climb: clamp((HEIGHT - flight.position[1]) * 0.05, -0.1, 0.1), speed: CRUISE }, air, dt, 0.6);
      if (!trail.length || seconds - trail[trail.length - 1].when > 0.13) trail.push({ at: [...flight.position], when: seconds });
      trail = trail.filter(({ when }) => seconds - when < TRAIL);

      const [mx, mz] = middle;
      const ring: V3[] = Array.from({ length: 73 }, (_, n) => {
        const a = (n / 72) * TAU;
        return [mx + Math.sin(a) * RADIUS, 0, mz - Math.cos(a) * RADIUS];
      });
      const mark = 9 / metre;
      const square: V3[] = [
        [mx - mark, 0, mz - mark],
        [mx + mark, 0, mz - mark],
        [mx + mark, 0, mz + mark],
        [mx - mark, 0, mz + mark],
        [mx - mark, 0, mz - mark],
      ];
      const points = [...trail.map(({ at }) => at), flight.position];
      const age = [...trail.map(({ when }) => (seconds - when) / TRAIL), 0];
      const lines: Stroke[] = [
        { points: ring, width: 1.2, colour: PAPER, alpha: 0.34, dash: [3, 2.6] },
        { points: square, width: 2, colour: ORANGE, alpha: 1 },
      ];

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      strokes.draw(seen, ratio, lines);
      const larger = (light ? 112 : 176) / (metre * 2.1);
      const [x, y, z] = flight.position;
      gl.clear(gl.DEPTH_BUFFER_BIT);
      aircraft.draw(seen, LIGHTS.slate, { flight: { ...flight, position: [x + 34 / metre, 0, z + 30 / metre] }, size: larger, tint: [0, 0, 0], fade: 0.3, lamps: 0 }, seconds);
      strokes.draw(seen, ratio, [{ points, width: 2.2, colour: PAPER, alpha: age.map((a) => 0.85 * (1 - a) ** 1.6) }]);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      aircraft.draw(seen, LIGHTS.slate, { flight: { ...flight, position: [x, y, z] }, size: larger, lamps: 1.4, glow: 3 }, seconds);
    },

    end() {
      listen.abort();
      stage.giveBack();
    },
  };
};

export default makeHolding;
