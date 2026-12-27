import { Crops } from "@/components/media/Crops";

/**
 * The opening scene as still pictures, drawn by the live scene itself
 * (lib/world/scenes/hero-view.ts), so that it can take over unseen: the land,
 * and the aircraft in the dark, where it is when the entrance begins.
 */
export function StillLand() {
  return (
    <>
      <Crops
        className="hero__land"
        wide={{
          src: "/imagery/drawn/land.jpg",
          width: 2800,
          height: 1200,
          alt: "Dusk over the Deccan, drawn by computer: a lake, paddy fields and palms with the sun low and orange on the horizon.",
          sizes: "max(100vw, 200svh)",
          loading: "eager",
          fetchPriority: "high",
        }}
        narrow={{ src: "/imagery/drawn/land-narrow.jpg", width: 1260, height: 1400, sizes: "max(100vw, 90svh)" }}
      />
      <Crops
        className="hero__coming"
        wide={{ src: "/imagery/drawn/coming.png", width: 1234, height: 751, alt: "", sizes: "60svh", loading: "eager", fetchPriority: "high" }}
        narrow={{ src: "/imagery/drawn/coming-narrow.png", width: 900, height: 361, sizes: "35svh" }}
      />
    </>
  );
}

/** The aircraft in its place over the headline, for as long as no live one is flying. */
export function StillAircraft() {
  return (
    <Crops
      className="hero__aircraft"
      wide={{
        src: "/imagery/drawn/aircraft.png",
        width: 1400,
        height: 675,
        alt: "Karta’s own aircraft in flight.",
        sizes: "60svh",
        // At hand, after everything else, for whether it is needed is known late.
        loading: "eager",
        fetchPriority: "low",
      }}
      narrow={{ src: "/imagery/drawn/aircraft-narrow.png", width: 900, height: 352, sizes: "35svh" }}
    />
  );
}
