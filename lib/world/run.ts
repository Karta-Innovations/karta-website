import { isPaused, onPause } from "./pause";
import { trySurface, type Kind } from "./surface";

export type Scene = {
  /**
   * Moves everything on by `dt` seconds, never more than a twentieth, and
   * draws it. While the visitor holds the scenes still, `still` is set: what
   * they change is then shown where it ends up, without the way there.
   */
  frame(dt: number, still: boolean): void;
  /** Its place in the page changed size, or it should draw with more or fewer pixels. */
  resize(ratio: number): void;
  /** Gives back what it borrowed. */
  end(): void;
};

/** `light` asks for the version a phone can keep up with. Returns nothing where the scene cannot be drawn. */
export type MakeScene = (root: HTMLElement, light: boolean) => Promise<Scene | null>;

export type SceneEntry = {
  build: keyof typeof import("./engine").BUILD;
  /** The canvases it draws on. Scenes that need the same kind take turns. One drawn "aside", and the "escort", each have a clear canvas to themselves. */
  needs: readonly Need[];
  /** Runs only where this holds, on top of what holds for all of them. */
  media?: string;
  /** Only a flourish, so it is made the first time a pointer comes over it and not in advance. */
  onDemand?: boolean;
};

type Need = Kind | "aside" | "escort";

const WELCOME = "(prefers-reduced-motion: no-preference)";
const HANDHELD = "(pointer: coarse), (max-width: 700px)";
/** What a visitor does in a scene that calls for a new picture even while it is held still. */
const CHANGES = ["pointermove", "input", "turn", "offset", "step", "goal"];
/** How near the screen a scene is made ready, as a share of the screen's height. */
const AHEAD = 0.7;

/** The visitor's browser asks for less data, so the still picture is what they get. */
const thrifty = () => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

/** Waits for a moment in which the browser has nothing else to do, or for the longest it may take. */
const spareMoment = (timeout: number) =>
  new Promise<void>((done) => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(() => done(), { timeout });
    else setTimeout(done, 200);
  });

let possible: Promise<boolean> | null = null;
/** Asked once, and early: where live drawing is not possible, the still picture need not wait to be complete. */
const canDraw = (need: Need) =>
  (possible ??= new Promise<number>((painted) => requestAnimationFrame(() => requestAnimationFrame(painted)))
    .then(() => spareMoment(600))
    .then(() => trySurface(need === "solid" ? "solid" : "clear")));

let settled: Promise<void> | null = null;
/** The page comes first: no scene is made until it has loaded and there is a moment to spare. */
const whenSettled = () =>
  (settled ??= new Promise<unknown>((loaded) => {
    if (document.readyState === "complete") loaded(null);
    else window.addEventListener("load", loaded, { once: true });
  }).then(() => spareMoment(1500)));

type Runner = { needs: readonly Need[]; near: boolean; running: boolean; shown(): number; start(): void; stop(): void };
const runners = new Set<Runner>();
let contested = false;
let sharing = 0;

/** Gives the canvases to whichever scenes have the most of the screen. What a scene holds already counts a little more. */
function share() {
  sharing = 0;
  const near = [...runners].filter((one) => one.near);
  const order = near.map((one) => ({ one, size: one.shown() + (one.running ? 48 : 0) })).sort((a, b) => b.size - a.size);
  const taken = new Set<Need>();
  const chosen = new Set<Runner>();
  for (const { one } of order) {
    if (one.needs.some((kind) => taken.has(kind))) continue;
    one.needs.forEach((kind) => taken.add(kind));
    chosen.add(one);
  }
  contested = chosen.size < near.length;
  // First those that stop, so that what they held is free.
  for (const one of runners) if (one.running && !chosen.has(one)) one.stop();
  for (const one of chosen) if (!one.running) one.start();
}
const shareSoon = () => (sharing ||= requestAnimationFrame(share));
const onScroll = () => {
  if (contested) shareSoon();
};

/**
 * Runs a live scene while its element is on the screen. The page is complete
 * without it: a still picture stands in its place, and `data-live` tells the
 * stylesheet that the scene is to come ("soon"), has taken over ("on"), or
 * never will ("off"). It is made shortly before it is needed, stands still when out of
 * sight, and draws fewer pixels, or gives up, where the machine cannot keep
 * pace.
 */
