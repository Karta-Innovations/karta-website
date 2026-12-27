/// <reference types="react/canary" />
import { ViewTransition, type ReactNode } from "react";

interface CarriedProps {
  /** The same on both pages, and used once on each. */
  name: string;
  children: ReactNode;
}

/**
 * Something shown on two pages. When a link leads from one to the other and it
 * is in view on both, it glides from its old place to its new one while the
 * rest of the page fades. In a browser without page transitions the page
 * simply changes.
 */
export function Carried({ name, children }: CarriedProps) {
  return (
    <ViewTransition name={name} share="carried" default="none">
      {children}
    </ViewTransition>
  );
}
