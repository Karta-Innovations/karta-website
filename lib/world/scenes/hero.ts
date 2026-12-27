import { endEntrance, isEntering, startEntrance } from "@/lib/entrance";
import { LIGHTS, mixLight } from "../air";
import { frame } from "../camera";
import { escorted, lookAtFlight, offer, withdraw } from "../escort";
import { airborne, CRUISE, fly, keepStation, rock, roughAir } from "../flight";
import { journey } from "../journey";
import { FULL_LAND, LIGHT_LAND, SCANNED } from "../land";
import { clamp, follow, project, smooth, TAU, type V3 } from "../math";
import { SPAN } from "../cerana";
import { isPaused } from "../pause";
import type { MakeScene } from "../run";
import { borrow } from "../stage";
import { COURSE, entry, heroCamera, lowness, narrowness, START, station } from "./hero-view";

/** How far its feet hang below it, with room for the way it rides the air. */
const FEET = 0.42;

/**
 * The opening: dusk over the Deccan, with Karta's own aircraft flying
 * into it. The land is drawn behind the headline and the aircraft in front.
 * It follows the pointer the way an aircraft can, by banking first.
 *
 * When the site is opened it is still dark. The aircraft comes in first, a
 * scan runs out from under it over the land, and what it passes lights up.
 */

/** When the scan leaves the aircraft, in seconds, and how fast it goes, in doublings of distance a second. */
const SCAN_AFTER = 0.75;
const SCAN_SPEED = 4.2;
/** What it has passed by then is below the picture. */
const SCAN_FROM = 1.1;
/** The front reaches the horizon about here, and the words may come. */
const WORDS_AT = 8.2;

