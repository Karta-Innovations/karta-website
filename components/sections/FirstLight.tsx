import Image from "next/image";
import { Drift } from "@/components/motion/Drift";
import { Words } from "@/components/motion/Words";

/**
 * Where the night of the page ends. The ground goes up into a morning sky, the
 * sky becomes the photograph's own, and its sandy ground goes into the paper
 * the next section is set on.
 */
export function FirstLight() {
  return (
    <section className="dawn" data-tone="paper" aria-label="At the test site">
      <div className="dawn__night" data-tone="night" aria-hidden />
      <Drift className="dawn__picture" from={-3} to={3}>
        <Image
          src="/imagery/field/site-dusk-aircraft-wide.jpg"
          alt="Karta’s fixed-wing test aircraft on its stand at the edge of a dirt field, under a wide, clouded sky."
          fill
          sizes="(max-width: 700px) 150vw, 100vw"
          quality={60}
        />
      </Drift>
      <div className="wrap dawn__copy">
        <Words as="p" className="t-hero" text={["The team that writes", "the code flies it."]} />
      </div>
    </section>
  );
}
