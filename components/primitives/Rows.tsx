import Link from "next/link";
import type { ReactNode } from "react";
import { Arrow } from "@/components/primitives/Arrow";
import { delay } from "@/lib/delay";

export interface RowItem {
  href: string;
  title: string;
  summary: string;
  /** Hangs on the left. */
  aside: ReactNode;
  /** Small facts under the summary. */
  facts?: string[];
}

interface RowsProps {
  items: RowItem[];
  /** The list follows straight on from the page header, so its first row is part of the opening view. */
  now?: boolean;
}

/** A ruled list of links to longer pages: roles, and field notes. */
export function Rows({ items, now = false }: RowsProps) {
  return (
    <ul className="rows">
      {items.map((item, index) => (
        <li
          key={item.href}
          className="sheet row"
          data-reveal
          data-now={now && index === 0 ? "" : undefined}
          style={delay(now && index === 0 ? 320 : index * 80)}
        >
          <p className="label label--soft row__aside">{item.aside}</p>
          <div className="row__main">
            {/* The link covers the whole row. */}
            <h3 className="t-2">
              <Link href={item.href} className="row__link">
                {item.title}
              </Link>
            </h3>
            <p className="body">{item.summary}</p>
            {item.facts ? (
              <ul className="facts">
                {item.facts.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>
            ) : null}
          </div>
          <Arrow size={22} className="row__go" />
        </li>
      ))}
    </ul>
  );
}
