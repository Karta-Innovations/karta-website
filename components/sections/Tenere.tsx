import Link from "next/link";
import { Crops } from "@/components/media/Crops";
import { InViewVideo } from "@/components/media/InViewVideo";
import { Words } from "@/components/motion/Words";
import { Arrow } from "@/components/primitives/Arrow";
import { Unbroken } from "@/components/primitives/Unbroken";
import { Live } from "@/components/world/Live";
import { SceneButton } from "@/components/world/SceneButton";
import { StillSwitch } from "@/components/world/StillSwitch";
import { delay } from "@/lib/delay";
import { TENERE, TENERE_FILM } from "@/lib/tenere";

/**
 * TENERE on the homepage: what it is, tried out over a lake at night, and then
 * the recording of the real thing. The rest has a page of its own. Drawn live,
 * the visitor sets the goals and the limit (lib/world/scenes/swarm.ts);
 * elsewhere the same night is a picture.
 */
export function Tenere() {
  return (
    <section id="tenere" className="tenere" data-tone="night" aria-labelledby="tenere-title">
      <Live scene="swarm" className="tenere__stage">
        <div className="tenere__air" data-layer="behind">
          <Crops
            wide={{ src: "/imagery/drawn/night-lake.jpg", width: 2000, height: 1250, alt: "", sizes: "100vw", quality: 60 }}
            low={{ src: "/imagery/drawn/night-lake-low.jpg", width: 2000, height: 953, sizes: "100vw", quality: 60 }}
            narrow={{ src: "/imagery/drawn/night-lake-narrow.jpg", width: 960, height: 2078, sizes: "100vw", quality: 60 }}
          />
        </div>
        <div className="tenere__shade" aria-hidden />
        <div className="tenere__marks" aria-hidden>
          <p data-mark="limit">
            Limit <small>Drag it</small>
          </p>
        </div>
        <div className="wrap tenere__sheet">
          <div className="sheet tenere-head__grid" data-head>
            <div className="product__copy">
              <p className="label" data-reveal>
                TENERE <span className="muted">ground control station</span>
              </p>
              <Words as="h2" id="tenere-title" className="t-1 product__title" text={[...TENERE.headline]} />
            </div>
            <div className="tenere-head__side">
              <p className="lede" data-reveal style={delay(200)}>
                <Unbroken>{TENERE.lede}</Unbroken>
              </p>
              <div className="product__actions" data-reveal style={delay(280)}>
                <Link href="/tenere" className="btn">
                  <span>See TENERE</span>
                  <Arrow />
                </Link>
                <span className="state state--now">{TENERE.status}</span>
              </div>
            </div>
          </div>
          <div className="live-note tenere__note">
            <p className="live-note__hint" aria-hidden>
              <span className="for-mouse">Click the lake to set a goal. Drag the limit.</span>
              <span className="for-touch">Tap the lake to set a goal. Drag the limit.</span>
            </p>
            <small>An illustration. The recording below is TENERE itself.</small>
            <SceneButton event="newgoal">New goal</SceneButton>
            <StillSwitch />
          </div>
        </div>
        <button type="button" className="tenere__grip" data-grip>
          <span className="unseen">The limit. Move it with the arrow keys.</span>
        </button>
      </Live>
      <div className="wrap tenere__film">
        <InViewVideo {...TENERE_FILM} sizes="(max-width: 1920px) 94vw, 1800px" />
      </div>
    </section>
  );
}
