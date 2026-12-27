/**
 * The integration stack and the company, as set out in the November 2026
 * company introduction and the SkyAnchor technical overview. The roadmap is
 * not published on the site, so only what flies today is listed here.
 */

export interface StackLayer {
  name: string;
  product?: string;
  detail?: string;
  state: "now" | "yours";
}

export const STACK_KARTA: StackLayer[] = [
  { name: "Operators and command", product: "TENERE", state: "now" },
  { name: "Mission autonomy", state: "now" },
  { name: "Perception and navigation", product: "SkyAnchor", state: "now" },
];

export const STACK_YOURS: StackLayer[] = [
  { name: "Your autopilot", detail: "PX4, ArduPilot or another", state: "yours" },
  { name: "Your platform", detail: "Airframe, propulsion and sensors", state: "yours" },
];

export const STACK_NOTES = [
  { title: "What stays yours", body: "Your airframe and your autopilot: PX4, ArduPilot or another." },
  { title: "What Karta adds", body: "Navigation, mission autonomy and command, above your autopilot." },
  { title: "How they meet", body: "Over MAVLink, with mounting customised or modular to suit your aircraft." },
];

export const COMPANY = {
  statement: "A robotics company out of India, solving India’s autonomy bottleneck.",
  pillars: [
    {
      label: "Vision",
      body: "India’s autonomy stack: the intelligence layer that lets unmanned systems perceive, understand, navigate and decide for themselves.",
    },
    {
      label: "Why now",
      body: "As hardware commoditises, the advantage moves to the software, the data and the autonomy stack.",
    },
    {
      label: "Team",
      body: "Experts and PhDs with experience at major drone and autonomy companies in the US and Europe.",
    },
  ],
} as const;
