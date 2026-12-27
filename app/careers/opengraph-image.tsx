import { CARD_SIZE, CARD_TYPE, card } from "@/lib/card";

export const alt = "The ground crew at a test site with the sun low, with a quadcopter in the air.";
export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export default function OpengraphImage() {
  return card({
    label: "Careers at Karta, Hyderabad",
    title: ["Build the brain", "for unmanned", "systems."],
    picture: { file: "imagery/field/site-golden-hour-quad.jpg", focus: [50, 88] },
  });
}
