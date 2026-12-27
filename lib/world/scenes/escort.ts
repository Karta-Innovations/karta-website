import { isEntering } from "@/lib/entrance";
import { LIGHTS, mixLight, type Light } from "../air";
import { frame } from "../camera";
import { SPAN } from "../cerana";
import { airborne, CRUISE, fly, roughAir, type Flight } from "../flight";
import { clamp, follow, mix, RAD, smooth, TAU, wrap, type V3 } from "../math";
import { offers, setPresent, type Look } from "../escort";
import type { MakeScene } from "../run";
import { borrow } from "../stage";

/**
 * The aircraft of the opening, all the way down the page. Between the scenes
 * it flies over the paper and under the words, and rests where there are none.
 * At a scene with an aircraft of its own it goes to where that one is and
 * becomes it, and when the scene has passed it flies on from there.
 */

const FOV = 40 * RAD;
/** It has the sun where the opening has it, a little to the left. */
const SUN = -26 * RAD;
const lit = (light: Light, fill?: V3): Light => ({ ...light, bearing: SUN, ...(fill && { fill }) });
const LIGHT = {
  dusk: lit(mixLight(LIGHTS.dusk, LIGHTS.ember, 0.4)),
  slate: lit(mixLight(LIGHTS.haze, LIGHTS.slate, 0.6), [0.67, 0.67, 0.67]),
  /** Over paper it needs more light from this side, or it would be a hole in the page. */
  paper: lit(LIGHTS.morning, [0.61, 0.62, 0.62]),
  night: lit(mixLight(LIGHTS.haze, LIGHTS.night, 0.5), [0.67, 0.67, 0.67]),
  /** The sun just up, and the sky behind it still half blue. */
  dawn: lit(mixLight(LIGHTS.dusk, LIGHTS.morning, 0.5), [0.72, 0.72, 0.74]),
};

/**
 * Where it is when a place on the page is at a height of the screen. Between
 * two of these it moves from one to the other as the page is scrolled. Two in
 * a row with the same place keep it there, over an empty part of the page.
 */
type Stop = {
  /** An element, how far down it as a share of its height, and more pixels. */
  on: string;
  down?: number;
  more?: number;
  /** The height on the screen at which that place is then, and so is the aircraft. */
  at: number;
  /** Across the screen, and how wide its wings are, as shares of the width. */
  x: number;
  wide: number;
  /** Which way it goes, and how far the viewer looks up at it, in degrees. */
  aspect?: number;
  rise?: number;
  light: keyof typeof LIGHT;
};
/** The same place, from low on the screen to high. */
const resting = (stop: Omit<Stop, "at">, from: number, to: number): Stop[] => [
  { ...stop, at: from },
  { ...stop, at: to },
];

/** Out past the edge, where a narrow screen has words from one side to the other. */
const aside = (on: string, down: number, light: Stop["light"], at = 0.45): Stop => ({ on, down, at, x: 1.24, wide: 0.24, light, aspect: -56, rise: -10 });

