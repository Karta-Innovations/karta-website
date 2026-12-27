import { airborne, fly, roughAir, type Air, type Flight } from "./flight";
import { clamp, follow, mix, RAD, TAU, wrap } from "./math";

/**
 * Several aircraft with goals to reach and a limit to stay out of. The visitor
 * sets both; who goes where, the way round the limit and the distance between
 * the aircraft are worked out here, again and again as things change.
 *
 * It is made for the illustration on the TENERE section and says nothing about
 * how TENERE itself plans. Places are metres on the ground, x and z as in the
 * world, and headings are clockwise from -z.
 */

export type Place = { x: number; z: number };

export type Craft = {
  flight: Flight;
  air: Air;
  /** Its goal, by number, and whether it circles there clockwise (1) or the other way (-1). */
  goal: number;
  turn: 1 | -1;
  /** The side on which it passes the limit while that is in its way: 1 leaves it on the right. */
  side: 0 | 1 | -1;
  height: number;
  /** Where it will be, a quarter of a second between points. */
  route: Place[];
};

export type Goal = Place & {
  /** Where it was asked for. Near the limit, or near another goal, the circle itself has to stand off a little. */
  wanted: Place;
  /** Its age, by turns: the oldest is given up when a new one is set. */
  since: number;
};

export type Swarm = {
  readonly crafts: Craft[];
  readonly goals: Goal[];
  readonly limit: Place & { radius: number };
  setGoal(place: Place): number;
  moveLimit(place: Place): void;
  go(dt: number): void;
};

const G = 9.81;
export const SPEED = 14;
/** Radius of the circles flown about a goal. */
export const CIRCLE = 26;
/** How far outside the limit the aircraft stay, how near two of them may come, and how steeply they bank. */
const MARGIN = 8;
const APART = 20;
const BANK = 43 * RAD;
/** The route shown: seconds from one point to the next, and how many. */
const STEP = 0.25;
const STEPS = 60;
/** How far each looks ahead before it commits itself to a turn, in steps of the same kind. */
const PACE = 0.5;
const FORESEEN = 8;
/** The turns it can choose from when the way it would like to go is not clear, as banks. */
const TURNS = [BANK, -BANK, BANK * 0.55, -BANK * 0.55, 0];

const bearing = (from: Place, to: Place) => Math.atan2(to.x - from.x, -(to.z - from.z));
const distance = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z);

/** The course that joins a circle and then follows it round. */
function circling(at: Place, centre: Place, radius: number, turn: 1 | -1, firm: number) {
  const out = bearing(centre, at);
  return out + turn * (TAU / 4 + Math.atan((firm * (distance(at, centre) - radius)) / radius));
}

/** Whether the limit stands between two places, and on which side the way past it is shorter. */
function blocked(at: Place, to: Place, limit: Swarm["limit"], reach: number): 0 | 1 | -1 {
  const [dx, dz] = [to.x - at.x, to.z - at.z];
  const run = Math.hypot(dx, dz) || 1;
  const [lx, lz] = [limit.x - at.x, limit.z - at.z];
  const along = (lx * dx + lz * dz) / run;
  const off = (dx * lz - dz * lx) / run;
  if (along < 0 || along > run + reach || Math.abs(off) > reach) return 0;
  // Positive when the limit lies to the right of the way there: then it is left on the right.
  return off >= 0 ? 1 : -1;
}

type Moving = Place & { heading: number; bank: number };

/** A simpler aircraft than the one that is drawn, for looking ahead: it banks, and the bank turns it. */
function move(one: Moving, bank: number, dt: number) {
  one.bank = follow(one.bank, bank, 3.2, dt);
  one.heading += ((G * Math.tan(one.bank)) / SPEED) * dt;
  one.x += Math.sin(one.heading) * SPEED * dt;
  one.z -= Math.cos(one.heading) * SPEED * dt;
}
const bankFor = (one: Moving, course: number) => clamp(Math.atan((wrap(course - one.heading) * 1.5 * SPEED) / G), -BANK, BANK);

type Field = { limit: Swarm["limit"]; within: (place: Place, margin: number) => Place };

/** The course that leads to the goal, round the limit if that stands between. */
function wish(at: Place, turn: 1 | -1, side: Craft["side"], goal: Place, { limit }: Field): { course: number; side: Craft["side"] } {
  const reach = limit.radius + MARGIN;
  const met = blocked(at, goal, limit, reach);
  if (!met) return { course: circling(at, goal, CIRCLE, turn, 2.2), side: 0 };
  // Having chosen a side it keeps to it.
  const now = side || met;
  const near = distance(at, limit);
  return { course: near > reach ? bearing(at, limit) - now * Math.asin(reach / near) : circling(at, limit, reach, now, 5), side: now };
}

