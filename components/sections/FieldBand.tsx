import Image from "next/image";
import { Drift } from "@/components/motion/Drift";
import { Words } from "@/components/motion/Words";

interface FieldBandProps {
  src: string;
  /** What the picture shows. */
  alt: string;
  /** Names the section for assistive technology. */
  label: string;
  line: string[];
  /** Names the crop that keeps the subject in view. */
  crop: "camp";
}

/** A full-width picture from the test site with one line over it. On a phone the line sits under the picture. */
export function FieldBand({ src, alt, label, line, crop }: FieldBandProps) {
  return (
    <section className={`band band--${crop}`} data-tone="night" aria-label={label}>
      <Drift className="band__picture" from={-5} to={5}>
        <Image src={src} alt={alt} fill sizes="(max-width: 700px) 140vw, 100vw" quality={60} />
      </Drift>
      <div className="band__shade" aria-hidden />
      <div className="wrap band__copy">
        <Words as="p" className="t-1" text={line} />
      </div>
    </section>
  );
}
