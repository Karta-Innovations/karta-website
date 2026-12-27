import { clamp, follow, multiply, RAD, randomFrom, rotationX, rotationY, rotationZ, smooth, TAU, translation, type M4, type V3 } from "./math";

/**
 * How the aircraft flies. A small flight model rather than an animation: the
 * controls move first, the airframe follows with its own lag, and only a banked
 * wing turns. Gusts push it about, and the wings bend with the load they carry.
 *
 * Angles are in radians. Heading is clockwise from -z, bank is right wing down,
 * climb is the angle of the path, and all three of the surfaces run from -1 to 1.
 */

const G = 9.81;
export const CRUISE = 19;
/** The fastest it rolls, in radians a second. */
const ROLL = 95 * RAD;

export type Flight = {
  position: V3;
  speed: number;
  heading: number;
  climb: number;
  bank: number;
  rollRate: number;
  /** Lift as a multiple of weight. */
  load: number;
  loadRate: number;
  slip: number;
  slipRate: number;
  aileron: number;
  elevator: number;
  rudder: number;
  throttle: number;
  /** Turns a second, and the angle the blades have reached. */
  noseSpeed: number;
  noseAngle: number;
  liftSpeed: number;
  liftAngle: number;
  /** How far the wing tips are bent up, in metres, and how fast they are moving. */
  flex: number;
  flexRate: number;
  /** Pitch and roll on the lift propellers alone, when it hovers. */
  lean: number;
  tilt: number;
};

/** What the autopilot asks for. */
export type Orders = { bank: number; climb: number; speed: number };

export type Gust = { along: number; side: number; up: number; roll: number };

export const airborne = (position: V3, heading = 0): Flight => ({
  position,
  speed: CRUISE,
  heading,
  climb: 0,
  bank: 0,
  rollRate: 0,
  load: 1,
  loadRate: 0,
  slip: 0,
  slipRate: 0,
  aileron: 0,
  elevator: 0,
  rudder: 0,
  throttle: 0.55,
  noseSpeed: 85,
  noseAngle: 0,
  liftSpeed: 0,
  liftAngle: 0,
  flex: 0.03,
  flexRate: 0,
  lean: 0,
  tilt: 0,
});

/** Rough air: four wandering values about zero, smooth enough to have no jerk in them. */
export function roughAir(seed = 1) {
  const random = randomFrom(seed);
  const spans = [1.5, 1.0, 0.7, 0.4];
  const first = [0, 0, 0, 0];
  const second = [0, 0, 0, 0];
  return (dt: number, strength = 1): Gust => {
    spans.forEach((span, n) => {
      const kick = (random() + random() + random() - 1.5) * 2;
      first[n] += (-first[n] * dt) / span + Math.sqrt((2 * dt) / span) * kick;
      second[n] += ((first[n] - second[n]) * dt * 2.4) / span;
    });
    const [along, side, up, roll] = second.map((value) => value * strength);
    return { along, side, up, roll };
  };
}

export type Air = ReturnType<typeof roughAir>;

function step(f: Flight, orders: Orders, gust: Gust, dt: number) {
  // Roll. The servos are quick, the wing is not.
  const rollWanted = clamp((orders.bank - f.bank) * 3.1, -ROLL, ROLL);
  f.aileron = follow(f.aileron, clamp((rollWanted * 1.25 - f.rollRate * 0.25) / ROLL, -1, 1), 20, dt);
  f.rollRate = follow(f.rollRate, f.aileron * ROLL + gust.roll * 0.2, 6.2, dt);
  f.bank += f.rollRate * dt;

  // Pitch. A banked wing has to lift more than its weight to hold its height.
  const level = Math.cos(f.climb);
  const upright = Math.max(0.55, Math.cos(f.bank));
  const turnUp = clamp((orders.climb - f.climb) * 1.7, -0.4, 0.4);
  const loadWanted = clamp((level + (f.speed * turnUp) / G) / upright, 0.1, 2.3);
  f.elevator = follow(f.elevator, clamp((loadWanted - f.load) * 1.5 + (f.load - 1) * 0.45, -1, 1), 20, dt);
  f.loadRate += (46 * (loadWanted + gust.up * 0.085 - f.load) - 7.6 * f.loadRate) * dt;
  f.load += f.loadRate * dt;

  // Yaw. Rolling drags the nose the wrong way first, then the fin brings it back with a wag or two.
  const adverse = -0.42 * f.aileron * ROLL;
  f.rudder = follow(f.rudder, clamp(f.aileron * 0.42 + f.slipRate * 1.1, -1, 1), 18, dt);
  f.slipRate += (-19 * f.slip - 2.2 * f.slipRate + adverse * 0.75 + f.rudder * 0.32 + gust.side * 0.42) * dt;
  f.slip += f.slipRate * dt;

  f.heading += ((G * f.load * Math.sin(f.bank)) / (f.speed * level)) * dt;
  f.climb += ((G * (f.load * Math.cos(f.bank) - level)) / f.speed) * dt;
  f.throttle = follow(f.throttle, clamp(0.55 + (orders.speed - f.speed) * 0.14 + Math.sin(f.climb) * 1.5, 0.08, 1), 3, dt);
  f.speed += ((orders.speed - f.speed) * 0.55 - G * Math.sin(f.climb) * 0.22 + gust.along * 0.25) * dt;

  const [vx, vy, vz] = velocity(f);
  f.position = [f.position[0] + (vx + gust.side * 0.1) * dt, f.position[1] + (vy + gust.up * 0.16) * dt, f.position[2] + vz * dt];

  bend(f, dt);
  f.noseSpeed = follow(f.noseSpeed, 30 + 95 * f.throttle, 4, dt);
  f.noseAngle += f.noseSpeed * Math.PI * 2 * dt;
}

