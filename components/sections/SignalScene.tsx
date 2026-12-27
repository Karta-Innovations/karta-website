"use client";

import { useRef, type ReactNode } from "react";
import { Live } from "@/components/world/Live";
import { SignalTrial } from "@/components/world/SignalTrial";
import { share, track, type Place } from "@/lib/track";
import { MOTION_WELCOME, useScrollProgress, type ScrollRange } from "@/lib/useScrollProgress";

/**
 * What jamming and spoofing do to an aircraft that flies on GPS. A position is
 * where the signals meet, so when they are drowned they come apart and there
 * is none, and when they are forged they meet somewhere else. The sentences
 * take turns as the page scrolls, and the visitor can jam and spoof at will.
 *
 * Where it can be drawn live, an aircraft flies the story
 * (lib/world/scenes/why.ts). Elsewhere it is told by the drawing here. On
 * paper, without script and with reduced motion that is one still picture with
 * the sentences listed beside it.
 *
 * It is a drawing, not a flight: nothing here comes from a log, and nothing
 * says how SkyAnchor navigates.
 */

interface Step {
  title: string;
  body?: string;
}

interface SignalSceneProps {
  steps: Step[];
  /** Describes the drawing to anyone who cannot see it. */
  alt: string;
  children?: ReactNode;
}

// The scroll shares at which each sentence takes over.
const TURNS = [0, 0.24, 0.49, 0.77];
// Where the still picture stops: the false position well away from the true one.
const STILL = 0.76;

/** A point some way ahead on the heading held at a place. */
function ahead({ x, y, angle }: Place, distance: number): [number, number] {
  const heading = (angle * Math.PI) / 180;
  return [x + distance * Math.cos(heading), y + distance * Math.sin(heading)];
}

// The sentences hold the upper left, so the route takes off under them and climbs past on the right.
const WAYPOINTS = [[70, 770], [330, 590], [470, 370], [680, 215], [960, 110]] as const;
const ROUTE = track([...WAYPOINTS, [1300, 40]]);
const flownAt = (progress: number) => 0.185 + 0.44 * progress;
const PARTING = ROUTE.at(flownAt(0.5));
// It leaves along the route, so nothing looks wrong at first, and then turns away.
const FALSE_TRACK = track([[PARTING.x, PARTING.y], ahead(PARTING, 70), [676, 322], [716, 460], [682, 610]]);
const SOURCES = [[430, -640], [660, -720], [980, -660], [1360, -460]] as const;

/** Cerana from above: a body that runs into its wings, and the upright tips, seen from their ends. The numbers are the plan of the one that flies (lib/world/cerana.ts). */
const AIRCRAFT =
  "M30.2 0C30.2 2 26 3.7 21 4.4L12.4 4.4L8.5 9.1L5.1 13.7L2.1 18.3L-0.5 22.9L-3 28.3L-6.5 36.6L-10.8 46.6L-12.6 49.8L-20.6 50.7L-19.5 46.6L-16.6 36.6L-14.4 28.3L-13.7 22.9L-14 18.3L-14.9 13.7L-16.4 9.1L-18 4.4L-21.5 1.6L-21.5-1.6L-18-4.4L-16.4-9.1L-14.9-13.7L-14-18.3L-13.7-22.9L-14.4-28.3L-16.6-36.6L-19.5-46.6L-20.6-50.7L-12.6-49.8L-10.8-46.6L-6.5-36.6L-3-28.3L-0.5-22.9L2.1-18.3L5.1-13.7L8.5-9.1L12.4-4.4L21-4.4C26-3.7 30.2-2 30.2 0Z";
/** The two booms that carry its lift rotors. */
const BOOMS = "M33.6-20H-29.3V-18H33.6ZM33.6 18H-29.3V20H33.6Z";
const ROTORS = [[32.4, -19], [32.4, 19], [-28.1, -19], [-28.1, 19]] as const;

