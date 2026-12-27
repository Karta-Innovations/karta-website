# Karta design system

## Brand system v5 · "First Light" · December 2026

Morning paper, near-black and one orange. Headlines in expanded grotesk capitals. One aircraft flies through it all.

Version 3 (a cream page, display serif, very little imagery) fixed the dashboard look of version 2 but read as quiet next to the sites the founders admire: few pictures, a soft voice, an accent used only as a dot. Version 4 keeps v3's grid, restraint and rules, and changes the three things that carry energy: the ground is dark, the pictures are real and large, and the type speaks up. The research behind it is in `docs/REDESIGN-V4-BRIEF.md`.

In December 2026 the site was rebuilt around one idea, **one night, one flight**, described below: the pictures are alive, and the visitor can take part in them. Version 5 then changed the colours. The indigo, saffron and cream of version 4 ("Dusk") gave way to neutral grounds, so that the colour on a page comes from its pictures, its scenes and one orange.

### References

The system was set against four sites the founders chose:

- **stark-defence.com** for the label-left and statement-right grid, large picture tiles for products, and a voice that carries.
- **distance.tech** for full-bleed pictures with a small line over them, and for how little chrome a page needs.
- **streamlinesystems.ltd** for one pinned scene that tells a story in a handful of short sentences.
- **vesence.com** for the voice: a category claim, then short, plain, human sentences.

For the flight, these were studied too:

- **jeskojets.com** for an aircraft that passes in front of the headline.
- **helsing.ai** for one light over everything, and for letting shapes stay dark.
- **anduril.com** for a dark mosaic of large pictures.
- **landonorris.com** for one playful thing to do in the first view.
- **northvane-aero.vercel.app**, and Emotion Agency’s own account of its site on **tympanus.net/codrops**, for how a scene is run: one clock, one camera, and fewer pixels before fewer frames.

## One night, one flight

Cerana, Karta's own hybrid VTOL, flies down the homepage, from dusk on, and lands on the last word of the last headline. Each section is a place on that flight, and in most of them there is something to do.

| Section | Light | What flies | What the visitor can do |
| --- | --- | --- | --- |
| Opening | Dark, then a clear dusk | Cerana is there from the first paint, dim over a dark land, and flies in. A mesh spreads from under it across the ground, and the land and then the sky light up behind it. The headline follows | Lead it with the pointer, or say hello: it rocks its wings |
| Why Karta | The last light, over the same fields | It follows its route by GPS, is jammed, and then spoofed | Choose the signals and the navigation, and drag the false position |
| Three tiles | Night, with the last of the sky behind the module | | Each answers the pointer in its own way: the module turns its face to it, TENERE's recording runs, the photograph shifts in its frame |
| SkyAnchor | Night, a little of the sky behind it | The module hangs there | Turn it, and light it |
| TENERE | Night, over a lake | Five aircraft share the goals out and go round the limit. Three on a phone | Set goals, and move the limit |
| Company | Night | कर्ता is written in light | Write it again |
| First light | Night, then blue, then violet over the test site, then paper | Cerana comes round close, and goes on ahead over the test site | |
| Integration | Morning, on paper | Karta's layers come down and dock on the visitor's | Point at Karta's layers, and they lift off the seam. What is the visitor's never moves |
| Closing | A low sun, in the photograph | It comes out of the sun and lands on the word PLATFORM | Reach for the button, and it runs up ready to go. Click it, or "Fly it again", and it goes round once more |
| Between them | That of the section | The same Cerana, all the way down | |
| A page that is not there | An empty map | It flies a holding pattern | Point, and it brings the pattern there |
| A message sent | Over the page | It flies past and rocks its wings, which is how a pilot answers that a message was received | |

### The light only goes one way

