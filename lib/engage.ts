/**
 * What the contact form asks and accepts. The page, the form and the route
 * that delivers it all read from here, so they cannot disagree.
 */

export const INTENTS = [
  { id: "operational", label: "Operational", detail: "Evaluation flights, integration, procurement" },
  { id: "partnership", label: "Partnership", detail: "Platforms, channels, research" },
  { id: "press", label: "Press", detail: "Media, briefings" },
] as const;

export type Intent = (typeof INTENTS)[number]["id"];

export const INTENT_IDS = INTENTS.map((intent) => intent.id) as [Intent, ...Intent[]];

/** Three ways to begin. `/engage?about=<id>` opens the form with the first line written. */
export const WAYS = [
  {
    id: "evaluation",
    title: "An evaluation flight",
    body: "SkyAnchor on your aircraft, against your jammer or spoofer, with the replay and report afterwards.",
    opening: "We would like to talk about an evaluation flight.",
  },
  {
    id: "integration",
    title: "An integration",
    body: "PX4 or ArduPilot over MAVLink. Customised or modular mounting to suit your airframe.",
    opening: "We would like to talk about an integration.",
  },
  {
    id: "system",
    title: "A complete Karta system",
    body: "SkyAnchor, flight controller integration and TENERE ground control, delivered together.",
    opening: "We would like to talk about a complete Karta system.",
  },
] as const;

/** Longest accepted, in characters. */
export const LIMITS = { name: 120, email: 180, organisation: 180, message: 4000 } as const;
export const MESSAGE_MIN = 10;

export const FIELD_ERRORS = {
  name: "Please give your name.",
  email: "Please give an email address we can reply to.",
  organisation: "Please give your organisation.",
  message: "Please write a sentence or two.",
} as const;

export type EngageField = keyof typeof FIELD_ERRORS;

/** Checks one field the way the route does. Returns what to tell the visitor, or null. */
export function checkField(field: EngageField, raw: string): string | null {
  const value = raw.trim();
  const ok =
    value.length <= LIMITS[field] &&
    (field === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) : value.length >= (field === "message" ? MESSAGE_MIN : 1));
  return ok ? null : FIELD_ERRORS[field];
}
