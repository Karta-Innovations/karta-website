import { OUTLINE, STANDS } from "../cerana";
import { LIGHTS, type Light } from "../air";
import { frame } from "../camera";
import { escorted, holdAt, lookAtFlight, offer, withdraw } from "../escort";
import { roughAir } from "../flight";
import { createLanding, type Landing } from "../landing";
import { clamp, project, RAD, type V3 } from "../math";
import type { MakeScene } from "../run";
import { borrow } from "../stage";

/**
 * The end of the flight. The aircraft comes out of the sun in the
 * photograph, stops over the last word of the headline and lands on it. The
 * word gives a little under it. Whoever reaches for the button finds it running
 * up and ready to go.
 *
 * Everything is measured from the page: the letters are where it stands, and
 * the horizon and the sun are those of the photograph, so it is seen from the
 * right height and lit from the right side.
 */

/** How far off the viewer stands, in metres. */
const AWAY = 5.9;
/** How far its nose is off the line to the viewer when it stands. */
const TURNED = 38 * RAD;
/** A place on it, seen by the viewer once it stands: how far to the right, and how far beyond its middle. */
const seenAt = (x: number, z: number) => [-x * Math.cos(TURNED) - z * Math.sin(TURNED), z * Math.cos(TURNED) - x * Math.sin(TURNED)];
/** The word is a landing stage with some depth. The foot nearest to the viewer comes down just at its front edge, and so its middle this far beyond. */
const INWARD = -Math.min(...STANDS.map(([x, z]) => seenAt(x, z)[1])) - 0.1;
/** How far it then seems to reach to the left and to the right of its middle, in metres at the front edge. */
const [LEFTWARD, RIGHTWARD] = [-1, 1].map((side) =>
  Math.max(...OUTLINE.map(([x, z, round]) => {
    const [right, beyond] = seenAt(x, z);
    return (side * right + round) / (1 + (INWARD + beyond) / AWAY);
  })),
);
/** Where it is first seen: this far beyond the word, and above it. */
const [BEYOND, ABOVE] = [31, 5.4];
/** The photograph: its size, and the sun and the horizon in it. It is laid out from its lower left corner. */
const PHOTO = { width: 1600, height: 564, sun: 177, horizon: 512 };
/** The low sun it was taken in, with a little more light from this side, for it comes to stand against the night. */
const LIGHT: Light = { ...LIGHTS.morning, fill: [0.73, 0.73, 0.73] };
/** Those who have seen it land find it standing there when they come back. */
const seenBefore = new WeakSet<HTMLElement>();

