import { FEET } from "./cerana";
import { airborne, bend, type Air, type Flight, type Gust } from "./flight";
import { clamp, follow, mix, RAD, smooth, TAU, wrap, type V3 } from "./math";

/**
 * How the same aircraft comes in and lands. It arrives on its wing, brakes with
 * its nose up, and the four lifting propellers take the weight over as the
 * wing's lift goes, which it does with the square of the speed. It then comes
 * down at walking pace, stands on its feet, and the propellers run out.
 *
 * As in flight.ts nothing here is a path played back: the autopilot asks for a
 * place, the airframe tilts to push itself there, and gusts get in the way.
 */

const G = 9.81;
/** How hard it brakes, in metres a second, each second: about what an aircraft of this kind can do with its nose up. */
const BRAKE = 2;
/** Close to its place it slows with the distance that is left instead, this many times a second. */
const EASE = 0.85;
/** Over its place it holds itself more firmly. */
const HOLD = 1.7;
/** How high above its place it stops before it comes down. */
const HOVER = 1.5;
/** The last of the way down it takes only from here inwards, in metres off its place: not at all from the first, freely from the second. */
const CLOSE = [0.2, 0.05] as const;
/** How fast it is when it is first seen: slow for the wing, which has begun to hand its weight over. */
export const APPROACH = 11.5;

export type Landing = {
  readonly flight: Flight;
  /** Standing on its place, whether or not the propellers have stopped. */
  readonly down: boolean;
  /** How much of its weight rests on its place, from 0 to 1. */
  readonly weight: number;
  /** How hard it has just come down, in metres a second, once for each time it does. */
  touch(): number;
  /** Asks it to be ready to go: it lifts a hand's breadth and waits. */
  ready: boolean;
  /** Up, once round, and down again. */
  turnAbout(): void;
  go(dt: number, air: Air, roughness?: number): void;
  /** Puts it where it will end up, at once. */
  settle(): void;
};