const WIDE: Stop[] = [
  { on: ".scene", more: -260, at: 0.42, x: 0.76, wide: 0.24, light: "dusk", aspect: -36, rise: -4 },
  { on: ".scene", more: 260, at: 0.62, x: 0.78, wide: 0.15, light: "slate", aspect: -20, rise: -20 },
  // Between the switches and what they say.
  ...resting({ on: ".scene", down: 1, x: 0.665, wide: 0.11, light: "slate", aspect: -30, rise: -16 }, 0.9, 0.56),
  ...resting({ on: ".statement__answer", down: 0.42, x: 0.88, wide: 0.15, light: "slate", aspect: -38, rise: -14 }, 0.62, 0.3),
  ...resting({ on: ".tile--tenere", down: 0.3, x: 0.87, wide: 0.13, light: "night", aspect: -48, rise: -12 }, 0.5, 0.2),
  ...resting({ on: "#questions-title", more: -46, x: 0.91, wide: 0.105, light: "night", aspect: -46, rise: -18 }, 0.66, 0.3),
  // Down between the answers and what is said of them, which leave it a lane of their own.
  ...resting({ on: ".questions__list", down: 0.5, x: 0.866, wide: 0.055, light: "night", aspect: -40, rise: -16 }, 0.6, 0.2),
  { on: ".questions__list", down: 1, more: 40, at: 0.4, x: 0.82, wide: 0.06, light: "night", aspect: -46, rise: -10 },
  ...resting({ on: "#skyanchor", more: 62, x: 0.7, wide: 0.085, light: "night", aspect: -52, rise: -4 }, 0.62, 0.14),
  ...resting({ on: ".close__figures", down: 0.5, x: 0.692, wide: 0.05, light: "night", aspect: -46, rise: -10 }, 0.66, 0.4),
  { on: ".tenere__film", down: 0.12, at: 0.45, x: 0.42, wide: 0.08, light: "night", aspect: -30, rise: -12 },
  { on: ".tenere__film", down: 1, at: 0.6, x: 0.428, wide: 0.09, light: "night", aspect: -36, rise: -16 },
  // Between the name and what it means, all the way down.
  ...resting({ on: ".company__meaning", down: 0.4, x: 0.428, wide: 0.085, light: "night", aspect: -46, rise: -10 }, 0.62, 0.3),
  ...resting({ on: ".company__body", down: 0.62, x: 0.428, wide: 0.075, light: "night", aspect: -40, rise: -14 }, 0.72, 0.4),
  // Out of the night it comes round in front of the visitor, larger, and goes on ahead into the morning.
  { on: ".dawn", down: 0.2, at: 0.52, x: 0.6, wide: 0.26, light: "dawn", aspect: -24, rise: -8 },
  { on: ".dawn", down: 0.405, at: 0.36, x: 0.885, wide: 0.13, light: "paper", aspect: -44, rise: -2 },
  { on: ".dawn", down: 0.66, at: 0.34, x: 0.72, wide: 0.07, light: "paper", aspect: -58, rise: 8 },
  // Beside the shorter line of the headline, and down between the drawing and its notes.
  ...resting({ on: "#stack-title", down: 0.98, x: 0.735, wide: 0.066, light: "paper", aspect: -40, rise: -16 }, 0.72, 0.52),
  // Across above the notes, not through them.
  { on: ".stack__grid", more: -22, at: 0.5, x: 0.618, wide: 0.062, light: "paper", aspect: -34, rise: -22 },
  ...resting({ on: ".stack__grid", down: 0.62, x: 0.618, wide: 0.062, light: "paper", aspect: -30, rise: -26 }, 0.66, 0.34),
];

const NARROW: Stop[] = [
  { on: ".scene", more: -260, at: 0.4, x: 0.62, wide: 0.44, light: "dusk", aspect: -36, rise: -4 },
  aside(".scene", 0, "slate", 0.4),
  { on: ".statement__answer", more: 34, at: 0.66, x: 0.72, wide: 0.27, light: "slate", aspect: -38, rise: -14 },
  aside(".statement__answer", 0.4, "slate"),
  ...resting({ on: ".tile--tenere", down: 0.3, x: 0.72, wide: 0.27, light: "night", aspect: -48, rise: -12 }, 0.5, 0.3),
  aside("#questions", 0, "night", 0.6),
  aside("#questions", 0.86, "night"),
  ...resting({ on: "#skyanchor", more: 10, x: 0.76, wide: 0.22, light: "night", aspect: -52, rise: -4 }, 0.62, 0.36),
  aside("#skyanchor-title", 1, "night"),
  ...resting({ on: ".close__figures", down: 0.86, x: 0.76, wide: 0.22, light: "night", aspect: -44, rise: -14 }, 0.66, 0.4),
  { on: ".tenere__film", down: 0.1, at: 0.5, x: 0.6, wide: 0.2, light: "night", aspect: -30, rise: -12 },
  ...resting({ on: "#company", more: 40, x: 0.78, wide: 0.2, light: "night", aspect: -46, rise: -10 }, 0.7, 0.4),
  aside(".company__meaning", 0.5, "night"),
  aside(".company__body", 0.9, "night"),
  { on: ".dawn", down: 0.2, at: 0.5, x: 0.56, wide: 0.5, light: "dawn", aspect: -24, rise: -8 },
  { on: ".dawn", down: 0.66, at: 0.42, x: 0.64, wide: 0.16, light: "paper", aspect: -58, rise: 8 },
  { on: "#stack", more: 10, at: 0.6, x: 0.76, wide: 0.23, light: "paper", aspect: -44, rise: -18 },
  aside("#stack-title", 0.5, "paper"),
  aside(".stack__grid", 1, "paper", 0.7),
];

