"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect } from "react";
import { uncover } from "@/lib/scroll";

/**
 * Marks `[data-reveal]` elements as they enter the viewport, or as the
 * keyboard reaches something inside them; the stylesheet does the animating.
 * The opening view (`data-now`) needs none of this. Also flags the document as
 * hydrated, so the safety valve in BootScript stands down.
 */
export function RevealObserver() {
  const pathname = usePathname();

  // With the page itself: an ordinary effect would wait for the page transition to end.
  useLayoutEffect(() => {
    document.documentElement.setAttribute("data-hydrated", "");
    const targets = document.querySelectorAll<HTMLElement>("[data-reveal]:not([data-in], [data-now])");
    const show = (element: Element) => {
      element.setAttribute("data-in", "");
      observer.unobserve(element);
    };
    const observer = new IntersectionObserver(
      (entries) => entries.filter((entry) => entry.isIntersecting).forEach((entry) => show(entry.target)),
      { rootMargin: "0px 0px -9% 0px", threshold: 0.06 },
    );
    targets.forEach((element) => observer.observe(element));

    // Someone at a keyboard should not wait out a delay to see where they are.
    const onFocus = (event: FocusEvent) => {
      if (!(event.target instanceof Element)) return;
      const held = event.target.closest<HTMLElement>("[data-reveal]:not([data-now])");
      held?.style.setProperty("--d", "0ms");
      if (held) show(held);
      // The opening stays put while the page slides over it. To the browser it is still in sight.
      const beneath = event.target.closest<HTMLElement>("[data-beneath]");
      if (beneath?.parentElement && event.target.matches(":focus-visible")) uncover(beneath.parentElement);
    };
    document.addEventListener("focusin", onFocus);
    return () => {
      observer.disconnect();
      document.removeEventListener("focusin", onFocus);
    };
  }, [pathname]);

  return null;
}
