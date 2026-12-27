"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { followSection } from "@/lib/scroll";

type SectionLinkProps = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

/**
 * A link that may point to a section of the page it is on. There it glides to
 * the section; from any other route it navigates normally.
 */
export function SectionLink({ href, onClick, children, ...rest }: SectionLinkProps) {
  const pathname = usePathname();

  return (
    <Link
      href={href}
      onClick={(event) => {
        onClick?.(event);
        followSection(event, href, pathname);
      }}
      {...rest}
    >
      {children}
    </Link>
  );
}
