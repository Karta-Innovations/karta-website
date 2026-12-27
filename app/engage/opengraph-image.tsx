import { CARD_SIZE, CARD_TYPE, card } from "@/lib/card";

export const alt = "A flight test site with the sun low. Talk to Karta engineering.";
export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export default function OpengraphImage() {
  return card({
    label: "Karta Innovations, Hyderabad",
    title: ["Talk to", "engineering."],
    picture: { file: "imagery/field/site-sunset.jpg", focus: [50, 45] },
  });
}
