import type { ReactNode } from "react";
import { Live } from "@/components/world/Live";
import { StillSwitch } from "@/components/world/StillSwitch";

interface LostProps {
  title: string;
  body: string;
  /** What to do next. */
  children: ReactNode;
}

/**
 * A full screen that says plainly what went wrong, and gives a way on. The
 * aircraft waits with the visitor (lib/world/scenes/holding.ts).
 */
export function Lost({ title, body, children }: LostProps) {
  return (
    <section data-tone="slate" aria-labelledby="lost-title">
      <Live scene="holding" className="lost marks">
        <div className="lost__air" data-layer="behind" aria-hidden />
        <div className="wrap lost__inner">
          <h1 id="lost-title" className="t-hero">
            {title}
          </h1>
          <p className="lede">{body}</p>
          <div className="lost__actions">{children}</div>
          <div className="live-note lost__note">
            <p className="live-note__hint" aria-hidden>
              Holding, until you know where to go. <span className="for-mouse">Point, and it follows.</span>
              <span className="for-touch">Tap the map and it follows.</span>
            </p>
            <StillSwitch />
          </div>
        </div>
      </Live>
    </section>
  );
}
