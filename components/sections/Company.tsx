import Link from "next/link";
import { Words } from "@/components/motion/Words";
import { NameInLight } from "@/components/world/NameInLight";
import { delay } from "@/lib/delay";
import { COMPANY } from "@/lib/stack";

/** The name, what it means, and the company behind it. */
export function Company() {
  return (
    <section id="company" className="company section" data-tone="night" aria-labelledby="company-title">
      <div className="wrap">
        <div className="sheet company__name">
          <NameInLight className="company__deva" />
          <div className="company__meaning">
            <p className="label" data-reveal>
              Karta, a noun in Sanskrit
            </p>
            <h2 id="company-title" className="t-1">
              <Words text="The one who acts." /> <Words className="company__second" text="And answers for it." delay={240} />
            </h2>
          </div>
        </div>

        <div className="rule" data-reveal />

        <div className="sheet company__body">
          <p className="t-2 company__statement" data-reveal>
            {COMPANY.statement}
          </p>
          <ul className="company__pillars">
            {COMPANY.pillars.map((pillar, index) => (
              <li key={pillar.label} data-reveal style={delay(index * 90)}>
                <h3 className="t-4">{pillar.label}</h3>
                <p className="body">{pillar.body}</p>
              </li>
            ))}
          </ul>
          <div className="company__actions" data-reveal>
            <Link href="/careers" className="link">
              Open roles in Hyderabad
            </Link>
            <Link href="/field-notes" className="link">
              Field notes
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
