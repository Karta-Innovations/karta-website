import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Arrow } from "@/components/primitives/Arrow";
import { PageHeader } from "@/components/primitives/PageHeader";
import { Rows } from "@/components/primitives/Rows";
import { Invitation } from "@/components/sections/Invitation";
import { JsonLd } from "@/components/seo/JsonLd";
import { NOTES, getNote, type NoteBlock } from "@/lib/content/notes";
import { longDate } from "@/lib/date";
import { pageMetadata } from "@/lib/metadata";
import { noteSchema, trailSchema } from "@/lib/schema";

interface NotePageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return NOTES.map((note) => ({ slug: note.slug }));
}

export async function generateMetadata({ params }: NotePageProps): Promise<Metadata> {
  const note = getNote((await params).slug);
  if (!note) return {};
  return {
    ...pageMetadata({
      title: note.title,
      description: note.summary,
      path: `/field-notes/${note.slug}`,
      article: { publishedTime: note.date, authors: [note.author], tags: note.tags },
    }),
    authors: [{ name: note.author }],
  };
}

/** `Position alone is not enough` as `position-alone-is-not-enough`. */
const anchor = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export default async function NotePage({ params }: NotePageProps) {
  const note = getNote((await params).slug);
  if (!note) notFound();

  const headings = note.body.flatMap((block) => (block.type === "h2" ? [block.text] : []));
  const others = NOTES.filter((item) => item.slug !== note.slug).slice(0, 2);
  const facts = [
    { term: "Author", detail: `${note.author}, ${note.role}` },
    { term: "Published", detail: <time dateTime={note.date}>{longDate(note.date)}</time> },
    { term: "Reading time", detail: `${note.readingMinutes} minutes` },
  ];

  return (
    <>
      <PageHeader compact title={note.title} intro={<p className="lede">{note.summary}</p>} />

      <article className="section" data-tone="paper">
        <div className="wrap sheet article">
          <div className="article__aside">
            <Link href="/field-notes" className="link">
              <Arrow to="left" size={14} />
              All field notes
            </Link>
            <dl>
              {facts.map((fact) => (
                <div key={fact.term}>
                  <dt>{fact.term}</dt>
                  <dd>{fact.detail}</dd>
                </div>
              ))}
            </dl>
            {headings.length > 2 ? (
              <nav aria-label="In this note" className="article__contents">
                <p>In this note</p>
                <ol>
                  {headings.map((heading) => (
                    <li key={heading}>
                      <a href={`#${anchor(heading)}`}>{heading}</a>
                    </li>
                  ))}
                </ol>
              </nav>
            ) : null}
          </div>
          <div className="prose">
            {note.body.map((block, index) => (
              <Block key={index} block={block} />
            ))}
          </div>
        </div>
      </article>

      {others.length > 0 ? (
        <section className="section section--flush-top" data-tone="paper" aria-labelledby="more-title">
          <div className="wrap">
            <h2 id="more-title" className="t-1">
              More notes
            </h2>
            <Rows
              items={others.map((other) => ({
                href: `/field-notes/${other.slug}`,
                title: other.title,
                summary: other.summary,
                aside: <time dateTime={other.date}>{longDate(other.date)}</time>,
              }))}
            />
          </div>
        </section>
      ) : null}

      <Invitation />
      <JsonLd data={noteSchema(note)} />
      <JsonLd
        data={trailSchema([
          { name: "Field notes", path: "/field-notes" },
          { name: note.title, path: `/field-notes/${note.slug}` },
        ])}
      />
    </>
  );
}

function Block({ block }: { block: NoteBlock }) {
  switch (block.type) {
    case "p":
      return <p>{block.text}</p>;
    case "h2":
      return <h2 id={anchor(block.text)}>{block.text}</h2>;
    case "h3":
      return <h3>{block.text}</h3>;
    case "ul":
      return (
        <ul>
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case "quote":
      return (
        <figure className="quote">
          <blockquote>
            <p>{block.text}</p>
          </blockquote>
          {block.cite ? <figcaption>{block.cite}</figcaption> : null}
        </figure>
      );
    case "spec":
      return (
        <div className="spec">
          {block.title ? <h3>{block.title}</h3> : null}
          <dl className="spec-list">
            {block.rows.map((row) => (
              <div key={row.k}>
                <dt>{row.k}</dt>
                <dd>{row.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      );
    case "code":
      return (
        <pre>
          <code>{block.content}</code>
        </pre>
      );
  }
}
