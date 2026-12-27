import type { Metadata } from "next";
import { PageHeader } from "@/components/primitives/PageHeader";
import { Rows } from "@/components/primitives/Rows";
import { FieldBand } from "@/components/sections/FieldBand";
import { JsonLd } from "@/components/seo/JsonLd";
import { ROLES } from "@/lib/content/roles";
import { delay } from "@/lib/delay";
import { pageMetadata } from "@/lib/metadata";
import { trailSchema } from "@/lib/schema";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Careers",
  description:
    "Open engineering roles at Karta in Hyderabad. Build the autonomy stack for unmanned systems, from the first line of code to the test site.",
  path: "/careers",
});

const WORK = [
  { title: "Navigation without GPS", body: "Knowing where the aircraft is when GPS is jammed or spoofed, and how sure\u00a0to\u00a0be." },
  { title: "Perception", body: "What is around the aircraft, on embedded compute, in real light." },
  { title: "Mission autonomy", body: "Planning and deconfliction inside limits an operator sets." },
  { title: "Flight test", body: "Integration, instrumentation and the evidence that comes back." },
];

export default function CareersPage() {
  const open = ROLES.filter((role) => role.status === "open");

  return (
    <>
      <PageHeader
        title="Build the brain for unmanned systems."
        intro={
          <p className="lede">
            Engineering roles in Hyderabad. The work runs from visual navigation and perception to mission autonomy and
            ground control, and is flown at the test&nbsp;site.
          </p>
        }
      />

      <section className="section" data-tone="paper" aria-labelledby="roles-title">
        <div className="wrap">
          <h2 id="roles-title" className="t-1" data-reveal data-now style={delay(280)}>
            {open.length === 1 ? "One open role" : `${open.length} open roles`}
          </h2>
          <Rows
            now
            items={open.map((role) => ({
              href: `/careers/${role.slug}`,
              title: role.title,
              summary: role.summary,
              aside: role.team,
              facts: [role.location, role.seniority],
            }))}
          />
        </div>
      </section>

      <FieldBand
        crop="camp"
        src="/imagery/field/site-golden-hour-quad.jpg"
        alt="A quadcopter in the air over a field with the sun low, with the ground crew working from a vehicle."
        label="At the test site"
        line={["The team that writes", "the code flies it."]}
      />

      <section className="section" data-tone="paper" aria-labelledby="work-title">
        <div className="wrap">
          <h2 id="work-title" className="t-1" data-reveal>
            The work
          </h2>
          <ul className="quads">
            {WORK.map((item, index) => (
              <li key={item.title} data-reveal style={delay(index * 80)}>
                <h3 className="t-4">{item.title}</h3>
                <p className="body">{item.body}</p>
              </li>
            ))}
          </ul>

          <div className="sheet aside-note" data-reveal>
            <h2 className="t-1">Don’t see your role?</h2>
            <div>
              <p className="lede">
                Write to us with what you have built and what you want to build.
              </p>
              <a href={`mailto:${SITE.email}?subject=${encodeURIComponent("Working at Karta")}`} className="link">
                {SITE.email}
              </a>
            </div>
          </div>
        </div>
      </section>
      <JsonLd data={trailSchema([{ name: "Careers", path: "/careers" }])} />
    </>
  );
}
