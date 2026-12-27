"use client";

import { useSyncExternalStore } from "react";
import { isPaused, onPause, setPaused } from "@/lib/world/pause";
import { cn } from "@/lib/cn";

/** Holds every live scene still, or lets them run again. Shown only while one is running. */
export function StillSwitch({ className }: { className?: string }) {
  const paused = useSyncExternalStore(onPause, isPaused, () => false);
  return (
    <button type="button" className={cn("media__control still-switch", className)} onClick={() => setPaused(!paused)}>
      <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden>
        {paused ? <path d="M1.5 0.5L9.5 5L1.5 9.5Z" /> : <path d="M1 0.5H3.8V9.5H1ZM6.2 0.5H9V9.5H6.2Z" />}
      </svg>
      {paused ? "Play" : "Pause"}
      <span className="unseen"> the moving pictures</span>
    </button>
  );
}
