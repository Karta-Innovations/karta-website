import { CRUISE, type Flight } from "./flight";
import { LAND_SIZE, type Land } from "./land";
import { clamp, follow, type V3 } from "./math";

/**
 * A point that flies straight on over the land at cruising speed, climbing in
 * good time for the hills ahead. Cameras and aircraft are placed about it:
 * metres to the right of the course, up, and ahead along it.
 */
export type Journey = {
  readonly point: V3;
  readonly course: number;
  /** How fast it is climbing, in metres a second. */
  readonly rising: number;
  beside(place: V3): V3;
  /** The other way round: where something is, seen from the point. */
  from(position: V3): V3;
  /** Moves on, and keeps the flights with it where the land begins again. */
  go(dt: number, ...flights: Flight[]): void;
};

export function journey(land: Pick<Land, "heightAt">, start: V3, course: number, lowest: number, clear: number): Journey {
  const [east, north] = [Math.sin(course), Math.cos(course)];
  let point = start;
  let rising = 0;
  return {
    get point() {
      return point;
    },
    get rising() {
      return rising;
    },
    course,
    beside: ([right, up, ahead]) => [
      point[0] + right * north + ahead * east,
      point[1] + up,
      point[2] + right * east - ahead * north,
    ],
    from([x, y, z]) {
      const [dx, dz] = [x - point[0], z - point[2]];
      return [dx * north + dz * east, y - point[1], dx * east - dz * north];
    },
    go(dt, ...flights) {
      let ground = 0;
      for (const ahead of [0, 90, 180, 280, 400])
        ground = Math.max(ground, land.heightAt(point[0] + east * ahead, point[2] - north * ahead));
      rising = follow(rising, clamp((Math.max(lowest, ground + clear) - point[1]) * 0.14, -2.2, 3.4), 0.8, dt);
      point = [point[0] + east * CRUISE * dt, point[1] + rising * dt, point[2] - north * CRUISE * dt];
      // The land repeats, so a flight can go on for ever without the numbers growing.
      for (const n of [0, 2]) {
        const around = -LAND_SIZE * Math.floor(point[n] / LAND_SIZE);
        point[n] += around;
        for (const flight of flights) flight.position[n] += around;
      }
    },
  };
}
