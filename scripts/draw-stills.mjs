#!/usr/bin/env node
/**
 * Draws the still pictures that stand in for the live scenes, with the scenes'
 * own code: public/imagery/drawn/. Run it when the land, the light or the
 * aircraft changes, or the live opening will no longer take over from its
 * still picture unseen.
 *
 *   npm run dev                                   # the lake and the landing are taken from the running site
 *   node scripts/draw-stills.mjs                 # everything
 *   node scripts/draw-stills.mjs opening         # or some of: opening, lake, landing
 *   OUT=/tmp/try node scripts/draw-stills.mjs    # somewhere else, to compare first
 *
 * The lake is one moment of a flight and so a little different every time: look
 * at it, and draw it again if an aircraft stands badly. The propellers of the
 * landed aircraft come to rest differently too. Where a line of numbers follows
 * a picture, the stylesheet has to say the same.
 *
 * Needs Node 22, a graphics card, and Chrome (CHROME=/path/to/chrome). If Chrome
 * finds no graphics card on Linux, try ANGLE=gl-egl.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";
import ts from "typescript";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = process.env.OUT ?? join(root, "public", "imagery", "drawn");
const site = process.env.SITE ?? "http://localhost:3000";
const wanted = process.argv.slice(2);
const wants = (part) => !wanted.length || wanted.includes(part);
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

mkdirSync(out, { recursive: true });
const work = mkdtempSync(join(tmpdir(), "karta-stills-"));

/* A browser, driven over its own debugging protocol. */

const chrome = spawn(
  process.env.CHROME ?? "google-chrome",
  [
    "--headless=new",
    "--remote-debugging-port=0",
    `--user-data-dir=${join(work, "profile")}`,
    "--no-first-run",
    "--hide-scrollbars",
    "--force-color-profile=srgb",
    "--allow-file-access-from-files",
    "--ignore-gpu-blocklist",
    "--enable-gpu",
    ...(process.platform === "linux" ? [`--use-angle=${process.env.ANGLE ?? "vulkan"}`] : []),
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);
process.once("exit", () => {
  chrome.kill("SIGKILL");
  rmSync(work, { recursive: true, force: true, maxRetries: 5 });
});

const address = await new Promise((found, failed) => {
  let said = "";
  chrome.once("error", failed);
  chrome.stderr.on("data", (part) => {
    said += part;
    const match = /ws:\/\/\S+/.exec(said);
    if (match) found(match[0]);
  });
});
const socket = new WebSocket(address);
await new Promise((open) => socket.addEventListener("open", open, { once: true }));

let last = 0;
const waiting = new Map();
socket.addEventListener("message", ({ data }) => {
  const { id, result, error } = JSON.parse(data);
  const one = waiting.get(id);
  waiting.delete(id);
  if (error) one?.failed(new Error(error.message));
  else one?.done(result);
});
const tell = (method, params = {}, sessionId = undefined) =>
  new Promise((done, failed) => {
    waiting.set(++last, { done, failed });
    socket.send(JSON.stringify({ id: last, method, params, sessionId }));
  });

async function openPage(url, { width, height, sharpness = 1 }) {
  const { targetId } = await tell("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await tell("Target.attachToTarget", { targetId, flatten: true });
  const send = (method, params) => tell(method, params, sessionId);
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: sharpness, mobile: false });
  await send("Page.enable");
  await send("Page.navigate", { url });
  const ask = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  return {
    ask,
    async until(expression, what) {
      for (let tries = 0; tries < 300; tries++) {
        if (await ask(expression).catch(() => false)) return;
        await pause(100);
      }
      throw new Error(`Waited in vain for ${what}.`);
    },
    async picture() {
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      return Buffer.from(data, "base64");
    },
    clear: () => send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } }),
    close: () => tell("Target.closeTarget", { targetId }),
  };
}

const save = async (name, picture) => {
  const { width, height, size } = await picture.toFile(join(out, name));
  console.log(`${name.padEnd(24)} ${width} × ${height}  ${Math.round(size / 1024)} KB`);
};

/** The box around what is drawn in a picture that is otherwise empty, with a margin. */
async function outline(picture, margin) {
  const { data, info } = await sharp(picture).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  let [left, top, right, bottom] = [width, height, 0, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * channels + 3] <= 6) continue;
      [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
    }
  }
  return { left: left - margin, top: top - margin, width: right - left + 2 * margin + 1, height: bottom - top + 2 * margin + 1 };
}