export function createLanding(pad: V3, start: V3, facing: number): Landing {
  const course = Math.atan2(pad[0] - start[0], -(pad[2] - start[2]));
  const flight = airborne([...start], course);
  flight.speed = APPROACH;
  flight.climb = 0;
  let velocity: V3 = [Math.sin(course) * APPROACH, 0, -Math.cos(course) * APPROACH];
  let [pitch, pitchRate, roll, rollRate, yawRate] = [9 * RAD, 0, 0, 0, 0];
  /** What the lifting propellers carry, as a share of its weight. */
  let lift = 0.3;
  let pull = 0.3;
  flight.liftSpeed = 50;
  let arrived = false;
  let down = false;
  let landed = 0;
  let bump = 0;
  let ready = false;
  let warm = 0;
  let round = -1;
  const far = Math.hypot(pad[0] - start[0], pad[2] - start[2]);
  /** Whether it holds itself, or stands. */
  const active = () => !down || warm > 0.35;

  function step(dt: number, gust: Gust) {
    const f = flight;
    const [east, north] = [Math.sin(f.heading), Math.cos(f.heading)];
    const forward = velocity[0] * east - velocity[2] * north;
    const side = velocity[0] * north + velocity[2] * east;
    const height = f.position[1] - FEET - pad[1];
    // Close to the ground there is less wind.
    const blow = active() ? mix(0.12, 0.24, smooth(0, 1.4, height)) : 0;

    // What the air does. The wing stalls beyond about fifteen degrees.
    const angle = pitch - (forward > 3 ? Math.atan2(velocity[1], forward) : 0);
    const grip = 0.35 + 5 * Math.min(angle, 15 * RAD) - 3 * Math.max(0, angle - 15 * RAD);
    const rush = (Math.max(0, forward) / 19) ** 2 / 0.65;
    const wing = rush * Math.max(0, grip);
    const drag = rush * (0.05 + 0.06 * grip * grip) + 0.009 * Math.max(0, forward) * Math.min(1, lift * 2);

    // Where it should be going: straight for its place, at a speed it can still stop from.
    const [dx, dz] = [pad[0] - f.position[0], pad[2] - f.position[2]];
    const off = Math.hypot(dx, dz);
    const ease = arrived ? HOLD : EASE;
    const near = BRAKE / ease ** 2;
    const want = Math.min(APPROACH, off < near ? ease * off : Math.sqrt(2 * BRAKE * (off - near / 2)));
    const braking = want < APPROACH;
    const [ux, uz] = off > 0.001 ? [dx / off, dz / off] : [0, 0];
    const easing = braking ? Math.min(BRAKE, ease ** 2 * off) : 0;
    const firm = arrived ? 3.6 : 2;
    const ax = firm * (ux * want - velocity[0]) - ux * easing;
    const az = firm * (uz * want - velocity[2]) - uz * easing;
    const [push, shove] = [ax * east - az * north, clamp(ax * north + az * east, -3, 3)];

    // Slowing down is done by leaning back, speeding up by the propeller behind.
    const carried = clamp(lift, 0.25, 1.2);
    const leanBack = Math.atan2(-push - drag * G, G * carried);
    const cruise = 9 * RAD * smooth(4, 11, forward);
    const flying = active();
    const pitchWanted = flying ? clamp(braking ? Math.max(leanBack, mix(-9 * RAD, cruise * 0.6, smooth(2, 5, forward))) : cruise, -9 * RAD, 17 * RAD) : 0;
    const rollWanted = flying ? clamp(Math.atan2(shove, G), -14 * RAD, 14 * RAD) : 0;
    const quick = down ? 11 : 7.5;
    pitchRate += (quick * quick * (pitchWanted - pitch) - 1.6 * quick * pitchRate + gust.up * blow * 1.5) * dt;
    rollRate += (quick * quick * (rollWanted - roll) - 1.6 * quick * rollRate + gust.roll * blow * 2) * dt;
    pitch += pitchRate * dt;
    roll += rollRate * dt;

    // It keeps the heading it came in on until it has stopped, then turns to stand as it should.
    let faced = arrived ? facing : course;
    if (round >= 0) {
      if (height > 0.5 || round > 0) round += (dt / 4.2) * smooth(0, 0.12, Math.min(round + 0.04, 1.02 - round));
      faced = facing + TAU * smooth(0, 1, round);
      if (round >= 1) round = -1;
    }
    const turnWanted = flying ? clamp(wrap(faced - f.heading) * 1.6, -1.7, 1.7) : 0;
    yawRate = follow(yawRate, turnWanted, down ? 9 : 3, dt);
    f.heading += yawRate * dt;

    // Up and down. The lifting propellers make up what the wing no longer carries.
    // It has not quite stopped when it starts down, and turns as it goes.
    if (!arrived && off < 1.1 && Math.hypot(velocity[0], velocity[2]) < 1.1) arrived = true;
    let climb: number;
    if (!arrived) climb = clamp((pad[1] + FEET + mix(HOVER, start[1] - pad[1] - FEET, smooth(4, far * 0.9, off)) - f.position[1]) * 1.3, -2.4, 1.4);
    else if (round >= 0) climb = clamp((0.85 - height) * 1.6, -0.8, 0.9);
    else if (ready) climb = clamp((0.2 - height) * 2.2, -0.7, 0.42);
    else {
      const exact = Math.min(smooth(...CLOSE, off), smooth(0.7, 0.2, Math.abs(wrap(facing - f.heading))));
      climb = -clamp(height * 0.85 + 0.2, 0.28, 0.95) * mix(1, exact, smooth(1.1, 0.25, height));
    }
    const rising = ready || round >= 0;
    warm = down && !rising ? 0 : follow(warm, 1, rising ? 2.2 : 9, dt);
    const upright = Math.max(0.6, Math.cos(pitch) * Math.cos(roll));
    let liftWanted = clamp((1 + (3.4 * (climb - velocity[1])) / G - wing) / upright, braking || arrived ? 0.12 : 0, 1.55);
    // On the ground they first run up, light on its feet, and only then does it leave.
    if (down) liftWanted = rising ? Math.min(liftWanted, mix(0.2, 1.2, smooth(0.2, 0.8, warm))) : 0;
    lift = follow(lift, liftWanted, down && !rising ? 5 : 9, dt);
    pull = follow(pull, !braking && !arrived ? clamp(0.5 + push * 0.2, 0, 1) : 0, 2.4, dt);

    // Everything that pushes on it.
    const back = Math.sin(pitch);
    const along = G * (pull * 0.3 - lift * back * Math.cos(roll) - drag) + gust.along * blow;
    const across = G * lift * Math.sin(roll) - side * (0.25 + 0.05 * Math.abs(forward)) + gust.side * blow;
    velocity[0] += (along * east + across * north) * dt;
    velocity[2] += (-along * north + across * east) * dt;
    velocity[1] += (G * (lift * upright + wing * Math.cos(pitch) - 1) + gust.up * blow) * dt;

    // The place it stands on gives a little and holds it by friction.
    if (height < 0) {
      if (!down) {
        bump = Math.max(bump, -velocity[1]);
        down = true;
      }
      velocity[1] += (-height * 2600 - velocity[1] * 46) * dt;
      const hold = Math.exp(-14 * Math.max(0, 1 - lift) * dt);
      velocity = [velocity[0] * hold, velocity[1], velocity[2] * hold];
    } else if (height > 0.03) down = false;
    landed = down ? landed + dt : 0;
    f.position = [f.position[0] + velocity[0] * dt, f.position[1] + velocity[1] * dt, f.position[2] + velocity[2] * dt];

    // And what shows of it: the surfaces working, the wings bending, the propellers.
    f.speed = Math.max(0, forward);
    f.load = clamp(wing, 0, 2);
    f.loadRate = 0;
    bend(f, dt);
    f.lean = pitch - (0.03 + 0.05 * f.load);
    f.tilt = roll;
    f.aileron = follow(f.aileron, flying ? clamp((rollWanted - roll) * 5, -1, 1) : 0, 16, dt);
    f.elevator = follow(f.elevator, flying ? clamp((pitchWanted - pitch) * 4, -1, 1) : 0.12, 16, dt);
    f.rudder = follow(f.rudder, clamp(yawRate * 0.8, -1, 1), 12, dt);
    f.noseSpeed = follow(f.noseSpeed, 125 * pull, pull > 0.02 ? 4 : 1.4, dt);
    const speed = 92 * Math.sqrt(Math.max(0, lift - 0.01));
    f.liftSpeed = follow(f.liftSpeed, speed, speed > f.liftSpeed ? 8 : 1.9, dt);
    f.noseAngle += f.noseSpeed * TAU * dt;
    f.liftAngle += f.liftSpeed * TAU * dt;
    // Nearly stopped, the magnets in the motor draw the blades into line.
    if (f.liftSpeed < 1.6) f.liftAngle = follow(f.liftAngle, Math.round(f.liftAngle / Math.PI) * Math.PI, 5 * (1 - f.liftSpeed / 1.6), dt);
  }

  const still: Gust = { along: 0, side: 0, up: 0, roll: 0 };
  return {
    flight,
    get down() {
      return down;
    },
    get weight() {
      return down ? clamp(1 - lift) : 0;
    },
    touch() {
      const hard = bump;
      bump = 0;
      return hard;
    },
    get ready() {
      return ready;
    },
    set ready(value) {
      ready = value;
    },
    turnAbout() {
      if (arrived && round < 0) round = 0;
    },
    go(dt, air, roughness = 1) {
      const steps = Math.max(1, Math.ceil(dt * 240));
      const h = dt / steps;
      for (let n = 0; n < steps; n++) step(h, air(h, roughness));
    },
    settle() {
      for (let n = 0; n < 240 * 40 && !(down && landed > 6); n++) step(1 / 240, still);
      bump = 0;
    },
  };
}
