"use client";

import { useEffect } from "react";
import { fontVariables } from "./fonts";
import { Arrow } from "@/components/primitives/Arrow";
import { Lost } from "@/components/primitives/Lost";
import "./globals.css";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}

/** The last resort: shown when the layout itself fails, so it brings its own document. */
export default function GlobalError({ error, unstable_retry }: GlobalErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en-GB" className={fontVariables}>
      <body data-tone="night">
        <title>This page did not load · Karta Innovations</title>
        <Lost
          title="This page did not load."
          body="The fault is ours. Try it again, or write to info@kartainnovations.com."
        >
          <button type="button" className="btn" onClick={() => unstable_retry()}>
            <span>Try again</span>
            <Arrow />
          </button>
        </Lost>
      </body>
    </html>
  );
}
