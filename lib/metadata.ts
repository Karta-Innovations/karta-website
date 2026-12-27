import type { Metadata } from "next";
import { SITE } from "@/lib/site";

interface PageMetadata {
  /** Without the company name, which is added. Leave out for the homepage. */
  title?: string;
  description: string;
  /** Path of the page, from the root. */
  path: string;
  /** For field notes. */
  article?: { publishedTime: string; authors: string[]; tags: string[] };
}

/**
 * Metadata for one page. Next replaces `openGraph` and `twitter` whole when a
 * page sets them, so every page sets them in full, here. The picture comes
 * from the `opengraph-image` file beside each page.
 */
export function pageMetadata({ title, description, path, article }: PageMetadata): Metadata {
  const full = title ? `${title} · ${SITE.name}` : SITE.title;
  const shared = { siteName: SITE.name, locale: "en_IN", url: path, title: full, description };
  return {
    title: { absolute: full },
    description,
    alternates: { canonical: path },
    openGraph: article ? { ...shared, type: "article", ...article } : { ...shared, type: "website" },
    twitter: { card: "summary_large_image", title: full, description },
  };
}
