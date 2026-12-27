import { cn } from "@/lib/cn";

const PATHS = {
  right: "M2 8h11.25M8.75 3.5 13.25 8l-4.5 4.5",
  left: "M14 8H2.75M7.25 3.5 2.75 8l4.5 4.5",
  out: "M3.75 12.25l8.25-8.25M5.25 4h6.75v6.75",
} as const;

interface ArrowProps {
  /** `right` goes on, `left` goes back, `out` opens something. */
  to?: keyof typeof PATHS;
  size?: number;
  className?: string;
}

/** The site's one icon: an arrow, drawn as a hairline to match the rules around it. */
export function Arrow({ to = "right", size = 16, className }: ArrowProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      className={cn("arrow", className)}
      data-to={to}
      fill="none"
      stroke="currentColor"
      strokeWidth={24 / size}
      strokeLinecap="square"
      aria-hidden
      focusable="false"
    >
      <path d={PATHS[to]} />
    </svg>
  );
}
