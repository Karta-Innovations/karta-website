import type { CSSProperties } from "react";

/** Staggers an element's entrance: `style={delay(180)}`, in milliseconds. */
export function delay(milliseconds: number): CSSProperties {
  return { "--d": `${milliseconds}ms` } as CSSProperties;
}
