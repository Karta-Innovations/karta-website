import Image from "next/image";
import { SectionLink } from "@/components/chrome/SectionLink";
import { Carried } from "@/components/motion/Carried";
import { TileFilm } from "@/components/media/TileFilm";
import { Lean } from "@/components/motion/Lean";
import { Live } from "@/components/world/Live";
import { cn } from "@/lib/cn";
import { delay } from "@/lib/delay";
import { SKYANCHOR_PICTURE } from "@/lib/skyanchor";

const TILES = [
  {
    id: "skyanchor",
    name: "SkyAnchor",
    line: "Navigation without GPS.",
    action: "See SkyAnchor",
    href: "/skyanchor",
    tone: "night",
  },
  {
    id: "tenere",
    name: "TENERE",
    line: "Ground control, built for swarms.",
    action: "See TENERE",
    href: "/tenere",
    tone: "night",
    src: "/imagery/tenere/tile.jpg",
    alt: "TENERE following an aircraft along its route, drawn in three dimensions over satellite imagery.",
    sizes: "(max-width: 700px) 100vw, (max-width: 1023px) 50vw, 58vw",
    quality: 75,
    film: "/media/tenere-tile.mp4",
  },
  {
    id: "company",
    name: "Company",
    line: "A robotics company in Hyderabad.",
    action: "Who we are",
    href: "/#company",
    tone: "night",
    src: "/imagery/field/site-golden-hour-quad.jpg",
    alt: "A quadcopter in the air over a field with the sun low, with the ground crew working from a vehicle.",
    sizes: "(max-width: 700px) 100vw, (max-width: 1023px) 50vw, 58vw",
    // All leaves: the finest quality costs a great deal and shows nothing more.
    quality: 60,
  },
] as const;

/**
 * Three large tiles: the two systems in production, and the company behind
 * them. Each answers the pointer in its own way: the module turns to face it,
 * TENERE's recording runs, and the photograph shifts in its frame.
 */
export function Systems() {
  return (
    <section className="tiles" data-tone="night" aria-label="Systems and company">
      {TILES.map((tile, index) => {
        const shared = {
          className: cn("tile", `tile--${tile.id}`),
          "data-tone": tile.tone,
          "data-reveal": "fade",
          style: delay(index * 90),
        };
        const lead = tile.id === "skyanchor";
        const copy = (
          <div className="tile__copy">
            <h2 className="t-2">{tile.name}</h2>
            <p className="tile__line">{tile.line}</p>
            {/* The link covers the whole tile. */}
            <SectionLink href={tile.href} className="link tile__link">
              {tile.action}
            </SectionLink>
          </div>
        );
        return lead ? (
          <Live key={tile.id} scene="glance" data-glance="" {...shared}>
            <div className="tile__object">
              <Carried name="skyanchor-module">
                <Image {...SKYANCHOR_PICTURE} alt="The SkyAnchor module, a sealed black enclosure with a downward camera." data-photo />
              </Carried>
            </div>
            <div className="anchor__air" data-layer="behind" aria-hidden />
            {copy}
          </Live>
        ) : (
          <div key={tile.id} {...shared}>
            <Lean className="tile__view">
              <Image src={tile.src} alt={tile.alt} fill sizes={tile.sizes} quality={tile.quality} className="tile__picture" />
              {"film" in tile ? <TileFilm src={tile.film} /> : null}
            </Lean>
            <div className="tile__shade" aria-hidden />
            {copy}
          </div>
        );
      })}
    </section>
  );
}
