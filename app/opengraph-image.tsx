import { CARD_SIZE, CARD_TYPE, card } from "@/lib/card";

export const alt = "Karta Innovations. The brain for unmanned systems.";
export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export default function OpengraphImage() {
  return card({
    label: "India’s autonomy stack",
    title: ["The brain for", "unmanned systems"],
    picture: { file: "imagery/drawn/card.jpg" },
  });
}
