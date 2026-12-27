import { CARD_SIZE, CARD_TYPE, card } from "@/lib/card";

export const alt = "TENERE, Karta’s ground control station, following an aircraft along its route.";
export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export default function OpengraphImage() {
  return card({
    label: "TENERE ground control station",
    title: ["Ground control,", "built for swarms."],
    picture: { file: "imagery/tenere/tile.jpg", focus: [60, 20] },
  });
}
