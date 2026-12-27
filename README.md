# Karta · web

The website for Karta Innovations: the brain for unmanned systems.

Built with **Next.js 16 (App Router)**, **React 19** and **TypeScript**. The styles are hand-written; Tailwind v4 is there for its reset and nothing else. **Lenis** smooths the scrolling where a mouse is used, and **sharp** draws the social cards. The site runs on the "First Light" brand system: morning paper, near-black and one orange, and headlines in expanded grotesk capitals. Karta's own aircraft, Cerana, flies through the homepage, drawn live in WebGL 2 without a library, and a visitor can take part in most of what they see.

## Quick start

```bash
npm install
cp env.example .env.local         # optional; without it everything works but the form
npm run dev                       # http://localhost:3000
```

```bash
npm run build && npm run start    # production
npm run typecheck
npm run lint
npm test                          # the contact route, without sending mail
```

## Layout

```
app/
  page.tsx                  The homepage
  skyanchor/, tenere/       The two products
  field-notes/[slug]/       Engineering notes
  careers/[slug]/           Open roles
  engage/ + api/engage/     Talk to engineering; sent/ and not-sent/ answer it without script
  error.tsx, not-found.tsx  When something breaks, or was never there
  fonts.ts, fonts/          The three faces, served from the site
  styles/                   base, chrome, home, pages, print (imported by globals.css)
  **/opengraph-image.tsx    One social card per page, drawn at build by lib/card.tsx
components/
  brand/                    Mark and Wordmark (vector)
  chrome/                   Nav, Footer, BootScript, SectionLink
  media/                    InViewVideo, TileFilm, Crops (one picture cut for several shapes of window)
  motion/                   SmoothScroll, RevealObserver, Words, ScrollFill, Drift, Lean, Carried, PageTurn
  world/                    Live (what holds a live scene), its switches and handles, the still dusk
  primitives/               Arrow, Figures, PageHeader, Rows, Lost, PrintButton, Unbroken
  sections/                 The homepage, in the order app/page.tsx lists it
  forms/                    EngageForm
  seo/                      JsonLd
lib/
  site.ts                   Identity, contact, navigation
  skyanchor.ts              SkyAnchor facts and specifications
  tenere.ts                 TENERE copy, its recording and stills
  stack.ts                  Integration stack, company copy
  engage.ts                 What the form asks and accepts, shared by the page and the route
  entrance.ts               The start of the homepage: when it begins, and what ends it
  world/                    The live scenes: flight, land, light, module, name; scenes/ puts them together
  content/                  Field notes and roles
  metadata.ts, schema.ts    Titles, descriptions, canonical links, structured data
public/
  media/, imagery/, brand/  See ASSETS.md
scripts/
  encode-media.sh           Marketing masters → web footage and TENERE stills
  grade-pictures.py         Module and field pictures → their crops, graded to the palette
  draw-stills.mjs           The live scenes → the still pictures that stand in for them
  build-fonts.py            Google Fonts files → the cut-down faces in app/fonts
  build-brand-assets.mjs    App icons and favicon
  check-engage-delivery.mjs What `npm test` runs
```

## Routes

| Route | Purpose |
|---|---|
| `/` | `#top` → `#why` → `#questions` → `#skyanchor` → `#tenere` → `#stack` → `#company` → `#contact` |
| `/skyanchor` | SkyAnchor, with its specification (prints as a sheet) |
| `/tenere` | TENERE |
| `/field-notes`, `/field-notes/[slug]` | Engineering notes |
| `/careers`, `/careers/[slug]` | Open roles |
| `/engage`, `/api/engage` | Talk to engineering. `?about=evaluation`, `integration` or `system` opens the form with its first line written |
| `/stack`, `/mission`, `/vehicles*`, `/evidence`, `/flights`, `/products`, `/contact`, `/about` | Redirects (`next.config.ts`) |

## Where things are decided

- **How it looks and moves:** `DESIGN.md`.
- **What it says, and how claims are written:** `PRODUCT.md`.
- **Where every asset comes from:** `ASSETS.md`.
- `docs/` holds the briefs for this design and the two before it, kept for the record.

