import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { Mark } from "@/components/brand/Mark";
import { Wordmark } from "@/components/brand/Wordmark";

/**
 * Social cards: a picture from the page, the mark, and the page's own line.
 * Drawn once, at build. They are JPEGs because some apps drop a preview
 * picture much over 300 KB, and a photograph as PNG is several times that.
 */

export const CARD_SIZE = { width: 1200, height: 630 };
export const CARD_TYPE = "image/jpeg";

const TONES = {
  night: {
    ground: "#14191b",
    ink: "#f2f4f3",
    soft: "rgba(242, 244, 243, 0.82)",
    shade:
      "linear-gradient(to right, rgba(20, 25, 27, 0.78), rgba(20, 25, 27, 0.42) 50%, rgba(20, 25, 27, 0) 88%), linear-gradient(to top, rgba(20, 25, 27, 0.8), rgba(20, 25, 27, 0) 72%)",
  },
  mist: { ground: "#e4e8e7", ink: "#14191b", soft: "rgba(20, 25, 27, 0.77)", shade: undefined },
};

interface Card {
  label: string;
  /** One string per line. */
  title: string[];
  /** A file under `public`. `focus` is the point kept in view, in percent. `object` sets it down on the right, uncropped. */
  picture: { file: string; focus?: [x: number, y: number]; object?: boolean };
  tone?: keyof typeof TONES;
}

const { width, height } = CARD_SIZE;
// Read only while building, so these files need not travel with the server.
const fromRoot = (...path: string[]) => join(/* turbopackIgnore: true */ process.cwd(), ...path);

async function ground({ file, focus = [50, 50], object }: Card["picture"], colour: string) {
  const source = sharp(fromRoot("public", file));
  if (object) {
    const placed = await source.resize({ width: 530, height: 530, fit: "inside" }).toBuffer({ resolveWithObject: true });
    return sharp({ create: { width, height, channels: 3, background: colour } }).composite([
      { input: placed.data, left: width - placed.info.width - 40, top: Math.round((height - placed.info.height) / 2) },
    ]);
  }
  const size = await source.metadata();
  const scale = Math.max(width / size.width, height / size.height);
  const [w, h] = [Math.ceil(size.width * scale), Math.ceil(size.height * scale)];
  return source.resize(w, h).extract({
    left: Math.round(((w - width) * focus[0]) / 100),
    top: Math.round(((h - height) * focus[1]) / 100),
    width,
    height,
  });
}

export async function card({ label, title, picture, tone = "night" }: Card): Promise<Response> {
  const { ground: colour, ink, soft, shade } = TONES[tone];
  const [display, text] = await Promise.all(
    ["card-display.ttf", "card-text.ttf"].map((file) => readFile(fromRoot("app", "fonts", file))),
  );
  const longest = Math.max(...title.map((line) => line.length));
  const fontSize = Math.min(100, Math.floor((picture.object ? 740 : 1400) / longest));

  const words = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px 60px",
          color: ink,
          fontFamily: "Instrument Sans",
          ...(shade ? { backgroundImage: shade } : {}),
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <Mark size={76} />
          <div style={{ display: "flex", flexDirection: "column", gap: 13 }}>
            <Wordmark size={27} />
            <Wordmark size={10} line="innovations" />
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 27, color: soft, marginBottom: 22 }}>{label}</div>
          {title.map((line) => (
            <div
              key={line}
              style={{
                display: "flex",
                gap: fontSize * 0.27,
                fontFamily: "Archivo",
                fontSize,
                lineHeight: 1,
                letterSpacing: "-0.018em",
                textTransform: "uppercase",
              }}
            >
              {/* Word by word: the renderer spaces a whole line unevenly. */}
              {line.split(" ").map((word) => (
                <div key={word}>{word}</div>
              ))}
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...CARD_SIZE,
      fonts: [
        { name: "Archivo", data: display, weight: 600 },
        { name: "Instrument Sans", data: text, weight: 500 },
      ],
    },
  );

  const back = await (await ground(picture, colour)).png().toBuffer();
  const jpeg = await sharp(back)
    .composite([{ input: Buffer.from(await words.arrayBuffer()) }])
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { "Content-Type": CARD_TYPE } });
}
