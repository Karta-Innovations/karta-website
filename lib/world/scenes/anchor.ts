import { frame } from "../camera";
import { clamp, dot, follow, mix, multiply, normalize, RAD, rotationX, rotationY, scale, smooth, sub, TAU, transform, translation, type V3 } from "../math";
import { within, type Studio } from "../module";
import type { MakeScene } from "../run";
import { borrow } from "../stage";

/**
 * The SkyAnchor module in a dark studio. The pointer carries the light over
 * the metal, a drag turns the module in the hand, and let go it swings back to
 * rest. By keyboard two sliders do the turning
 * (components/world/ModuleHandle.tsx).
 *
 * Where there is a photograph of it on the page (`data-photo`), that is what
 * is seen. Taken hold of, the module turns out of the photograph, exactly where
 * it stood, and when it has come back to rest the photograph returns
 * (`data-held` on the root says which of the two to show).
 *
 * On the homepage tile nobody takes hold of it, because the tile is a link.
 * There it turns its face to the pointer (`data-glance`), and is back in its
 * photograph by the time a click has turned the page.
 */

/** How far it turns either way: far enough to feel solid, never to a side no photograph shows. */
const [TURN, NOD] = [40 * RAD, 26 * RAD];
/** How far it turns to look at the pointer. */
const GLANCE = [26 * RAD, 17 * RAD] as const;
/** How far the lamp comes round for that, for each degree the module turns and tips. Two holds the light in its place on the metal. */
const COMES = [1.96, 2] as const;
const FOV = 17 * RAD;
/** From the middle of the module, about which it turns, to its face. */
const FACE = 17;
/** The photograph: its size, the middle of the module's face in it, and how many of its pixels make a millimetre. */
const PHOTO = { width: 1685, face: [858, 731], scale: 14.2 } as const;
/** Toward the lamp that lights the lower half of the face, as in the photograph. */
const PHOTO_LIGHT: V3 = [0.12, -0.5, 0.86];
/** In the dark of the home page it reflects one low orange lamp and a grey sky, and beside its photograph the white studio that was taken in. */
const DARK: Omit<Studio, "key"> = { keyColour: [1.5, 1.42, 1.32], rimColour: [1.3, 0.13, 0.03], skyColour: [0.33, 0.39, 0.48] };
const DAYLIGHT: Omit<Studio, "key"> = { keyColour: [1.3, 1.3, 1.3], rimColour: [0.5, 0.46, 0.42], skyColour: [0.17, 0.183, 0.3] };

