import type { MouseEvent } from "react";
import type Lenis from "lenis";

/** The page's smooth scroller, when one is running. */
let instance: Lenis | null = null;

export function setScroller(lenis: Lenis | null) {
  instance = lenis;
}

/**
 * Scrolls to an element: gliding when the smooth scroller runs, natively
 * otherwise. The keyboard goes with it, so the next Tab carries on from there.
 */
function scrollToElement(element: HTMLElement) {
  if (instance) instance.scrollTo(element, { duration: 1.4 });
  else element.scrollIntoView();
  element.tabIndex = -1;
  element.focus({ preventScroll: true });
}

/** Goes back to the top of an element the page has scrolled past, if it has. */
export function uncover(element: HTMLElement) {
  if (element.getBoundingClientRect().top > -8) return;
  if (instance) instance.scrollTo(element, { duration: 0.9 });
  else element.scrollIntoView();
}

/** Drops whatever is left of a glide, so it cannot carry on into the next route. */
export function settleScroll() {
  instance?.stop();
  instance?.start();
}

/** Freezes page scroll under the full-screen menu. */
export function lockScroll(locked: boolean) {
  if (locked) instance?.stop();
  else instance?.start();
  document.documentElement.style.overflow = locked ? "hidden" : "";
}

/**
 * For links such as `/#company`. On the page that holds the section it glides
 * there and adds the step to the history, so Back returns to where the reader
 * was; anywhere else the link is left to navigate normally.
 */
export function followSection(event: MouseEvent<HTMLAnchorElement>, href: string, pathname: string) {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const [path, id] = href.split("#");
  if (!id || (path || "/") !== pathname) return;
  const target = document.getElementById(id);
  if (!target) return;
  event.preventDefault();
  if (window.location.hash !== `#${id}`) window.history.pushState(null, "", href);
  // One frame, so a closing menu can release its scroll lock first.
  requestAnimationFrame(() => scrollToElement(target));
}
