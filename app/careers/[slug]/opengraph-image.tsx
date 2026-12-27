import { CARD_SIZE, CARD_TYPE, card } from "@/lib/card";
import { ROLES, getRole } from "@/lib/content/roles";
import { lines } from "@/lib/lines";

export const alt = "An open role at Karta Innovations, Hyderabad.";
export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export function generateStaticParams() {
  return ROLES.map((role) => ({ slug: role.slug }));
}

export default async function OpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const role = getRole((await params).slug);
  return card({
    label: role ? `Careers at Karta: ${role.location}` : "Careers at Karta, Hyderabad",
    title: lines(role?.title ?? "Open roles", 18),
    picture: { file: "imagery/field/site-golden-hour-quad.jpg", focus: [50, 88] },
  });
}
