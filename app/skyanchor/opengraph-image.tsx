import { CARD_SIZE, CARD_TYPE, card } from "@/lib/card";

export const alt = "SkyAnchor, Karta’s visual navigation module.";
export const size = CARD_SIZE;
export const contentType = CARD_TYPE;

export default function OpengraphImage() {
  return card({
    label: "SkyAnchor visual navigation module",
    title: ["Built where", "GPS ends."],
    picture: { file: "imagery/skyanchor-module.png", object: true },
    tone: "mist",
  });
}
