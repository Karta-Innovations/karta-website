# Karta · assets

Everything the site ships is derived from the marketing package of November 2026 and the field pictures, less what Karta may not or will not show: other people's aircraft, and anything that gives away how SkyAnchor navigates. Masters stay in the founders' archive; the web copies below can be regenerated with the scripts in `scripts/`.

## Footage (`public/media/`)

| File | Source | Treatment | Used in |
|---|---|---|---|
| `tenere-mission.mp4` | `tenere_quad2.mp4` | 36 s from the second one, at 1.25×, desktop bar cropped, 1600 px wide, 2.1 MB | TENERE, on wide screens |
| `tenere-mission-narrow.mp4` | the same | the same 36 s, cut upright around the aircraft, 720 px wide, 1.2 MB | TENERE, on phones |
| `tenere-tile.mp4` | the same | A few seconds that begin with `tenere/tile.jpg`, 0.3 MB | TENERE's tile, while it is pointed at |

The first two have a `-poster.jpg`, which is the first frame, so the film takes the picture's place without a jump.

The recording reads as a simulated flight: the instruments show no wind and a steady battery, over ArduPilot's default test field. Its caption says so. If that is wrong, correct `caption` in `lib/tenere.ts`.

```
FFMPEG=/path/to/ffmpeg scripts/encode-media.sh "<package>"                  # everything
FFMPEG=/path/to/ffmpeg scripts/encode-media.sh "<package>" tenere-stills    # one of: tenere-mission, tenere-mission-narrow, tenere-stills
OUT=/tmp/try FFMPEG=/path/to/ffmpeg scripts/encode-media.sh "<package>"     # somewhere else, to compare first
```

The tile's film is `tenere-tile` in the same script.

Not used, and why:

- `PXL_20261104_111929730.mp4` (the take-off at Pokhran): the aircraft belongs to a vendor, and its footage is not Karta's to use.
- `skyanchor-intro-film.mp4`, `skyanchor-pulicat-35km-flight-test.mp4`, `skyanchor-spoofer-flight-test.mp4`, `skyanchor-expo-film*.mp4`, `skyanchor-9km-flight-test.mp4`, `skyanchor_spoofer_test.mp4`: they show how SkyAnchor sees the ground, which the founders treat as proprietary.
- `tenere long.mp4`, `tenere_quad.mp4`: longer or duplicate takes of the TENERE recording.

## Drawn live (`lib/world/`)

The aircraft, the module, the land and the light are not files. They are worked out in the visitor's browser, from Karta's own pictures and figures:

| What | Drawn from | Not known |
|---|---|---|
| Cerana | The 3D model in the December 2026 deck (`Karta Pitch/source/world/models/cerana.ts`), which was built from one photograph | Exact dimensions. The span comes to 2.2 m. The photograph also shows a fin under the tail, which the deck’s model leaves out |
| The SkyAnchor module | The product photographs and the printed size, 114 × 100 × 51 mm | Its sides and back, which no picture shows. The sides are plain, and it is not turned far enough to show the back |
| The land | A formula, in the manner of the Deccan | It is no real place |

The stills that stand in for the scenes are drawn by the scenes themselves:

```
npm run dev
node scripts/draw-stills.mjs            # everything; needs Chrome and a graphics card
OUT=/tmp/try node scripts/draw-stills.mjs lake   # one of opening, lake, landing, somewhere else, to look at first
```

## Imagery (`public/imagery/`)

