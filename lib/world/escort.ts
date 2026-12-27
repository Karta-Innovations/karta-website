import type { Framed } from "./camera";
import type { Flight } from "./flight";
import type { Light } from "./air";
import { length, project, sub, wrap } from "./math";
import { isPaused } from "./pause";

/**
 * One aircraft goes down the homepage with the visitor (scenes/escort.ts). A
 * scene that has an aircraft of its own offers it here in every frame: where
 * it is on the screen, how large, from which side it is seen and in what
 * light. The escort flies to exactly that and then leaves the drawing to the
 * scene, so that there is only ever one. Until it has come the scene draws
 * everything but the aircraft. Where there is no escort nothing changes.
 */

/** An aircraft as the visitor sees it. Nothing here depends on the world it flies in. */
export type Look = {
  /** On the screen, in pixels of the page. */
  x: number;
  y: number;
  /** Pixels to a metre, at its distance. */
  scale: number;
  /** Its course, seen from the viewer: nought is straight away from them, clockwise. */
  aspect: number;
  /** How far the viewer looks up at it. Negative is down. */
  rise: number;
  /** With the sun's bearing measured from the line of sight. */
  light: Light;
  flight: Flight;
};

type Claim = { look: Look; hold: number; own: boolean };
const claims = new Map<HTMLElement, Claim>();
let present = false;

/**
 * Offers a scene's aircraft. `hold` says whether the scene wants it: 1 yes, 0
 * no, and anything between leaves things as they are. Returns whether the
 * scene is to draw it.
 */
export function offer(root: HTMLElement, look: Look, hold: number): boolean {
  const claim = claims.get(root);
  if (claim) Object.assign(claim, { look, hold });
  else claims.set(root, { look, hold, own: !present });
  return !present || isPaused() || claims.get(root)!.own;
}

/** A scene that ends takes its offer back. */
export const withdraw = (root: HTMLElement) => void claims.delete(root);

/** There is an escort just now, and it is under way. */
export const escorted = () => present && !isPaused();

/** For the escort alone. */
export const offers = () => claims;
export function setPresent(value: boolean) {
  present = value;
  for (const claim of claims.values()) claim.own = !value;
}

/** How much a scene wants the aircraft, from the height on the screen of a place in it that keeps still. */
export function holdAt(y: number, low = 0.16, high = 0.92) {
  const at = y / window.innerHeight;
  return at > low + 0.08 && at < high - 0.08 ? 1 : at < low || at > high ? 0 : 0.5;
}

/** What the visitor sees of an aircraft that is drawn in `host`. */
export function lookAtFlight(view: Framed, host: HTMLElement, flight: Flight, light: Light, size = 1): Look {
  const box = host.getBoundingClientRect();
  const { x, y, depth } = project(view.matrix, flight.position);
  const [dx, dy, dz] = sub(flight.position, view.eye);
  const bearing = Math.atan2(dx, -dz);
  return {
    x: box.left + ((x + 1) / 2) * box.width,
    y: box.top + ((1 - y) / 2) * box.height,
    scale: (box.height * size) / (2 * length(view.up) * Math.max(depth, 0.1)),
    aspect: wrap(flight.heading - bearing),
    rise: Math.atan2(dy, Math.hypot(dx, dz)),
    light: { ...light, bearing: wrap(light.bearing - bearing) },
    flight,
  };
}
