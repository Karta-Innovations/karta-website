import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Arrow } from "@/components/primitives/Arrow";
import { PageHeader } from "@/components/primitives/PageHeader";
import { JsonLd } from "@/components/seo/JsonLd";
import { ROLES, getRole } from "@/lib/content/roles";
import { pageMetadata } from "@/lib/metadata";
import { roleSchema, trailSchema } from "@/lib/schema";

interface RolePageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return ROLES.map((role) => ({ slug: role.slug }));
}

export async function generateMetadata({ params }: RolePageProps): Promise<Metadata> {
  const role = getRole((await params).slug);
  if (!role) return {};
  return pageMetadata({ title: `${role.title}, Hyderabad`, description: role.description, path: `/careers/${role.slug}` });
}

export default async function RolePage({ params }: RolePageProps) {
  const role = getRole((await params).slug);
  if (!role) notFound();

  const open = role.status === "open";
  const mailto = `mailto:${role.contact}?subject=${encodeURIComponent(`Application: ${role.title}`)}`;
  const sections = [
    { title: "Do you", items: role.doYou },
    { title: "What you will do", items: role.responsibilities },
    { title: "Nice to have", items: role.niceToHave },
  ];
  const facts = [
    { term: "Team", detail: role.team },
    { term: "Location", detail: role.location },
    { term: "Level", detail: role.seniority },
  ];

  return (
    <>
      <PageHeader compact title={role.title} intro={<p className="lede">{role.summary}</p>} />

      <article className="section" data-tone="paper">
        <div className="wrap sheet article">
          <div className="article__aside">
            <Link href="/careers" className="link">
              <Arrow to="left" size={14} />
              All open roles
            </Link>
            <dl>
              {facts.map((fact) => (
                <div key={fact.term}>
                  <dt>{fact.term}</dt>
                  <dd>{fact.detail}</dd>
                </div>
              ))}
              <div>
                <dt>Status</dt>
                <dd>{open ? "Hiring now" : "Closed"}</dd>
              </div>
            </dl>
          </div>

          <div className="prose">
            {sections.map((section) => (
              <section key={section.title}>
                <h2>{section.title}</h2>
                <ul>
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ))}
            {open ? (
              <section>
                <h2>How to apply</h2>
                <p>
                  Send a short note about what you have shipped, and what you would want to ship at Karta. A résumé is optional. Field notes, code or published work are welcome.
                </p>
                <p>
                  <a href={mailto} className="btn">
                    <span>Apply by email</span>
                    <Arrow to="out" />
                  </a>
                </p>
              </section>
            ) : null}
          </div>
        </div>
      </article>

      {open ? <JsonLd data={roleSchema(role)} /> : null}
      <JsonLd
        data={trailSchema([
          { name: "Careers", path: "/careers" },
          { name: role.title, path: `/careers/${role.slug}` },
        ])}
      />
    </>
  );
}
