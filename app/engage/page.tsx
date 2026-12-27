import type { Metadata } from "next";
import { EngageForm } from "@/components/forms/EngageForm";
import { Words } from "@/components/motion/Words";
import { JsonLd } from "@/components/seo/JsonLd";
import { delay } from "@/lib/delay";
import { pageMetadata } from "@/lib/metadata";
import { trailSchema } from "@/lib/schema";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Talk to engineering",
  description:
    "A direct line to Karta engineering: evaluation flights, integrations and complete systems. Talk to the team that builds and flies it.",
  path: "/engage",
});

const INCLUDE = [
  "Your platform and autopilot",
  "The GNSS conditions you expect to operate in",
  "Your timeline for trials or integration",
];

export default function EngagePage() {
  return (
    <section className="engage" data-tone="paper" aria-labelledby="engage-title">
      <div className="wrap sheet engage__grid">
        <header className="engage__intro">
          <Words now as="h1" id="engage-title" className="t-1" text={["Talk to", "engineering."]} delay={80} />
          <p className="lede" data-reveal data-now style={delay(220)}>
            Tell us about your platform, where it has to fly and what you need. The reply comes from the people who
            build and fly SkyAnchor.
          </p>
        </header>

        <div className="engage__form" data-reveal data-now style={delay(260)}>
          <EngageForm />
        </div>

        <div className="engage__facts" data-reveal data-now style={delay(320)}>
          <section>
            <h2 className="label label--soft">Useful to include</h2>
            <ul>
              {INCLUDE.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="label label--soft">Direct</h2>
            <a href={`mailto:${SITE.email}`} className="link">
              {SITE.email}
            </a>
          </section>
          <section>
            <h2 className="label label--soft">Find us</h2>
            <address>
              {SITE.address.map((line) => (
                <span key={line}>{line}</span>
              ))}
              <span className="muted">{SITE.coordinates}</span>
            </address>
          </section>
        </div>
      </div>
      <JsonLd data={trailSchema([{ name: "Talk to engineering", path: "/engage" }])} />
    </section>
  );
}
