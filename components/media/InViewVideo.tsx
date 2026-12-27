"use client";

import { getImageProps } from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { delay } from "@/lib/delay";
import { useMediaQuery } from "@/lib/useMediaQuery";

interface Encode {
  src: string;
  /** The film's own first frame, so the film can take over from it unseen. */
  poster: string;
  width: number;
  height: number;
}

interface InViewVideoProps {
  film: Encode;
  /** A second encode for narrow screens, cropped to stay readable there. */
  narrow?: Encode;
  /** Accessible description of what the footage shows. */
  label: string;
  /** How wide the film is set, for choosing a poster size. */
  sizes?: string;
  className?: string;
  /** For a film the page opens on: fetch the poster at once and skip the shutter. */
  eager?: boolean;
  /** Loop the clip. Turn off for one-shot reveals that hold their last frame. */
  loop?: boolean;
  /** Printed under the film, with the play control beside it. Without one the control sits on the film. */
  caption?: ReactNode;
}

const NARROW = "screen and (max-width: 720px)";

/**
 * Muted footage that plays only while on screen.
 *
 * - Nothing but the poster is fetched until the film is on screen.
 * - Pauses off-screen and when the tab is hidden; a manual pause sticks.
 * - Visitors who ask for less motion, or to save data, get the poster and opt
 *   in with the control.
 */
export function InViewVideo({ film, narrow, label, sizes = "100vw", className, eager = false, loop = true, caption }: InViewVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const manuallyPaused = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  // Wait for the viewport before choosing an encode, so only one file is fetched.
  const isNarrow = useMediaQuery(NARROW);
  const source = isNarrow === null ? undefined : (narrow && isNarrow ? narrow : film).src;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !source) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ?? false;
    let visible = false;

    const sync = () => {
      const wantsPlay = visible && !document.hidden && !calm.matches && !saveData && !manuallyPaused.current;
      if (wantsPlay) {
        if (video.paused && !(video.ended && !loop)) void video.play().catch(() => {});
      } else if (!video.paused && (!visible || document.hidden || manuallyPaused.current)) {
        video.pause();
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        sync();
      },
      { threshold: 0.2 },
    );
    observer.observe(video);
    document.addEventListener("visibilitychange", sync);
    calm.addEventListener("change", sync);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      calm.removeEventListener("change", sync);
      video.pause();
    };
  }, [source, loop]);

  function toggle() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      manuallyPaused.current = false;
      if (video.ended) video.currentTime = 0;
      void video.play().catch(() => {});
    } else {
      manuallyPaused.current = true;
      video.pause();
    }
  }

  const poster = (encode: Encode) =>
    getImageProps({ src: encode.poster, width: encode.width, height: encode.height, sizes, alt: "", loading: eager ? "eager" : "lazy" }).props;
  const { srcSet: narrowSet } = narrow ? poster(narrow) : { srcSet: undefined };

  const control = (
    <button
      type="button"
      className={cn("media__control", !caption && "media__control--over")}
      onClick={toggle}
      aria-label={playing ? "Pause footage" : "Play footage"}
    >
      <svg viewBox="0 0 10 10" width={10} height={10} fill="currentColor" aria-hidden focusable="false">
        <path d={playing ? "M1 0h3v10H1zM6 0h3v10H6z" : "M1 0l8.5 5L1 10z"} />
      </svg>
      <span>{playing ? "Pause" : "Play"}</span>
    </button>
  );

  const media = (
    <div className={cn("media", className)} data-started={started ? "" : undefined}>
      <picture>
        {narrowSet ? <source media={NARROW} srcSet={narrowSet} sizes={sizes} /> : null}
        {/* eslint-disable-next-line jsx-a11y/alt-text -- the alt is among the props, and empty: the film beside it is labelled */}
        <img {...poster(film)} />
      </picture>
      <video
        ref={videoRef}
        key={source ?? "pending"}
        src={source}
        muted
        loop={loop}
        playsInline
        preload="none"
        aria-label={label}
        onPlaying={() => setStarted(true)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      {caption ? null : control}
    </div>
  );

  if (!caption) return media;
  return (
    <figure className="film">
      <div data-reveal={eager ? "" : "frame"} data-now={eager ? "" : undefined} style={eager ? delay(360) : undefined}>
        <div className="frame__clip">{media}</div>
      </div>
      <figcaption className="caption">
        <span>{caption}</span>
        {control}
      </figcaption>
    </figure>
  );
}
