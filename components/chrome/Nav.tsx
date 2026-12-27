"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Mark } from "@/components/brand/Mark";
import { Wordmark } from "@/components/brand/Wordmark";
import { SectionLink } from "@/components/chrome/SectionLink";
import { Arrow } from "@/components/primitives/Arrow";
import { lockScroll } from "@/lib/scroll";
import { MENU_LINKS, NAV_LINKS, SITE } from "@/lib/site";

/** The tone each page opens on, so the bar is legible from the first paint, before script. */
const OPENS_ON: [path: string, tone: string][] = [
  ["/skyanchor", "mist"],
  ["/engage", "paper"],
  ["/careers", "paper"],
  ["/field-notes", "paper"],
];
const opensOn = (pathname: string) => OPENS_ON.find(([path]) => pathname.startsWith(path))?.[1] ?? "night";

/**
 * The header. It takes the tone of whatever band of the page sits under it,
 * steps out of the way on the way down and returns on the way up. Below
 * 1024 px the links move into a full-screen menu.
 */
export function Nav() {
  const pathname = usePathname();
  const headerRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  // With the page itself: an ordinary effect would wait for the page transition to end.
  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    let last = window.scrollY;
    let frame = 0;
    let retry = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      header.toggleAttribute("data-scrolled", y > 16);
      if (y < 140 || y < last - 2) header.removeAttribute("data-hidden");
      else if (y > last + 2) header.setAttribute("data-hidden", "");
      last = y;

      // Take the tone of the band under the bar, or of the menu when that is open.
      const middle = Math.max(header.offsetHeight / 2, 8);
      const under = open
        ? undefined
        : document
            .elementsFromPoint(window.innerWidth / 2, middle)
            .filter((element) => !header.contains(element) && !element.closest("#site-menu"))
            .map((element) => element.closest<HTMLElement>("[data-tone]"))
            .find(Boolean);
      const tone = open ? "night" : (under?.dataset.tone ?? opensOn(pathname));
      if (header.dataset.tone !== tone) header.dataset.tone = tone;
      // While one page is turning into another there is nothing to be found under the bar.
      window.clearTimeout(retry);
      if (!open && !under) retry = window.setTimeout(update, 200);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(retry);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [pathname, open]);

  // The menu owns the page while it is open.
  useEffect(() => {
    if (!open) return;
    const outside = Array.from(document.querySelectorAll<HTMLElement>("main, footer, .skip-link"));
    outside.forEach((element) => element.setAttribute("inert", ""));
    lockScroll(true);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
        return;
      }
      if (event.key !== "Tab") return;
      // Keep Tab going round between the bar and the menu.
      const stops = [headerRef.current, menuRef.current].flatMap((part) =>
        Array.from(part?.querySelectorAll<HTMLElement>("a[href], button") ?? []).filter((stop) => stop.offsetParent !== null),
      );
      const [first, end] = [stops[0], stops[stops.length - 1]];
      if (event.shiftKey ? document.activeElement === first : document.activeElement === end) {
        event.preventDefault();
        (event.shiftKey ? end : first).focus();
      }
    };
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => {
      if (wide.matches) setOpen(false);
    };
    // Back changes the page underneath, so the menu goes with it.
    const onBack = () => setOpen(false);
    document.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    window.addEventListener("popstate", onBack);
    return () => {
      outside.forEach((element) => element.removeAttribute("inert"));
      lockScroll(false);
      document.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
      window.removeEventListener("popstate", onBack);
    };
  }, [open]);

  const close = () => setOpen(false);
  const current = (href: string) => (!href.includes("#") && pathname.startsWith(href) ? "page" : undefined);

  return (
    <>
      <header
        ref={headerRef}
        className="nav"
        data-tone={opensOn(pathname)}
        data-open={open ? "" : undefined}
      >
        <div className="wrap nav__bar">
          <Link href="/" className="lockup" aria-label={`${SITE.name}, home`} onClick={close}>
            <Mark size={30} />
            <Wordmark size={12.5} />
          </Link>

          <nav className="nav__links" aria-label="Primary">
            {NAV_LINKS.map((link) => (
              <SectionLink key={link.href} href={link.href} aria-current={current(link.href)}>
                {link.label}
              </SectionLink>
            ))}
          </nav>

          <Link href="/engage" className="nav__cta" aria-current={current("/engage")}>
            <span>Talk to engineering</span>
            <Arrow size={15} />
          </Link>

          <button
            ref={toggleRef}
            type="button"
            className="nav__toggle"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((value) => !value)}
          >
            <span>{open ? "Close" : "Menu"}</span>
            <span className="nav__toggle-mark" aria-hidden />
          </button>
        </div>
      </header>

      <div
        ref={menuRef}
        id="site-menu"
        className="menu"
        data-tone="night"
        data-open={open ? "" : undefined}
        data-lenis-prevent
        inert={!open}
      >
        <div className="wrap menu__inner">
          <nav aria-label="Menu">
            {MENU_LINKS.map((link, index) => (
              <div key={link.href} className="menu__item" style={{ "--d": `${160 + index * 55}ms` } as CSSProperties}>
                <SectionLink href={link.href} className="menu__link" aria-current={current(link.href)} onClick={close}>
                  <span className="menu__label">{link.label}</span>
                  <span className="menu__detail">{link.detail}</span>
                </SectionLink>
              </div>
            ))}
          </nav>
          <div className="menu__foot" style={{ "--d": "480ms" } as CSSProperties}>
            <Link href="/engage" className="btn" onClick={close}>
              <span>Talk to engineering</span>
              <Arrow />
            </Link>
            <a href={`mailto:${SITE.email}`} className="link">
              {SITE.email}
            </a>
          </div>
        </div>
      </div>
    </>
  );
}