The page is one night, and nothing in it goes back: dusk, the last light, night, first light, morning. A section never begins with a hard edge of another light. The foot of the opening is the ground of the next section; that ground darkens into night under the sentence; TENERE's lake comes out of the night and goes back into it; the night goes up into a violet sky (`FirstLight.tsx`), the sky becomes the photograph's, and its field the paper; and the last photograph comes out of the paper. A new section takes the light of its place in the night.

### Between the scenes

There is one Cerana on the homepage, and it goes down the page with the visitor (`lib/world/scenes/escort.ts`). It flies over the paper and the pictures, under the words and controls, and rests where there are none. It keeps to lanes that the words leave free; on a phone, where they leave none, it goes out past the edge and comes back in the next open space.

- A scene with an aircraft of its own offers it (`lib/world/escort.ts`). The escort flies to exactly that place, size, side and light, and the scene draws it from then on. When the scene has passed, it flies on from there. There are never two. The scenes look and behave as they did.
- Its places are two lists in `escort.ts`, one for wide screens and one for phones: an element, a height on the screen, how far across, how large. **After changing a section's layout, scroll through it and move its place** if it now rests on words.
- Without motion, without graphics, or on a data saver it is not there, and each scene keeps its own. "Pause" does the same.

### How it flies

It is a flight model, not an animation (`lib/world/flight.ts`, `landing.ts`). The controls move first, the airframe follows with its own lag, and only a banked wing turns. Gusts push it about, and the wings bend with the load they carry. It cruises at 19 m/s. It lands as a hybrid VTOL does: it brakes on its wing, the four lifting propellers take the weight over, and it touches down at 0.2 to 0.4 m/s. If it ever looks like a cursor with wings, something has gone wrong.

Over the lake the paths are planned (`lib/world/swarm.ts`): who takes which goal, the way round the limit, and the distance between aircraft, which has not fallen under 18 m in any test.

### What it must never show

- **How SkyAnchor knows where it is.** No cone from the lens, no lines to the ground, no map or contours under the aircraft. With SkyAnchor the aircraft simply holds its route, and nothing says how.
- **Anything that looks measured.** No heights, speeds or positions on the screen. Every scene that could be taken for a record says that it is an illustration, beside itself.
- **More in the opening mesh than a mesh.** It is a way for the land to appear. No cone from the aircraft, no matching, no readings.
- **How TENERE plans.** The lake illustrates the sentence next to it, and points to the recording below.
- **A real place.** The land is worked out by the graphics card from a formula. It has the look of the Deccan and none of its addresses.

### Rules for a live scene

- **The page is complete without it.** Every scene has a still picture. The still is what a visitor gets who asks for less motion or less data, has no script, or has no graphics card. It is designed, not a consolation.
- **The words come first.** No scene is built until the page has loaded and the browser has a moment to spare. The opening is the one exception, at the founders’ request: on the homepage Cerana comes first and the headline about two and a half seconds later (`lib/entrance.ts`). Any key, press, tap or scroll ends the wait at once. It is not shown to a visitor who asks for less motion or less data, has no graphics card, or follows a link to a section; and it gives up by itself if the scene is not ready three seconds after the first paint.
- **It can always be held still.** "Pause" stands beside every scene that moves by itself, and stops all of them for the visit.
- **Whatever a pointer can do, a keyboard can.** With buttons, switches or sliders, and never by surprise: nothing takes the arrow keys unless it has the focus.
- **On a touch screen the page scrolls.** A scene answers a tap, or a drag on the one thing that can be dragged.
- **It gives way.** If a machine cannot keep pace the scene draws fewer pixels, then stops and leaves the still.
- **One line says what can be done**, and it appears only once there is something to do it to.

## Colour

The palette is quiet: pale paper, wet stone, near-black, and one hot orange. The grounds are quiet and the pictures are not: the opening is a natural dusk, orange only near the sun and blue-grey overhead, with fields green and red, and photographs keep their own colours.

