# Product and message

## Register

brand

## Positioning · November 2026

This follows the November 2026 company introduction, which supersedes the "operational autonomy" framing of the earlier site.

- **Line:** The brain for unmanned systems.
- **Category:** India's autonomy stack.
- **Plain definition:** Karta builds the intelligence layer that lets unmanned systems navigate, perceive and decide for themselves. It starts with knowing where you are when GPS is jammed or spoofed.
- **Proof in one breath:** With the aircraft's own GPS dragged up to 27.1 km away, or jammed for 96 % of a flight, the autopilot flew on SkyAnchor.
- **Name:** कर्ता. The one who acts. And answers for it.

## The frame: three questions

An unmanned system has to answer three questions by itself. The whole site hangs on them, and each carries its status.

| | Question | Status | Carried by |
| --- | --- | --- | --- |
| 01 | Where am I? | Demonstrated | SkyAnchor |
| 02 | What is around me? | Next phase | 360 degree perception; obstacle avoidance and object tracking in development |
| 03 | What should I do? | Next phase | Mission autonomy in TENERE today; collaborative swarms and autonomous copilots in development |

Never present a "next phase" capability as available.

## What exists today

Two systems in production.

**SkyAnchor**, visual navigation module (P/N KA-SEN-2604-A). End-to-end operation without GPS: take-off, flight and landing inside jammed and spoofed airspace. One sealed module, sensor and compute, feeding the autopilot over MAVLink. 100 × 114 × 51 mm, 280 g, 12 V. PX4 and ArduPilot. How it navigates is proprietary and is not described on the site (see "What the site does not show").

**TENERE**, swarm-native ground control station. Operators set goals and limits; TENERE plans, deconflicts vehicles and adapts within them, on any MAVLink-enabled vehicle. Modules: swarm engine, Indian grid system, 3D map generation, terminal guidance, object detection and tracking.

Karta sits above the customer's autopilot. They keep their platform. The seam is MAVLink.

## Users

1. **Defence customers, UAV manufacturers and government evaluators.** They need the category in five seconds, then mechanisms, results and limits. They should never have to guess whether a statement is a result, a specification or a plan.
2. **Engineers and technical talent.** They need to see hard problems and a team that flies what it writes.
3. **Press, investors and general visitors.** They need a story they can repeat accurately after one scroll.

## Page narrative

The homepage says who Karta is, what it ships, and why it is needed. It is told as one night and one flight, from dusk to first light: Karta's own aircraft leaves with the first line and lands on the last (`DESIGN.md`). The words carry the story without it. Each product has a page of its own.

**Home (`/`)**

1. **Claim.** The line, over a drawn dusk with Karta's own aircraft in it. A visitor can lead it, and say hello.
2. **Why.** One scene and four sentences: an aircraft flies on GPS; GPS can be jammed; GPS can be spoofed; the aircraft still has to fly its mission. Then the visitor tries it: clear, jammed or spoofed, on GPS alone or with SkyAnchor. Then what Karta builds, in one sentence.
3. **What we make.** Three tiles: SkyAnchor, TENERE, the company.
4. **Frame.** The three questions, with what has been demonstrated and what is next.
5. **SkyAnchor.** The module, to turn in the hand, then four figures.
6. **TENERE.** Goals and a limit to set over a lake, as an illustration, then the ground control station itself, working.
7. **Company.** कर्ता written in light, and who is behind it.
8. **First light.** The test site under a violet sky, with two people at work: the team that writes the code flies it.
9. **Integration.** Karta sits above your autopilot, and is seen to dock on it.
10. **Action.** Let’s fly it on your platform, and three ways to begin. The aircraft lands on the last word.

**SkyAnchor (`/skyanchor`)**: the product, what it means on the aircraft, how it fits one, and the specification, which prints as a sheet.

**TENERE (`/tenere`)**: the recording, three details of the screen, what it does, and its modules.

Anchors on home: `#why`, `#questions`, `#skyanchor`, `#tenere`, `#stack`, `#company`, `#contact`.

Other routes: `/field-notes`, `/field-notes/[slug]`, `/careers`, `/careers/[slug]`, `/engage`. Old and guessed addresses redirect (`next.config.ts`).

## What the site does not show

Decided by the founders on 23 November 2026.