/* The opening: the land, and the aircraft by itself, at the first moment of the scene. */

if (wants("opening")) {
  const from = join(root, "lib", "world");
  const to = join(work, "world");
  for (const file of readdirSync(from, { recursive: true }).filter((name) => name.endsWith(".ts"))) {
    const { outputText } = ts.transpileModule(readFileSync(join(from, file), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    });
    mkdirSync(dirname(join(to, file)), { recursive: true });
    writeFileSync(join(to, file.replace(/\.ts$/, ".js")), outputText.replace(/(from\s+["'])(\.\.?\/[^"']+)(["'])/g, "$1$2.js$3"));
  }
  writeFileSync(
    join(to, "index.html"),
    `<!doctype html><script type="module">
      import { LIGHTS, mixLight } from "./air.js";
      import { createAircraft } from "./aircraft.js";
      import { frame } from "./camera.js";
      import { airborne } from "./flight.js";
      import { createLand, FULL_LAND } from "./land.js";
      import { COURSE, entry, heroCamera, START, station } from "./scenes/hero-view.js";
      import { SURFACES } from "./surface.js";

      const open = (kind) => {
        const canvas = document.createElement("canvas");
        return [canvas, canvas.getContext("webgl2", { ...SURFACES[kind], preserveDrawingBuffer: true })];
      };
      const [solid, one] = open("solid");
      const [clear, two] = open("clear");
      const [land, aircraft] = await Promise.all([createLand(one, FULL_LAND), createAircraft(two, 4096)]);

      window.land = (width, height, narrow) => {
        Object.assign(solid, { width, height });
        land.draw(frame(heroCamera(START, narrow), [width, height]), LIGHTS.dusk, 0, { lamps: 0.5, mist: 0.5, mirror: true });
        return solid.toDataURL("image/png");
      };
      window.aircraft = (width, height, narrow, bank, aileron, coming) => {
        Object.assign(clear, { width, height });
        two.viewport(0, 0, width, height);
        two.clearColor(0, 0, 0, 0);
        two.clear(two.COLOR_BUFFER_BIT | two.DEPTH_BUFFER_BIT);
        const come = entry(narrow);
        const [right, up, ahead] = coming ? come.place : station(narrow);
        const [east, north] = [Math.sin(COURSE), Math.cos(COURSE)];
        const place = [START[0] + right * north + ahead * east, START[1] + up, START[2] + right * east - ahead * north];
        const flight = { ...airborne(place, COURSE + (coming ? come.turned : 0)), flex: 0.035, noseAngle: 1.1, bank: coming ? come.bank : bank, aileron };
        // In the dark it is lit as the live one is when it begins.
        const light = coming ? mixLight(LIGHTS.dusk, LIGHTS.night, 0.85) : LIGHTS.dusk;
        aircraft.draw(frame(heroCamera(START, narrow), [width, height]), light, { flight, glow: coming ? 2 : 1 }, 0.02);
        return clear.toDataURL("image/png");
      };
      window.ready = true;
    </script>`,
  );
  const page = await openPage(pathToFileURL(join(to, "index.html")).href, { width: 800, height: 600 });
  await page.until("window.ready", "the land and the aircraft");
  const draw = async (call) => Buffer.from((await page.ask(call)).split(",")[1], "base64");
  const photograph = { quality: 90, chromaSubsampling: "4:4:4", progressive: true };

  // Drawn at twice the size, so that every edge is clean.
  await save("land.jpg", sharp(await draw("land(5600, 2400, 0)")).resize(2800, 1200).jpeg(photograph));
  await save("land-narrow.jpg", sharp(await draw("land(2520, 2800, 1)")).resize(1260, 1400).jpeg(photograph));

  /** Cuts the aircraft out, and says where the stylesheet has to put it (.hero__aircraft and .hero__coming in app/styles/home.css). */
  const cut = async (name, [width, height, ...rest], widest) => {
    const drawn = await draw(`aircraft(${[width, height, ...rest].join()})`);
    const box = await outline(drawn, 24);
    await save(name, sharp(drawn).extract(box).resize({ width: widest, withoutEnlargement: true }).png({ compressionLevel: 9 }));
    const share = (pixels) => `${((pixels / height) * 100).toFixed(1)}svh`;
    console.log(`${"".padEnd(24)} top ${share(box.top)}, left 50% + ${share(box.left - width / 2)}, width ${share(box.width)}`);
  };
  await cut("aircraft.png", [3840, 2400, 0, -0.12, -0.15], 1400);
  await cut("aircraft-narrow.png", [1560, 3376, 1, -0.1, -0.12], 900);
  await cut("coming.png", [3840, 2400, 0, 0, 0, true], 1400);
  await cut("coming-narrow.png", [1560, 3376, 1, 0, 0, true], 900);

  // Both together, for the social card of the homepage.
  const card = [2400, 1260];
  const over = await draw(`aircraft(${card}, 0, -0.12, -0.15)`);
  await save("card.jpg", sharp(await draw(`land(${card}, 0)`)).composite([{ input: over }]).jpeg(photograph));
  await page.close();
}

