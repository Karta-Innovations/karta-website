import { LIGHTS, type Light } from "../air";
import { frame, type Camera } from "../camera";
import { airborne, CRUISE, fly, keepStation, rock, roughAir } from "../flight";
import { journey } from "../journey";
import { follow, project, smooth, type V3 } from "../math";
import type { MakeScene } from "../run";
import { borrow } from "../stage";
import { COURSE, FOV } from "./hero-view";

/**
 * A message has been sent. The aircraft comes over the page, rocks its wings,
 * which is how a pilot answers that a message has been received, and is gone
 * again within five seconds.
 */

/** When it rocks its wings, and when it leaves, in seconds. */
const [ROCKS, LEAVES] = [1.3, 3.2];
const EYE: V3 = [-2.1, 0.56, 4.12];
const AHEAD: V3 = [-1.36, 0.56, 0];
/** The morning of the opening scene, with more light from this side: the page behind it is pale. */
const LIGHT: Light = { ...LIGHTS.morning, fill: [0.61, 0.62, 0.62] };

const makeAcknowledge: MakeScene = async (root, light) => {
  const stage = borrow("clear");
  if (!stage) return null;
  const aircraft = await stage.aircraft(light ? 1024 : 2048);
  const { gl } = stage;

  let size: [number, number] = [1, 1];
  /** Its place: to the right of the course, up, and ahead. */
  let place: V3 = [0, 0, 3];
  let shift: [number, number] = [0, 0];
  let seconds = 0;
  const way = journey({ heightAt: () => 0 }, [0, 200, 0], COURSE, 200, 0);
  const camera = (): Camera => {
    const [x, y, z] = way.point;
    return { eye: [x + EYE[0], y + EYE[1], z + EYE[2]], target: [x + AHEAD[0], y + AHEAD[1], z + AHEAD[2]], fov: FOV, shift };
  };
  const flight = airborne(way.beside([-3.4, 2.6, -8]), COURSE);
  flight.speed = CRUISE + 11;
  const air = roughAir(9);
  let wanted = place;

  return {
    resize(ratio) {
      size = stage.fit(root, ratio);
      const aspect = size[0] / size[1];
      place = [0, 0, aspect < 1 ? 5.4 : 3.4];
      // In the space the form has left, under the message.
      const said = document.querySelector(".form__sent")?.getBoundingClientRect();
      const [across, down] = said ? [said.left + said.width / 2, Math.min(said.bottom + root.clientHeight * 0.2, root.clientHeight * 0.74)] : [root.clientWidth / 2, root.clientHeight / 2];
      shift = [0, 0];
      const seen = project(frame(camera(), size).matrix, way.beside(place));
      shift = [(seen.x - ((across / root.clientWidth) * 2 - 1)) * aspect, seen.y - (1 - (down / root.clientHeight) * 2)];
    },

    frame(dt, still) {
      seconds += dt;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (still || seconds > LEAVES + 2.4) return;
      way.go(dt, flight);
      const leaving = smooth(LEAVES, LEAVES + 1.6, seconds);
      const wish: V3 = [place[0] + 9 * leaving * leaving, place[1] + 5.5 * leaving, place[2] + 9 * leaving];
      wanted = [follow(wanted[0], wish[0], 6, dt), follow(wanted[1], wish[1], 6, dt), follow(wanted[2], wish[2], 6, dt)];
      const at = way.from(flight.position);
      const orders = keepStation(flight, COURSE, [wanted[0] - at[0], wanted[1] - at[1], wanted[2] - at[2]]);
      orders.climb += 0.2 * leaving;
      orders.bank += rock(seconds - ROCKS);
      fly(flight, orders, air, dt, 0.5);
      aircraft.draw(frame(camera(), size), LIGHT, { flight }, seconds);
    },

    end() {
      stage.giveBack();
    },
  };
};

export default makeAcknowledge;
