import { FIELD_ERRORS, INTENTS, INTENT_IDS, checkField, type EngageField, type Intent } from "@/lib/engage";

/*
 * Delivers the contact form through Resend.
 *
 * - "Sent" always means delivered. With no mail configuration, or when Resend
 *   refuses, the visitor is told so and given the address to write to.
 * - Answers in JSON to the page's script, and with a redirect to a plain form
 *   post, so the form works without script.
 * - Logs never carry anything the visitor typed.
 */

type Fields = Record<EngageField, string> & { intent: Intent };
type Problems = Partial<Record<EngageField, string>>;

const FIELDS = Object.keys(FIELD_ERRORS) as EngageField[];
const DIRECT = "info@kartainnovations.com";
const FROM = `Karta Innovations <${DIRECT}>`;
const NOT_SENT = `Your message was not sent. Please email ${DIRECT} directly.`;
/** The longest message in any script, with room for the other fields and the encoding. */
const MAX_BYTES = 64_000;

// A brake on bursts, kept in this instance's memory only. A hard limit across
// instances would need a shared store.
const WINDOW_MS = 60_000;
const MAX_HITS = 4;
const hits = new Map<string, number[]>();

function tooMany(request: Request): boolean {
  const from = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  const now = Date.now();
  if (hits.size > 1000) {
    for (const [key, times] of hits) if (now - times[times.length - 1] > WINDOW_MS) hits.delete(key);
  }
  const recent = [...(hits.get(from) ?? []).filter((time) => now - time < WINDOW_MS), now].slice(-MAX_HITS - 1);
  hits.set(from, recent);
  return recent.length > MAX_HITS;
}

/** True when another site's page sent the browser here. */
function fromAnotherSite(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "cross-site";
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  return Boolean(origin && host && URL.canParse(origin) && new URL(origin).host !== host);
}

function isPlainForm(request: Request): boolean {
  return (request.headers.get("content-type") ?? "").startsWith("application/x-www-form-urlencoded");
}

async function read(request: Request): Promise<Record<string, unknown> | "too long" | null> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return "too long";
  const text = await request.text();
  if (text.length > MAX_BYTES) return "too long";
  if (isPlainForm(request)) return Object.fromEntries(new URLSearchParams(text));
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** One line, for a subject. */
const oneLine = (value: string) => value.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim().slice(0, 80);

interface Mail {
  to: string;
  reply_to: string;
  subject: string;
  text: string;
}

async function send(key: string, mail: Mail, patience = 10_000): Promise<boolean> {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ from: FROM, ...mail, to: [mail.to] }),
      signal: AbortSignal.timeout(patience),
    });
    if (!response.ok) console.error("engage: mail refused", { status: response.status });
    return response.ok;
  } catch (error) {
    console.error("engage: mail not reached", { reason: error instanceof Error ? error.name : "unknown" });
    return false;
  }
}

export async function POST(request: Request): Promise<Response> {
  const plain = isPlainForm(request);
  const redirect = (path: string) => new Response(null, { status: 303, headers: { Location: path } });
  const fail = (status: number, error: string, fields?: Problems) =>
    plain ? redirect("/engage/not-sent") : Response.json({ success: false, error, fields }, { status });
  const done = () => (plain ? redirect("/engage/sent") : Response.json({ success: true }));

  if (fromAnotherSite(request)) return fail(403, NOT_SENT);
  if (tooMany(request)) return fail(429, "That is a lot of messages at once. Please wait a minute and try again.");

  const input = await read(request);
  if (input === "too long") return fail(413, "Your message is too long to send. Please shorten it.");
  if (!input) return fail(400, NOT_SENT);

  // Only software fills the hidden field. Say yes, send nothing.
  if (typeof input.reference === "string" && input.reference.trim()) return done();

  const intent = INTENT_IDS.find((id) => id === input.intent);
  // A plain form post sends each line break as two characters; the limits count one.
  const values = Object.fromEntries(
    FIELDS.map((field) => [field, typeof input[field] === "string" ? input[field].replace(/\r\n?/g, "\n").trim() : ""]),
  );
  const data = { ...values, intent: intent ?? INTENT_IDS[0] } as Fields;
  const problems: Problems = {};
  for (const field of FIELDS) {
    const problem = checkField(field, data[field]);
    if (problem) problems[field] = problem;
  }
  if (Object.keys(problems).length) return fail(422, "Your message was not sent. Please check the marked fields.", problems);

  const to = process.env.ENGAGE_TO_EMAIL;
  const key = process.env.RESEND_API_KEY;
  if (!to || !key) return fail(503, NOT_SENT);

  const about = INTENTS.find((item) => item.id === data.intent)!.label;
  const delivered = await send(key, {
    to,
    reply_to: data.email,
    subject: `${about}: ${oneLine(data.organisation)}, ${oneLine(data.name)}`,
    text: [
      `About: ${about}`,
      `Name: ${data.name}`,
      `Email: ${data.email}`,
      `Organisation: ${data.organisation}`,
      "",
      data.message,
    ].join("\n"),
  });
  if (!delivered) return fail(502, NOT_SENT);

  // A receipt, if it can be sent soon: the message is already delivered, so
  // the visitor does not wait long for this. It repeats nothing from the form.
  // Anyone can type anyone's address there, and this must not carry their words to it.
  const receipt = {
    to: data.email,
    reply_to: to,
    subject: "Your message to Karta Innovations",
    text: [
      "Thank you for writing to Karta Innovations.",
      "",
      "Your message is with our engineering team. The reply will come from the people who build and fly it.",
      "",
      "If you did not write to us, someone gave your address by mistake and you can ignore this.",
      "",
      "Karta Innovations",
      DIRECT,
    ].join("\n"),
  };
  await send(key, receipt, 3_000);

  return done();
}
