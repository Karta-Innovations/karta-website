import Image from "next/image";
import Link from "next/link";
import { Words } from "@/components/motion/Words";
import { Arrow } from "@/components/primitives/Arrow";
import { Live } from "@/components/world/Live";
import { SceneButton } from "@/components/world/SceneButton";
import { StillSwitch } from "@/components/world/StillSwitch";
import { delay } from "@/lib/delay";
import { WAYS } from "@/lib/engage";
import { SITE } from "@/lib/site";

/**
 * The closing invitation: the sun low over the test site, the one
 * action, and three ways to begin. Drawn live, the aircraft comes out of the
 * low sun and lands on the last word (lib/world/scenes/landing.ts); elsewhere
 * it stands there already.
 */
export function Invitation() {
  return (
    <section id="contact" className="cta" data-tone="night" aria-labelledby="cta-title">
      <Live scene="landing" className="cta__live">
        <div className="cta__picture" data-sky>
          <div className="cta__haze" data-tone="paper" aria-hidden />
          <Image src="/imagery/field/site-sunset-sky.jpg" alt="" fill sizes="(max-width: 700px) 220vw, 100vw" quality={60} />
        </div>
        <div className="wrap cta__inner">
          <Words
            as="h2"
            id="cta-title"
            className="t-hero cta__title"
            text={["Let’s fly it", "on your platform."]}
            delay={80}
          />
          <div className="cta__actions" data-reveal style={delay(260)}>
            <Link href="/engage" className="btn">
              <span>Talk to engineering</span>
              <Arrow />
            </Link>
            <a href={`mailto:${SITE.email}`} className="link">
              {SITE.email}
            </a>
            <div className="live-note cta__note">
              <small>Cerana, Karta’s own aircraft, drawn as it flies</small>
              <SceneButton event="again" moving>
                Fly it again
              </SceneButton>
              <StillSwitch />
            </div>
          </div>
          <ul className="cta__ways">
            {WAYS.map((way, index) => (
              <li key={way.id} data-reveal style={delay(160 + index * 90)}>
                <Link href={`/engage?about=${way.id}`}>
                  <h3 className="t-4">{way.title}</h3>
                  <p className="body">{way.body}</p>
                  <Arrow size={18} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="cta__air" data-layer="before" data-measure aria-hidden />
      </Live>
    </section>
  );
}
