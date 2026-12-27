"use client";

import { useRef, type CSSProperties, type ElementType } from "react";
import { cn } from "@/lib/cn";
import { useScrollProgress, type ScrollRange } from "@/lib/useScrollProgress";

interface ScrollFillProps {
  text: string;
  as?: ElementType;
  className?: string;
}

const READING: ScrollRange = { start: [0, 0.82], end: [1, 0.42] };

/**
 * A statement that inks itself in, word by word, as it is scrolled through.
 * The words are always present and readable; only their weight on the page
 * changes. Reduced-motion visitors get it fully inked.
 */
export function ScrollFill({ text, as: Tag = "p", className }: ScrollFillProps) {
  const ref = useRef<HTMLElement>(null);
  const words = text.split(" ");

  useScrollProgress(ref, READING, (progress) => {
    if (progress === null) ref.current?.style.removeProperty("--p");
    else ref.current?.style.setProperty("--p", progress.toFixed(4));
  });

  return (
    <Tag ref={ref} className={cn("fill", className)} style={{ "--n": words.length } as CSSProperties}>
      {words.map((word, index) => (
        <span key={index} style={{ "--i": index } as CSSProperties}>
          {word}
          {index < words.length - 1 ? " " : ""}
        </span>
      ))}
    </Tag>
  );
}
