export type NoteBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "quote"; text: string; cite?: string }
  | { type: "spec"; title?: string; rows: { k: string; v: string }[] }
  | { type: "code"; language?: string; content: string };

export interface FieldNote {
  slug: string;
  title: string;
  summary: string;
  author: string;
  role: string;
  date: string;
  readingMinutes: number;
  tags: string[];
  body: NoteBlock[];
}

export const NOTES: FieldNote[] = [
  {
    slug: "skyanchor-uncertainty",
    title: "Why SkyAnchor says how far to trust a position",
    summary:
      "Without GPS, a position is an estimate, and some estimates are better than others. SkyAnchor sends its confidence along with the position, so that the rest of the aircraft can act on both.",
    author: "Sarath Irigireddy",
    role: "Edge stack lead",
    date: "2026-06-30",
    readingMinutes: 2,
    tags: ["Edge", "SkyAnchor", "Autonomy", "Engineering"],
    body: [
      {
        type: "p",
        text: "Most navigation systems report coordinates: latitude, longitude, altitude, perhaps velocity and orientation. A vehicle also needs to know how much confidence to place in them.",
      },
      {
        type: "p",
        text: "This matters most when GPS is unreliable, degraded or unavailable. Position is then an estimate, formed from partial signals in changing conditions, and its quality varies during the flight. SkyAnchor is built around that.",
      },
      { type: "h2", text: "What a bare coordinate hides" },
      {
        type: "p",
        text: "A coordinate looks equally precise whether the system behind it is certain or not. It can go on updating after the evidence for it has weakened, while planners, displays, autonomy logic and flight systems use it as if it were ground truth. This is the failure we care about: a system that becomes less certain and does not say so.",
      },
      { type: "h2", text: "What SkyAnchor publishes" },
      {
        type: "p",
        text: "SkyAnchor publishes where it estimates the vehicle to be, how fresh that estimate is, and how much trust downstream systems should place in it. With all three, the rest of the stack can decide better:",
      },
      {
        type: "ul",
        items: [
          "A planner can wait when confidence is low.",
          "A mission system can hold back precise actions until the estimate improves.",
          "A safety layer can tell a known position from a best current guess.",
          "An operator’s display can show that navigation is degrading while there is still time to act.",
        ],
      },
      { type: "h2", text: "When the estimate is weak" },
      {
        type: "p",
        text: "In real operation, confidence rises and falls. The evidence is strong at one moment and ambiguous at the next. Some signals are fresh and some are stale; some are good enough for broad awareness but not for a precise manoeuvre.",
      },
      {
        type: "p",
        text: "SkyAnchor can report a strong estimate, a usable one that is ageing, or an uncertain one. It can also decide that an estimate should not be published as a valid global position at all.",
      },
      { type: "h2", text: "Why the navigation layer should do this" },
      {
        type: "p",
        text: "Controllers, mission logic, maps, operator displays and safety systems all use the vehicle’s position. If they receive only a coordinate, each has to trust it blindly or make up its own rules for when to doubt it. Those rules end up undocumented, inside one node or another. When the navigation layer carries the confidence with the position, every part of the system works from the same figure.",
      },
      { type: "h2", text: "What it costs" },
      {
        type: "p",
        text: "Many systems are optimised to produce a position as often as possible. SkyAnchor is more conservative: it will report uncertainty before it reports false precision, and it treats freshness, confidence and validity as part of its output.",
      },
      {
        type: "p",
        text: "This takes engineering effort. Publishing confidence is harder than publishing a coordinate, and making downstream systems respect it is harder again. In return, failures that used to be silent become visible, and the system can respond to degraded navigation while it is happening.",
      },
      {
        type: "quote",
        text: "The vehicle should not only know where it thinks it is. It should know how much it should trust that belief.",
        cite: "SkyAnchor operating principle",
      },
    ],
  },
];

export function getNote(slug: string): FieldNote | undefined {
  return NOTES.find((n) => n.slug === slug);
}