## Elsewhere

- The Flights page and everything behind it were removed on 24 November 2026 and archived at `/home/sarath/Videos/website/flights`.
- A standalone brand kit (logos, tokens, pictures, guide) is at `/home/sarath/Videos/website/branding`.

## Changing content

Read "What the site does not show" in `PRODUCT.md` first: the site does not explain how SkyAnchor navigates, does not publish a roadmap, and shows no flights.

- **A live scene:** its words are in the section that holds it (`components/sections/`), what happens in it is in `lib/world/scenes/`. "Rules for a live scene" in `DESIGN.md` says what each must do and must never show. After changing the land, the light or the aircraft, draw the stills again: `node scripts/draw-stills.mjs`.
- **SkyAnchor specifications:** `lib/skyanchor.ts`.
- **TENERE:** `lib/tenere.ts`.
- **The stack, company copy:** `lib/stack.ts`.
- **A field note or a role:** `lib/content/notes.ts`, `lib/content/roles.ts`. The page, the lists, the sitemap, the social card and the structured data follow from the entry.
- **A new page:** give it `pageMetadata()`, an `opengraph-image.tsx`, a line in `app/sitemap.ts`, and, if it opens on a light ground, a line in `OPENS_ON` in `components/chrome/Nav.tsx`.

## Engage form

`/engage` posts to `/api/engage`, which checks the message with `lib/engage.ts` and forwards it through [Resend](https://resend.com), then sends the visitor a short receipt that repeats nothing they typed.

- **It never reports an undelivered message as sent.** Without `RESEND_API_KEY` or `ENGAGE_TO_EMAIL` it answers 503, and if Resend refuses it answers 502. Both times the visitor is told so and given the email address.
- **Nothing a visitor typed is stored or logged.**
- It works without script: the browser posts the form and is moved to `/engage/sent` or `/engage/not-sent`.
- Posts from other sites are refused, a hidden field catches software that fills in everything, and one address can send four messages a minute. That count is kept in memory by each running copy of the route, so it slows a burst but is not a firewall.

`npm test` holds the route to all of this, without sending mail.

## Deployment

Configured for Vercel. Set `NEXT_PUBLIC_SITE_URL`, `ENGAGE_TO_EMAIL` and `RESEND_API_KEY`. Every page and social card is prerendered; only `/api/engage` runs on demand.

`next.config.ts` sends the security headers. The content policy allows inline script because the pages are static, and allows nothing from any other site: a new outside service (analytics, a video host) has to be added to it, or the browser will block it.

## Performance and motion

- The opening view is a still picture and type, drawn by HTML and CSS alone, so it does not wait for script. The live scene takes over from the still once the page has loaded.
- The live scenes (`lib/world/`) fetch nothing until a visitor comes near one: 27 KB for what they share, once, and 4 to 9 KB for each. They draw only while on screen and stop when the tab is hidden. One that cannot keep pace draws fewer pixels, then gives way to its still.
- The still is all there is with `prefers-reduced-motion`, `Save-Data`, no script, or no graphics card. "Pause" beside a scene holds all of them for the visit.
- Everything else moves with `transform`, `opacity` and `clip-path` only. `DESIGN.md` has the curves.
- Pages change with the browser's own view transitions (`experimental.viewTransition` in `next.config.ts`, React's `ViewTransition`). They add about a kilobyte of script, and a browser without them just shows the next page.
- Footage loads when it is near, runs only while on screen, and stops when the tab is hidden. Phones get their own cut.
- `prefers-reduced-motion` turns off the live scenes, smooth scrolling, reveals, drift, the fade between pages, the pinned scene and autoplay.
- Scroll reveals are armed only when script is running, and are dropped if hydration has not arrived after five seconds.

## Voice

Calm, exact and from the field, in short sentences a person would say. Every number sits beside what it was measured against. No em dashes, no filler, no adjectives doing the work of evidence. `PRODUCT.md` has the rules.
