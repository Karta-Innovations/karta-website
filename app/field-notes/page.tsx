import type { Metadata } from "next";
import { PageHeader } from "@/components/primitives/PageHeader";
import { Rows } from "@/components/primitives/Rows";
import { Invitation } from "@/components/sections/Invitation";
import { JsonLd } from "@/components/seo/JsonLd";
import { NOTES } from "@/lib/content/notes";
import { longDate } from "@/lib/date";
import { pageMetadata } from "@/lib/metadata";
import { trailSchema } from "@/lib/schema";

export const metadata: Metadata = pageMetadata({
  title: "Field notes",
  description: "Engineering notes from Karta on navigation without GPS, mission autonomy and how the evidence is made.",
  path: "/field-notes",
});

export default function FieldNotesPage() {
  const notes = [...NOTES].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <PageHeader
        title="Field notes."
        intro={
          <p className="lede">
            How we approach navigation without GPS, mission autonomy and the evidence behind both. Written by the people
            who&nbsp;build&nbsp;it.
          </p>
        }
      />

      <section className="section" data-tone="paper" aria-labelledby="notes-title">
        <div className="wrap">
          <h2 id="notes-title" className="unseen">
            Notes
          </h2>
          <Rows
            now
            items={notes.map((note) => ({
              href: `/field-notes/${note.slug}`,
              title: note.title,
              summary: note.summary,
              aside: <time dateTime={note.date}>{longDate(note.date)}</time>,
              facts: [`${note.author}, ${note.role}`, `${note.readingMinutes} minute read`],
            }))}
          />
        </div>
      </section>

      <Invitation />
      <JsonLd data={trailSchema([{ name: "Field notes", path: "/field-notes" }])} />
    </>
  );
}
