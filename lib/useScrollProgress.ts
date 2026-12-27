import { useEffect, useEffectEvent, type RefObject } from "react";

/** A point on the element meeting a point on the screen, both measured from the top, 0 to 1. */
type Meeting = readonly [element: number, screen: number];

export interface ScrollRange {
  /** Progress is 0 where these two meet. */
  start: Meeting;
  /** Progress is 1 where these two meet. */
  end: Meeting;
}

/** From the element's top edge entering at the foot of the screen to its bottom edge leaving at the top. */
export const CROSSING: ScrollRange = { start: [0, 1], end: [1, 0] };
/** From the element's top edge reaching the top of the screen to its bottom edge leaving there. */
export const LEAVING: ScrollRange = { start: [0, 0], end: [1, 0] };

export const MOTION_WELCOME = "(prefers-reduced-motion: no-preference)";

/**
 * Tells `onProgress` how far an element has travelled through a range as the
 * page scrolls. It listens only while the element is near the screen and only
 * while `media` holds; when `media` stops holding it reports `null`, so the
 * caller can put things back as the stylesheet had them.
 */
export function useScrollProgress(
  ref: RefObject<HTMLElement | null>,
  range: ScrollRange,
  onProgress: (progress: number | null) => void,
  media: string = MOTION_WELCOME,
) {
  const report = useEffectEvent(onProgress);
  const [startElement, startScreen] = range.start;
  const [endElement, endScreen] = range.end;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const query = window.matchMedia(media);
    let near = false;
    let frame = 0;
    let last = -1;

    const measure = () => {
      frame = 0;
      const { top, height } = element.getBoundingClientRect();
      const from = window.innerHeight * startScreen - height * startElement;
      const to = window.innerHeight * endScreen - height * endElement;
      const progress = Math.min(1, Math.max(0, (from - top) / (from - to || 1)));
      if (progress === last) return;
      last = progress;
      report(progress);
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const onScroll = () => {
      if (near) request();
    };
    const observer = new IntersectionObserver(
      (entries) => {
        near = entries[entries.length - 1].isIntersecting;
        // Once more on the way out, so it comes to rest at 0 or 1.
        request();
      },
      { rootMargin: "25% 0px" },
    );

    const stop = () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", request);
      cancelAnimationFrame(frame);
      frame = 0;
      last = -1;
      near = false;
    };
    const sync = () => {
      stop();
      if (query.matches) {
        observer.observe(element);
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", request);
      } else {
        report(null);
      }
    };

    sync();
    query.addEventListener("change", sync);
    return () => {
      query.removeEventListener("change", sync);
      stop();
    };
  }, [ref, media, startElement, startScreen, endElement, endScreen]);
}
