import { LIGHTS, mixLight, type Light } from "../air";
import { frame } from "../camera";
import { holdAt, lookAtFlight, offer, withdraw } from "../escort";
import { FULL_LAND, LIGHT_LAND } from "../land";
import { clamp, follow, mix, project, RAD, randomFrom, smooth, TAU, type V3 } from "../math";
import type { MakeScene } from "../run";
import { borrow } from "../stage";
import type { Stroke } from "../strokes";
import { CIRCLE, createSwarm, type Place, type Swarm } from "../swarm";

/**
 * Night over the lake. The visitor sets goals and moves a limit, both in
 * orange, and several aircraft share the work out, go round the limit and
 * keep apart (lib/world/swarm.ts). Their way behind them is drawn as light,
 * and lies on the water below.
 *
 * It is an illustration of the sentence beside it, not of how TENERE works.
 */

/** Where the viewer stands over the water, and which way they look: along the shore to the hills. */
const EYE: Place = { x: 2900, z: 1350 };
const COURSE = -47 * RAD;
/** The field of play, in metres ahead of the viewer. */
const [NEAR, FAR] = [200, 405];
const MIDDLE = 275;

const PAPER: V3 = [0.949, 0.957, 0.953];
const ORANGE: V3 = [1, 0.31, 0.122];
const LIGHT = mixLight(LIGHTS.ember, LIGHTS.night, 0.8);
/** The aircraft catch a little more light than the land, or they would be lost against it. */
const LIFTED: Light = { ...LIGHT, fill: [0.67, 0.67, 0.67] };
/** Seconds of light left behind each aircraft. */
const TRAIL = 11;
/** How long nobody has to have touched anything before a goal moves by itself, and how often one then does. */
const [PATIENCE, EVERY] = [7, 6.5];

const [EAST, NORTH] = [Math.sin(COURSE), Math.cos(COURSE)];
/** From metres to the right of the viewer and ahead, to a place in the world, and back. */
const placeAt = (right: number, ahead: number): Place => ({ x: EYE.x + right * NORTH + ahead * EAST, z: EYE.z + right * EAST - ahead * NORTH });
const seenFrom = ({ x, z }: Place): [number, number] => {
  const [dx, dz] = [x - EYE.x, z - EYE.z];
  return [dx * NORTH + dz * EAST, dx * EAST - dz * NORTH];
};

