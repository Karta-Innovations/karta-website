import Link from "next/link";
import { Words } from "@/components/motion/Words";
import { Arrow } from "@/components/primitives/Arrow";
import { Unbroken } from "@/components/primitives/Unbroken";
import { StillAircraft, StillLand } from "@/components/world/StillLand";
import { Live } from "@/components/world/Live";
import { SceneButton } from "@/components/world/SceneButton";
import { StillSwitch } from "@/components/world/StillSwitch";
import { delay } from "@/lib/delay";

/**
 * The opening screen: dusk over the Deccan, drawn live, with the
 * company's line across the foot of it and Karta's own aircraft in the air
 * above. The land goes down into the ground of the next section, and the
 * aircraft flies on into it.
 */
export function Hero() {
  return (
    <Live scene="hero" className="opening">
      <div className="opening__air" aria-hidden>
        <div className="opening__window" data-layer="before" data-measure />
      </div>
      <section id="top" className="hero" data-tone="night" data-beneath aria-labelledby="hero-title">
        <div className="hero__picture" data-layer="behind">
          <StillLand />
        </div>
        <div className="hero__shade" aria-hidden />
        <div className="hero__sky">
          <StillAircraft />
        </div>
        <div className="wrap hero__copy">
          <Words now as="h1" id="hero-title" className="t-hero hero__title" text={["The brain for", "unmanned systems"]} delay={120} />
          <div className="hero__foot">
            <p className="lede hero__lede" data-reveal data-now style={delay(320)}>
              <Unbroken>India’s autonomy stack. Flown end to end with GPS jammed and spoofed: take-off, mission and landing.</Unbroken>
            </p>
            <div className="hero__actions" data-reveal data-now style={delay(400)}>
              <Link href="/engage" className="btn">
                <span>Talk to engineering</span>
                <Arrow />
              </Link>
              <Link href="/skyanchor" className="link">
                See SkyAnchor
              </Link>
            </div>
            {/* Said only once there is something flying. */}
            <div className="live-note hero__note">
              <p className="live-note__hint" aria-hidden>
                <span className="for-mouse">The aircraft follows your pointer.</span>
                <span className="for-touch">Touch the sky to lead it.</span>
              </p>
              <SceneButton event="hello" moving>
                Say hello<span className="unseen"> to the aircraft</span>
              </SceneButton>
              <StillSwitch />
            </div>
          </div>
        </div>
      </section>
    </Live>
  );
}
