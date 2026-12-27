import { ScrollFill } from "@/components/motion/ScrollFill";
import { SignalScene } from "@/components/sections/SignalScene";

const STEPS = [
  { title: "An unmanned aircraft flies on GPS.", body: "It knows where it is because signals from satellites tell it." },
  { title: "GPS can be jammed.", body: "Drown the signals and there is no position at all." },
  { title: "GPS can be spoofed.", body: "Forge them and the aircraft believes it is somewhere else." },
  { title: "The aircraft still has to fly its mission." },
];

/** Why Karta exists: what happens to an aircraft that flies on GPS, then what Karta builds. */
export function Statement() {
  return (
    <section id="why" className="statement marks" data-tone="slate" aria-label="Why Karta, and what it builds">
      <SignalScene
        steps={STEPS}
        alt="Illustration of an aircraft flying a route. At first the position its GPS reports sits on the aircraft. Then the signals disappear and there is no position. Then false signals put the reported position on a path of its own, away from the aircraft, which keeps to its route."
      >
        <p className="scene__note">An illustration, not flight data</p>
      </SignalScene>
      <div className="wrap statement__answer">
        <ScrollFill
          className="t-hero"
          text="So we build the intelligence that lets it navigate, perceive and decide for itself."
        />
      </div>
    </section>
  );
}
