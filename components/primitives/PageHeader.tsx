import type { ReactNode } from "react";
import { Words } from "@/components/motion/Words";
import { delay } from "@/lib/delay";

interface PageHeaderProps {
  title: string;
  intro?: ReactNode;
  /** Smaller title, for long headlines such as article and role names. */
  compact?: boolean;
}

/** Opens a secondary page: the title in capitals, and a short introduction. */
export function PageHeader({ title, intro, compact }: PageHeaderProps) {
  return (
    <header className="page-head" data-tone="paper">
      <div className="wrap">
        <Words now as="h1" className={`${compact ? "t-1" : "t-hero"} page-head__title`} text={title} delay={80} />
        {intro ? (
          <div className="page-head__intro" data-reveal data-now style={delay(240)}>
            {intro}
          </div>
        ) : null}
      </div>
    </header>
  );
}
