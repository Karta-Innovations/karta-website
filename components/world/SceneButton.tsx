"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface SceneButtonProps {
  /** What the live scene around it listens for on its root. */
  event: "hello" | "newgoal" | "again";
  /** It only means something while things move, so it goes when they are held still. */
  moving?: boolean;
  children: ReactNode;
}

/** A way to act on a live scene without pointing at it. It looks like the pause switch it stands beside. */
export function SceneButton({ event, moving = false, children }: SceneButtonProps) {
  return (
    <button
      type="button"
      className={cn("media__control still-switch", moving && "moving")}
      onClick={({ currentTarget }) => currentTarget.dispatchEvent(new CustomEvent(event, { bubbles: true }))}
    >
      {children}
    </button>
  );
}
