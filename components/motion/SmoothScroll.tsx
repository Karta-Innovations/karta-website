"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";
import type Lenis from "lenis";
import { setScroller, settleScroll } from "@/lib/scroll";

/**
 * Inertial scrolling for mice and trackpads. Touch screens keep the platform's
 * own scroll and never download this, and neither does anyone who asks for
 * less motion.
 */
export function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)");
    let lenis: Lenis | null = null;
    let frame = 0;
    let wanted = false;

    const tick = (time: number) => {
      lenis?.raf(time);
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      wanted = false;
      cancelAnimationFrame(frame);
      lenis?.destroy();
      lenis = null;
      setScroller(null);
    };
    const start = async () => {
      wanted = true;
      const { default: Scroller } = await import("lenis");
      if (!wanted || lenis) return;
      lenis = new Scroller({ lerp: 0.105, wheelMultiplier: 1, smoothWheel: true, syncTouch: false });
      setScroller(lenis);
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      if (query.matches) void start().catch(() => {});
      else stop();
    };

    sync();
    query.addEventListener("change", sync);
    return () => {
      query.removeEventListener("change", sync);
      stop();
    };
  }, []);

  // Next decides where a new route opens: the top, an anchor, or where Back left it.
  // With the page itself: an ordinary effect would wait for the page transition to end.
  useLayoutEffect(() => {
    settleScroll();
  }, [pathname]);

  return null;
}
