"use client";

import { useEffect } from "react";
import { Arrow } from "@/components/primitives/Arrow";
import { Lost } from "@/components/primitives/Lost";
import { SITE } from "@/lib/site";

interface ErrorPageProps {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}

/** Shown in place of a page that failed to render. The header and footer stay. */
export default function ErrorPage({ error, unstable_retry }: ErrorPageProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Lost
      title="This page did not load."
      body="The fault is ours. Try it again; if it keeps happening, write to us and we will put it right."
    >
      <button type="button" className="btn" onClick={() => unstable_retry()}>
        <span>Try again</span>
        <Arrow />
      </button>
      <a href={`mailto:${SITE.email}`} className="link">
        {SITE.email}
      </a>
    </Lost>
  );
}