export function runScene(root: HTMLElement, { build, needs, media = "all", onDemand = false }: SceneEntry): () => void {
  const welcome = window.matchMedia(WELCOME);
  const suits = window.matchMedia(media);
  const handheld = window.matchMedia(HANDHELD);
  // The part of the element that has to be seen. The rest may be covered by something else.
  const stage = root.querySelector<HTMLElement>("[data-measure]") ?? root;
  let scene: Scene | null = null;
  let turn = 0;
  let seen = false;
  let gaveUp = thrifty();
  let request = 0;
  let redraw = 0;
  let last = 0;
  let quality = 1;
  let times: number[] = [];

  const ratio = () => Math.min(window.devicePixelRatio || 1, handheld.matches ? 1.75 : 2) * quality;

  const waiting = () => {
    if (gaveUp) root.dataset.live = "off";
    else if (welcome.matches && suits.matches) root.dataset.live = "soon";
    else delete root.dataset.live;
  };
  const drop = () => {
    turn++;
    cancelAnimationFrame(request);
    request = 0;
    scene?.end();
    scene = null;
    waiting();
  };
  const giveUp = () => {
    gaveUp = true;
    drop();
  };

  const draw = (dt: number) => {
    if (!scene) return;
    scene.frame(dt, isPaused());
    if (root.dataset.live !== "on") root.dataset.live = "on";
  };

  /** Looks at the pace of the last frames, and draws fewer pixels if it was too slow. */
  const judge = () => {
    if (times.length < 45) return;
    const middle = times.sort((a, b) => a - b)[times.length >> 1];
    times = [];
    if (middle < 23) return;
    if (quality > 0.5) {
      quality *= middle > 40 ? 0.6 : 0.8;
      scene?.resize(ratio());
      draw(0);
    } else if (middle > 48) giveUp();
  };

  const tick = (now: number) => {
    request = 0;
    if (!scene) return;
    // A frame is stamped with when it began, which can be a hair before the clock was last read.
    const passed = Math.max(0, now - last);
    last = now;
    draw(Math.min(0.05, passed / 1000));
    // A window that is not in use is given few frames, which says nothing about the machine.
    if (!document.hasFocus()) times = [];
    else if (passed < 200) times.push(passed);
    judge();
    go();
  };
  const go = () => {
    if (!scene || request) return;
    if (seen && !isPaused() && !document.hidden) request = requestAnimationFrame(tick);
    else times = [];
  };
  const wake = () => {
    last = performance.now();
    go();
  };

  const onChange = () => {
    if (!scene || !isPaused() || redraw) return;
    redraw = requestAnimationFrame(() => {
      redraw = 0;
      if (isPaused()) draw(0);
    });
  };

  const make = async () => {
    if (scene || gaveUp || !welcome.matches || !suits.matches) return;
    const mine = ++turn;
    const able = await canDraw(needs[0]);
    if (mine !== turn) return;
    if (!able) return giveUp();
    await whenSettled();
    if (mine !== turn) return;
    const { BUILD } = await import("./engine");
    const { default: makeScene } = await BUILD[build]();
    if (mine !== turn) return;
    const made = await makeScene(root, handheld.matches);
    if (mine !== turn) made?.end();
    else if (!made) giveUp();
    else {
      scene = made;
      scene.resize(ratio());
      // Its first picture, which stays if the visitor has asked for stillness.
      draw(0);
      wake();
    }
  };
  const attempt = () =>
    void make().catch((reason: unknown) => {
      giveUp();
      if (process.env.NODE_ENV !== "production") console.error(reason);
    });

  const runner: Runner = {
    needs,
    near: false,
    running: false,
    shown() {
      const { top } = root.getBoundingClientRect();
      const bottom = top + stage.offsetHeight;
      return Math.min(bottom, window.innerHeight) - Math.max(top, 0);
    },
    start() {
      runner.running = true;
      attempt();
    },
    stop() {
      runner.running = false;
      drop();
    },
  };
  const retry = () => {
    if (runner.running) attempt();
  };

  let wanted = !onDemand;
  let within = false;
  const consider = () => {
    runner.near = within && wanted;
    shareSoon();
  };
  const approach = new IntersectionObserver(
    ([entry]) => {
      within = entry.isIntersecting;
      consider();
    },
    { rootMargin: `${AHEAD * 100}% 0px` },
  );
  const onEnter = () => {
    if (wanted) return;
    wanted = true;
    consider();
  };
  const sight = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (seen && isPaused()) draw(0);
    wake();
  });
  const sizes = new ResizeObserver(() => {
    if (!scene) return;
    scene.resize(ratio());
    // A canvas that changes size is empty until it is drawn on again.
    draw(0);
  });
  const onMedia = () => {
    if (!welcome.matches || !suits.matches) return drop();
    if (!scene) waiting();
    retry();
  };
  const onLost = () => {
    drop();
    // The browser took the graphics card away. Try once more when things are calm.
    setTimeout(retry, 1500);
  };

  waiting();
  if (!runners.size) window.addEventListener("scroll", onScroll, { passive: true });
  runners.add(runner);
  approach.observe(root);
  sight.observe(root);
  sizes.observe(root);
  welcome.addEventListener("change", onMedia);
  suits.addEventListener("change", onMedia);
  document.addEventListener("visibilitychange", wake);
  root.addEventListener("webglcontextlost", onLost, true);
  for (const type of CHANGES) root.addEventListener(type, onChange, { passive: true });
  root.addEventListener("pointerenter", onEnter, { passive: true });
  const unpause = onPause(() => {
    // Held still, each scene shows its own aircraft, wherever the escort was (escort.ts).
    if (seen && isPaused()) draw(0);
    wake();
  });

  return () => {
    runners.delete(runner);
    if (!runners.size) window.removeEventListener("scroll", onScroll);
    runner.running = false;
    drop();
    delete root.dataset.live;
    shareSoon();
    approach.disconnect();
    sight.disconnect();
    sizes.disconnect();
    welcome.removeEventListener("change", onMedia);
    suits.removeEventListener("change", onMedia);
    document.removeEventListener("visibilitychange", wake);
    root.removeEventListener("webglcontextlost", onLost, true);
    for (const type of CHANGES) root.removeEventListener(type, onChange);
    root.removeEventListener("pointerenter", onEnter);
    cancelAnimationFrame(redraw);
    unpause();
  };
}