const makeHero: MakeScene = async (root, light) => {
  const behind = root.querySelector<HTMLElement>("[data-layer='behind']");
  const before = root.querySelector<HTMLElement>("[data-layer='before']");
  const headline = root.querySelector<HTMLElement>("h1");
  if (!behind || !before || !headline) return null;
  const back = borrow("solid");
  const front = back && borrow("clear");
  if (!back || !front) {
    back?.giveBack();
    return null;
  }
  const [land, aircraft] = await Promise.all([back.land(light ? LIGHT_LAND : FULL_LAND), front.aircraft(light ? 1024 : 2048)]);

  let sizes: { back: [number, number]; front: [number, number] } = { back: [1, 1], front: [1, 1] };
  let narrow = 0;
  let home = station(0);
  /** How far to the left and right it may go with both wings in the picture. */
  let room: [number, number] = [-9, 9];
  let seconds = 0;
  const way = journey(land, START, COURSE, 112, 72);

  const flight = airborne(way.point, COURSE);
  let entered = false;
  let scan: { from: [number, number]; front: number } | null = null;
  let dark = false;
  let since = 0;
  const air = roughAir(3);
  let wanted: V3 | null = null;
  let sway: V3 = [0, 0, 0];
  let nod = -10;

  /** Where the visitor would like it: from -1 to 1 across and up, or nowhere. */
  let lead: [x: number, y: number] | null = null;
  let leadUntil = Infinity;

  const listen = new AbortController();
  const inSky = ({ clientX, clientY }: PointerEvent): [number, number] | null => {
    const box = before.getBoundingClientRect();
    // Below the top of the headline are words and things to press, and it keeps out of the way.
    const floor = headline.getBoundingClientRect().top;
    if (clientY > floor || clientY < box.top) return null;
    return [((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2];
  };
  const place = () => {
    const seen = project(frame(heroCamera(way.point, narrow, sway), sizes.front).matrix, flight.position);
    return [seen.x, seen.y] as const;
  };
  root.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType === "touch") return;
      lead = inSky(event);
      leadUntil = Infinity;
    },
    { signal: listen.signal, passive: true },
  );
  root.addEventListener("pointerleave", () => (lead = null), { signal: listen.signal });
  root.addEventListener("hello", () => (nod = seconds), { signal: listen.signal });
  root.addEventListener(
    "pointerdown",
    (event) => {
      const pressed = inSky(event);
      if (!pressed) return;
      const [x, y] = place();
      const aspect = sizes.front[0] / sizes.front[1];
      // Pressed on the aircraft itself, it rocks its wings, which is how one aircraft greets another.
      if (Math.hypot((pressed[0] - x) * aspect, pressed[1] - y) < 0.34) nod = seconds;
      else if (event.pointerType === "touch") {
        lead = pressed;
        leadUntil = seconds + 5;
      }
    },
    { signal: listen.signal, passive: true },
  );

  return {
    resize(ratio) {
      // The land is soft with distance and does not repay the finest pixels. The aircraft does.
      sizes = { back: back.fit(behind, Math.min(ratio, light ? 1.25 : 1.4)), front: front.fit(before, ratio) };
      narrow = narrowness(sizes.front[0] / sizes.front[1]);
      home = station(narrow, lowness(sizes.front[0] / sizes.front[1]));
      // On a phone on its side the words fill the left, so it flies beside them.
      const sideways = matchMedia("(max-height: 34rem) and (max-width: 62rem)").matches;
      if (sideways) home = [home[0] + 0.55, home[1] + 0.12, home[2]];
      // The words take what room they need, and it keeps above them.
      const words = headline.getBoundingClientRect();
      const box = before.getBoundingClientRect();
      const floor = 1 - ((words.top + (sideways ? words.height * 0.5 : 0) - box.top - 10) / box.height) * 2;
      const { matrix } = frame(heroCamera(way.point, narrow), sizes.front);
      const heightOf = (up: number) => project(matrix, way.beside([home[0], up, home[2]])).y;
      const feet = heightOf(home[1] - FEET);
      if (feet < floor) home = [home[0], home[1] + (floor - feet) / (heightOf(home[1] + 1) - heightOf(home[1])), home[2]];
      const tipAt = (right: number) => project(matrix, way.beside([right, home[1], home[2]])).x;
      room = [home[0], home[0]];
      while (room[0] > -9 && tipAt(room[0] - 0.05 - SPAN / 2) > -0.94) room[0] -= 0.05;
      while (room[1] < 9 && tipAt(room[1] + 0.05 + SPAN / 2) < 0.94) room[1] += 0.05;
      if (entered) return;
      entered = true;
      dark = isEntering();
      if (!dark || isPaused()) {
        // Nobody is to see it come, so it is where the still one was.
        flight.position = way.beside(home);
        return;
      }
      startEntrance();
      const { place, faster, turned, bank } = entry(narrow);
      flight.position = way.beside(place);
      flight.speed = CRUISE + faster;
      flight.heading += turned;
      flight.bank = bank;
    },

    frame(dt, still) {
      seconds += dt;
      if (dark) {
        // A visitor who has begun to use the page is not kept waiting, and one who wants stillness gets the finished picture.
        const asked = !isEntering() && (scan?.front ?? 0) < WORDS_AT;
        since += asked ? dt * 4 : dt;
        if (since > SCAN_AFTER) scan ??= { from: [flight.position[0], flight.position[2]], front: SCAN_FROM };
        if (scan) scan.front = SCAN_FROM + (since - SCAN_AFTER) * SCAN_SPEED;
        if (still || (scan && scan.front > WORDS_AT)) endEntrance();
        if (still || (scan && scan.front > SCANNED)) dark = false;
      }
      const box = root.getBoundingClientRect();
      const gone = clamp(-box.top / (before.clientHeight || 1));
      way.go(dt, flight);

      const aspect = sizes.front[0] / sizes.front[1];
      if (seconds > leadUntil) lead = null;
      const calm: V3 = [
        home[0] + 0.16 * Math.sin((seconds * TAU) / 13) + 0.07 * Math.sin((seconds * TAU) / 5.3),
        home[1] + 0.07 * Math.sin((seconds * TAU) / 8.5 + 1),
        home[2],
      ];
      const wish: V3 = lead
        ? [
            home[0] + clamp((lead[0] - 0.42 * (1 - narrow)) * 0.36 * 4.6 * aspect, -2.6, 1.1),
            home[1] + clamp((lead[1] - 0.08) * 0.36 * 4.4, -0.12, 1.15),
            home[2],
          ]
        : calm;
      wish[0] = clamp(wish[0], ...room);
      // Scrolled away, it goes down the page with the visitor (escort.ts), or where nothing can take it there, opens the throttle and leaves up and to the right.
      const leaving = escorted() ? 0 : smooth(0.03, 0.62, gone);
      wish[0] += 3 * leaving * leaving * aspect;
      wish[1] += 4.2 * leaving;
      wish[2] += 4 * leaving;
      const held: V3 = wanted ?? wish;
      wanted = [follow(held[0], wish[0], 5, dt), follow(held[1], wish[1], 4, dt), follow(held[2], wish[2], 3, dt)];

      const at = way.from(flight.position);
      const orders = keepStation(flight, COURSE, [wanted[0] - at[0], wanted[1] - at[1], wanted[2] - at[2]]);
      orders.climb += way.rising / CRUISE + 0.2 * leaving;
      orders.bank += rock(seconds - nod);
      fly(flight, orders, air, dt, 0.75);

      // The one filming it drifts a little after it, so the land slides behind.
      sway = [
        follow(sway[0], clamp((flight.position[0] - way.point[0]) * 0.17, -0.5, 0.5), 1.6, dt),
        follow(sway[1], clamp((flight.position[1] - way.point[1]) * 0.12, -0.3, 0.3), 1.6, dt),
        follow(sway[2], clamp((flight.position[2] - way.point[2]) * 0.1, -0.4, 0.2), 1.6, dt),
      ];
      const camera = heroCamera(way.point, narrow, sway, 0.22 * gone);
      const dusk = mixLight(LIGHTS.dusk, LIGHTS.ember, 0.85 * smooth(0, 1, gone));
      if (gone < 1) land.draw(frame(camera, sizes.back), dusk, seconds, {
        lamps: 0.5 + 0.5 * gone,
        mist: 0.5,
        mirror: true,
        motes: 1 - gone,
        scan: dark ? (scan ?? { from: [flight.position[0], flight.position[2]], front: -1 }) : undefined,
      });

      const { gl } = front;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      // In the dark it is seen by the last of the sky and by its own lights, and as the scan leaves, from below.
      const come = scan?.front ?? 0;
      const unlit = dark ? 1 - smooth(2, 7, come) : 0;
      const lit = unlit ? mixLight(dusk, LIGHTS.night, unlit * 0.85) : dusk;
      const flash = dark && scan ? Math.exp((SCAN_FROM - come) * 0.8) * 0.55 * smooth(0, 0.35, come - SCAN_FROM) : 0;
      lit.ground = [lit.ground[0] + flash, lit.ground[1] + flash * 0.36, lit.ground[2] + flash * 0.1];
      const seen = frame(camera, sizes.front);
      const own = offer(root, lookAtFlight(seen, before, flight, lit), gone < 0.02 ? 1 : gone > 0.05 ? 0 : 0.5);
      if (own && gone < 0.98) aircraft.draw(seen, lit, { flight, glow: 1 + unlit }, seconds);
    },

    end() {
      listen.abort();
      withdraw(root);
      endEntrance();
      back.giveBack();
      front.giveBack();
    },
  };
};

export default makeHero;
