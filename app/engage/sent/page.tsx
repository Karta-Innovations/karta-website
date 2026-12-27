import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/primitives/PageHeader";

/** Where the form lands without script, once the message has been delivered. */
export const metadata: Metadata = { title: "Message sent", robots: { index: false } };

export default function SentPage() {
  return (
    <div className="answer" data-tone="paper">
      <PageHeader
        compact
        title="Your message is with engineering."
        intro={
          <>
            <p className="lede">The reply comes by email, from the people who build and fly it.</p>
            <p>
              <Link href="/" className="link">
                Go to the homepage
              </Link>
            </p>
          </>
        }
      />
    </div>
  );
}
