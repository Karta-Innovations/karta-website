import Image from "next/image";
import Link from "next/link";
import { Drift } from "@/components/motion/Drift";
import { Words } from "@/components/motion/Words";
import { Arrow } from "@/components/primitives/Arrow";
import { Figures } from "@/components/primitives/Figures";
import { Unbroken } from "@/components/primitives/Unbroken";
import { Live } from "@/components/world/Live";
import { ModuleHandle } from "@/components/world/ModuleHandle";
import { StillSwitch } from "@/components/world/StillSwitch";
import { delay } from "@/lib/delay";
import { SKYANCHOR, SKYANCHOR_FIGURES } from "@/lib/skyanchor";

/**
 * The product, with its four headline figures under it. Drawn live it hangs in
 * a dark studio, to be turned and lit by the visitor; elsewhere the band is a
 * photograph of its lens, close up.
 */
export function SkyAnchorBand() {
  return (
    <section id="skyanchor" aria-labelledby="skyanchor-title">
      <Live scene="anchor" className="close" data-tone="night">
        <Drift className="close__picture" from={4} to={-4}>
          <Image
            src="/imagery/skyanchor-close.jpg"
            alt="The downward camera of the SkyAnchor module, close up: a round lens set in black metal."
            fill
            sizes="(max-width: 600px) 190vw, 100vw"
          />
        </Drift>
        <div className="anchor__air" data-layer="behind" aria-hidden />
        <ModuleHandle />
        <div className="wrap close__copy">
          <p className="label" data-reveal>
            SkyAnchor <span className="muted">visual navigation module</span>
          </p>
          <Words as="h2" id="skyanchor-title" className="t-hero product__title" text={["Built where", "GPS ends."]} delay={80} />
          <p className="lede product__lede" data-reveal style={delay(220)}>
            <Unbroken>{SKYANCHOR.lede}</Unbroken>
          </p>
          <div className="product__actions" data-reveal style={delay(300)}>
            <Link href="/skyanchor" className="btn">
              <span>See SkyAnchor</span>
              <Arrow />
            </Link>
            <span className="state state--now">{SKYANCHOR.status}</span>
          </div>
        </div>
        <div className="live-note anchor__note">
          <p className="live-note__hint" aria-hidden>
            <span className="for-mouse">Drag to turn it. The light follows you.</span>
            <span className="for-touch">Drag to turn it.</span>
          </p>
          <small>Drawn from the product photographs</small>
          <StillSwitch />
        </div>
      </Live>
      <div className="close__figures" data-tone="night">
        <div className="wrap">
          <Figures figures={SKYANCHOR_FIGURES} />
        </div>
      </div>
    </section>
  );
}
