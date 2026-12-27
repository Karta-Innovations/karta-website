import { clamp, mix, randomFrom, smooth, type V3 } from "./math";
import { OUTLINE, STROKES } from "./name-shape";
import { isPaused } from "./pause";

/**
 * Writes the company's name in light, the way a lamp moved through the dark
 * writes on a long exposure. The tip is almost white, what it leaves cools
 * through orange to the white of the type, and the whole takes about as long
 * as a hand would. Afterwards the letters warm up again under the pointer.
 *
 * It draws over the real letters and leaves them to stand by themselves as
 * soon as there is nothing more to add.
 */

/** The canvas reaches past the letters for the glow: its corner from the start of the baseline and its size, in type sizes. The stylesheet places it by the same numbers. */
const FRAME = { x: -0.2, y: -1.1, width: 2, height: 1.4 };
/** How long the writing takes, and the light to cool, in seconds. */
const [WRITING, COOLING] = [3.3, 1.25];
/** How long a place stays warm after the pointer has passed. */
const WARM = 1.6;

/** What the light looks like after some of its time: nearly white, then the company's orange, then the colour of the type. */
const COLOURS: [at: number, colour: V3][] = [
  [0, [255, 244, 240]],
  [0.1, [255, 185, 165]],
  [0.32, [255, 79, 31]],
  [0.62, [249, 162, 137]],
  [1, [242, 244, 243]],
];
const colourAt = (t: number) => {
  const n = Math.max(1, COLOURS.findIndex(([at]) => at >= t));
  const [[a, from], [b, to]] = [COLOURS[n - 1], COLOURS[n]];
  const k = clamp((t - a) / (b - a));
  return `rgb(${from.map((c, i) => Math.round(mix(c, to[i], k))).join(" ")})`;
};
const SHADES = Array.from({ length: 48 }, (_, n) => colourAt(n / 47));

type Step = { x: number; y: number; half: number; at: number; first: boolean; flat: boolean };

/** When the pen is where. A hand slows down in the bends and at either end of a stroke, and lifts between strokes. */
function schedule(): Step[] {
  const steps: Step[] = [];
  let clock = 0;
  for (const { flat, steps: numbers } of STROKES) {
    const points = Array.from({ length: numbers.length / 3 }, (_, n) => ({ x: numbers[n * 3], y: numbers[n * 3 + 1], half: numbers[n * 3 + 2] }));
    const way = (n: number) => Math.atan2(points[n + 1].y - points[n].y, points[n + 1].x - points[n].x);
    points.forEach((point, n) => {
      if (n) {
        const length = Math.hypot(point.x - points[n - 1].x, point.y - points[n - 1].y);
        const turn = n < points.length - 1 ? Math.abs(Math.atan2(Math.sin(way(n) - way(n - 1)), Math.cos(way(n) - way(n - 1)))) : 0;
        const bend = (turn / Math.max(length, 1)) * 90;
        const ends = mix(0.35, 1, smooth(0, 4, Math.min(n, points.length - 1 - n) + 0.5));
        clock += length / (ends * (1 + 0.5 * smooth(500, 1500, points.length * 24)) * (0.45 + bend) ** (-1 / 3));
      }
      steps.push({ ...point, at: clock, first: n === 0, flat: n <= flat });
    });
    clock += 130;
  }
  const whole = steps[steps.length - 1].at;
  // Each step in two, so that the light changes too finely to see the joins.
  return steps.flatMap((step, n) => {
    const timed = { ...step, at: (step.at / whole) * WRITING };
    if (step.first) return [timed];
    const before = steps[n - 1];
    const half = (key: "x" | "y" | "half") => (step[key] + before[key]) / 2;
    return [{ ...timed, x: half("x"), y: half("y"), half: half("half"), at: (((step.at + before.at) / 2) / whole) * WRITING }, timed];
  });
}

export type Writer = {
  /** Writes it from the beginning. */
  write(): void;
  end(): void;
};

