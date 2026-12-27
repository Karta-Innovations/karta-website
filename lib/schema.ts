import type { Role } from "@/lib/content/roles";
import type { FieldNote } from "@/lib/content/notes";
import { SITE } from "@/lib/site";

/** Structured data (schema.org), built from the same content the pages show. */

const url = (path = "") => `${SITE.url}${path}`;
const ORGANISATION = { "@id": url("/#organisation") };

export const siteSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      ...ORGANISATION,
      name: SITE.name,
      legalName: SITE.legalName,
      alternateName: [SITE.short, SITE.devanagari],
      url: url(),
      logo: url("/brand/karta-icon-512.png"),
      description: SITE.description,
      email: SITE.email,
      address: {
        "@type": "PostalAddress",
        streetAddress: SITE.address[1].split(", ")[0],
        addressLocality: "Hyderabad",
        addressRegion: "Telangana",
        addressCountry: "IN",
      },
    },
    { "@type": "WebSite", "@id": url("/#website"), name: SITE.name, url: url(), inLanguage: "en-GB", publisher: ORGANISATION },
  ],
};

export function trailSchema(steps: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "" }, ...steps].map((step, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: step.name,
      item: url(step.path),
    })),
  };
}

export function noteSchema(note: FieldNote) {
  const path = `/field-notes/${note.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: note.title,
    description: note.summary,
    image: url(`${path}/opengraph-image`),
    datePublished: note.date,
    author: { "@type": "Person", name: note.author, jobTitle: note.role, worksFor: ORGANISATION },
    publisher: ORGANISATION,
    keywords: note.tags.join(", "),
    mainEntityOfPage: url(path),
    inLanguage: "en-GB",
  };
}

export function roleSchema(role: Role) {
  const list = (title: string, items: string[]) => `<h3>${title}</h3><ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul>`;
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: role.title,
    description: [
      `<p>${role.summary}</p>`,
      list("Do you", role.doYou),
      list("What you will do", role.responsibilities),
      list("Nice to have", role.niceToHave),
    ].join(""),
    datePosted: role.postedAt,
    identifier: { "@type": "PropertyValue", name: SITE.name, value: role.slug },
    hiringOrganization: { "@type": "Organization", name: SITE.name, sameAs: url(), logo: url("/brand/karta-icon-512.png") },
    jobLocation: {
      "@type": "Place",
      address: { "@type": "PostalAddress", addressLocality: "Hyderabad", addressRegion: "Telangana", addressCountry: "IN" },
    },
    directApply: false,
  };
}
