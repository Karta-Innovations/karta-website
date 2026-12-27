import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { InViewVideo } from "@/components/media/InViewVideo";
import { Words } from "@/components/motion/Words";
import { Arrow } from "@/components/primitives/Arrow";
import { Unbroken } from "@/components/primitives/Unbroken";
import { Invitation } from "@/components/sections/Invitation";
import { JsonLd } from "@/components/seo/JsonLd";
import { delay } from "@/lib/delay";
import { pageMetadata } from "@/lib/metadata";
import { trailSchema } from "@/lib/schema";
import { TENERE, TENERE_DETAILS, TENERE_FILM } from "@/lib/tenere";

export const metadata: Metadata = pageMetadata({
  title: "TENERE",
  description:
    "TENERE is Karta’s ground control station, built for swarms. Operators set goals and limits; it plans, deconflicts and adapts on any MAVLink-enabled vehicle.",
  path: "/tenere",
});

export default function TenerePage() {
  return (
    <>
      <header className="product product--page tenere-head" data-tone="night">
        <div className="wrap">
          <div className="sheet tenere-head__grid">
            <div className="product__copy">
              <Words now as="h1" className="t-hero product__title" text={TENERE.name} delay={80} />
              <p className="t-3 product__sub" data-reveal data-now style={delay(180)}>
                {TENERE.kind}
              </p>
            </div>
            <div className="tenere-head__side">
              <p className="lede" data-reveal data-now style={delay(240)}>
                <Unbroken>{TENERE.lede}</Unbroken>
              </p>
              <div className="product__actions" data-reveal data-now style={delay(300)}>
                <Link href="/engage?about=system" className="btn">
                  <span>Talk to engineering</span>
                  <Arrow />
                </Link>
                <span className="state state--now">{TENERE.status}</span>
              </div>
            </div>
          </div>
          <InViewVideo {...TENERE_FILM} sizes="(max-width: 1920px) 94vw, 1800px" eager />
        </div>
      </header>

      <section className="details section" data-tone="paper" aria-labelledby="details-title">
        <div className="wrap">
          <div className="head">
            <Words as="h2" id="details-title" className="t-1" text="The whole mission on one screen." />
          </div>
          <div className="details__grid">
            {TENERE_DETAILS.map((detail, index) => (
              <figure key={detail.src} data-reveal style={delay(index * 90)}>
                <Image
                  src={detail.src}
                  alt={detail.alt}
                  width={detail.width}
                  height={detail.height}
                  sizes={index === 1 ? "(max-width: 760px) 92vw, 60vw" : "(max-width: 760px) 92vw, 30vw"}
                  quality={82}
                />
                <figcaption>
                  <h3 className="t-4">{detail.title}</h3>
                  <p className="body">{detail.caption}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="section" data-tone="mist" aria-labelledby="features-title">
        <div className="wrap">
          <h2 id="features-title" className="t-1" data-reveal>
            What it does
          </h2>
          <ul className="quads">
            {TENERE.features.map((feature, index) => (
              <li key={feature.title} data-reveal style={delay(index * 80)}>
                <h3 className="t-4">{feature.title}</h3>
                <p className="body">{feature.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section" data-tone="slate" aria-labelledby="modules-title">
        <div className="wrap sheet modules">
          <h2 id="modules-title" className="t-1 modules__title" data-reveal>
            Modules
          </h2>
          <ul className="modules__list">
            {TENERE.modules.map((module, index) => (
              <li key={module} className="t-2" data-reveal style={delay(index * 70)}>
                {module}
              </li>
            ))}
          </ul>
          <div className="modules__fit" data-reveal>
            <p className="lede">
              TENERE sits at the top of the Karta stack, above mission autonomy and SkyAnchor. It speaks MAVLink, so
              your autopilot and your aircraft stay as they are.
            </p>
            <Link href="/#stack" className="link">
              See the whole stack
            </Link>
          </div>
        </div>
      </section>

      <Invitation />
      <JsonLd data={trailSchema([{ name: TENERE.name, path: "/tenere" }])} />
    </>
  );
}