/** Where "Why Karta" is a still drawing (Live.tsx says when), that has the aircraft. This one stays out of sight until it has passed. */
const LOW = "(max-height: 31.99rem)";
const AWAY = resting({ on: ".scene", x: 1.3, wide: 0.15, light: "slate", aspect: -20, rise: -20 }, 0.9, 0.9);
AWAY[1] = { ...AWAY[1], down: 1, at: 0.25 };

type Aim = { x: number; y: number; size: number; aspect: number; rise: number; light: Light };

/** How quickly it goes where it is wanted, how hard it may pull to get there, and how long the last of the way to a scene's own aircraft takes. */
const [EAGER, PULL, JOINING] = [2.5, 2600, 0.75];
const G = 9.81;

const makeEscort: MakeScene = async (root, light) => {
  // The opening has the graphics card to itself until it is over.
  while (isEntering()) await new Promise((later) => setTimeout(later, 120));
  const stage = borrow("clear");
  if (!stage) return null;
  const aircraft = await stage.aircraft(1024);
  const { gl } = stage;

  let size: [number, number] = [1, 1];
  let [width, height] = [1, 1];
  let stops: { on: HTMLElement; stop: Stop }[] = [];
  let seconds = 0;
  let flight: Flight = airborne([0, 0, 0]);
  const air = roughAir(21);

  /** Where it is, as the visitor sees it, and how fast that changes. `size` is the logarithm of the scale. */
  let now: Aim | null = null;
  let goal = { x: 0, y: 0, size: 0 };
  let speed = { x: 0, y: 0, size: 0 };
  /** The scene that has it, or is about to, how near that is to done, and for how long it has been on its way. */
  let host: HTMLElement | null = null;
  let joined = 0;
  let coming = 0;
  /** It goes on being drawn until the scene has surely begun to. */
  let over = 0;
  let empty = false;
  let scrolled = window.scrollY;

  /** Where the page wants it, from how far it is scrolled. */
  const lane = (): Aim | null => {
    let before: { aim: Aim; past: number } | null = null;
    for (const { on, stop } of stops) {
      const box = on.getBoundingClientRect();
      const y = stop.at * window.innerHeight;
      const aim: Aim = {
        x: stop.x * width,
        y,
        size: Math.log((stop.wide * width) / SPAN),
        aspect: (stop.aspect ?? -45) * RAD,
        rise: (stop.rise ?? -8) * RAD,
        light: LIGHT[stop.light],
      };
      // How far the page has gone past the moment this is for.
      const past = y - (box.top + box.height * (stop.down ?? 0) + (stop.more ?? 0));
      if (past < 0) {
        if (!before) return aim;
        const t = clamp(before.past / Math.max(1, before.past - past));
        // It stays with the page while it rests, and starts and stops gently on the way to the next place.
        const eased = before.aim.x === aim.x && before.aim.size === aim.size ? t : smooth(0, 1, t);
        return between(before.aim, aim, eased);
      }
      before = { aim, past };
    }
    return before?.aim ?? null;
  };

  const aimAt = ({ x, y, scale, aspect, rise, light: seen }: Look): Aim => ({ x, y, size: Math.log(Math.max(scale, 0.5)), aspect, rise, light: seen });

  /** Takes the aircraft over from a scene, just as it is there. */
  const take = (look: Look) => {
    const { flight: theirs } = look;
    now = aimAt(look);
    goal = { x: now.x, y: now.y, size: now.size };
    speed = { x: 0, y: 0, size: 0 };
    flight = { ...theirs, position: [0, 0, 0], heading: 0, speed: Math.max(theirs.speed, CRUISE * 0.7) };
  };

  const draw = (aim: Aim, f: Flight) => {
    const lens = height / 2 / Math.tan(FOV / 2);
    const [across, up] = [(aim.x - width / 2) / lens, (height / 2 - aim.y) / lens];
    // The viewer tips the lens so that this place on the screen is seen from the right height.
    const flat = Math.hypot(up, 1);
    const tip = Math.asin(clamp((Math.sin(aim.rise) * Math.hypot(across, up, 1)) / flat, -0.98, 0.98)) - Math.atan2(up, 1);
    const far = lens / Math.exp(aim.size);
    const [c, s] = [Math.cos(tip), Math.sin(tip)];
    const position: V3 = [across * far, (up * c + s) * far, (up * s - c) * far];
    const bearing = Math.atan2(position[0], -position[2]);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    aircraft.draw(
      frame({ eye: [0, 0, 0], target: [0, s, -c], fov: FOV }, size),
      { ...aim.light, bearing: aim.light.bearing + bearing },
      { flight: { ...f, position, heading: bearing + aim.aspect + f.heading } },
      seconds,
    );
    empty = false;
  };

  /** Moves it toward an aim, and lets the airframe do what such a movement asks of it. */
  const move = (to: Aim, dt: number) => {
    if (!now) return;
    const from = Math.exp(now.size);
    const was = { ...speed };
    const top = window.scrollY;
    const page = dt > 0 ? (scrolled - top) / dt : 0;
    scrolled = top;
    for (const key of ["x", "y", "size"] as const) {
      const wanted = follow(goal[key], to[key], 9, dt);
      // It goes at the pace of what it follows, and so does not trail behind the page.
      const pace = dt > 0 ? (wanted - goal[key]) / dt : 0;
      goal[key] = wanted;
      const pull = key === "size" ? 9 : PULL * Math.max(1, width / 1440);
      speed[key] += clamp(EAGER * EAGER * (goal[key] - now[key]) + 2 * EAGER * (pace - speed[key]), -pull, pull) * dt;
      now[key] += speed[key] * dt;
    }
    // However far the page has jumped, it is never further off than just out of sight.
    for (const [key, extent] of [["x", width], ["y", height]] as const) {
      const kept = clamp(now[key], -0.14 * extent, 1.14 * extent);
      if (kept !== now[key]) [now[key], speed[key]] = [kept, 0];
    }
    now.aspect += wrap(to.aspect - now.aspect) * (1 - Math.exp(-1.8 * dt));
    now.rise = follow(now.rise, to.rise, 1.8, dt);
    now.light = mixLight(now.light, to.light, 1 - Math.exp(-3 * dt));

    // The same in metres, along the way it goes and across it.
    const [sine, cosine] = [Math.sin(now.aspect), Math.cos(now.aspect)];
    const away = -height / 2 / Math.tan(FOV / 2) / from;
    const [right, ahead] = [speed.x / from, speed.size * away];
    const side = right * cosine - ahead * sine;
    const along = right * sine + ahead * cosine;
    const pulled = dt > 0 ? (((speed.x - was.x) / from) * cosine - (speed.size - was.size) * away * sine) / dt : 0;
    const orders = {
      bank: clamp(Math.atan(pulled / G) * 0.9 + side * 0.03 - flight.heading * 0.5, -46 * RAD, 46 * RAD),
      // Carried along by the page it flies level. It climbs only over the page.
      climb: clamp((page - speed.y) / from / CRUISE, -0.24, 0.24) + 0.01 * Math.sin((seconds * TAU) / 7),
      speed: CRUISE + clamp(along * 0.6, -4, 9),
    };
    fly(flight, orders, air, dt, 0.7);
    // The page says where it is; the model, how it holds itself.
    flight.position = [0, 0, 0];
    flight.heading = follow(flight.heading, clamp(Math.atan2(side, CRUISE), -0.5, 0.5), 3, dt);
    flight.liftSpeed = follow(flight.liftSpeed, 0, 1.1, dt);
    flight.liftAngle += flight.liftSpeed * TAU * dt;
    flight.lean = follow(flight.lean, 0, 1.6, dt);
    flight.tilt = follow(flight.tilt, 0, 1.6, dt);
  };

  const begin = () => {
    setPresent(true);
    [host, joined, coming, over] = [null, 0, 0, 0];
    for (const [other, claim] of offers()) {
      if (host || claim.hold < 0.5) continue;
      [host, joined, claim.own] = [other, 1, true];
    }
    if (host) return;
    const aim = lane();
    if (!aim) return;
    if (now) return void Object.assign(now, aim);
    // It comes in from the right, as it did at first.
    now = { ...aim, x: width * 1.15, y: aim.y - height * 0.1, size: aim.size + 0.3 };
    goal = { x: now.x, y: now.y, size: now.size };
  };

  let begun = false;
  return {
    resize(ratio) {
      size = stage.fit(root, Math.min(ratio, light ? 1.75 : 1.6));
      [width, height] = [root.clientWidth, root.clientHeight];
      stops = (width < 760 ? NARROW : WIDE).flatMap((stop) => (stop.on === ".scene" && matchMedia(LOW).matches ? AWAY : stop)).flatMap((stop) => {
        const on = document.querySelector<HTMLElement>(stop.on);
        return on ? [{ on, stop }] : [];
      });
    },

    frame(dt, still) {
      if (still) {
        // While all is held each scene shows its own. Afterwards it starts from there.
        begun = false;
        return;
      }
      seconds += dt;
      if (!begun) {
        begun = true;
        begin();
      }
      const claims = offers();
      const claim = host && claims.get(host);

      if (host && (!claim || claim.hold === 0)) {
        // The scene has passed, or is gone. What it had flies on from here.
        if (claim) {
          if (joined === 1) take(claim.look);
          claim.own = false;
        }
        [host, joined, coming] = [null, 0, 0];
      }
      if (!host)
        for (const [other, { hold }] of claims)
          if (hold === 1) {
            [host, joined, coming] = [other, 0, 0];
            break;
          }

      const wanted = host && claims.get(host);
      if (wanted && joined === 1) {
        // It is the scene's now. This only remembers how it looks, should the scene end.
        if (over < 3 && now) draw(aimAt(wanted.look), turned(wanted.look.flight));
        else if (!empty) {
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          empty = true;
        }
        over++;
        take(wanted.look);
        return;
      }

      const aim = wanted ? aimAt(wanted.look) : lane();
      if (!aim) return;
      if (!now) take({ ...aim, scale: Math.exp(aim.size), flight });
      const here = now as unknown as Aim;
      move(aim, dt);
      if (!wanted) return draw(here, flight);

      coming += dt;
      const near = Math.hypot(aim.x - here.x, aim.y - here.y) < width * 0.12 && Math.abs(aim.size - here.size) < 0.5;
      if (joined || near || coming > 1.8) joined = Math.min(1, joined + dt / JOINING);
      const t = smooth(0, 1, joined);
      draw(between(here, aim, t), blend(flight, turned(wanted.look.flight), t));
      if (joined === 1) [wanted.own, over] = [true, 0];
    },

    end() {
      setPresent(false);
      stage.giveBack();
    },
  };
};

const between = (a: Aim, b: Aim, t: number): Aim => ({
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
  size: mix(a.size, b.size, t),
  aspect: a.aspect + wrap(b.aspect - a.aspect) * t,
  rise: mix(a.rise, b.rise, t),
  light: mixLight(a.light, b.light, t),
});

/** The course is told by the look. What is left is how the airframe holds itself about it. */
const turned = (f: Flight): Flight => ({ ...f, heading: 0 });

const HELD = ["heading", "climb", "bank", "load", "slip", "aileron", "elevator", "flex", "lean", "tilt", "noseSpeed", "liftSpeed"] as const;
function blend(a: Flight, b: Flight, t: number): Flight {
  const out = { ...a, liftAngle: t > 0.5 ? b.liftAngle : a.liftAngle, noseAngle: t > 0.5 ? b.noseAngle : a.noseAngle };
  for (const key of HELD) out[key] = mix(a[key], b[key], t);
  return out;
}

export default makeEscort;