function sceneAt(progress: number) {
  const flown = flownAt(progress);
  const aircraft = ROUTE.at(flown);
  const jammed = share(progress, 0.24, 0.43);
  const forged = share(progress, 0.5, 0.56);
  const strayed = share(progress, 0.44, 0.92);
  const fading = share(progress, 0.8, 0.94);
  return {
    flown,
    aircraft,
    strayed,
    reported: progress < 0.5 ? aircraft : FALSE_TRACK.at(strayed),
    /** The true signals, and how far they have broken up. */
    signal: 1 - jammed,
    broken: jammed,
    /** The forged ones. */
    forged: forged * (1 - 0.6 * fading),
    /** The false position and its trail. */
    ghost: forged * (1 - 0.45 * fading),
    /** Its name, once it is clear of the route already flown. */
    named: share(progress, 0.56, 0.61),
    step: TURNS.filter((turn) => progress >= turn).length - 1,
  };
}

const move = ({ x, y }: Place) => `translate(${x} ${y})`;
const turn = ({ angle }: Place) => `rotate(${angle})`;
/** A whole line that comes apart: the dashes shrink as the gaps between them grow. In hundredths of its length. */
const dashes = (broken: number) => (broken === 0 ? "none" : `${(2.4 * (1 - broken) + 0.1).toFixed(2)} ${(2.6 * broken).toFixed(2)}`);

/** Finds the moving parts of the drawing once, and returns what moves them. */
function rig(stage: HTMLElement) {
  const part = (name: string) => stage.querySelector<SVGElement>(`[data-part="${name}"]`)!;
  const parts = {
    flown: part("flown"),
    strayed: part("strayed"),
    signals: part("signals"),
    forged: part("forged"),
    aircraft: part("aircraft"),
    heading: part("heading"),
    ring: part("ring"),
    ghost: part("ghost"),
    ghostShape: part("ghost-shape"),
    ghostHeading: part("ghost-heading"),
    ghostName: part("ghost-name"),
    gap: part("gap"),
  };
  const meet = (lines: SVGElement, { x, y }: Place) => {
    for (const line of lines.children) {
      line.setAttribute("x2", String(x));
      line.setAttribute("y2", String(y));
    }
  };

  return (progress: number) => {
    const scene = sceneAt(progress);
    const { aircraft, reported } = scene;
    parts.flown.setAttribute("stroke-dashoffset", String(1 - scene.flown));
    parts.strayed.setAttribute("stroke-dashoffset", String(1 - scene.strayed));
    parts.strayed.style.opacity = String(scene.ghost);
    parts.signals.style.opacity = String(scene.signal);
    parts.signals.setAttribute("stroke-dasharray", dashes(scene.broken));
    if (scene.signal > 0) meet(parts.signals, aircraft);
    parts.forged.style.opacity = String(scene.forged);
    if (scene.forged > 0) meet(parts.forged, reported);
    parts.aircraft.setAttribute("transform", move(aircraft));
    parts.heading.setAttribute("transform", turn(aircraft));
    parts.ring.style.opacity = String(scene.signal);
    parts.ring.setAttribute("stroke-dasharray", dashes(scene.broken));
    parts.ghost.setAttribute("transform", move(reported));
    parts.ghostShape.style.opacity = String(scene.ghost);
    parts.ghostHeading.setAttribute("transform", turn(reported));
    parts.ghostName.style.opacity = String(scene.named);
    parts.gap.setAttribute("x1", String(aircraft.x));
    parts.gap.setAttribute("y1", String(aircraft.y));
    parts.gap.setAttribute("x2", String(reported.x));
    parts.gap.setAttribute("y2", String(reported.y));
    parts.gap.style.opacity = String(scene.ghost);
    if (stage.dataset.step !== String(scene.step)) {
      stage.dataset.step = String(scene.step);
      stage.dispatchEvent(new Event("step"));
    }
  };
}

const PINNED: ScrollRange = { start: [0, 0], end: [1, 1] };
/** The same conditions as the pinned layout in styles/home.css. */
const LIVE = `screen and ${MOTION_WELCOME} and (min-height: 32rem)`;