| Token | Hex | Role |
| --- | --- | --- |
| `--night` | `#14191B` | The dark ground. Opening, SkyAnchor, TENERE, company, closing, footer. |
| `--slate` | `#232C30` | The second dark ground, where something is drawn: the scene, the survey marks. |
| `--paper` | `#F2F4F3` | The sheet, where the work is read. Text on dark grounds. |
| `--mist` | `#E4E8E7` | The product sheet. It sets the module apart. |
| `--mist-2` | `#D3D9D8` | Deeper mist, for "yours" in the stack diagram. |
| `--ink` | `#14191B` | Text on paper and mist. |
| `--orange` | `#FF4F1F` | The accent: the solid button on dark, a state that has flown, the false position. |
| `--orange-deep`, `--orange-deeper` | `#BD330B`, `#AD2D08` | Orange as small text on paper, and on mist. |
| `--slate-deep` | `#1A2124` | Behind footage while it loads. |

Rules:

- **A band declares its ground** with `data-tone="night" | "slate" | "paper" | "mist"`, and every colour inside it resolves from that: `--bg`, `--fg`, `--fg-2`, `--fg-3`, `--line`, `--line-2`, `--accent`, `--accent-ink`, `--solid`, `--on-solid`. Do not write a colour into a component.
- **Orange is an accent, not a ground.** If it covers an area larger than a button, something has gone wrong.
- **All three inks meet WCAG AA** (4.5:1) on every ground they are used on. `--fg-3` is as faint as text may get.
- **No fourth colour.** The only other one is the bronze of the fix in the mark. Aircraft carry the lights they do in life: red to port, green to starboard, white behind.
- **Light only where something shines.** The sun, a lamp on the ground, the tip that writes the name. Nothing in the interface glows. The gradients are the haze or shade under type, and the dark halo that keeps a name readable where it hangs over the land.
- **`--solid-over`** is what the solid button turns to under the pointer, in each tone.

Tones down the homepage: night (opening), slate going into night (why), night (tiles, questions, SkyAnchor and its figures, TENERE, company), night into paper (first light), paper (stack), a picture out of the paper, night (closing, footer).

## Type

| Face | Carries | Notes |
| --- | --- | --- |
| **Archivo**, 112 % wide | What Karta says: headlines, statements, figures | Weight 650 in capitals. Figures at 300, with the unit small beside them. |
| **Instrument Sans** | What Karta explains: text, labels, controls, data | 400 for text, 500 for small headings, controls and labels. |
| **Tiro Devanagari Sanskrit** | कर्ता | The name, in the script it comes from. Nothing else. |

There is no serif in Latin and no monospace anywhere.

| Class | Size | At 1440 px | Use |
| --- | --- | --- | --- |
| `.t-hero` | 30 to 100 px | 82 | A page’s title, and the few statements that carry the homepage |
| `.t-1` | 24 to 64 px | 52 | The heading of every section, and the title of an article, a role or the contact page |
| `.t-2` | 20 to 44 px | 35 | Entries in a full-width list: questions, properties, modules, roles, notes, tiles |
| `.t-3` | 17 to 24 px | 21 | What a product is, under its name; the line in the footer |
| `.t-4` | 17 to 21 px, sans 500 | 19 | Entries set in columns |
| `.lede` | 18 to 23 px | 21 | One paragraph under a statement |
| `.body` | 16 to 19 px | 17 | Everything else |
| `.label` | 14 px, 500 | 14 | The name of a figure, a control or a column |
| `.fig` | set by its place | | A figure, with `.fig__unit` in the sans |

Under a heading there are three sizes and no others: `--text` (16 to 19 px, what is read), `--ui` (16 px, what is pressed or looked up) and `--small` (14 px, what stands beside).

Capitals read larger than they measure, so sizes stay modest; tracking runs from −0.018 em in the hero to −0.004 em at `.t-3`. The multiplication sign in a figure is set in Instrument Sans, because Archivo's own breaks at weight 300.

