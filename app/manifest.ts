import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

const PAPER = "#f2f4f3";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE.name} · The brain for unmanned systems`,
    short_name: SITE.short,
    description: SITE.description,
    lang: "en-GB",
    start_url: "/",
    display: "standalone",
    background_color: PAPER,
    theme_color: PAPER,
    icons: [
      { src: "/brand/karta-icon.svg", sizes: "any", type: "image/svg+xml" },
      // The mark sits well inside the safe zone, so the same files serve as maskable icons.
      ...(["any", "maskable"] as const).flatMap((purpose) =>
        [192, 512].map((size) => ({
          src: `/brand/karta-icon-${size}.png`,
          sizes: `${size}x${size}`,
          type: "image/png",
          purpose,
        })),
      ),
    ],
  };
}