export function SignalScene({ steps, alt, children }: SignalSceneProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const drawRef = useRef<((progress: number) => void) | null>(null);

  useScrollProgress(
    trackRef,
    PINNED,
    (progress) => {
      const stage = stageRef.current;
      if (!stage) return;
      drawRef.current ??= rig(stage);
      // Without data-js the stylesheet does not pin the scene, so it stays still.
      const live = document.documentElement.hasAttribute("data-js");
      drawRef.current(progress === null || !live ? STILL : progress);
    },
    LIVE,
  );

  const still = sceneAt(STILL);

  return (
    <div ref={trackRef} className="scene">
      <Live scene="why" ref={stageRef} className="scene__stage" data-step={still.step}>
        <div className="scene__air" data-layer="behind" aria-hidden />
        <div className="scene__shade" aria-hidden />
        <div className="scene__marks">
          <p data-mark="true" aria-hidden>
            Where it is
          </p>
          <p data-mark="false" aria-hidden>
            <span>Where GPS says it is</span>
            <small>Drag it</small>
          </p>
          {/* For a pointer. The slider below does the same by keyboard. */}
          <div data-grip hidden aria-hidden title="Drag the false position" />
        </div>
        <div className="wrap scene__sheet">
          <div className="scene__words">
            <ol className="scene__steps">
              {steps.map((step) => (
                <li key={step.title}>
                  <p className="t-1">{step.title}</p>
                  {step.body ? <p className="lede">{step.body}</p> : null}
                </li>
              ))}
            </ol>
            {children}
          </div>
          <SignalTrial />

          <svg viewBox="0 0 900 800" className="chart" role="img" aria-label={alt}>
            <defs>
              <linearGradient id="chart-fade" gradientUnits="userSpaceOnUse" x1="0" y1="-420" x2="0" y2="140">
                <stop offset="0" stopColor="#000" />
                <stop offset="0.7" className="chart__halfway" />
                <stop offset="1" stopColor="#fff" />
              </linearGradient>
              <mask id="chart-from-above" maskUnits="userSpaceOnUse" x="-900" y="-900" width="2800" height="2600">
                <rect x="-900" y="-900" width="2800" height="2600" fill="url(#chart-fade)" />
              </mask>
            </defs>

            <g mask="url(#chart-from-above)">
              <Signals part="signals" meeting={still.aircraft} opacity={still.signal} />
              <Signals part="forged" meeting={still.reported} opacity={still.forged} />
            </g>

            <path d={ROUTE.d} className="chart__plan" />
            <path
              d={ROUTE.d}
              className="chart__flown"
              data-part="flown"
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - still.flown}
            />
            {WAYPOINTS.map(([x, y]) => (
              <rect key={x} x={x - 5} y={y - 5} width={10} height={10} className="chart__waypoint" />
            ))}

            <path
              d={FALSE_TRACK.d}
              className="chart__strayed"
              data-part="strayed"
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - still.strayed}
              style={{ opacity: still.ghost }}
            />
            <line
              data-part="gap"
              className="chart__gap"
              x1={still.aircraft.x}
              y1={still.aircraft.y}
              x2={still.reported.x}
              y2={still.reported.y}
              style={{ opacity: still.ghost }}
            />

            <g data-part="ghost" transform={move(still.reported)}>
              <g data-part="ghost-shape" className="chart__size" style={{ opacity: still.ghost }}>
                <circle r={62} className="chart__ring chart__ring--false" />
                <g data-part="ghost-heading" transform={turn(still.reported)}>
                  <path d={AIRCRAFT} className="chart__ghost" />
                </g>
              </g>
              <text data-part="ghost-name" className="chart__label chart__label--false" style={{ opacity: still.named }}>
                Where GPS says it is
              </text>
            </g>

            <g data-part="aircraft" transform={move(still.aircraft)}>
              <g className="chart__size">
                <circle data-part="ring" r={62} pathLength={100} className="chart__ring" style={{ opacity: 0 }} />
                <g data-part="heading" transform={turn(still.aircraft)}>
                  <g className="chart__aircraft">
                    {ROTORS.map(([x, y]) => (
                      <circle key={`${x} ${y}`} cx={x} cy={y} r={8} className="chart__rotor" />
                    ))}
                    <path d={BOOMS + AIRCRAFT} />
                  </g>
                </g>
              </g>
              <text className="chart__label chart__label--together">Its GPS position</text>
              <text className="chart__label chart__label--none">No GPS position</text>
              <text className="chart__label chart__label--true">Where it is</text>
            </g>
          </svg>
        </div>
      </Live>
    </div>
  );
}

function Signals({ part, meeting, opacity }: { part: "signals" | "forged"; meeting: Place; opacity: number }) {
  return (
    <g data-part={part} className={`chart__signals chart__signals--${part}`} style={{ opacity }}>
      {SOURCES.map(([x, y]) => (
        <line key={x} x1={x} y1={y} x2={meeting.x} y2={meeting.y} pathLength={100} />
      ))}
    </g>
  );
}
