import { CARD_SIZE, CARD_TYPE, card } from "@/lib/card";

export const alt = "A flight test site under a clouded sky. Karta engineering.";
export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export default function OpengraphImage() {
  return card({
    label: "Karta engineering",
    title: ["Field", "notes."],
    picture: { file: "imagery/field/site-dusk-aircraft-wide.jpg", focus: [50, 86] },
  });
}
