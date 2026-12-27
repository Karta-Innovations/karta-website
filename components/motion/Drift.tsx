"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { CROSSING, LEAVING, MOTION_WELCOME, useScrollProgress } from "@/lib/useScrollProgress";

interface DriftProps {
  children: ReactNode;
  className?: string;
  /** Where the content starts and ends, in percent of its own height. */
  from?: number;
  to?: number;
  /** Move only while leaving at the top of the screen. For something the page opens on. */
  leaving?: boolean;
}

// A finger drags the page directly, and anything moved by script lags behind it.
const MEDIA = `${MOTION_WELCOME} and (hover: hover) and (pointer: fine)`;

/**
 * Moves its content a little slower or faster than the page as it scrolls
 * past. Still on touch screens, and for anyone who asks for less motion.
 */
export function Drift({ children, className, from = -6, to = 6, leaving = false }: DriftProps) {
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useScrollProgress(
    frame,
    leaving ? LEAVING : CROSSING,
    (progress) => {
      if (!content.current) return;
      content.current.style.transform =
        progress === null ? "" : `translate3d(0, ${(from + (to - from) * progress).toFixed(3)}%, 0)`;
    },
    MEDIA,
  );

  return (
    <div ref={frame} className={cn("drift", className)}>
      <div ref={content} className="drift__content">
        {children}
      </div>
    </div>
  );
}