| File | What | Used in |
|---|---|---|
| `drawn/land.jpg`, `land-narrow.jpg` | The opening land, wide and upright | The opening, until the live land takes over |
| `drawn/aircraft.png`, `aircraft-narrow.png` | The aircraft of the opening, cut out | The opening, whenever none is flying live |
| `drawn/coming.png`, `coming-narrow.png` | The same aircraft in the dark, where its flight begins | The opening, from the first paint until it moves |
| `drawn/night-lake.jpg`, `night-lake-low.jpg`, `night-lake-narrow.jpg` | The lake with its aircraft, for three shapes of window | TENERE on the homepage, the same |
| `drawn/landed.webp`, `landed-narrow.webp` | The aircraft standing on the last word, cut out | The closing invitation, the same |
| `drawn/card.jpg` | The opening, land and aircraft together | The social card of the homepage |
| `skyanchor-module.png` | The module, cut out with its contact shadow (a frame of `skyanchor-expo-film-4k.mp4`) | SkyAnchor’s tile and its page |
| `skyanchor-marking.png` | The lettering on its face, cut from the picture above | The module where it is drawn live |
| `skyanchor-close.jpg` | The lens and the lower face, enlarged from the picture above and graded to a grey sky | SkyAnchor on the homepage, where nothing can be drawn live |
| `tenere/plan.jpg`, `volume.jpg`, `instruments.jpg`, `tile.jpg` | Details of the TENERE recording, cut by `scripts/encode-media.sh` | `/tenere`, TENERE's tile |
| `field/site-dusk-violet.jpg` | Test site at dusk, violet sky. The vehicle's number plate is painted out | First light, on the homepage |
| `field/site-golden-hour-quad.jpg` | Golden hour, quadcopter in the air | Company tile, careers |
| `field/site-dusk-aircraft-wide.jpg` | Karta's fixed-wing aircraft on its stand, under a pale sky | The sharing cards of the field notes |
| `field/site-shelter-aircraft.jpg` | Karta's test aircraft on its stand under the shelter. The test equipment beside it is cropped out | Integration, `/skyanchor` |
| `field/site-sunset.jpg` | Sunset over the site | The social card of `/engage` |
| `field/site-sunset-sky.jpg` | The same, cut to the sky and trees, above the people and the car | The closing invitation |

The close-up and the field pictures in use are cropped and graded from their originals by one script, which writes them all again:

```
python3 scripts/grade-pictures.py /home/sarath/Pictures/field_pictures   # needs Pillow, numpy and opencv
```

The field pictures are WhatsApp copies from `/home/sarath/Pictures/field_pictures` (1280 to 1600 px wide); originals would be sharper. Pictures that are not used, including the two with team members in them, are deliberately not in `public/`.

## Social cards

Every page has its own, drawn at build by `lib/card.tsx` from one of the pictures above and the page's own line: 1200 × 630 JPEG, under 150 KB, because some apps drop a preview much over 300 KB.

## Typefaces (`app/fonts/`)

Archivo, Instrument Sans and Tiro Devanagari Sanskrit, all under the SIL Open Font License (`OFL.txt` stays with the files). `scripts/build-fonts.py` cuts them down to what the site uses, 56 KB in all; its header says what is cut and why. The two `card-*.ttf` files are for the social cards and are never sent to a browser.

## Brand (`public/brand/`, `app/icon.svg`, `app/apple-icon.png`, `app/favicon.ico`)

Only the app icons ship with the site, written by `scripts/build-brand-assets.mjs` from the outlines in `components/brand/`. The full set of marks and lockups, with the brand guide, is in the kit at `/home/sarath/Videos/website/branding`.

## Wanted next

1. A CAD model of the module, or photographs of its sides and back. The drawn one shows only what could be seen, and is held back from turning further for that reason.
2. A CAD model of Cerana, or a few clear photographs of it, from the side, from above and from the front, and its dimensions, to check the drawn one against.
3. The field pictures at full resolution. They are 1600 px WhatsApp copies, and it shows on a large screen.
4. SkyAnchor fitted to an aircraft. The integration picture on `/skyanchor` shows the aircraft, and no module can be made out on it.
5. A recording of TENERE with several vehicles in the air. The site says it is built for swarms, and the recording shows one aircraft.
6. A film of Karta's own aircraft in the air: steady, 16:9, ten seconds or so.

## Sourcing rules

- Every figure comes from a field report or the published specification, and sits beside what it was measured against.
- Map imagery appears only inside TENERE's own screen recording.
- Loops are H.264, faststart, no audio, under 5 MB.
- No footage of anyone else's aircraft, and nothing that shows how SkyAnchor navigates.
- No readable number plates, and nobody recognisable who has not agreed to it.

## Environment

```
NEXT_PUBLIC_SITE_URL=https://www.kartainnovations.com   # absolute URLs in metadata, sitemap and robots
RESEND_API_KEY=re_...                                   # engage form delivery
ENGAGE_TO_EMAIL=info@kartainnovations.com
```

See `env.example`. Without the Resend variables the engage route answers 503 and points the visitor to email.
