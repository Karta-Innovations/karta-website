"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import type { Writer } from "@/lib/world/name";
import { isPaused } from "@/lib/world/pause";
import { SITE } from "@/lib/site";

/**
 * The company's name in Devanagari. It is written in light as it comes into
 * view (lib/world/name.ts), again when it is pressed, and is plain type for
 * those who ask for less motion, without script, and at rest.
 */
export function NameInLight({ className }: { className?: string }) {
  const place = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const [element, surface] = [place.current, canvas.current];
    if (!element || !surface) return;
    const welcome = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let writer: Writer | null = null;
    let gone = false;
    const show = () => (element.dataset.written = "");

    const write = () => {
      if (writer && welcome.matches && !isPaused()) writer.write();
      else show();
    };
    // Fetched one screen ahead, written once most of it can be seen.
    let wanted = false;
    const approach = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        approach.disconnect();
        import("@/lib/world/name")
          .then(({ createWriter }) => {
            if (gone) return;
            writer = createWriter(element, surface);
            if (wanted) write();
          })
          .catch(show);
      },
      { rootMargin: "100% 0px" },
    );
    const sight = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        sight.disconnect();
        wanted = true;
        if (writer || !welcome.matches) write();
      },
      { threshold: 0.6 },
    );
    approach.observe(element);
    sight.observe(element);
    element.addEventListener("click", write);
    return () => {
      gone = true;
      approach.disconnect();
      sight.disconnect();
      element.removeEventListener("click", write);
      writer?.end();
    };
  }, []);

  return (
    <div ref={place} className={cn("name", className)} aria-hidden>
      <p className="deva" lang="sa">
        {SITE.devanagari}
      </p>
      <canvas ref={canvas} />
    </div>
  );
}
