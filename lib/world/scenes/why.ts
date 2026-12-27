import { LIGHTS, shown } from "../air";
import { frame } from "../camera";
import { holdAt, lookAtFlight, offer, withdraw } from "../escort";
import { airborne, CRUISE, fly, keepStation, roughAir } from "../flight";
import { journey } from "../journey";
import { FULL_LAND, LIGHT_LAND } from "../land";
import { clamp, follow, mix, project, RAD, smooth, TAU, type V3 } from "../math";
import type { MakeScene } from "../run";
import { borrow } from "../stage";
import type { Stroke } from "../strokes";

/**
 * What jamming and spoofing do to an aircraft that flies on GPS, with the
 * aircraft really flying. Its autopilot steers by the position it is given:
 * with none it holds its heading and the wind carries it off; with a false one
 * it puts the false position on the route, and itself somewhere else.
 *
 * It is an illustration. No numbers come from a log, and nothing here says how
 * SkyAnchor knows where it is: with it, the aircraft simply does.
 *
 * What is going on is read from the root: `data-signal` (clear, jammed or
 * spoofed), `data-aid` (gps or skyanchor) and `data-offset`, the metres by
 * which the false position is to the right of the true one.
 */

const START: V3 = [2150, 190, 4080];
const COURSE = 38 * RAD;
/** The slate of the page, as light: what the picture makes of it is that slate again. */
const PAGE = shown(0x1d262f, LIGHTS.slate.exposure);
const PAPER: V3 = [0.949, 0.957, 0.953];
const ORANGE: V3 = [1, 0.31, 0.122];

/** Toward four satellites: right, up and ahead. */
const SOURCES: V3[] = [
  [-1.5, 1.5, 1.1],
  [-0.42, 1.7, 1.7],
  [0.62, 1.7, 1.5],
  [1.9, 1.45, 0.8],
];

