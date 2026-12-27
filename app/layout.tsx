import type { Metadata, Viewport } from "next";
import { BootScript } from "@/components/chrome/BootScript";
import { Footer } from "@/components/chrome/Footer";
import { Nav } from "@/components/chrome/Nav";
import { PageTurn } from "@/components/motion/PageTurn";
import { RevealObserver } from "@/components/motion/RevealObserver";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { JsonLd } from "@/components/seo/JsonLd";
import { siteSchema } from "@/lib/schema";
import { SITE } from "@/lib/site";
import { fontVariables } from "./fonts";
import "./globals.css";

/** What every page shares. Each page adds its own through `pageMetadata`. */
export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.title, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: SITE.name }],
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#f2f4f3",
  colorScheme: "light dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // Named, so that the whole page takes part in a page transition; React leaves it out otherwise.
    <html lang="en-GB" className={fontVariables} style={{ viewTransitionName: "root" }} suppressHydrationWarning>
      <head>
        <BootScript />
      </head>
      <body data-tone="night">
        <PageTurn />
        <SmoothScroll />
        <RevealObserver />
        <a href="#content" className="skip-link">
          Skip to content
        </a>
        <Nav />
        <main id="content" tabIndex={-1}>
          {children}
        </main>
        <Footer />
        <JsonLd data={siteSchema} />
      </body>
    </html>
  );
}
