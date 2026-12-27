"use client";

import { useEffect, useRef } from "react";

/**
 * Footage that takes over from the still under it while the tile around it is
 * pointed at or has the keyboard's focus, and holds its last frame. It begins
 * with that still, so nothing jumps, and is fetched only when first wanted.
 */
export function TileFilm({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const film = ref.current;
    const tile = film?.closest<HTMLElement>(".tile");
    if (!film || !tile) return;
    const welcome = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const thrifty = () => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
    let rewind = 0;

    const play = () => {
      if (!welcome.matches || thrifty()) return;
      clearTimeout(rewind);
      if (!film.src) film.src = src;
      if (!film.ended) void film.play().catch(() => {});
    };
    const stop = () => {
      film.pause();
      delete film.dataset.on;
      // Behind the still again, once that has faded in.
      clearTimeout(rewind);
      rewind = window.setTimeout(() => (film.currentTime = 0), 700);
    };
    const listen = new AbortController();
    const { signal } = listen;
    film.addEventListener("playing", () => (film.dataset.on = ""), { signal });
    tile.addEventListener("pointerenter", (event) => event.pointerType !== "touch" && play(), { signal });
    tile.addEventListener("pointerleave", stop, { signal });
    tile.addEventListener("focusin", (event) => (event.target as Element).matches(":focus-visible") && play(), { signal });
    tile.addEventListener("focusout", stop, { signal });
    return () => {
      listen.abort();
      clearTimeout(rewind);
      film.pause();
    };
  }, [src]);

  return <video ref={ref} className="tile__film" muted playsInline preload="none" aria-hidden tabIndex={-1} />;
}