/** `place` is the element with the letters in it. It carries `data-written` while they stand on their own. */
export function createWriter(place: HTMLElement, canvas: HTMLCanvasElement): Writer | null {
  const context = canvas.getContext("2d");
  if (!context) return null;
  const c = context;
  const outline = new Path2D(OUTLINE);
  const steps = schedule();
  const random = randomFrom(3);
  let began = -Infinity;
  let request = 0;
  let writing = false;
  let warmth: { x: number; y: number; at: number }[] = [];
  let last: { x: number; y: number } | null = null;

  /** A soft round light, drawn once and used everywhere. */
  const glow = document.createElement("canvas");
  glow.width = glow.height = 128;
  const g = glow.getContext("2d")!;
  const shine = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, strength] of [[0, 1], [0.18, 0.62], [0.42, 0.2], [0.7, 0.05], [1, 0]]) shine.addColorStop(at, `rgb(255 79 31 / ${strength})`);
  g.fillStyle = shine;
  g.fillRect(0, 0, 128, 128);
  const light = (x: number, y: number, reach: number, strength: number) => {
    if (strength <= 0.004) return;
    c.globalAlpha = Math.min(1, strength);
    c.drawImage(glow, x - reach, y - reach, reach * 2, reach * 2);
  };

  /** Sizes the canvas to the letters and lets the drawing be done in thousandths of their size. */
  const measure = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const [width, height] = [Math.round(canvas.clientWidth * ratio), Math.round(canvas.clientHeight * ratio)];
    if (canvas.width !== width || canvas.height !== height) [canvas.width, canvas.height] = [width, height];
    const unit = width / (FRAME.width * 1000);
    c.setTransform(unit, 0, 0, unit, -FRAME.x * 1000 * unit, -FRAME.y * 1000 * unit);
  };
  const wipe = () => c.clearRect(FRAME.x * 1000, FRAME.y * 1000, FRAME.width * 1000, FRAME.height * 1000);

  function drawLetters(now: number) {
    // The glow it throws on the night around it.
    c.globalCompositeOperation = "lighter";
    steps.forEach(({ x, y, half, at }, n) => {
      const age = (now - at) / COOLING;
      if (age > 0 && age < 0.9 && n % 4 === 0) light(x, y, half * 4.6, 0.17 * (1 - age / 0.9) ** 2);
    });
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.save();
    c.clip(outline);
    let tip: { x: number; y: number; half: number } | null = null;
    for (let n = 1; n < steps.length; n++) {
      const [a, b] = [steps[n - 1], steps[n]];
      if (a.at > now) break;
      if (b.first) continue;
      const done = clamp((now - a.at) / Math.max(1e-4, b.at - a.at));
      const end = { x: mix(a.x, b.x, done), y: mix(a.y, b.y, done), half: mix(a.half, b.half, done) };
      c.strokeStyle = SHADES[Math.round(clamp((now - b.at) / COOLING) * 47)];
      c.lineWidth = end.half * 2;
      c.lineCap = b.flat ? "butt" : "round";
      c.beginPath();
      // Square ends would leave a hair between one step and the next, so each begins a little early.
      const early = b.flat && !a.first ? 5 / Math.hypot(b.x - a.x, b.y - a.y) : 0;
      c.moveTo(a.x - (b.x - a.x) * early, a.y - (b.y - a.y) * early);
      c.lineTo(end.x, end.y);
      c.stroke();
      if (done < 1) tip = end;
    }
    c.restore();
    if (!tip) return;
    c.globalCompositeOperation = "lighter";
    const flicker = 0.92 + 0.08 * random();
    light(tip.x, tip.y, tip.half * 5.5, 0.75 * flicker);
    const core = c.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, tip.half * 1.15);
    core.addColorStop(0, "rgb(255 247 244 / 1)");
    core.addColorStop(0.45, "rgb(255 200 184 / 0.75)");
    core.addColorStop(1, "rgb(255 110 70 / 0)");
    c.globalAlpha = flicker;
    c.fillStyle = core;
    c.fillRect(tip.x - tip.half * 1.2, tip.y - tip.half * 1.2, tip.half * 2.4, tip.half * 2.4);
    c.globalCompositeOperation = "source-over";
  }

  function drawWarmth(now: number) {
    const strength = (at: number) => clamp(1 - (now - at) / WARM) ** 1.6;
    c.globalCompositeOperation = "lighter";
    for (const { x, y, at } of warmth) light(x, y, 260, 0.075 * strength(at));
    c.globalCompositeOperation = "source-over";
    c.save();
    c.clip(outline);
    for (const { x, y, at } of warmth) light(x, y, 190, 0.8 * strength(at));
    c.restore();
  }

  const frame = () => {
    request = 0;
    const now = performance.now() / 1000;
    warmth = warmth.filter(({ at }) => now - at < WARM);
    measure();
    wipe();
    if (writing) {
      drawLetters(now - began);
      if (now - began > WRITING + COOLING) {
        writing = false;
        place.dataset.written = "";
        wipe();
      }
    }
    if (warmth.length) drawWarmth(now);
    c.globalAlpha = 1;
    if (writing || warmth.length) request = requestAnimationFrame(frame);
  };
  const go = () => (request ||= requestAnimationFrame(frame));

  const listen = new AbortController();
  place.addEventListener(
    "pointermove",
    (event) => {
      if (isPaused()) return;
      const box = canvas.getBoundingClientRect();
      const [x, y] = [((event.clientX - box.left) / box.width * FRAME.width + FRAME.x) * 1000, ((event.clientY - box.top) / box.height * FRAME.height + FRAME.y) * 1000];
      if (last && Math.hypot(x - last.x, y - last.y) < 34) return;
      last = { x, y };
      warmth.push({ x, y, at: performance.now() / 1000 });
      if (warmth.length > 60) warmth.shift();
      go();
    },
    { signal: listen.signal, passive: true },
  );

  return {
    write() {
      if (writing) return;
      writing = true;
      began = performance.now() / 1000 + 0.05;
      delete place.dataset.written;
      go();
    },
    end() {
      listen.abort();
      cancelAnimationFrame(request);
      place.dataset.written = "";
    },
  };
}
