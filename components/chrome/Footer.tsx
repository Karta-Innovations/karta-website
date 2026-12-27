import Link from "next/link";
import { Mark } from "@/components/brand/Mark";
import { Wordmark } from "@/components/brand/Wordmark";
import { SectionLink } from "@/components/chrome/SectionLink";
import { SITE } from "@/lib/site";

const COLUMNS = [
  {
    title: "Systems",
    links: [
      { label: "SkyAnchor", href: "/skyanchor" },
      { label: "TENERE", href: "/tenere" },
      { label: "Integration", href: "/#stack" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About Karta", href: "/#company" },
      { label: "Careers", href: "/careers" },
      { label: "Field notes", href: "/field-notes" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="footer" data-tone="night">
      <div className="wrap">
        <div className="footer__top">
          <div className="footer__brand">
            <Link href="/" className="lockup lockup--full" aria-label={`${SITE.name}, home`}>
              <Mark size={54} />
              <span className="lockup__words">
                <Wordmark size={20} optical={false} />
                <Wordmark size={7.5} line="innovations" />
              </span>
            </Link>
            <p className="t-3 footer__line">
              {SITE.tagline.map((line) => (
                <span key={line}>{line} </span>
              ))}
            </p>
          </div>
          {COLUMNS.map((column) => (
            <nav key={column.title} className="footer__col" aria-label={column.title}>
              <p className="label label--soft">{column.title}</p>
              {column.links.map((link) => (
                <SectionLink key={link.href} href={link.href}>
                  {link.label}
                </SectionLink>
              ))}
            </nav>
          ))}
          <address className="footer__col footer__col--wide">
            <p className="label label--soft">Find us</p>
            {SITE.address.map((line) => (
              <span key={line}>{line}</span>
            ))}
            <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
            <Link href="/engage">Talk to engineering</Link>
          </address>
        </div>
        <div className="footer__legal">
          <span>
            © {new Date().getFullYear()} {SITE.legalName}
          </span>
          <span>Engineered in Hyderabad, India</span>
          <span className="footer__motto">
            <span className="deva" lang="sa">
              {SITE.devanagari}
            </span>
            : the one who acts. And answers for it.
          </span>
        </div>
      </div>
    </footer>
  );
}
