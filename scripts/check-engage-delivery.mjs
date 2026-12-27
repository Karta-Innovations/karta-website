/*
 * Checks the contact route without starting Next, sending mail or writing
 * build files: `npm test`.
 *
 * What it holds the route to: "sent" means delivered, nothing the visitor
 * typed reaches the logs or the receipt, and a form post without script gets
 * the same treatment as one with it.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";
import ts from "typescript";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Runs one of the site's own modules, and the ones it imports. */
const loaded = new Map();
function load(id) {
  assert.match(id, /^@\//, `The route may only import the site's own modules, not ${id}`);
  const file = resolve(ROOT, `${id.slice(2)}.ts`);
  if (!loaded.has(file)) {
    const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
      fileName: file,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    const made = { exports: {} };
    loaded.set(file, made);
    new Script(`(function (exports, require, module) {${outputText}\n})`, { filename: file }).runInThisContext()(made.exports, load, made);
  }
  return loaded.get(file).exports;
}
const { POST } = load("@/app/api/engage/route");

const VISITOR = {
  intent: "operational",
  name: "Asha Visitor",
  email: "asha@example.invalid",
  organisation: "Example Airframes",
  message: "This stays inside the check.",
};
const MAIL = { ENGAGE_TO_EMAIL: "inbox@example.invalid", RESEND_API_KEY: "test-key-never-used" };

const saved = { env: { ...process.env }, fetch: globalThis.fetch, error: console.error };
let logs = [];
let sent = [];
/** What the pretend mail service answers, in turn. */
let answers = [];
let visitors = 0;

globalThis.fetch = async (url, options) => {
  assert.equal(url, "https://api.resend.com/emails");
  sent.push(JSON.parse(options.body));
  const answer = answers.shift() ?? 200;
  if (answer === "down") throw new TypeError("unreachable");
  return new Response("{}", { status: answer });
};
console.error = (...args) => logs.push(JSON.stringify(args));

function setMail(env) {
  for (const key of Object.keys(MAIL)) delete process.env[key];
  Object.assign(process.env, env);
}

/** Each post comes from a new visitor unless an address is given. */
async function post(body, { form = false, headers = {}, from = `192.0.2.${++visitors}` } = {}) {
  logs = [];
  sent = [];
  const response = await POST(
    new Request("http://localhost/api/engage", {
      method: "POST",
      headers: {
        "content-type": form ? "application/x-www-form-urlencoded" : "application/json",
        "x-forwarded-for": from,
        ...headers,
      },
      body: typeof body === "string" ? body : form ? new URLSearchParams(body).toString() : JSON.stringify(body),
    }),
  );
  const answer = response.headers.get("content-type")?.includes("json") ? await response.json() : null;
  for (const typed of [VISITOR.name, VISITOR.email, VISITOR.organisation, VISITOR.message]) {
    assert.ok(!logs.join().includes(typed), "Logs must not carry what the visitor typed");
  }
  return { status: response.status, location: response.headers.get("location"), answer };
}

const CHECKS = {
  async "says so when mail is not configured, and sends nothing"() {
    for (const env of [{}, { ENGAGE_TO_EMAIL: MAIL.ENGAGE_TO_EMAIL }, { RESEND_API_KEY: MAIL.RESEND_API_KEY }]) {
      setMail(env);
      const { status, answer } = await post(VISITOR);
      assert.equal(status, 503);
      assert.equal(answer.success, false);
      assert.match(answer.error, /not sent/);
      assert.match(answer.error, /info@kartainnovations\.com/);
      assert.deepEqual([sent, logs], [[], []]);
    }
  },
  async "delivers the message, then a receipt that repeats none of it"() {
    const { status, answer } = await post(VISITOR);
    assert.deepEqual([status, answer], [200, { success: true }]);
    assert.equal(sent.length, 2);
    const [mail, receipt] = sent;
    assert.deepEqual([mail.to, mail.reply_to], [[MAIL.ENGAGE_TO_EMAIL], VISITOR.email]);
    for (const value of [VISITOR.name, VISITOR.organisation, VISITOR.message]) assert.ok(mail.text.includes(value));
    assert.deepEqual(receipt.to, [VISITOR.email]);
    for (const value of [VISITOR.name, VISITOR.organisation, VISITOR.message]) {
      assert.ok(!`${receipt.subject}${receipt.text}`.includes(value), "The receipt must not repeat the form");
    }
  },
  async "keeps the subject to one line"() {
    await post({ ...VISITOR, organisation: "Example\r\nBcc: someone@example.invalid" });
    assert.ok(!/[\r\n]/.test(sent[0].subject));
  },
  async "says so when the mail service refuses or cannot be reached"() {
    for (const answerWith of [500, "down"]) {
      answers = [answerWith];
      const { status, answer } = await post(VISITOR);
      assert.equal(status, 502);
      assert.match(answer.error, /not sent/);
      assert.equal(sent.length, 1);
    }
  },
  async "still counts as sent when only the receipt fails"() {
    answers = [200, 500];
    assert.equal((await post(VISITOR)).status, 200);
  },
  async "names each field that is wrong"() {
    const { status, answer } = await post({ intent: "operational", name: " ", email: "nobody", organisation: 7, message: "Hi" });
    assert.equal(status, 422);
    assert.deepEqual(Object.keys(answer.fields).sort(), ["email", "message", "name", "organisation"]);
    assert.equal(sent.length, 0);
  },
  async "counts a line break once, though a plain form sends it as two characters"() {
    const message = "A line of twenty-one.\n".repeat(182).slice(0, 3999) + ".";
    const { location } = await post({ ...VISITOR, message: message.replaceAll("\n", "\r\n") }, { form: true });
    assert.equal(location, "/engage/sent");
    assert.ok(sent[0].text.endsWith(message));
  },
  async "answers a form post without script by moving to a page"() {
    const done = await post(VISITOR, { form: true });
    assert.deepEqual([done.status, done.location, sent.length], [303, "/engage/sent", 2]);
    const wrong = await post({ ...VISITOR, email: "nobody" }, { form: true });
    assert.deepEqual([wrong.status, wrong.location, sent.length], [303, "/engage/not-sent", 0]);
  },
  async "drops what software fills in, without telling it"() {
    const { status, answer } = await post({ ...VISITOR, reference: "https://spam.invalid" });
    assert.deepEqual([status, answer, sent.length], [200, { success: true }, 0]);
  },
  async "refuses posts from other sites"() {
    for (const headers of [{ "sec-fetch-site": "cross-site" }, { origin: "https://other.invalid", host: "localhost" }]) {
      assert.equal((await post(VISITOR, { headers })).status, 403);
      assert.equal(sent.length, 0);
    }
  },
  async "refuses what it cannot read, and what is too long"() {
    assert.equal((await post("not json")).status, 400);
    assert.equal((await post("[]")).status, 400);
    assert.equal((await post({ ...VISITOR, message: "x".repeat(70_000) })).status, 413);
    assert.equal(sent.length, 0);
  },
  async "slows a burst from one address"() {
    const seen = [];
    for (let index = 0; index < 6; index++) seen.push((await post(VISITOR, { from: "198.51.100.1" })).status);
    assert.deepEqual(seen, [200, 200, 200, 200, 429, 429]);
  },
};

try {
  for (const [name, check] of Object.entries(CHECKS)) {
    setMail(MAIL);
    answers = [];
    try {
      await check();
    } catch (error) {
      error.message = `The contact route no longer ${name}.\n${error.message}`;
      throw error;
    }
    process.stdout.write(`ok  ${name}\n`);
  }
} finally {
  setMail({});
  Object.assign(process.env, saved.env);
  globalThis.fetch = saved.fetch;
  console.error = saved.error;
}
