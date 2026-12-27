import type { Metadata } from "next";
import { PageHeader } from "@/components/primitives/PageHeader";
import { SITE } from "@/lib/site";

/** Where the form lands without script, when the message was not delivered. */
export const metadata: Metadata = { title: "Message not sent", robots: { index: false } };

export default function NotSentPage() {
  return (
    <div className="answer" data-tone="paper">
      <PageHeader
        compact
        title="Your message was not sent."
        intro={
          <>
            <p className="lede">
              Go back in your browser to find it as you left it. We need your name, an email address we can reply to, your
              organisation, and a sentence or two. If it still will not go, write to us directly.
            </p>
            <p>
              <a href={`mailto:${SITE.email}`} className="link">
                {SITE.email}
              </a>
            </p>
          </>
        }
      />
    </div>
  );
}