The font files are cut down to what the site uses by `scripts/build-fonts.py`: one width of Archivo, and only the five characters of the name in Devanagari. Text in another script or width needs a rebuild.

## Layout

- A twelve-column sheet. Margins `--m` (20 to 76 px, 52 px at a 1440 px window), gutters `--gap` (16 to 24 px), sections `--section` (72 to 152 px) apart.
- **A set piece fits the window.** On a wide screen the tiles, the scenes, SkyAnchor and TENERE each fill one view and no more, and the closing keeps its button in sight. A browser on a common laptop leaves a page about 1366 × 650 or 1536 × 730, so heights follow the window's height as well as its width. Look at both before calling a section done.
- **Headings start on the left edge; what explains them starts at the centre line.** There is no small line over a heading. On the homepage SkyAnchor and TENERE have their names there, because the headline does not say them.
- **Hairlines, not boxes.** Information is separated by a rule and by space. No cards, no chips, no radius, no shadows. The filled blocks are the tiles, the stack diagram's layers, the form's three choices and buttons.
- Footage and pictures are set square to the sheet.
- Lists are rows: a label, the thing, a line about it, an arrow.
- A headline breaks where a person would pause. `<Words>` takes one string per line where the break matters.

## Controls

- `.btn`: the one solid action in a view. Orange on every ground. It turns to paper on dark, and to night on paper and mist.
- `.link`: every other link and quiet action. Underlined; the line is drawn away as it is pointed at.
- `.state`: what has flown and what has not, in words. No dot.
- **Beside a live scene** (`.live-note`): one line on what can be done, then small words to press: "Say hello", "New goal", "Fly it again" (`SceneButton`) and "Pause" (`StillSwitch`). They are quiet, because they are not the action of the view.
- **The switches under "Why Karta"** are real form controls set as words. What is chosen is underlined in orange, and a sentence says what comes of it.
- **What can be dragged is orange**, says "Drag it", and has a slider for the keyboard.
- Where a link or a field takes the focus it is scrolled clear of the header.
- Anything pressed is at least 24 px tall. On a touch screen it is at least 44 px, except a link inside a sentence.
- A link to a section takes the keyboard there as well as the page. The phone menu closes on Escape, on Back, and when a link in it is followed.

## Picture

- **Karta's own, or none.** Only Karta's own aircraft, sites and screens are shown. Footage of a vendor's aircraft is not Karta's to use, and the marketing films are not on the site (they show how SkyAnchor sees the ground).
- **Field photographs run full bleed**, or fill a tile, under a shade of night that is only as heavy as the type over it needs. Check contrast against the picture itself, at a phone's width as well.
- **Drawn things are drawn from Karta's own.** The aircraft in the scenes is Cerana, the same model as in the December 2026 deck, built from its photograph (`lib/world/cerana.ts`). The caption by the closing scene names it, "Cerana, Karta’s own aircraft", and the site gives no figures for it. The field photographs still show the white test aircraft. The module is modelled on the product photographs and its printed size. The module's sides and back have not been seen in any picture. The sides are the outline carried back, and it is never turned far enough to show the back.
- **The aircraft is always in the opening.** From the first paint a still one hangs in the dark where the live one begins (`.hero__coming`), the live one keeps both wings inside the picture wherever the pointer leads it, and whenever none is flying a still one stands just over the headline (`.hero__aircraft`). A page left in the background keeps its scenes.
- **The opening is a drawn dusk** with the aircraft in it (`StillLand.tsx`, `lib/world/scenes/hero.ts`): the land behind the headline, the aircraft in front. The sun stands over the first words, and the shade under the type is only as heavy as the type needs. In a low window the aircraft flies higher, clear of the letters (`lowness`). The water gives back what stands round it (the far land is drawn a second time, upside down and at half size), trees lay a contact shade and a long shadow, gullies and hedges are occluded, mist lies in drifting banks, and dust shows against the light.
- **The three tiles** show what Karta is: SkyAnchor against the last of the sky, TENERE's own screen, and the company in the field. Each has a name, one line and one action.
- **The drawing under "Why Karta"** (`SignalScene.tsx`, `lib/world/scenes/why.ts`) shows what jamming and spoofing do to an aircraft that flies on GPS. A position is where the signals meet: jammed, there is none; forged, they are orange and meet somewhere else, where there is no aircraft. The two places are named, each name on its outer side. It never suggests how SkyAnchor finds a position.
- **The survey mark**, a small plus on a 72 px lattice, is the one pattern. It is drawn quietly, only on slate, and never behind a paragraph.
- **The module** is an object on the mist sheet, with its contact shadow, or hangs in a dark studio. Where it is a photograph and is taken hold of, the drawn one turns out of the photograph and goes back into it.
- **The closing picture is sky and trees.** The land under them goes into the night, and the words stand below the picture, not over it. The aircraft stands on the last word, sized by the letters.
- **Pictures keep their own colours**, with a little slate in the shadows and warmth in the light, by `scripts/grade-pictures.py`. Give a new one its crop and its grade there, so it can be made again.