/** The wings as a spring: heavier load, more bend, and a quiver after a bump. */
export function bend(f: Flight, dt: number) {
  const push = 0.03 * f.load + 0.0012 * f.loadRate;
  f.flexRate += (520 * (push - f.flex) - 6.5 * f.flexRate) * dt;
  f.flex += f.flexRate * dt;
}

/** Moves the flight on by `dt` seconds, in steps small enough to stay true. */
export function fly(f: Flight, orders: Orders, air: Air, dt: number, roughness = 1) {
  const steps = Math.max(1, Math.ceil(dt * 120));
  const h = dt / steps;
  for (let n = 0; n < steps; n++) step(f, orders, air(h, roughness), h);
}

export const velocity = (f: Flight): V3 => [
  f.speed * Math.sin(f.heading) * Math.cos(f.climb),
  f.speed * Math.sin(f.climb),
  -f.speed * Math.cos(f.heading) * Math.cos(f.climb),
];

/** Where the airframe is and which way it points: along its path, banked about it, nose a little up and a little off. */
export function pose(f: Flight): M4 {
  const nose = 0.03 + 0.05 * f.load;
  return multiply(
    translation(f.position),
    rotationY(-f.heading),
    rotationX(f.climb),
    rotationZ(-f.bank),
    rotationX(nose + f.lean),
    rotationZ(-f.tilt),
    rotationY(f.slip),
  );
}

/**
 * Holds a place beside something that moves straight on along `course` at
 * cruising speed, as in formation. The three distances say how far that place
 * is from the aircraft: to the right, up, and ahead, in metres.
 */
export function keepStation(f: Flight, course: number, [right, up, ahead]: V3, limit = 42 * RAD): Orders {
  const drift = f.speed * Math.sin(f.heading - course) * Math.cos(f.climb);
  return {
    // Gains found by trying: it banks about 30 degrees to move three metres, is there in two seconds, and does not pass the mark.
    bank: clamp(clamp(right, -4, 4) * 0.4 - drift * 0.44 - f.bank * 0.75, -limit, limit),
    climb: clamp((up * 0.85) / f.speed, -0.22, 0.22),
    speed: CRUISE + clamp(ahead * 1.15 - (f.speed - CRUISE) * 1.6, -7, 11),
  };
}

/** How long it rocks its wings, in seconds. */
const ROCKING = 2.1;

/**
 * Rocking the wings, which is how one aircraft greets another and how a pilot
 * answers that a message was received: the bank to add, so many seconds after
 * it began. The wing cannot roll as fast as it is asked to, and gets to 25
 * degrees either way.
 */
export const rock = (since: number) =>
  since > 0 && since < ROCKING ? 60 * RAD * Math.sin((since * TAU) / 1.1) * smooth(ROCKING, ROCKING - 0.4, since) : 0;

/** The bank that joins and follows a line on the ground, the way autopilots do it: aim at a point on the line some way ahead. */
export function track(f: Flight, reported: V3, from: V3, to: V3, ahead: number, limit = 42 * RAD) {
  const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
  const run = Math.hypot(dx, dz) || 1;
  const [ux, uz] = [dx / run, dz / run];
  const [rx, rz] = [reported[0] - from[0], reported[2] - from[2]];
  const along = rx * ux + rz * uz;
  const off = rx * uz - rz * ux;
  const reach = Math.sqrt(Math.max(ahead * ahead - off * off, (ahead * 0.3) ** 2));
  const [ax, az] = [from[0] + ux * (along + reach) - reported[0], from[2] + uz * (along + reach) - reported[2]];
  return { bank: steer(f, Math.atan2(ax, -az), ahead, limit), along: along / run };
}

/** The bank that swings the path round to a heading. */
export function steer(f: Flight, heading: number, ahead: number, limit = 42 * RAD) {
  const turn = heading - f.heading;
  const off = turn - Math.PI * 2 * Math.round(turn / (Math.PI * 2));
  const sine = Math.abs(off) > Math.PI / 2 ? Math.sign(off) : Math.sin(off);
  return clamp(Math.atan((2 * f.speed * f.speed * sine) / (ahead * G)), -limit, limit);
}
