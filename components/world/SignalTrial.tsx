"use client";

import { useEffect, useId, useRef, useState } from "react";
import { StillSwitch } from "./StillSwitch";

type Trial = { signal: "clear" | "jammed" | "spoofed"; aid: "gps" | "skyanchor"; offset: number };

/** What each sentence of the scene is about. The visitor can change any of it. */
const CHAPTERS: Trial[] = [
  { signal: "clear", aid: "gps", offset: 0 },
  { signal: "jammed", aid: "gps", offset: 0 },
  { signal: "spoofed", aid: "gps", offset: -2.6 },
  { signal: "spoofed", aid: "skyanchor", offset: 2.6 },
];

const SIGNALS = [
  { value: "clear", name: "Clear" },
  { value: "jammed", name: "Jammed" },
  { value: "spoofed", name: "Spoofed" },
] as const;

const AIDS = [
  { value: "gps", name: "GPS alone" },
  { value: "skyanchor", name: "With SkyAnchor" },
] as const;

const OUTCOMES = {
  gps: {
    clear: "On its route.",
    jammed: "No position. It drifts off its route.",
    spoofed: "GPS says it is on its route. It is not.",
  },
  skyanchor: {
    clear: "On its route.",
    jammed: "No GPS position. It stays on its route.",
    spoofed: "GPS says otherwise. It stays on its route.",
  },
} as const;

/** Furthest the false position can be pulled to either side, in the metres of the scene. */
const REACH = 4;

/**
 * The switches of the live scene: what is done to the signals, and what the
 * aircraft navigates with. The scene reads them from its root element. Each
 * new sentence sets them afresh, so scrolling alone tells the whole story.
 */
export function SignalTrial() {
  const [trial, setTrial] = useState<Trial>(CHAPTERS[0]);
  const ref = useRef<HTMLFormElement>(null);
  const name = useId();
  const change = (part: Partial<Trial>) =>
    setTrial((now) => {
      const next = { ...now, ...part };
      // Spoofing with nothing false about it would show nothing.
      if (part.signal === "spoofed" && Math.abs(next.offset) < 0.5) next.offset = next.aid === "gps" ? -2.6 : 2.6;
      return next;
    });

  useEffect(() => {
    const root = ref.current?.closest<HTMLElement>("[data-step]");
    if (!root) return;
    const onStep = () => setTrial(CHAPTERS[Number(root.dataset.step)] ?? CHAPTERS[0]);
    const onOffset = (event: Event) => setTrial((now) => ({ ...now, offset: (event as CustomEvent<number>).detail }));
    onStep();
    root.addEventListener("step", onStep);
    root.addEventListener("offset", onOffset);
    return () => {
      root.removeEventListener("step", onStep);
      root.removeEventListener("offset", onOffset);
    };
  }, []);

  useEffect(() => {
    const root = ref.current?.closest<HTMLElement>("[data-step]");
    if (root) Object.assign(root.dataset, { signal: trial.signal, aid: trial.aid, offset: trial.offset.toFixed(2) });
  }, [trial]);

  return (
    <form ref={ref} className="trial" onSubmit={(event) => event.preventDefault()}>
      <fieldset className="trial__group">
        <legend className="label">GPS signals</legend>
        {SIGNALS.map(({ value, name: text }) => (
          <label key={value} className="trial__choice">
            <input type="radio" name={`${name}-signal`} checked={trial.signal === value} onChange={() => change({ signal: value })} />
            <span>{text}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className="trial__group">
        <legend className="label">Navigation</legend>
        {AIDS.map(({ value, name: text }) => (
          <label key={value} className="trial__choice">
            <input type="radio" name={`${name}-aid`} checked={trial.aid === value} onChange={() => change({ aid: value })} />
            <span>{text}</span>
          </label>
        ))}
      </fieldset>
      <div className="trial__group trial__group--slide" data-off={trial.signal === "spoofed" ? undefined : ""}>
        <label className="label" htmlFor={`${name}-offset`}>
          False position
        </label>
        <input
          id={`${name}-offset`}
          type="range"
          min={-REACH}
          max={REACH}
          step={0.1}
          value={trial.offset}
          disabled={trial.signal !== "spoofed"}
          aria-valuetext={trial.offset < -0.2 ? "Left of the aircraft" : trial.offset > 0.2 ? "Right of the aircraft" : "On the aircraft"}
          onChange={(event) => change({ offset: Number(event.target.value) })}
        />
      </div>
      <div className="trial__outcome">
        <p aria-live="polite">{OUTCOMES[trial.aid][trial.signal]}</p>
        <p className="trial__foot">
          <small>An illustration, not flight data</small>
          <StillSwitch />
        </p>
      </div>
    </form>
  );
}
