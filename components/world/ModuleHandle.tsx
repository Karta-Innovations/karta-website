"use client";

import { useId, useRef } from "react";

/**
 * Where the live module can be taken hold of. A pointer drags it; by keyboard
 * two sliders, unseen until they are focused, turn it and tip it. `turn` and
 * `tip` are how it stands when nobody touches it, each from -10 to 10.
 */
export function ModuleHandle({ turn = -4, tip = 2 }: { turn?: number; tip?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const send = () => {
    const [turned, tipped] = [...ref.current!.querySelectorAll("input")].map((input) => Number(input.value) / 10);
    ref.current!.dispatchEvent(new CustomEvent("turn", { bubbles: true, detail: { turn: turned, nod: tipped } }));
  };
  return (
    <div ref={ref} className="anchor__handle" data-handle>
      <p className="anchor__keys">
        <label htmlFor={`${id}-turn`}>Turn the module</label>
        <input id={`${id}-turn`} type="range" min={-10} max={10} defaultValue={turn} onChange={send} />
        <label htmlFor={`${id}-tip`}>Tip the module</label>
        <input id={`${id}-tip`} type="range" min={-10} max={10} defaultValue={tip} onChange={send} />
      </p>
    </div>
  );
}