const makeAnchor: MakeScene = async (root, light) => {
  const host = root.querySelector<HTMLElement>("[data-layer='behind']");
  const handle = root.querySelector<HTMLElement>("[data-handle]");
  const photo = root.querySelector<HTMLElement>("[data-photo]");
  const glances = photo !== null && root.dataset.glance !== undefined;
  if (!host || !(handle || glances)) return null;
  const stage = borrow("clear");
  if (!stage) return null;
  const solid = await stage.module();
  const { gl } = stage;

  let size: [number, number] = [1, 1];
  let seconds = 0;
  /** Where it has been turned to, and how fast it is turning, about the upright and the level. */
  let [turn, nod] = photo ? [0, 0] : [-0.62, 0.3];
  let [turning, nodding] = [0, 0];
  let grip: { x: number; y: number } | null = null;
  let touched = -Infinity;
  /** The pointer, in half heights from the middle of the canvas. */
  let pointer: [number, number] | null = null;
  /** Where on the face the light falls, in millimetres, and the way to the lamp that puts it there. */
  let spot: [number, number] = [-70, 10];
  let key: V3 | null = null;
  let scroll = 1;
  /** From the sliders, each from -1 to 1. */
  let set: { turn: number; nod: number } | null = null;
  /** Which way the pointer is from the photograph, each from -1 to 1, and whether the visitor has pressed and is leaving. */
  let toward: [number, number] | null = null;
  let leaving = false;
  const hold = () => {
    if (photo) root.dataset.held = "";
  };

  const listen = new AbortController();
  const on = <K extends keyof HTMLElementEventMap>(target: HTMLElement, type: K, run: (event: HTMLElementEventMap[K]) => void) =>
    target.addEventListener(type, run, { signal: listen.signal, passive: true });
  on(root, "pointermove", (event) => {
    if (event.pointerType === "touch" && !grip) return;
    const box = host.getBoundingClientRect();
    pointer = [(event.clientX - box.left - box.width / 2) / (box.height / 2), (box.top + box.height / 2 - event.clientY) / (box.height / 2)];
    if (glances && !leaving) {
      const middle = photo.getBoundingClientRect();
      toward = [
        clamp((event.clientX - middle.left - middle.width / 2) / (box.width / 2), -1, 1),
        clamp((event.clientY - middle.top - middle.height / 2) / (box.height / 2), -1, 1),
      ];
      hold();
    }
    if (!grip) return;
    // As if a finger had hold of the front of it.
    const reach = host.clientWidth * 0.46;
    const [dx, dy] = [(event.clientX - grip.x) / reach, (event.clientY - grip.y) / reach];
    grip = { x: event.clientX, y: event.clientY };
    set = null;
    turn = clamp(turn + dx, -1.5, 1.5);
    nod = clamp(nod + dy, -1, 1);
    turning = mix(turning, dx * 60, 0.3);
    nodding = mix(nodding, dy * 60, 0.3);
  });
  on(root, "pointerleave", () => {
    if (!grip) pointer = null;
    toward = null;
    leaving = false;
    delete root.dataset.gone;
  });
  if (handle) {
    on(handle, "pointerdown", (event) => {
      handle.setPointerCapture(event.pointerId);
      grip = { x: event.clientX, y: event.clientY };
      [turning, nodding] = [0, 0];
      hold();
    });
    for (const over of ["pointerup", "pointercancel"] as const)
      on(handle, over, (event) => {
        grip = null;
        touched = seconds;
        if (event.pointerType === "touch") pointer = null;
      });
  }
  if (glances) {
    on(root, "pointerdown", () => {
      leaving = true;
      toward = null;
    });
    // The photograph is what glides to the next page, so it is there from this moment.
    on(root, "click", () => {
      [turn, nod, turning, nodding] = [0, 0, 0, 0];
      root.dataset.gone = "";
      delete root.dataset.held;
    });
  }
  root.addEventListener(
    "turn",
    (event) => {
      set = (event as CustomEvent<{ turn: number; nod: number }>).detail;
      touched = seconds;
      hold();
    },
    { signal: listen.signal },
  );

  return {
    resize(ratio) {
      // The lettering on it is fine, so an ordinary screen gets more than its own pixels.
      size = stage.fit(host, clamp(ratio * 1.5, 1, light ? 1.75 : 2));
    },

    frame(dt, still) {
      seconds += dt;
      if (photo && root.dataset.held === undefined && key) return;
      const box = host.getBoundingClientRect();
      const place = photo ? 0 : clamp((box.top + box.height / 2 - window.innerHeight / 2) / window.innerHeight, -1, 1);
      scroll = dt ? follow(scroll, place, 6, dt) : place;

      const rest = set
        ? [set.turn * TURN * 1.2, set.nod * NOD * 1.2]
        : photo
          ? toward
            ? [toward[0] * GLANCE[0], toward[1] * GLANCE[1]]
            : [0, 0]
          : [(-15 + 7 * Math.sin((seconds * TAU) / 17)) * RAD, (7 + 2.4 * Math.sin((seconds * TAU) / 11 + 1)) * RAD];
      if (still && !grip) [turn, nod, turning, nodding] = [rest[0], rest[1], 0, 0];
      else if (leaving) [turn, nod, turning, nodding] = [follow(turn, 0, 28, dt), follow(nod, 0, 28, dt), 0, 0];
      else if (!grip) {
        // Let go, it carries on a little and is drawn back, as if on a soft spring.
        const pull = glances ? 24 : set ? 26 : (photo ? 3 : 1.4) + 4 * smooth(0.6, 3, seconds - touched);
        const drag = glances ? 7.5 : set ? 9 : 2.8;
        turning += ((rest[0] - turn) * pull - turning * drag) * dt;
        nodding += ((rest[1] - nod) * pull - nodding * drag) * dt;
        turn += turning * dt;
        nod += nodding * dt;
        const home = Math.max(Math.abs(turn), Math.abs(nod), Math.abs(turning), Math.abs(nodding)) < 0.012;
        if (photo && home && !toward && (glances || seconds - touched > 0.6)) {
          [turn, nod, turning, nodding] = [0, 0, 0, 0];
          delete root.dataset.held;
        }
      }

      const aspect = size[0] / size[1];
      const tall = Math.tan(FOV / 2);
      // Beside the words it hangs in the middle. Under them it leaves room at the foot for its note.
      const beside = box.width < root.clientWidth * 0.8;
      let away = Math.max((beside ? 69 : 64) / (tall * aspect), 68 / tall);
      let shift: [number, number] = [0, (beside ? 0.02 : -0.1) + scroll * 0.12];
      if (photo) {
        // As large as in the photograph, and over it.
        const place_ = photo.getBoundingClientRect();
        const size_ = place_.width / PHOTO.width;
        away = box.height / (2 * PHOTO.scale * size_ * tall) + FACE;
        const [x, y] = [place_.left + PHOTO.face[0] * size_ - box.left, place_.top + PHOTO.face[1] * size_ - box.top];
        shift = [1 - x / (box.width / 2), y / (box.height / 2) - 1];
        shift[0] *= aspect;
      }
      const view = frame({ eye: [0, 0, away], target: [0, 0, 0], fov: FOV, shift }, size);
      // It comes up the page turned a little away, and looks after the visitor as they leave.
      const model = multiply(rotationX(within(nod - scroll * 0.3, NOD)), rotationY(within(turn - smooth(0.12, 0.9, scroll) * 0.8, TURN)), translation([0, 0, FACE]));

      const wanted: [number, number] = pointer
        ? [clamp(pointer[0] * tall * away, -78, 78), clamp((pointer[1] + shift[1]) * tall * away, -56, 56)]
        : [-22 + 44 * Math.sin((seconds * TAU) / 14 - 1.2), 8 + 20 * Math.sin((seconds * TAU) / 23)];
      const pace = pointer ? 7 : 1.4;
      spot = dt ? [follow(spot[0], wanted[0], pace, dt), follow(spot[1], wanted[1], pace, dt)] : wanted;
      const at = transform(model, [spot[0], spot[1], 0]);
      const normal = transform(model, [0, 0, 1], 0);
      const toEye = normalize(sub(view.eye, at));
      // Brushed metal goes black away from its lamp. For a glance the lamp comes round with it, not quite far enough, and the light slides.
      const toLamp = glances
        ? transform(multiply(rotationX(nod * COMES[1]), rotationY(turn * COMES[0])), PHOTO_LIGHT, 0)
        : photo && !grip && !set ? PHOTO_LIGHT : sub(scale(normal, 2 * dot(normal, toEye)), toEye);
      // In the hand it turns under a light that is slow to follow, so that the light runs over the metal.
      if (!key) key = photo ? PHOTO_LIGHT : toLamp;
      else if (dt) key = key.map((from, n) => follow(from, toLamp[n], glances ? 14 : grip || photo ? 2.4 : 9, dt)) as V3;
      else if (still) key = toLamp;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      solid.draw(view, model, { key, ...(photo ? DAYLIGHT : DARK) });
    },

    end() {
      listen.abort();
      stage.giveBack();
    },
  };
};

export default makeAnchor;