const makeSwarm: MakeScene = async (root, light) => {
  const host = root.querySelector<HTMLElement>("[data-layer='behind']");
  if (!host) return null;
  const stage = borrow("solid");
  if (!stage) return null;
  const [land, aircraft, strokes] = await Promise.all([stage.land(light ? LIGHT_LAND : FULL_LAND), stage.aircraft(light ? 1024 : 2048), stage.strokes()]);
  const { gl } = stage;
  const head = root.querySelector<HTMLElement>("[data-head]");
  const grip = root.querySelector<HTMLElement>("[data-grip]");
  const mark = root.querySelector<HTMLElement>("[data-mark='limit']");
  const water = land.heightAt(placeAt(0, MIDDLE).x, placeAt(0, MIDDLE).z);

  let size: [number, number] = [1, 1];
  let ratio = 1;
  let seconds = 0;
  /** What the size of the picture makes of the view: half its height as a slope, how high the viewer stands, where the horizon is. */
  let [tall, high, horizon] = [0.4, 80, 0.42];
  let pixels = 5;
  let lean = 0;
  let leaning = 0;
  let rise = 0;

  /** Half the width of the field, some way ahead. */
  const reach = (ahead: number) => (ahead * tall * size[0] * 0.9) / size[1];
  const within = (place: Place, margin: number): Place => {
    const [right, ahead] = seenFrom(place);
    const depth = clamp(ahead, NEAR + margin, FAR - margin);
    const side = Math.max(0, Math.min(reach(depth), 205) - margin);
    return placeAt(clamp(right, -side, side), depth);
  };

  let swarm: Swarm | null = null;
  let trails: { at: V3; when: number }[][] = [];
  let ripples: { at: Place; since: number }[] = [];
  const random = randomFrom(9);
  let touched = -Infinity;
  let moved = 0;
  let pointer: Place | null = null;
  let hover = 0;
  let last: Place = { x: 0, z: 0 };
  let grabbed: { x: number; z: number } | null = null;
  let hold = 0;
  /** Whether the first of them is here, or still on its way down the page. */
  let arrived = -1;

  const populate = () => {
    const wide = reach(MIDDLE);
    const count = wide > 125 ? 5 : wide > 92 ? 4 : 3;
    if (swarm?.crafts.length === count) return;
    const spots: [number, number][] = [
      [-0.62, 0.62],
      [0.66, 0.5],
      [0.08, 0.93],
      [-0.55, 0.1],
      [0.5, 0.06],
    ];
    const order = count === 3 ? [0, 1, 4] : count === 4 ? [0, 1, 3, 4] : [0, 1, 2, 3, 4];
    const starts = order.map((n) => {
      const depth = mix(NEAR + CIRCLE, FAR - CIRCLE, spots[n][1]);
      return placeAt(spots[n][0] * reach(depth), depth);
    });
    swarm = createSwarm(starts, order.map((_, n) => water + 17 + n * 6.5), { ...placeAt(0.02 * wide, MIDDLE + 8), radius: count > 3 ? 31 : 24 }, within);
    trails = starts.map(() => []);
    // It is under way already when it is first seen, with its light behind it.
    for (let k = 0; k < 660; k++) step(1 / 60);
  };

  const view = () =>
    frame(
      {
        eye: [EYE.x + lean * NORTH, water + high + rise, EYE.z + lean * EAST],
        target: [EYE.x + lean * NORTH + EAST * 100 - (lean * NORTH * 100) / MIDDLE, water + high + rise, EYE.z + lean * EAST - NORTH * 100 - (lean * EAST * 100) / MIDDLE],
        fov: 2 * Math.atan(tall),
        shift: [0, 2 * horizon - 1],
      },
      size,
    );

  /** The place on the water, or on the level at some height above it, under a point of the screen. */
  const under = (clientX: number, clientY: number, level = 0): Place | null => {
    const box = host.getBoundingClientRect();
    const seen = view();
    const [x, y] = [((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2];
    const way = seen.ahead.map((value, n) => value + seen.right[n] * x + seen.up[n] * y) as V3;
    if (way[1] > -0.02) return null;
    const far = (water + level - seen.eye[1]) / way[1];
    return { x: seen.eye[0] + way[0] * far, z: seen.eye[2] + way[2] * far };
  };

  const setGoal = (place: Place) => {
    if (!swarm) return;
    const n = swarm.setGoal(place);
    const { x, z } = swarm.goals[n];
    ripples.push({ at: { x, z }, since: seconds });
  };

  const listen = new AbortController();
  const signal = listen.signal;
  const busy = (event: Event) => (event.target as Element).closest("a, button, input");
  root.addEventListener("pointermove", (event) => {
    const box = host.getBoundingClientRect();
    if (event.pointerType !== "touch") leaning = ((event.clientX - box.left) / box.width) * 2 - 1;
    if (grabbed && swarm) {
      const at = under(event.clientX, event.clientY);
      if (at) swarm.moveLimit({ x: at.x + grabbed.x, z: at.z + grabbed.z });
      touched = seconds;
      return;
    }
    pointer = event.pointerType === "touch" || busy(event) ? null : under(event.clientX, event.clientY);
  }, { signal, passive: true });
  root.addEventListener("pointerleave", () => (pointer = null), { signal });
  root.addEventListener("click", (event) => {
    if (busy(event)) return;
    const at = under(event.clientX, event.clientY);
    if (!at || seenFrom(at)[1] > FAR * 1.5) return;
    touched = seconds;
    setGoal(at);
    root.dispatchEvent(new CustomEvent("goal"));
  }, { signal });
  // The button for it: a goal somewhere new, for those who cannot point.
  root.addEventListener("newgoal", () => {
    touched = seconds;
    wander();
    root.dispatchEvent(new CustomEvent("goal"));
  }, { signal });
  grip?.addEventListener("pointerdown", (event) => {
    const at = under(event.clientX, event.clientY);
    if (!at || !swarm) return;
    grip.setPointerCapture(event.pointerId);
    grabbed = { x: swarm.limit.x - at.x, z: swarm.limit.z - at.z };
  }, { signal });
  for (const over of ["pointerup", "pointercancel"]) grip?.addEventListener(over, () => (grabbed = null), { signal });
  grip?.addEventListener("keydown", (event) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
    if (!way || !swarm) return;
    event.preventDefault();
    const [right, ahead] = seenFrom(swarm.limit);
    swarm.moveLimit(placeAt(right + way[0] * 9, ahead + way[1] * 9));
    touched = seconds;
    root.dispatchEvent(new CustomEvent("goal"));
  }, { signal });

  /** Sets a goal somewhere that is still free, well away from the others and from the limit. */
  function wander() {
    if (!swarm) return;
    let best: Place | null = null;
    let room = -Infinity;
    for (let k = 0; k < 24; k++) {
      const ahead = mix(NEAR + CIRCLE, FAR - CIRCLE, random());
      const place = within(placeAt((random() * 2 - 1) * reach(ahead), ahead), CIRCLE);
      const free = Math.min(...swarm.goals.map((goal) => Math.hypot(goal.x - place.x, goal.z - place.z)), Math.hypot(swarm.limit.x - place.x, swarm.limit.z - place.z) - swarm.limit.radius);
      if (free > room) [room, best] = [free, place];
    }
    if (best) setGoal(best);
  }

  function step(dt: number) {
    if (!swarm) return;
    seconds += dt;
    swarm.go(dt);
    swarm.crafts.forEach(({ flight }, n) => {
      const trail = trails[n];
      if (!trail.length || seconds - trail[trail.length - 1].when > 0.13) trail.push({ at: [...flight.position], when: seconds });
      while (trail.length && seconds - trail[0].when > TRAIL) trail.shift();
    });
    if (seconds - touched > PATIENCE && seconds - moved > EVERY) {
      moved = seconds;
      wander();
    }
  }

  const ring = ({ x, z }: Place, radius: number, y: number): V3[] => {
    const parts = light ? 48 : 72;
    return Array.from({ length: parts + 1 }, (_, n) => [x + Math.cos((n / parts) * TAU) * radius, y, z + Math.sin((n / parts) * TAU) * radius]);
  };
  const square = ({ x, z }: Place, half: number, y: number): V3[] =>
    [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => {
      const [right, ahead] = [a * half, b * half];
      return [x + right * NORTH + ahead * EAST, y, z + right * EAST - ahead * NORTH];
    });
  const mirrored = ([x, y, z]: V3): V3 => [x, 2 * water - y, z];

  return {
    resize(wanted) {
      ratio = Math.min(wanted, light ? 1.5 : 1.75);
      size = stage.fit(host, ratio);
      ratio = size[0] / Math.max(1, host.clientWidth);
      const [width, height] = [host.clientWidth, Math.max(1, host.clientHeight)];
      const words = head ? head.getBoundingClientRect().bottom - host.getBoundingClientRect().top : 0;
      horizon = clamp((words + height * 0.055) / height, 0.3, 0.6);
      pixels = clamp(width / 300, 2.45, 6.2);
      tall = height / (2 * MIDDLE * pixels);
      high = 182 * 2 * (1 - horizon) * tall;
      populate();
    },

    frame(dt, still) {
      if (!swarm) return;
      if (still) {
        // Held still, what was changed is shown as it will be when all have arrived.
        if (touched === seconds && !grabbed) for (let k = 0; k < 540; k++) step(1 / 60);
      } else step(dt);
      const box = host.getBoundingClientRect();
      lean = follow(lean, leaning * 9 + Math.sin((seconds * TAU) / 41) * 5, 1.6, dt);
      rise = 34 * clamp(box.top / window.innerHeight, -0.2, 1);
      hover = follow(hover, pointer && !grabbed ? 1 : 0, 8, dt);
      hold = follow(hold, grabbed ? 1 : 0, 8, dt);
      if (pointer) last = pointer;

      const seen = view();
      land.draw(seen, LIGHT, seconds, { mist: 0.3, lamps: 2.6, mirror: true });
      const larger = (light ? 40 : 66) / (pixels * 2.2);
      const here = offer(root, lookAtFlight(seen, host, swarm.crafts[0].flight, LIFTED, larger), holdAt(box.top + box.height * mix(horizon, 1, 0.25), 0.05, 0.98));
      arrived = arrived < 0 ? Number(here) : follow(arrived, Number(here), here ? 1.6 : 6, dt);
      /** Its light, and its way ahead, come with it. */
      const lead = (n: number) => (n ? 1 : arrived);

      const lines: Stroke[] = [];
      const { limit, goals, crafts } = swarm;
      // What passes behind the limit is seen through it, and paler. Otherwise it would look as if it went in.
      const [besideLimit, atLimit] = seenFrom(limit);
      const clear = (x: number, z: number) => {
        const [right, ahead] = seenFrom({ x, z });
        if (ahead < atLimit) return 1;
        const off = Math.abs(((right - lean) * atLimit) / ahead + lean - besideLimit);
        return mix(0.26, 1, smooth(limit.radius - 2, limit.radius + 2, off));
      };
      // On the water first: the light of each track given back, then what the visitor has set.
      trails.forEach((trail, n) => {
        const points = [...trail.map(({ at }) => at), crafts[n].flight.position];
        const age = [...trail.map(({ when }) => (seconds - when) / TRAIL), 0];
        const strength = age.map((a) => lead(n) * (1 - a) ** 1.7);
        lines.push({ points: points.map(mirrored), width: 3, colour: PAPER, alpha: strength.map((a, k) => a * 0.13 * clear(points[k][0], points[k][2])) });
      });
      const top = water + 58;
      const glow = 0.62 + 0.38 * hold;
      lines.push({ points: ring(limit, limit.radius, water), width: 1.5, colour: ORANGE, alpha: glow });
      lines.push({ points: ring(limit, limit.radius, top), width: 1.25, colour: ORANGE, alpha: 0.8 * glow });
      const posts = 20;
      for (let n = 0; n < posts; n++) {
        const a = (n / posts) * TAU;
        const [x, z] = [limit.x + Math.cos(a) * limit.radius, limit.z + Math.sin(a) * limit.radius];
        lines.push({ points: [[x, water, z], [x, top, z]], width: 1, colour: ORANGE, alpha: [0.5 * glow, 0.16 * glow] });
      }
      goals.forEach((goal, n) => {
        const height = crafts.find((craft) => craft.goal === n)?.height ?? water + 20;
        const pale = clear(goal.x, goal.z);
        lines.push({ points: square(goal, 2.1, water), width: 1.75, colour: ORANGE, alpha: 0.95 * pale });
        lines.push({ points: [[goal.x, water, goal.z], [goal.x, height, goal.z]], width: 1.1, colour: ORANGE, alpha: [0.75 * pale, 0.1 * pale] });
      });
      ripples = ripples.filter(({ since }) => seconds - since < 2.6);
      for (const { at, since } of ripples)
        for (const late of [0, 0.32]) {
          const t = clamp((seconds - since - late) / 2.2);
          if (t > 0) lines.push({ points: ring(at, 2 + 34 * (1 - (1 - t) ** 2.2), water), width: 1.5, colour: ORANGE, alpha: 0.75 * (1 - t) ** 1.6 });
        }
      if (hover > 0.02 && last) {
        const [, ahead] = seenFrom(last);
        const shown = hover * (1 - smooth(FAR, FAR * 1.5, ahead)) * 0.8;
        lines.push({ points: square(last, 2.1, water), width: 1.5, colour: ORANGE, alpha: shown });
        lines.push({ points: [[last.x, water, last.z], [last.x, water + 40, last.z]], width: 1, colour: ORANGE, alpha: [shown * 0.8, 0] });
      }
      // Then in the air: the way ahead, thin, and the way behind, bright.
      crafts.forEach(({ route, flight }, n) => {
        const y = flight.position[1];
        lines.push({ points: route.map(({ x, z }) => [x, y, z]), width: 1.1, colour: PAPER, alpha: route.map(({ x, z }, k) => 0.5 * lead(n) * clear(x, z) * smooth(0, 4, k) * (1 - smooth(route.length * 0.45, route.length - 1, k))), dash: [2.4, 2.2], slide: seconds * 14 });
        const trail = trails[n];
        const points = [...trail.map(({ at }) => at), flight.position];
        const age = [...trail.map(({ when }) => (seconds - when) / TRAIL), 0];
        const shown = points.map(([x, , z]) => lead(n) * clear(x, z));
        if (!light) lines.push({ points, width: 8, colour: PAPER, alpha: age.map((a, k) => 0.1 * shown[k] * (1 - a) ** 2.4) });
        lines.push({ points, width: 2.1, colour: PAPER, alpha: age.map((a, k) => 0.92 * shown[k] * (1 - a) ** 1.7) });
      });
      strokes.draw(seen, ratio, lines);

      gl.clear(gl.DEPTH_BUFFER_BIT);
      crafts.forEach(({ flight }, n) => (n || here) && aircraft.draw(seen, LIFTED, { flight, size: larger, lamps: 1.6, glow: 4.5 }, seconds + n * 0.31));

      // What can be taken hold of, and its name, stay on the limit.
      const middle = project(seen.matrix, [limit.x, water + 24, limit.z]);
      const at: [number, number] = [((middle.x + 1) / 2) * box.width, ((1 - middle.y) / 2) * box.height];
      const wide = (limit.radius * box.height) / (2 * middle.depth * tall);
      if (grip) {
        grip.style.width = `${(wide * 2).toFixed(1)}px`;
        grip.style.height = `${Math.max(56, wide * 1.15).toFixed(1)}px`;
        grip.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px) translate(-50%, -50%)`;
      }
      if (mark) {
        // Under the near side of the ring on the water, wherever that is seen from here.
        let foot = 1;
        for (let k = 0; k < 16; k++) {
          const round = (k / 16) * Math.PI * 2;
          foot = Math.min(foot, project(seen.matrix, [limit.x + Math.sin(round) * limit.radius, water, limit.z + Math.cos(round) * limit.radius]).y);
        }
        mark.style.transform = `translate(${at[0].toFixed(1)}px, ${(((1 - foot) / 2) * box.height + 8).toFixed(1)}px) translateX(-50%)`;
      }
    },

    end() {
      listen.abort();
      withdraw(root);
      stage.giveBack();
    },
  };
};

export default makeSwarm;