const makeLanding: MakeScene = async (root, light) => {
  const host = root.querySelector<HTMLElement>("[data-layer='before']");
  const sky = root.querySelector<HTMLElement>("[data-sky]");
  const title = root.querySelector<HTMLElement>("h2");
  const words = [...(title?.querySelectorAll<HTMLElement>(".words__w") ?? [])];
  const word = words.pop();
  if (!host || !sky || !title || !word) return null;
  const stage = borrow("clear");
  if (!stage) return null;
  const aircraft = await stage.aircraft(light ? 1024 : 2048);
  const { gl } = stage;

  let size: [number, number] = [1, 1];
  let camera = { eye: [0, 0, AWAY] as V3, target: [0, 0, 0] as V3, fov: 0.6, shift: [0, 0] as [number, number] };
  /** How many pixels of the page make a metre where it stands. */
  let metre = 200;
  let seconds = 0;
  let landing: Landing | null = null;
  const air = roughAir(12);
  let coming = seenBefore.has(root);
  /** How far the word has given, in pixels, and how fast. */
  let [sunk, sinking] = [0, 0];
  let rested = 0;
  let near = false;
  /** Puts it where it is first seen, before the sun. */
  let begin: () => Landing;
  /** Whether it is here, and not still on its way down the page. */
  let here = true;

  /** Where the capitals of a word stand on the page: their sides, top and foot, seen from the corner of the section. */
  const type = getComputedStyle(title);
  const ruler = document.createElement("canvas").getContext("2d");
  const letters = (one: HTMLElement) => {
    const corner = root.getBoundingClientRect();
    const box = one.getBoundingClientRect();
    const inner = one.firstElementChild as HTMLElement;
    const { paddingTop, paddingLeft, paddingRight } = getComputedStyle(one);
    const text = parseFloat(type.fontSize);
    let [up, down, tall] = [text * 0.88, text * 0.21, text * 0.69];
    if (ruler) {
      ruler.font = `${type.fontWeight} ${type.fontSize} ${type.fontFamily}`;
      const { fontBoundingBoxAscent, fontBoundingBoxDescent, actualBoundingBoxAscent } = ruler.measureText("PLTFM");
      if (actualBoundingBoxAscent) [up, down, tall] = [fontBoundingBoxAscent, fontBoundingBoxDescent, actualBoundingBoxAscent];
    }
    const foot = box.top - corner.top + parseFloat(paddingTop) + (inner.offsetHeight + up - down) / 2;
    return { left: box.left - corner.left + parseFloat(paddingLeft), right: box.right - corner.left - parseFloat(paddingRight), top: foot - tall, foot };
  };

  const listen = new AbortController();
  const signal = listen.signal;
  const button = root.querySelector<HTMLElement>(".btn");
  const hold = (on: boolean) => () => {
    if (landing) landing.ready = on;
  };
  button?.addEventListener("pointerenter", (event) => event.pointerType !== "touch" && hold(true)(), { signal });
  button?.addEventListener("pointerleave", hold(false), { signal });
  button?.addEventListener("focus", () => button.matches(":focus-visible") && hold(true)(), { signal });
  button?.addEventListener("blur", hold(false), { signal });
  root.addEventListener("again", () => landing?.turnAbout(), { signal });
  const isNear = (event: MouseEvent) => {
    if (!landing || (event.target as Element).closest("a, button")) return false;
    const box = host.getBoundingClientRect();
    const seen = project(frame(camera, size).matrix, landing.flight.position);
    const [x, y] = [((seen.x + 1) / 2) * box.width, ((1 - seen.y) / 2) * box.height];
    return coming && Math.hypot(event.clientX - box.left - x, (event.clientY - box.top - y) * 1.6) < metre * 0.95;
  };
  root.addEventListener("pointermove", (event) => {
    const over = event.pointerType !== "touch" && isNear(event);
    if (over !== near) root.toggleAttribute("data-near", (near = over));
  }, { signal, passive: true });
  root.addEventListener("click", (event) => isNear(event) && landing?.turnAbout(), { signal });

  return {
    resize(ratio) {
      const pad = letters(word);
      // Whatever stands close above the word leaves it that much less room.
      const text = parseFloat(type.fontSize);
      const beside = words.map(letters).filter(({ foot }) => pad.top - foot < text);
      const left = Math.max(pad.left, ...beside.map(({ right }) => right + text * 0.3));
      // Its feet are on the word, but its nose may look out over the end of it.
      const end = Math.min(pad.right + text * 1.1, root.clientWidth - 14);
      metre = clamp((end - left) / (LEFTWARD + RIGHTWARD), 70, 340);
      const middle = left + LEFTWARD * metre;

      const lowest = pad.foot + text * 0.4;
      host.style.height = `${Math.ceil(lowest)}px`;
      size = stage.fit(host, Math.min(ratio, 1.75));

      const [width, height] = [host.clientWidth, host.clientHeight];
      const drawn = Math.max(sky.clientWidth / PHOTO.width, sky.clientHeight / PHOTO.height);
      const horizon = sky.clientHeight - (PHOTO.height - PHOTO.horizon) * drawn;
      const lens = metre * AWAY;
      // The sun is at bearing nought, so this is the way the viewer looks.
      const course = -Math.atan2(PHOTO.sun * drawn - middle, lens);
      const [east, north] = [Math.sin(course), Math.cos(course)];
      const eye: V3 = [-east * AWAY, (pad.top - horizon) / metre, north * AWAY];
      camera = {
        eye,
        target: [eye[0] + east * 10, eye[1], eye[2] - north * 10],
        fov: 2 * Math.atan(height / 2 / lens),
        shift: [(width / 2 - middle) / (height / 2), (horizon - height / 2) / (height / 2)],
      };
      const right = ((middle * 0.5 - middle) * (AWAY + BEYOND)) / lens;
      const start: V3 = [right * north + BEYOND * east, ABOVE, right * east - BEYOND * north];
      begin = () => createLanding([east * INWARD, 0, -north * INWARD], start, course + Math.PI - TURNED);
      if (landing) return;
      landing = begin();
      if (coming) landing.settle();
    },

    frame(dt, still) {
      if (!landing) return;
      seconds += dt;
      const top = host.getBoundingClientRect().top;
      const view = frame(camera, size);
      // Once it stands here it stays, however far the page goes on.
      const was = here;
      here = offer(root, lookAtFlight(view, host, landing.flight, LIGHT), holdAt(top + sky.clientHeight * 0.6, -99, 0.96));
      if (was && !here) {
        // It has gone up the page with the visitor, and comes down again the next time.
        landing = begin();
        coming = false;
        rested = 0;
        seenBefore.delete(root);
      }
      if (!coming && here && top < window.innerHeight * 0.55) coming = true;
      if (still && !landing.down) {
        coming = true;
        landing.settle();
      } else if (coming) landing.go(dt, air);
      if (landing.down) seenBefore.add(root);

      // The word gives under it, as a landing stage would.
      sinking += landing.touch() * metre * 1.1;
      for (let n = 0; n < 4; n++) {
        sinking += ((-900 * (sunk - landing.weight * metre * 0.007) - 20 * sinking) * dt) / 4;
        sunk += (sinking * dt) / 4;
      }
      if (still) [sunk, sinking] = [metre * 0.007, 0];
      word.style.translate = `0 ${sunk.toFixed(2)}px`;

      // Standing with its propellers stopped only its lights change, and a few pictures a second will do.
      const { flight } = landing;
      rested = landing.down && flight.liftSpeed < 0.05 && Math.abs(sinking) < 0.1 ? rested + 1 : 0;
      if (rested > 20 && rested % 6 && !still) return;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!here || (!coming && !escorted())) return;
      const [x, y, z] = flight.position;
      aircraft.draw(view, LIGHT, { flight: { ...flight, position: [x, y - sunk / metre, z] } }, seconds);
    },

    end() {
      listen.abort();
      withdraw(root);
      word.style.translate = "";
      root.removeAttribute("data-near");
      host.style.height = "";
      stage.giveBack();
    },
  };
};

export default makeLanding;