/**
 * What each aircraft does next: the bank it asks for. It first tries, in
 * thought, the way it would like to go. If that runs into the limit, out of
 * the field or too near another aircraft, it tries the hardest turns and those
 * between, and takes the one that comes off best.
 */
function decide(moving: Moving[], crafts: Craft[], sides: Craft["side"][], goals: Goal[], field: Field): number[] {
  const { limit, within } = field;
  const reach = limit.radius + MARGIN;
  // Each takes it that the others keep turning as they are.
  const others = moving.map((one) => {
    const ghost = { ...one };
    return Array.from({ length: FORESEEN }, () => {
      move(ghost, one.bank, PACE);
      return { x: ghost.x, z: ghost.z };
    });
  });
  return moving.map((me, n) => {
    const { turn, goal } = crafts[n];
    const to = goals[goal];
    const first = wish(me, turn, sides[n], to, field);
    sides[n] = first.side;
    const wanted = bankFor(me, first.course);
    const attempt = (bank: number | null) => {
      const ghost = { ...me };
      let side = sides[n];
      let cost = 0;
      for (let k = 0; k < FORESEEN; k++) {
        const now = wish(ghost, turn, side, to, field);
        side = now.side;
        // A forced turn lasts two seconds. After that it goes on as it likes.
        move(ghost, bank !== null && k < 4 ? bank : bankFor(ghost, now.course), PACE);
        const inside = reach - distance(ghost, limit);
        if (inside > 0) cost += inside * inside * (inside > MARGIN * 0.6 ? 6 : 1);
        const astray = distance(ghost, within(ghost, 0));
        cost += astray * astray * 0.3;
        others.forEach((path, other) => {
          if (other === n) return;
          const short = APART - distance(ghost, path[k]);
          if (short > 0) cost += short * short * (1 - 0.07 * k);
        });
      }
      const course = wish(ghost, turn, side, to, field).course;
      return cost + (bank === null ? 0 : Math.abs(wrap(course - ghost.heading)) * 5 + Math.abs(bank - wanted) * 6);
    };
    let best = attempt(null);
    let choice = wanted;
    if (best < 1.5) return choice;
    for (const bank of TURNS) {
      // What it is doing already counts a little in favour, or it would waver between two turns as good as each other.
      const cost = attempt(bank) - (Math.sign(bank) === Math.sign(me.bank) ? 3 : 0);
      if (cost < best) [best, choice] = [cost, bank];
    }
    return choice;
  });
}

/** All the ways of giving each aircraft a goal, for the one in which they fly the least. */
function assign(crafts: Craft[], goals: Goal[], limit: Swarm["limit"]) {
  const cost = crafts.map(({ flight, goal: now }) => {
    const [x, , z] = flight.position;
    return goals.map((goal, n) => {
      const straight = distance({ x, z }, goal);
      const behind = 1 - Math.cos(bearing({ x, z }, goal) - flight.heading);
      const round = blocked({ x, z }, goal, limit, limit.radius + MARGIN) ? limit.radius * 0.7 : 0;
      // What it is doing already counts in its favour, so that nobody swaps for a metre.
      return straight + round + (straight > CIRCLE * 1.6 ? behind * 12 : 0) - (n === now ? 14 : 0);
    });
  });
  let best = Infinity;
  let chosen = crafts.map((_, n) => n);
  const trying: number[] = [];
  const search = (craft: number, sum: number) => {
    if (sum >= best) return;
    if (craft === crafts.length) {
      best = sum;
      chosen = [...trying];
      return;
    }
    for (let goal = 0; goal < goals.length; goal++) {
      if (trying.includes(goal)) continue;
      trying.push(goal);
      search(craft + 1, sum + cost[craft][goal]);
      trying.pop();
    }
  };
  search(0, 0);
  crafts.forEach((craft, n) => {
    if (craft.goal === chosen[n]) return;
    craft.goal = chosen[n];
    // It goes round the way that needs the smaller turn to join.
    const at = { x: craft.flight.position[0], z: craft.flight.position[2] };
    const goal = goals[craft.goal];
    craft.turn = Math.sin(bearing(at, goal) - craft.flight.heading) >= 0 ? 1 : -1;
  });
}

