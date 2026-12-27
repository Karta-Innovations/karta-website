/** A solid canvas fills its place with a picture. A clear one shows the page behind what it draws. */
export type Kind = "solid" | "clear";

export type Surface = { canvas: HTMLCanvasElement; gl: WebGL2RenderingContext };

const COMMON: WebGLContextAttributes = {
  depth: true,
  stencil: false,
  antialias: true,
  premultipliedAlpha: true,
  powerPreference: "high-performance",
  // Drawn by the processor instead of a graphics card, a scene would stutter. The still picture is better.
  failIfMajorPerformanceCaveat: true,
};
export const SURFACES: Record<Kind, WebGLContextAttributes> = {
  solid: { ...COMMON, alpha: false },
  clear: { ...COMMON, alpha: true },
};

declare global {
  interface Window {
    /** A solid one, opened by BootScript while the rest of the page was still on its way. */
    __surface?: Surface;
  }
}

/** Opened ahead of time, for the first scene that asks for its kind. */
const spare = new Map<Kind, Surface>();

/** A canvas to draw on. Returns nothing where live drawing is not possible, or would be slow. */
export function openSurface(kind: Kind): Surface | null {
  if (window.__surface) {
    spare.set("solid", window.__surface);
    delete window.__surface;
  }
  const ready = spare.get(kind);
  spare.delete(kind);
  const canvas = ready && !ready.gl.isContextLost() ? ready.canvas : document.createElement("canvas");
  canvas.className = "live";
  // Asked again, a canvas gives back the context it already has.
  const gl = canvas.getContext("webgl2", SURFACES[kind]);
  return gl && { canvas, gl };
}

/** Finds out whether there is anything to draw on, and keeps it for the scene that needs it. */
export function trySurface(kind: Kind): boolean {
  if (document.documentElement.hasAttribute("data-still")) return false;
  const one = openSurface(kind);
  if (one) spare.set(kind, one);
  return Boolean(one);
}
