"use client";

import { lazy, Suspense, useEffect, useRef, useState, type ComponentType, type FocusEvent, type FormEvent } from "react";
import { Arrow } from "@/components/primitives/Arrow";
import { FIELD_ERRORS, INTENTS, LIMITS, WAYS, checkField, type EngageField } from "@/lib/engage";

/** Fetched while the message is on its way. It is only a flourish: where it cannot be had, the words stand alone. */
const fetchFlypast = (): Promise<{ default: ComponentType }> => import("@/components/world/Acknowledge").catch(() => ({ default: () => null }));
const Acknowledge = lazy(fetchFlypast);

type Errors = Partial<Record<EngageField, string>>;
type Status = "idle" | "sending" | "sent" | "failed";

const FIELDS = Object.keys(FIELD_ERRORS) as EngageField[];

/**
 * The contact form. It is a plain form that posts to /api/engage, so it works
 * without script; with script it checks as you go and answers in place.
 */
export function EngageForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const sentRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState("");

  // From here on the form checks itself. `/engage?about=…` starts the message,
  // unless the visitor already has.
  useEffect(() => {
    if (formRef.current) formRef.current.noValidate = true;
    const about = new URLSearchParams(window.location.search).get("about");
    const way = WAYS.find((item) => item.id === about);
    const message = formRef.current?.elements.namedItem("message");
    if (way && message instanceof HTMLTextAreaElement && !message.value) message.value = `${way.opening}\n\n`;
  }, []);

  useEffect(() => {
    if (status === "sent") sentRef.current?.focus();
  }, [status]);

  function setError(field: EngageField, message: string | null) {
    setErrors((current) => ({ ...current, [field]: message ?? undefined }));
  }

  // Leaving a field that has something in it checks it. Leaving an empty one says nothing yet.
  function onBlur(event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const field = event.target.name as EngageField;
    if (event.target.value.trim()) setError(field, checkField(field, event.target.value));
  }

  // Once a field is marked wrong it is cleared as soon as it is right.
  function onInput(event: FormEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const { name, value } = event.currentTarget;
    const field = name as EngageField;
    if (errors[field] && !checkField(field, value)) setError(field, null);
  }

  function focusFirst(found: Errors) {
    const first = FIELDS.find((field) => found[field]);
    const element = first && formRef.current?.elements.namedItem(first);
    if (element instanceof HTMLElement) element.focus();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;

    const found: Errors = {};
    for (const field of FIELDS) {
      const problem = checkField(field, data[field] ?? "");
      if (problem) found[field] = problem;
    }
    setErrors(found);
    setFailure("");
    if (Object.keys(found).length) {
      setStatus("idle");
      focusFirst(found);
      return;
    }

    setStatus("sending");
    void fetchFlypast();
    try {
      const response = await fetch("/api/engage", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data),
      });
      const answer = (await response.json()) as { success: boolean; error?: string; fields?: Errors };
      if (response.ok && answer.success) {
        setStatus("sent");
        return;
      }
      if (answer.fields) {
        setErrors(answer.fields);
        focusFirst(answer.fields);
      }
      setFailure(answer.error ?? "Your message was not sent. Please try again.");
    } catch {
      setFailure("Your message was not sent: we could not reach the server. Check your connection and try again.");
    }
    setStatus("failed");
  }

  if (status === "sent") {
    return (
      <div ref={sentRef} className="form__sent" tabIndex={-1} role="status">
        <h2 className="t-2">Your message is with engineering.</h2>
        <p className="lede">The reply comes by email, from the people who build and fly it.</p>
        <Suspense>
          <Acknowledge />
        </Suspense>
      </div>
    );
  }

  const shared = (field: EngageField) => ({
    id: `engage-${field}`,
    name: field,
    required: true,
    maxLength: LIMITS[field],
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? `engage-${field}-error` : undefined,
    onBlur,
    onInput,
  });
  const problem = (field: EngageField) =>
    errors[field] ? (
      <p id={`engage-${field}-error`} className="field__error">
        {errors[field]}
      </p>
    ) : null;

  return (
    <form ref={formRef} className="form" method="post" action="/api/engage" onSubmit={onSubmit}>
      {/* Off the page and out of the tab order. Only software that fills every field fills this one. */}
      <div aria-hidden className="unseen">
        <label>
          Leave this empty
          <input type="text" name="reference" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <fieldset className="form__intent">
        <legend className="label label--soft">What is this about?</legend>
        <div>
          {INTENTS.map((intent, index) => (
            <label key={intent.id} className="intent">
              <input type="radio" name="intent" value={intent.id} defaultChecked={index === 0} />
              <strong>{intent.label}</strong>
              <span>{intent.detail}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="form__grid">
        <div className="field">
          <label htmlFor="engage-name">Name</label>
          <input type="text" autoComplete="name" {...shared("name")} />
          {problem("name")}
        </div>
        <div className="field">
          <label htmlFor="engage-email">Email</label>
          <input type="email" autoComplete="email" {...shared("email")} />
          {problem("email")}
        </div>
        <div className="field field--wide">
          <label htmlFor="engage-organisation">Organisation</label>
          <input type="text" autoComplete="organization" {...shared("organisation")} />
          {problem("organisation")}
        </div>
        <div className="field field--wide">
          <label htmlFor="engage-message">Message</label>
          <textarea
            rows={5}
            placeholder="Your platform, where it has to fly, and what you need from us."
            {...shared("message")}
          />
          {problem("message")}
        </div>
      </div>

      <div className="form__foot">
        <button type="submit" className="btn" aria-disabled={status === "sending" || undefined}>
          <span>{status === "sending" ? "Sending" : "Send to engineering"}</span>
          <Arrow />
        </button>
        <p className="form__failure" role="alert">
          {failure}
        </p>
      </div>
    </form>
  );
}