/** `within` brings a place back to the part of the world that can be seen. */
export function createSwarm(starts: Place[], heights: number[], limit: Place & { radius: number }, within: (place: Place, margin: number) => Place): Swarm {
  let clock = 0;
  const field: Field = { limit, within };
  const goals: Goal[] = starts.map((place) => ({ ...place, wanted: place, since: clock++ }));
  const crafts: Craft[] = starts.map((place, n) => {
    const turn = n % 2 ? 1 : -1;
    const around = n * 2.4;
    const flight = airborne([place.x + Math.sin(around) * CIRCLE, heights[n], place.z - Math.cos(around) * CIRCLE], around + (turn * TAU) / 4);
    flight.speed = SPEED;
    flight.bank = turn * 37 * RAD;
    return { flight, air: roughAir(31 + n), goal: n, turn, side: 0, height: heights[n], route: [] };
  });

  /** Moves the circles apart, off the limit and into view, disturbing the newest least. */
  const settle = () => {
    const newest = goals.reduce((a, b) => (a.since > b.since ? a : b));
    for (const goal of goals) Object.assign(goal, { x: goal.wanted.x, z: goal.wanted.z });
    for (let round = 0; round < 60; round++) {
      for (const goal of goals) Object.assign(goal, within(goal, CIRCLE));
      goals.forEach((a, n) => {
        for (const b of goals.slice(n + 1)) {
          const gap = distance(a, b) || 0.01;
          const short = CIRCLE * 2 + APART - gap;
          if (short <= 0) continue;
          const [ux, uz] = [(b.x - a.x) / gap, (b.z - a.z) / gap];
          const share = a === newest ? 0.12 : b === newest ? 0.88 : 0.5;
          a.x -= ux * short * share;
          a.z -= uz * short * share;
          b.x += ux * short * (1 - share);
          b.z += uz * short * (1 - share);
        }
        const gap = distance(a, limit) || 0.01;
        const short = limit.radius + MARGIN + CIRCLE + 3 - gap;
        if (short > 0) {
          a.x += ((a.x - limit.x) / gap) * short;
          a.z += ((a.z - limit.z) / gap) * short;
        }
      });
    }
  };

  const here = (): Moving[] => crafts.map(({ flight }) => ({ x: flight.position[0], z: flight.position[2], heading: flight.heading, bank: flight.bank }));

  /** The look ahead under way. It takes a few frames, so that no single one is held up. */
  let looking: { moving: Moving[]; sides: Craft["side"][]; routes: Place[][] } | null = null;
  let seen: Place[][] = [];
  const begin = () => {
    const moving = here();
    looking = { moving, sides: crafts.map((craft) => craft.side), routes: moving.map(({ x, z }) => [{ x, z }]) };
  };
  /** Flies all of them on in the simpler way, together, to see where each will be. */
  const look = (steps: number) => {
    if (!looking) begin();
    const { moving, sides, routes } = looking!;
    for (let k = 0; k < steps && routes[0].length <= STEPS; k++) {
      const banks = decide(moving, crafts, sides, goals, field);
      moving.forEach((one, n) => {
        move(one, banks[n], STEP);
        routes[n].push({ x: one.x, z: one.z });
      });
    }
    if (routes[0].length <= STEPS) return;
    seen = routes;
    looking = null;
  };
  /** A change of plan is drawn as the route swinging over, not as a jump. */
  const redraw = (dt: number) => {
    const ease = dt ? 1 - Math.exp(-7 * dt) : 1;
    crafts.forEach((craft, n) => {
      const [x, , z] = craft.flight.position;
      craft.route = seen[n].map((place, k) => {
        if (!k) return { x, z };
        const was = craft.route[k];
        const by = was ? mix(1, ease, clamp(k / 6)) : 1;
        return was ? { x: mix(was.x, place.x, by), z: mix(was.z, place.z, by) } : place;
      });
    });
  };

  settle();
  const swarm: Swarm = {
    crafts,
    goals,
    limit,
    setGoal(place) {
      const near = goals.findIndex((goal) => distance(goal, place) < CIRCLE * 1.2);
      const oldest = goals.reduce((a, b, n) => (b.since < goals[a].since ? n : a), 0);
      const n = near < 0 ? oldest : near;
      goals[n].wanted = place;
      goals[n].since = clock++;
      settle();
      assign(crafts, goals, limit);
      begin();
      return n;
    },
    moveLimit(place) {
      Object.assign(limit, within(place, limit.radius * 0.6));
      settle();
    },
    go(dt) {
      const sides = crafts.map((craft) => craft.side);
      const banks = decide(here(), crafts, sides, goals, field);
      crafts.forEach((craft, n) => {
        const { flight } = craft;
        craft.side = sides[n];
        const climb = clamp((craft.height - flight.position[1]) * 0.09, -0.16, 0.16);
        if (dt) fly(flight, { bank: banks[n], climb, speed: SPEED }, craft.air, dt, 0.35);
      });
      look(dt && seen.length ? Math.ceil(STEPS / 4) : STEPS);
      redraw(dt);
    },
  };
  return swarm;
}