/* The other two are taken from the site itself, as a visitor sees them, with everything else out of the way. */

async function visit(section, live, size) {
  const page = await openPage(site, size);
  await page.until(`document.querySelector("${section}")`, `${section} on ${site}`);
  await page.until("document.documentElement.hasAttribute('data-hydrated')", "the page's script");
  await page.ask(`document.querySelector("${section}").scrollIntoView({ behavior: "instant" })`);
  await page.until(`document.querySelector("${live}").dataset.live === "on"`, "the live scene");
  return page;
}
const only = (page, styles) =>
  page.ask(`document.head.append(Object.assign(document.createElement("style"), { textContent: ${JSON.stringify(styles)} }))`);

if (wants("lake")) {
  const lake = async (name, window, [width, height], after) => {
    const page = await visit(".tenere__stage", ".tenere__stage", window);
    await only(page, "body * { visibility: hidden !important } .tenere__air canvas { visibility: visible !important }");
    await pause(after);
    await save(name, sharp(await page.picture()).resize(width, height).jpeg({ quality: 82, chromaSubsampling: "4:4:4", progressive: true }));
    await page.close();
  };
  await lake("night-lake.jpg", { width: 1600, height: 1000, sharpness: 1.5 }, [2000, 1250], 1700);
  await lake("night-lake-low.jpg", { width: 1400, height: 667, sharpness: 1.75 }, [2000, 953], 1700);
  await lake("night-lake-narrow.jpg", { width: 390, height: 844, sharpness: 3 }, [960, 2078], 4000);
}

if (wants("landing")) {
  const word = `[...document.querySelectorAll(".cta__title .words__line:last-child > span")].at(-1)`;
  /** Cuts the aircraft out, and says where the stylesheet has to hang it, by the size of the letters (.cta__title in app/styles/home.css). */
  const landed = async (name, window) => {
    const page = await visit(".cta", ".cta__live", window);
    // Held still, the scene shows how it ends.
    await page.ask(`[...document.querySelectorAll(".cta__note button")].find((one) => /pause/i.test(one.textContent)).click()`);
    await pause(1500);
    await page.ask(`document.querySelector(".cta__live").dispatchEvent(new Event("goal"))`);
    await pause(900);
    const [left, bottom, letters] = await page.ask(`(() => {
      const box = ${word}.getBoundingClientRect();
      return [box.left, box.bottom, parseFloat(getComputedStyle(${word}).fontSize)];
    })()`);
    await only(page, "html, body { background: none !important } * { visibility: hidden !important } .cta__air canvas { visibility: visible !important }");
    await page.clear();
    await pause(400);
    const drawn = await page.picture();
    const box = await outline(drawn, 3);
    await save(name, sharp(drawn).extract(box).resize({ width: 800, withoutEnlargement: true }).webp({ quality: 86, alphaQuality: 95 }));
    const share = (pixels) => `${(pixels / letters).toFixed(3)}em`;
    const at = (pixels) => pixels / window.sharpness;
    console.log(`${"".padEnd(24)} left ${share(at(box.left) - left)}, bottom ${share(bottom - at(box.top + box.height))}, width ${share(at(box.width))}`);
    await page.close();
  };
  await landed("landed.webp", { width: 1440, height: 900, sharpness: 2 });
  await landed("landed-narrow.webp", { width: 390, height: 844, sharpness: 3 });
}

/* The browser writes to its folder until it has closed, and only then can the folder go. */
const closed = new Promise((done) => chrome.once("exit", done));
tell("Browser.close").catch(() => {});
await Promise.race([closed, pause(5000)]);
process.exit(0);
