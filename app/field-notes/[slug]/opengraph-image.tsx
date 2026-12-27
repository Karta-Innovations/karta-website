import { CARD_SIZE, CARD_TYPE, card } from "@/lib/card";
import { NOTES, getNote } from "@/lib/content/notes";
import { lines } from "@/lib/lines";

export const alt = "A field note from Karta Innovations.";
export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export function generateStaticParams() {
  return NOTES.map((note) => ({ slug: note.slug }));
}

export default async function OpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const note = getNote((await params).slug);
  return card({
    label: "Karta field note",
    title: lines(note?.title ?? "Engineering notes", 24),
    picture: { file: "imagery/field/site-dusk-aircraft-wide.jpg", focus: [50, 86] },
  });
}
