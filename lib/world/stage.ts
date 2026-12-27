import { createAircraft, type Aircraft } from "./aircraft";
import type { GL } from "./gl";
import { createLand, type Land, type LandDetail } from "./land";
import { createModule, type Module } from "./module";
import { createStrokes, type Strokes } from "./strokes";
import { openSurface, type Kind, type Surface } from "./surface";

/**
 * Canvases for the live scenes. Browsers allow only a few drawing contexts at
 * once and each takes time to set up, so a page keeps one of each kind and the
 * scenes borrow them in turn, with whatever the last one had built inside.
 */
export type Stage = {
  canvas: HTMLCanvasElement;
  gl: GL;
  land(detail: LandDetail): Promise<Land>;
  aircraft(shadow: number): Promise<Aircraft>;
  strokes(): Promise<Strokes>;
  module(): Promise<Module>;
  /** Puts the canvas into an element, at its size. Returns the size in the canvas's own pixels. */
  fit(host: HTMLElement, ratio: number): [number, number];
  /** Takes it out of the page again, for the next scene. */
  giveBack(): void;
};

type Held = Surface & { made: Map<string, Promise<unknown>>; lent: boolean; retire?: ReturnType<typeof setTimeout> };
const held: Record<Kind, Held[]> = { solid: [], clear: [] };

/** How long an unused canvas is kept before its memory is handed back. */
const KEEP = 45_000;

function open(kind: Kind): Held | null {
  const surface = openSurface(kind);
  if (!surface) return null;
  const one: Held = { ...surface, made: new Map(), lent: false };
  one.canvas.addEventListener("webglcontextlost", () => forget(kind, one));
  return one;
}

function forget(kind: Kind, one: Held) {
  clearTimeout(one.retire);
  held[kind] = held[kind].filter((other) => other !== one);
}

/** Returns nothing where live drawing is not possible, or would be slow. */
export function borrow(kind: Kind): Stage | null {
  let one = held[kind].find((other) => !other.lent && !other.gl.isContextLost());
  if (!one) {
    const fresh = open(kind);
    if (!fresh) return null;
    held[kind].push((one = fresh));
  }
  const { canvas, gl, made } = one;
  const mine = one;
  clearTimeout(mine.retire);
  mine.lent = true;

  const once = <T>(name: string, make: () => Promise<T>) => {
    if (!made.has(name)) made.set(name, make());
    return made.get(name) as Promise<T>;
  };
  return {
    canvas,
    gl,
    land: (detail) => once(`land ${detail.size}`, () => createLand(gl, detail)),
    aircraft: (shadow) => once(`aircraft ${shadow}`, () => createAircraft(gl, shadow)),
    strokes: () => once("strokes", async () => createStrokes(gl)),
    module: () => once("module", () => createModule(gl)),
    fit(host, ratio) {
      if (canvas.parentElement !== host) host.append(canvas);
      const width = Math.max(1, Math.round(host.clientWidth * ratio));
      const height = Math.max(1, Math.round(host.clientHeight * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      return [width, height];
    },
    giveBack() {
      canvas.remove();
      mine.lent = false;
      mine.retire = setTimeout(() => {
        forget(kind, mine);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }, KEEP);
    },
  };
}