## Motion

Unhurried. Exact. With weight.

- **The page arrives once.** Words and pictures come in one time and stay. What flies keeps flying, because it flies; nothing else moves by itself.
- **Slowly.** One curve, `--ease` (`cubic-bezier(0.16, 1, 0.3, 1)`), between 1.1 and 1.6 s. The change from page to page is quicker, because it stands between a reader and what they asked for.
- **With weight.** Two more curves for things that meet something. `--spring` reaches its mark, goes 3 % past it and settles. `--given` is what gives way under it, and starts when it is touched. They are for docking, and for a thing the pointer singles out, not for buttons and menus.
- **With the scroll.** The story advances when the reader moves the page.
- **In answer.** What the visitor does is answered at once and in kind. An aircraft banks before it turns, a module swings on a soft spring, a photograph leans.

| Pattern | Where | How |
| --- | --- | --- |
| One page fades into the next, 0.4 s, under a header that stays | Every link to another page | `<PageTurn>` |
| The module glides from its tile to its own page, 0.8 s | Homepage to `/skyanchor` | `<Carried>`, one name on both pages |
| The opening view arrives | Every page | `data-now`: CSS alone, from the first paint |
| Words rise from their baseline | Every statement | `<Words>`, `data-reveal="words"` |
| A shutter opens on a film while it settles | Films below the opening view | `<InViewVideo>`, `data-reveal="frame"` |
| A hairline draws from the left | Section rules | `.rule[data-reveal]` |
| A statement inks itself in | "So we build the intelligence…" | `<ScrollFill>` |
| A pinned scene, four sentences | "Why Karta" | `<SignalScene>`; the page scrolls it forward and back, and the switches take it from there |
| Layers come down and dock, one after another, and the seam gives | Integration | `data-reveal="dock"`, `--spring` and `--given`. `--fall` keeps them clear of the headline |
| The name is written in light, and cools to the white of the type | Company | `<NameInLight>`, `lib/world/name.ts` |
| A picture shifts in its frame under the pointer | The company tile | `<Lean>`, with a mouse only |
| The recording runs while it is looked at | TENERE's tile | `<TileFilm>` |
| The picture drifts a little slower than the page | The module close up, wide pictures | `<Drift>`, with a mouse only |

Reveals below the opening view are armed only under `html[data-js]` and let in by one `IntersectionObserver` (`RevealObserver`). If the page's script has not arrived after five seconds, `BootScript` takes `data-js` away and everything is simply there.

The page changes use the browser’s own view transitions, through React’s `ViewTransition`. `Carried` needs the thing in view on both pages, and drawn to the same box, or it simply fades with the rest. A browser ignores a press while a page is changing, so `PageTurn` ends the change at the press and passes it on. Back and Forward are immediate, and a browser without view transitions just shows the page.

