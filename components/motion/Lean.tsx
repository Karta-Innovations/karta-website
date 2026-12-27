"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { isPaused } from "@/lib/world/pause";

/** How much larger the picture gets while it is looked at, and so how far it can move without showing its edge. */
const CLOSER = 0.055;

/**
 * A picture seen through its frame: lean one way and it shows more of the
 * other side, as a view does through a window. It follows the pointer over the
 * element around it, and settles back when that leaves. Still for touch and
 * for those who ask for less motion.
 */
export function Lean({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const picture = ref.current;
    const around = picture?.parentElement;
    const welcome = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    if (!picture || !around) return;
    // Across, down, and how near: where each is, how fast it moves and where it is going.
    const [at, speed, goal] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    let request = 0;
    let last = 0;

    const step = (now: number) => {
      const dt = Math.min(0.04, Math.max(0, now - last) / 1000);
      last = now;
      let moving = false;
      for (let n = 0; n < 3; n++) {
        speed[n] += ((goal[n] - at[n]) * 26 - speed[n] * 9) * dt;
        at[n] += speed[n] * dt;
        moving ||= Math.abs(goal[n] - at[n]) > 0.0008 || Math.abs(speed[n]) > 0.004;
      }
      const room = (CLOSER / 2) * 100 * at[2];
      picture.style.transform = moving || goal[2] ? `translate3d(${(-at[0] * room).toFixed(3)}%, ${(-at[1] * room).toFixed(3)}%, 0) scale(${(1 + CLOSER * at[2]).toFixed(4)})` : "";
      request = moving ? requestAnimationFrame(step) : 0;
    };
    const go = () => {
      if (request) return;
      last = performance.now();
      request = requestAnimationFrame(step);
    };

    const listen = new AbortController();
    const options = { signal: listen.signal, passive: true };
    around.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType === "touch" || !welcome.matches || isPaused()) return;
        const box = around.getBoundingClientRect();
        goal[0] = Math.min(1, Math.max(-1, ((event.clientX - box.left) / box.width) * 2 - 1));
        goal[1] = Math.min(1, Math.max(-1, ((event.clientY - box.top) / box.height) * 2 - 1));
        goal[2] = 1;
        go();
      },
      options,
    );
    around.addEventListener(
      "pointerleave",
      () => {
        goal.fill(0);
        go();
      },
      options,
    );
    return () => {
      listen.abort();
      cancelAnimationFrame(request);
    };
  }, []);

  return (
    <div ref={ref} className={cn("lean", className)}>
      {children}
    </div>
  );
}