- **How SkyAnchor navigates.** It is proprietary. The site says what SkyAnchor does (navigation without GPS, by sight) and what it has flown, never how: no description of the method, no footage of what it sees, no diagram of its pipeline, and no specification row that gives the method away. The scene under "Why Karta" is about GPS: it shows what jamming and spoofing do, is labelled an illustration, and uses no flight data. A visitor can switch SkyAnchor on in it, and then sees that the aircraft stays on its route. Nothing in the picture or the words says how.
- **The roadmap.** No levels, dates, phases or planned layers. The stack diagram lists only what flies today. The three questions keep their status ("Demonstrated", "Next phase") because the public introduction states it.
- **Flights.** Taken off the site entirely on 24 November 2026. The page, replays, figures and data are archived at `/home/sarath/Videos/website/flights` with notes on putting them back.
- **The brand page.** Removed for launch on 24 November 2026; the brand kit lives at `/home/sarath/Videos/website/branding`.
- **Other people's aircraft.** The VTOL in the Pokhran footage belongs to a vendor, and its footage is not Karta's to use. None of it is on the site. The aircraft that flies through the homepage is Cerana, Karta's own design, as in the December 2026 deck (the founders asked for it on 25 December 2026). It is shown, not catalogued: the caption by the closing scene names it, and no figures or claims go with it.
- **The marketing films.** The brand film and the two flight-test films are not on the site: they show how SkyAnchor sees the ground.

## Credibility contract

Every public result follows this order:

> What was flown → the number → what it was measured against → where it stops being true

- Numbers come only from the field reports, the replays and the published specification. The record of what was measured is `lib/evidence.ts` in the flights archive (`/home/sarath/Videos/website/flights`); each figure there carries its `basis`, and each flight its `boundary`. Check a flight figure against it before it goes on the site.
- GPS1 is the aircraft's own GNSS receiver. Define it on first use.
- Where no independent truth existed, say so. The 0.4 m touchdown is SkyAnchor's own figure and is labelled that way.
- Print the uncomfortable facts beside the good ones: the manual landing on the aided-start flight, the first-attack median that includes the climb.
- The flight of 4 November is described as SkyAnchor navigating with its GPS input cut, checked against the aircraft's own GPS. Do not describe the autopilot as flying on SkyAnchor in that flight.
- Specifications are the published ones (`lib/skyanchor.ts`), less the rows that describe the method.
- A drawn scene is never evidence. One that could be taken for a record says beside itself that it is an illustration, shows no figures, and stands apart from the results. The lake says that the recording below it is TENERE itself.

## Voice

Calm, exact and from the field. Short sentences that a person would say.

Write:

- Start with what was flown, then say what it means.
- One idea to a sentence. "GPS falls 450 metres in one second." "None of it happened."
- Say "its own GPS". Where a report is quoted, define GPS1 once and use it.
- Name things exactly: SkyAnchor, TENERE.
- "Talk to engineering" is the action. "See SkyAnchor" and "See TENERE" are the secondary ones.
- British spelling. When something goes wrong, say what happened and what to do next: "Your message was not sent. Please email us directly."

Do not write:

- AI-powered, next-generation, seamless, game-changing, world-class.
- “It is not X, it is Y”, one-line paragraphs for effect, or a closing sentence that only sounds wise.
- Unjammable, spoof-proof, works anywhere, mission completes anyway.
- A number without a flight, a date and a reference.
- A plan written as if it had already flown.
- Fear, spectacle or weapon-effect language.
- Em dashes, and headings that restate the heading above.

## Decisions made for the public site

These follow from what the public one-page introduction chose to say, and are easy to reverse.

- **No named team.** The site uses the introduction's line about the team. Founder and team names appear only in the confidential deck, so they are not on the site.
- **No vehicle catalogue.**
- **Kiksuya is not presented.** The November introduction lists two systems in production.
- **No seed-round material.** Nothing from the confidential deck's funding slides is used.
- **The mark is flat, the fix is bronze.** The site sets the chevron and stem of the official outlines in one flat ink. The fix keeps the bronze of the logo files, redrawn as vector (the founders chose this over a red fix on 23 November 2026).
- **Replays stay on request.** The site shows no flight data. The offline replay and the one-page report are offered to evaluators by email.

## Calls to action

1. Commercial: Talk to engineering.
2. Product: See SkyAnchor; See TENERE.
3. Talent: Open roles in Hyderabad.

One solid action in any view.

## Success criteria

- A five-second visitor can say what Karta does and that it has been flown under jamming and spoofing.
- A one-scroll visitor can repeat the three questions.
- Every number names what it was measured against.
- Nothing "next phase" reads as available.
- The primary action is unmistakably Talk to engineering.

## Accessibility and inclusion

- Text meets WCAG AA on every ground, and over every picture.
- State is never carried by colour alone: every state has words.
- The site is readable without script, motion or smooth scrolling, and the form still sends.
- Every live scene has a still picture in its place for those who ask for less motion or less data, and can be paused by those who do not.
- What can be done in a scene with a pointer can be done with a keyboard: buttons, switches and sliders with names that say what they do.
- The scenes are described in words for anyone who cannot see them, and their sentences are ordinary text.
- Reduced motion, keyboard navigation and visible focus are first-class states.
