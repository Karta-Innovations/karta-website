import type { Metadata } from "next";
import Link from "next/link";
import { Lost } from "@/components/primitives/Lost";
import { Arrow } from "@/components/primitives/Arrow";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <Lost
      title="There is no page here."
      body="The address may be mistyped, or the page may have moved."
    >
      <Link href="/" className="btn">
        <span>Go to the homepage</span>
        <Arrow />
      </Link>
      <Link href="/engage" className="link">
        Talk to engineering
      </Link>
    </Lost>
  );
}
