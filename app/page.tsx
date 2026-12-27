import type { Metadata } from "next";
import { Company } from "@/components/sections/Company";
import { FirstLight } from "@/components/sections/FirstLight";
import { Hero } from "@/components/sections/Hero";
import { Invitation } from "@/components/sections/Invitation";
import { Questions } from "@/components/sections/Questions";
import { SkyAnchorBand } from "@/components/sections/SkyAnchorBand";
import { Stack } from "@/components/sections/Stack";
import { Statement } from "@/components/sections/Statement";
import { Systems } from "@/components/sections/Systems";
import { Tenere } from "@/components/sections/Tenere";
import { Live } from "@/components/world/Live";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({ description: SITE.description, path: "/" });

/**
 * The homepage, as one flight through one night. At dusk: the claim, and why
 * Karta exists. By night: what it builds, the frame, the two systems in turn,
 * and the name. At first light: the people who fly it, where it sits on a
 * customer's aircraft, and the landing.
 */
export default function HomePage() {
  return (
    <>
      {/* Cerana, all the way down. First, so that everything with a place in front of the page is in front of it too. */}
      <Live scene="escort" className="escort" aria-hidden />
      <Hero />
      <Statement />
      <Systems />
      <Questions />
      <SkyAnchorBand />
      <Tenere />
      <Company />
      <FirstLight />
      <Stack />
      <Invitation />
    </>
  );
}
