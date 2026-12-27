"use client";

/** Opens the browser's print dialogue; styles/print.css sets the page for paper. Hidden without script. */
export function PrintButton({ children }: { children: string }) {
  return (
    <button type="button" className="link print-button" onClick={() => window.print()}>
      {children}
    </button>
  );
}
