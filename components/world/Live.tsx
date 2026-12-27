"use client";

import { useEffect, useRef, type ComponentProps, type RefObject } from "react";
import { runScene, type SceneEntry } from "@/lib/world/run";

/** The live scenes. Nothing of them is fetched until the visitor comes near one. */
const SCENES = {
  // Down the whole homepage, on a canvas of its own.
  escort: { build: "escort", needs: ["escort"] },
  hero: { build: "hero", needs: ["solid", "clear"] },
  // Not in a low window, where the section is laid out as a list beside a still drawing.
  why: { build: "why", needs: ["solid"], media: "(min-height: 32rem)" },
  anchor: { build: "anchor", needs: ["clear"] },
  // The same module where it only looks at the pointer: nothing for a finger to see.
  glance: { build: "anchor", needs: ["aside"], media: "(hover: hover) and (pointer: fine)", onDemand: true },
  landing: { build: "landing", needs: ["clear"] },
  swarm: { build: "swarm", needs: ["solid"] },
  holding: { build: "holding", needs: ["clear"] },
  acknowledge: { build: "acknowledge", needs: ["clear"] },
} as const satisfies Record<string, SceneEntry>;

interface LiveProps extends Omit<ComponentProps<"div">, "ref"> {
  scene: keyof typeof SCENES;
  ref?: RefObject<HTMLDivElement | null>;
}

/**
 * A stretch of the page that a live scene draws in. The scene looks for its
 * places among the children (`data-layer`), and `data-live` appears here once
 * it is drawing. Until then, and wherever it cannot run, the children are the
 * whole of it.
 */
export function Live({ scene, ref, children, ...rest }: LiveProps) {
  const own = useRef<HTMLDivElement>(null);
  const root = ref ?? own;
  useEffect(() => (root.current ? runScene(root.current, SCENES[scene]) : undefined), [root, scene]);
  return (
    <div ref={root} {...rest}>
      {children}
    </div>
  );
}
