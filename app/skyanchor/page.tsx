import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Carried } from "@/components/motion/Carried";
import { Drift } from "@/components/motion/Drift";
import { Words } from "@/components/motion/Words";
import { Arrow } from "@/components/primitives/Arrow";
import { Figures } from "@/components/primitives/Figures";
import { PrintButton } from "@/components/primitives/PrintButton";
import { Unbroken } from "@/components/primitives/Unbroken";
import { Invitation } from "@/components/sections/Invitation";
import { JsonLd } from "@/components/seo/JsonLd";
import { Live } from "@/components/world/Live";
import { ModuleHandle } from "@/components/world/ModuleHandle";
import { delay } from "@/lib/delay";
import { pageMetadata } from "@/lib/metadata";
import { trailSchema } from "@/lib/schema";
import {
  SKYANCHOR,
  SKYANCHOR_CALLOUTS,
  SKYANCHOR_FIGURES,
  SKYANCHOR_FIT,
  SKYANCHOR_PICTURE,
  SKYANCHOR_PROPERTIES,
  SKYANCHOR_SPECS,
} from "@/lib/skyanchor";

export const metadata: Metadata = pageMetadata({
  title: "SkyAnchor",
  description:
    "SkyAnchor is Karta’s visual navigation module: take-off, flight and landing without GPS, inside jammed and spoofed airspace. Specifications and integration.",
  path: "/skyanchor",
});

export default function SkyAnchorPage() {
  return (
    <>
      <header className="product product--page" data-tone="mist">
        <div className="wrap sheet product__grid">
          <div className="product__copy">
            <Words now as="h1" className="t-hero product__title" text={SKYANCHOR.name} delay={80} />
            <p className="t-3 product__sub" data-reveal data-now style={delay(180)}>
              {SKYANCHOR.kind}
            </p>
            <p className="lede product__lede" data-reveal data-now style={delay(240)}>
              <Unbroken>{SKYANCHOR.lede}</Unbroken>
            </p>
            <div className="product__actions" data-reveal data-now style={delay(300)}>
              <Link href="/engage?about=evaluation" className="btn">
                <span>Talk to engineering</span>
                <Arrow />
              </Link>
              <span className="state state--now">{SKYANCHOR.status}</span>
            </div>
          </div>

          <Drift className="product__object" from={0} to={6} leaving>
            <Live scene="anchor" className="hold">
              <Carried name="skyanchor-module">
                <Image {...SKYANCHOR_PICTURE} alt={SKYANCHOR_PICTURE.alt} preload data-photo />
              </Carried>
              <p className="live-note hold__note">
                <span aria-hidden>Drag to turn it.</span>
                <small>Drawn from this photograph as it turns</small>
              </p>
              <div className="anchor__air" data-layer="behind" aria-hidden />
              <ModuleHandle turn={0} tip={0} />
            </Live>
          </Drift>

          <Figures figures={SKYANCHOR_FIGURES} />
        </div>
      </header>

      <section className="props section" data-tone="slate" aria-labelledby="props-title">
        <div className="wrap">
          <h2 id="props-title" className="t-1" data-reveal>
            What it means on the aircraft
          </h2>
          <ul className="props__list">
            {SKYANCHOR_PROPERTIES.map((property, index) => (
              <li key={property.title} className="sheet" data-reveal style={delay(index * 110)}>
                <h3 className="t-2">{property.title}</h3>
                <p className="lede">{property.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="fit" data-tone="night" aria-labelledby="fit-title">
        <Image
          src={SKYANCHOR_FIT.picture.src}
          alt={SKYANCHOR_FIT.picture.alt}
          width={SKYANCHOR_FIT.picture.width}
          height={SKYANCHOR_FIT.picture.height}
          sizes="(max-width: 900px) 100vw, 60vw"
          className="fit__picture"
          data-reveal="fade"
        />
        <div className="fit__copy">
          <Words as="h2" id="fit-title" className="t-1" text={[...SKYANCHOR_FIT.title]} />
          <p className="lede" data-reveal style={delay(160)}>
            <Unbroken>{SKYANCHOR_FIT.body}</Unbroken>
          </p>
          <Link href="/#stack" className="link" data-reveal style={delay(240)}>
            See the whole stack
          </Link>
          <p className="fit__note" data-reveal style={delay(320)}>
            {SKYANCHOR_FIT.picture.caption}
          </p>
        </div>
      </section>

      <section id="specifications" className="specs section" data-tone="paper" aria-labelledby="specs-title">
        <div className="wrap">
          <div className="head">
            <Words as="h2" id="specs-title" className="t-1" text={["One sealed module.", "Sensor and compute."]} />
          </div>

          <div className="sheet specs__grid">
            <figure className="specs__figure" data-reveal="fade">
              <div className="specs__object">
                <Image
                  {...SKYANCHOR_PICTURE}
                  alt="The SkyAnchor module, with four numbered features."
                  sizes="(max-width: 900px) 92vw, 44vw"
                />
                {SKYANCHOR_CALLOUTS.map((callout, index) => (
                  <span
                    key={callout.label}
                    className="specs__pin tabular"
                    data-n={index + 1}
                    style={{ left: `${callout.x}%`, top: `${callout.y}%` }}
                    aria-hidden
                  >
                    {index + 1}
                  </span>
                ))}
              </div>
              <figcaption>
                <ol className="specs__key">
                  {SKYANCHOR_CALLOUTS.map((callout, index) => (
                    <li key={callout.label} data-n={index + 1}>
                      <span className="specs__pin specs__pin--key tabular" aria-hidden>
                        {index + 1}
                      </span>
                      {callout.label}
                    </li>
                  ))}
                </ol>
              </figcaption>
            </figure>

            <div className="specs__sheet">
              {SKYANCHOR_SPECS.map((group, index) => (
                <section key={group.title} data-reveal style={delay(index * 80)}>
                  <h3 className="t-4">{group.title}</h3>
                  <dl className="spec-list">
                    {group.rows.map((row) => (
                      <div key={row.k}>
                        <dt>{row.k}</dt>
                        <dd>{row.v}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
              <PrintButton>Print or save the sheet</PrintButton>
            </div>
          </div>
        </div>
      </section>

      <Invitation />
      <JsonLd data={trailSchema([{ name: SKYANCHOR.name, path: "/skyanchor" }])} />
    </>
  );
}
