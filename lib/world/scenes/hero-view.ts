import type { Camera } from "../camera";
import { RAD, type V3 } from "../math";

/**
 * How the opening scene is framed. The still picture that stands in for it is
 * drawn with the same numbers, so one can take over from the other unseen.
 *
 * Everything is measured from a point that flies straight on at cruising
 * speed: the camera keeps its place beside it, and so does the aircraft.
 */

/** Where the flight starts: over the fields, with the big tank ahead under the sun. */
export const START: V3 = [2960, 112, 2130];
/** The way it flies: across the picture from right to left, a little to the left of the sun. */
export const COURSE = -19 * RAD;
const EYE: V3 = [-2.1, 0.56, 4.12];
const TARGET: V3 = [-1.36, 0.56, 0];
export const FOV = 40 * RAD;

/** How far the framing has gone from a wide screen's, 0, to an upright phone's, 1. */
export const narrowness = (aspect: number) => Math.min(1, Math.max(0, (1.5 - aspect) / 1.05));

/** How low a wide window is, from 0 to 1. There the headline reaches up to the horizon, and the aircraft has to fly above it. */
export const lowness = (aspect: number) => Math.min(1, Math.max(0, (aspect - 1.6) / 0.5));

/** The aircraft's place, to the right of the course, up, and ahead. On an upright screen it flies further off, so that all of it is seen. */
export const station = (narrow: number, low = 0): V3 => [0.3 * narrow, 0.04 + 0.44 * narrow + 0.42 * low, 0.3 + 5.1 * narrow];

/**
 * Where it comes from: high on the right and already turning in, faster than it
 * will fly. All of it is inside the picture from the first moment, on every
 * screen, so whenever the page is looked at the aircraft is there. Until it
 * moves, a still one hangs in the same place (.hero__coming in styles/home.css).
 */
export const entry = (narrow: number) => ({
  place: [0.8 - 0.54 * narrow, 1.02 + 0.44 * narrow, 0.7 + 4.1 * narrow] as V3,
  faster: 4 - 2 * narrow,
  turned: -0.07 + 0.08 * narrow,
  bank: -0.4 + 0.24 * narrow,
});

/**
 * On a narrow screen the view slides across to keep the sun in sight, by just
 * as much as `object-position` slides the still picture in styles/home.css.
 */
export function heroCamera(point: V3, narrow: number, sway: V3 = [0, 0, 0], lift = 0): Camera {
  return {
    eye: [point[0] + EYE[0] + sway[0], point[1] + EYE[1] + sway[1], point[2] + EYE[2] + sway[2]],
    target: [point[0] + TARGET[0] + sway[0] * 0.55, point[1] + TARGET[1] + sway[1] * 0.55 + lift, point[2] + TARGET[2] + sway[2] * 0.55],
    fov: FOV,
    shift: [-0.02 - 0.3 * narrow, -0.2],
  };
}