const makeWhy: MakeScene = async (root, light) => {
  const behind = root.querySelector<HTMLElement>("[data-layer='behind']");
  if (!behind) return null;
  const stage = borrow("solid");
  if (!stage) return null;
  const [land, aircraft, strokes] = await Promise.all([stage.land(light ? LIGHT_LAND : FULL_LAND), stage.aircraft(light ? 1024 : 2048), stage.strokes()]);
  const { gl } = stage;
  const name = (which: string) => root.querySelector<HTMLElement>(`[data-mark='${which}']`);
  const marks = { true_: name("true"), false_: name("false") };
  const grip = root.querySelector<HTMLElement>("[data-grip]");

  let size: [number, number] = [1, 1];
  let ratio = 1;
  let seconds = 0;
  const way = journey(land, START, COURSE, 190, 130);
  const flight = airborne(way.beside([0, 0, 0]), COURSE);
  const ghost = airborne(way.beside([0, 0, 0]), COURSE);
  const air = roughAir(11);
  /** How strong the true signals are, how strong the forged ones, and how far they disagree. */
  let signal = 1;
  let forged = 0;
  let offset = 0;
  let sway = 0;
  let settled = false;
  /** What the visitor had set when it was last drawn. */
  let shown = "";
  /** Where each has been, as metres to the right and how far back along the route. */
  let flown: { right: number; up: number; at: number }[] = [];
  let believed: { right: number; up: number; at: number }[] = [];
  let travelled = 0;

  /** A wide screen has room for the words beside the aircraft, an upright one above it. */
  let wide = 1;
  const view = () => {
    const aspect = size[0] / size[1];
    const away = 1.22 + 0.42 * (1 - wide);
    return frame(
      {
        eye: way.beside([1.5 * away + sway, 5.3 * away, -9.4 * away]),
        target: way.beside([sway * (1 - 0.4 * wide), 0, 0]),
        fov: 36 * RAD,
        shift: [-0.34 * aspect * wide, 0.06],
      },
      size,
    );
  };

  /** Metres to the right of the route under a point on the screen, at the aircraft's own distance. */
  const across = (clientX: number) => {
    const box = behind.getBoundingClientRect();
    const seen = view();
    const [here, there] = [0, 1].map((right) => project(seen.matrix, way.beside([right, 0, 0])).x);
    return (((clientX - box.left) / box.width) * 2 - 1 - here) / (there - here);
  };
  const listen = new AbortController();
  let held = false;
  grip?.addEventListener(
    "pointerdown",
    (event) => {
      held = true;
      grip.setPointerCapture(event.pointerId);
    },
    { signal: listen.signal },
  );
  grip?.addEventListener(
    "pointermove",
    (event) => {
      if (!held) return;
      const wanted = clamp(across(event.clientX) - way.from(flight.position)[0], -4, 4);
      root.dispatchEvent(new CustomEvent("offset", { detail: wanted }));
    },
    { signal: listen.signal },
  );
  for (const over of ["pointerup", "pointercancel"]) grip?.addEventListener(over, () => (held = false), { signal: listen.signal });

  const ring = (centre: V3, radius: number): V3[] =>
    Array.from({ length: 49 }, (_, n) => {
      const a = (n / 48) * TAU;
      return [centre[0] + Math.cos(a) * radius, centre[1], centre[2] + Math.sin(a) * radius];
    });
  /** Puts something where a point is seen. A name goes to the right (1) or the left (-1) of it, and stays on the screen. */
  const place = (mark: HTMLElement | null, at: V3, seen: ReturnType<typeof view>, shown: number, side: -1 | 0 | 1 = 0) => {
    if (!mark) return;
    const { x, y } = project(seen.matrix, at);
    let [left, top] = [((x + 1) / 2) * behind.clientWidth, ((1 - y) / 2) * behind.clientHeight];
    if (side) {
      const wide = mark.offsetWidth;
      left = clamp(side > 0 ? left + 14 : left - 14 - wide, 14, behind.clientWidth - wide - 14);
      top += 6;
      mark.style.textAlign = side > 0 ? "left" : "right";
    }
    mark.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
    mark.style.opacity = shown.toFixed(2);
  };

  const helped = () => root.dataset.aid === "skyanchor";
  /** Everything that happens in `dt` seconds. `inPlace` leaves the land where it is under them. */
  const advance = (dt: number, inPlace: boolean) => {
    if (!inPlace) seconds += dt;
    const kind = root.dataset.signal ?? "clear";
    const wantedOffset = Number(root.dataset.offset ?? 0);
    if (!inPlace) way.go(dt, flight, ghost);
    travelled += CRUISE * dt;

    signal = follow(signal, kind === "clear" ? 1 : 0, 1.7, dt);
    forged = follow(forged, kind === "spoofed" ? 1 : 0, kind === "spoofed" ? 1.6 : 3, dt);
    // Forged signals begin where the true ones are, so nothing looks wrong at first.
    offset = kind === "spoofed" ? follow(offset, wantedOffset, held ? 9 : 0.9, dt) : forged < 0.02 ? 0 : offset;

    const at = way.from(flight.position);
    const known = helped() || kind === "clear" ? at[0] : kind === "spoofed" ? at[0] + offset : null;
    const orders = keepStation(flight, COURSE, [known === null ? 0 : -known, -at[1], -at[2]]);
    if (!inPlace) orders.climb += way.rising / CRUISE;
    fly(flight, orders, air, dt, 0.6);
    if (inPlace) {
      flight.position[0] -= Math.sin(COURSE) * CRUISE * dt;
      flight.position[2] += Math.cos(COURSE) * CRUISE * dt;
    }
    if (known === null) {
      // Nothing tells it that the wind is carrying it away.
      const wind = 0.85 * (1 - clamp(at[0] / 3.6, -1, 1)) * (1 - signal);
      flight.position[0] += Math.cos(COURSE) * wind * dt;
      flight.position[2] += Math.sin(COURSE) * wind * dt;
    }

    // The false position flies too, or it would not be believed: it is the same flight, somewhere else.
    const [right, up, ahead] = way.from(flight.position);
    Object.assign(ghost, flight, { position: way.beside([right + offset, up + 0.02, ahead]) });

    const remember = (track: typeof flown, right: number, up: number) => {
      if (!track.length || travelled - track[track.length - 1].at > 0.35) track.push({ right, up, at: travelled });
      while (track.length && travelled - track[0].at > 16) track.shift();
    };
    remember(flown, right, up);
    if (forged > 0.04) remember(believed, right + offset, up);
    else believed = [];
    if (!settled) {
      settled = true;
      flown = Array.from({ length: 45 }, (_, n) => ({ right: 0, up: 0, at: travelled - 16 + n * 0.35 }));
    }
  };

  return {
    resize(wanted) {
      ratio = Math.min(wanted, light ? 1.5 : 1.75);
      size = stage.fit(behind, ratio);
      ratio = size[0] / Math.max(1, behind.clientWidth);
      wide = smooth(0.8, 1.35, size[0] / size[1]);
    },

    frame(dt, still) {
      const asked = `${root.dataset.signal} ${root.dataset.aid} ${root.dataset.offset}`;
      // While it is held still, what the visitor changes is flown out at once, over the same spot.
      if (still && settled && asked !== shown) for (let n = 0; n < 420; n++) advance(1 / 30, true);
      else advance(dt, false);
      shown = asked;

      const at = way.from(flight.position);
      const reported = at[0] + offset;
      const believedAt = ghost.position;
      // A narrow screen has to look at the middle of what is going on to hold all of it. A wide one makes room on the left, where the words are.
      const beside = clamp(at[0] * 0.22, -0.6, 0.6) + Math.min(0, reported + 0.6) * forged;
      sway = follow(sway, mix((at[0] + mix(at[0], reported, forged)) / 2, beside, wide), 0.9, still ? 9 : dt);
      const seen = view();
      land.draw(seen, LIGHTS.slate, seconds, { mist: 0.35, lamps: 1.5, page: PAGE });

      const lines: Stroke[] = [];
      const route = [-13, -6, 0, 6, 14, 30, 70, 160, 400].map((ahead) => way.beside([0, 0, ahead]));
      lines.push({ points: route, width: 1.25, colour: PAPER, alpha: [0, 0.5, 0.62, 0.62, 0.6, 0.55, 0.4, 0.2, 0], dash: [0.5, 0.42], slide: travelled });
      const trail = (track: typeof flown, head: V3, colour: V3, width: number, strength: number) => {
        if (track.length < 2) return;
        const points = track.map((one) => way.beside([one.right, one.up, one.at - travelled]));
        lines.push({ points: [...points, head], width, colour, alpha: [...track.map((one) => strength * smooth(-14, -5, one.at - travelled)), strength] });
      };
      trail(flown, flight.position, PAPER, 2.25, 0.95);
      trail(believed, believedAt, ORANGE, 1.75, 0.95 * forged);

      const fan = (to: V3, colour: V3, strength: number, broken: number) => {
        if (strength < 0.01) return;
        SOURCES.forEach((source, n) => {
          const reach = 14;
          const away = way.from(to);
          const from = way.beside([away[0] + source[0] * reach, away[1] + source[1] * reach, away[2] + source[2] * reach]);
          lines.push({
            points: [to, [to[0] + (from[0] - to[0]) * 0.12, to[1] + (from[1] - to[1]) * 0.12, to[2] + (from[2] - to[2]) * 0.12], from],
            width: 1.1,
            colour,
            alpha: [strength, strength * 0.72, strength * 0.05],
            dash: broken > 0.01 ? [0.42 * (1 - broken) + 0.03, 0.5 * broken] : undefined,
            slide: broken * (seconds * (3 + n * 0.7) + n * 0.31),
          });
        });
      };
      fan(flight.position, PAPER, 0.85 * smooth(0, 0.55, signal), 1 - smooth(0.25, 1, signal));
      fan(believedAt, ORANGE, forged * (helped() ? 0.55 : 0.95), 0);

      const radius = 1.62;
      if (signal > 0.02)
        lines.push({ points: ring(flight.position, radius), width: 1.5, colour: PAPER, alpha: 0.9 * smooth(0, 0.5, signal), dash: signal < 0.98 ? [0.3 * signal + 0.02, 0.34 * (1 - signal)] : undefined });
      if (forged > 0.02) {
        lines.push({ points: ring(believedAt, radius), width: 1.5, colour: ORANGE, alpha: forged });
        if (Math.abs(offset) > 0.4) lines.push({ points: [flight.position, believedAt], width: 1.25, colour: ORANGE, alpha: 0.8 * forged, dash: [0.07, 0.11] });
      }
      strokes.draw(seen, ratio, lines);

      gl.clear(gl.DEPTH_BUFFER_BIT);
      const apart = smooth(0.25, 1.1, Math.abs(offset));
      if (forged * apart > 0.02) aircraft.draw(seen, LIGHTS.slate, { flight: ghost, tint: [2.4, 0.18, 0.023], fade: 0.5 * forged * apart, lamps: 0 }, seconds);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const box = behind.getBoundingClientRect();
      const middle = box.top + ((1 - project(seen.matrix, way.beside([0, 0, 0])).y) / 2) * box.height;
      if (offer(root, lookAtFlight(seen, behind, flight, LIGHTS.slate), holdAt(middle))) aircraft.draw(seen, LIGHTS.slate, { flight }, seconds);

      // Each name hangs under what it names, clear of the ring, and away from the other.
      const under = (position: V3, down: number): V3 => {
        const at_ = way.from(position);
        return way.beside([at_[0], at_[1], at_[2] - down]);
      };
      const told = forged * smooth(0.9, 1.5, Math.abs(offset));
      place(marks.true_, under(flight.position, 1.05), seen, told, offset < 0 ? 1 : -1);
      place(marks.false_, under(believedAt, radius), seen, told, offset < 0 ? -1 : 1);
      if (grip) {
        place(grip, believedAt, seen, 1);
        grip.hidden = forged < 0.3;
      }
    },

    end() {
      listen.abort();
      withdraw(root);
      stage.giveBack();
    },
  };
};

export default makeWhy;
