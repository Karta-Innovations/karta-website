/// <reference types="react/canary" />
"use client";

import { usePathname } from "next/navigation";
import { useEffect, ViewTransition } from "react";

/**
 * Fades each page into the next. React only runs a page transition when
 * something that asks for one comes or goes, so this nothing does, with every
 * change of address.
 */
export function PageTurn() {
  const pathname = usePathname();
  useEffect(passPressesOn, []);

  return (
    <ViewTransition key={pathname} enter="turn" exit="turn" default="none">
      <span className="page-turn" aria-hidden />
    </ViewTransition>
  );
}

const changing = () =>
  document
    .getAnimations()
    .filter(({ effect }) => effect instanceof KeyframeEffect && effect.pseudoElement?.startsWith("::view-transition"));

/** Presses what is at a point, once the page is there to be pressed again: a frame or two. */
function press(x: number, y: number, frames = 6) {
  requestAnimationFrame(() => {
    const under = document.elementFromPoint(x, y);
    if (under === document.documentElement && frames > 0) press(x, y, frames - 1);
    else under?.closest<HTMLElement>("a, button")?.click();
  });
}

/**
 * A browser ignores a press while one page is turning into another. Here the
 * press ends the change at once, and still reaches what is under it.
 */
function passPressesOn() {
  let cutAt: [x: number, y: number] | null = null;

  const onDown = ({ clientX, clientY }: PointerEvent) => {
    const running = changing();
    cutAt = running.length > 0 ? [clientX, clientY] : null;
    for (const animation of running) animation.finish();
  };

  const onUp = ({ clientX, clientY, pointerType, button }: PointerEvent) => {
    // A finger is matched to the page as it lifts; a mouse button as it goes down, when there was nothing there yet.
    const held = cutAt && Math.hypot(clientX - cutAt[0], clientY - cutAt[1]) < 8;
    if (held && pointerType === "mouse" && button === 0) press(clientX, clientY);
    cutAt = null;
  };

  document.addEventListener("pointerdown", onDown, true);
  document.addEventListener("pointerup", onUp, true);
  return () => {
    document.removeEventListener("pointerdown", onDown, true);
    document.removeEventListener("pointerup", onUp, true);
  };
}