With `prefers-reduced-motion`, without script, and on paper: no live scenes, no smooth scrolling, no reveals, no drift, no fade between pages; footage waits for its play control; the pinned scene becomes one still picture with its four sentences listed beside it. With `Save-Data` the live scenes stay away as well.

### How the scenes are run

Raw WebGL 2 and no library (`lib/world/`). The engine is 27 KB on the wire and comes with the first scene the visitor gets near; each scene adds 4 to 9 KB (`engine.ts`). They run at the full pace of the screen and take the page about a millisecond a frame. `<Live scene="…">` wraps a stretch of the page. The scene draws into its `data-layer` children, and `data-live` on the wrapper tells the stylesheet how things stand:

| `data-live` | Means | So |
| --- | --- | --- |
| not there | No script, less motion, or a window the scene is not made for | The still picture is all of it |
| `soon` | It will be drawn | The still land waits. What would vanish is not shown |
| `on` | It is drawn | Its hints and switches appear |
| `off` | It cannot be drawn, or was too slow | The still picture is all of it |

- `BootScript` finds out right after the first paint whether the opening can be drawn, and says so with `data-still` if not.
- Browsers allow few drawing contexts, so a page has one solid canvas and one clear one, and `run.ts` gives them to the scene that has the most of the screen.
- The still pictures are drawn by the scenes themselves: `node scripts/draw-stills.mjs`. Run it when the land, the light or the aircraft changes, or the live opening will no longer take over from its still unseen. It prints where the cut-out aircraft belong, for `home.css`.
- A new scene needs: a still picture, a label if it could be taken for a record, a way to do everything by keyboard, an entry in `Live.tsx`, and a look at 390 × 844, 844 × 390, 1366 × 650 and 1920 × 950.

## The mark

The official outlines (`components/brand/Mark.tsx`, `Wordmark.tsx`). The chevron and stem are set flat, in the ink of the ground they sit on; the metallic render of those is retired from the site. The fix keeps the bronze of the master logo, as the founders asked on 23 November 2026.

- The chevron is a heading. The point is a position fix. The stem is the one who acts.
- Night or paper for the chevron and stem, bronze for the fix. One colour throughout where bronze cannot be printed.
- The bronze is shaded like turned metal: its colour changes with the angle around the centre. `components/brand/fix-sheen.json` holds that colour sampled every four degrees from the master artwork, and `fixWedges()` draws it as vector.
- Clear space: the height of the fix on every side. Smallest sizes: 24 px for the mark, 96 px for the lockup.
- The icons are written by `scripts/build-brand-assets.mjs` to `public/brand/` and `app/`.

## Files

| Where | What |
| --- | --- |
| `app/styles/base.css` | Tokens, tones, type, layout, controls, media, motion |
| `app/styles/chrome.css` | Header, menu, footer |
| `app/styles/home.css` | Homepage sections, in page order; some are shared with the product pages |
| `app/styles/pages.css` | Products, notes, careers, contact, not found |
| `app/styles/print.css` | The same pages on paper: ink on white, every block shown |
| `components/motion/` | `Words`, `ScrollFill`, `Drift`, `Lean`, `Carried`, `PageTurn`, `RevealObserver`, `SmoothScroll` |
| `components/world/` | What the page knows of the scenes: `Live`, the switches and handles, and the still dusk |
| `lib/world/` | The flight, the land, the light, the module, the name. `scenes/` puts them together, `run.ts` runs them |

## What not to bring back

A small label over a heading. 01, 02, 03 beside things that have no order. Status dots. Facts strung together with middle dots. Small tracked capitals. Mono labels and coordinate strips. Chips and tags with borders. Cards. Glowing buttons and gradient backgrounds. Gold as an accent (the bronze fix in the mark is the one exception). A grid drawn behind things to make them look technical. Readouts that are there for atmosphere. More than one solid button in a view. A loading screen. A custom cursor. Sound.
