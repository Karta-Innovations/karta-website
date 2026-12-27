/**
 * SkyAnchor product facts. Specifications are the ones printed in the
 * November 2026 SkyAnchor film and technical overview; change them here only
 * when the source documents change.
 *
 * How SkyAnchor navigates is proprietary. Nothing here explains the method,
 * and the specification leaves out the rows that would.
 */

export const SKYANCHOR = {
  name: "SkyAnchor",
  partNumber: "KA-SEN-2604-A",
  kind: "Visual navigation module",
  status: "In production",
  lede: "End-to-end operation without GPS: take-off, flight and landing inside jammed and spoofed airspace. One sealed module, sensor and compute, customised or modular to suit your aircraft.",
} as const;

export const SKYANCHOR_PICTURE = {
  src: "/imagery/skyanchor-module.png",
  alt: "The SkyAnchor module: a sealed black enclosure with a downward camera at one corner and four mounting lugs.",
  width: 1685,
  height: 1500,
  // One size for every place it stands, so the next page already has it.
  sizes: "(max-width: 900px) 92vw, 52vw",
};

export const SKYANCHOR_FIGURES = [
  { value: "100 × 114 × 51", unit: "mm", label: "Size" },
  { value: "280", unit: "g", label: "Mass" },
  { value: "12", unit: "V", label: "Power input" },
  { value: "5 to 10", unit: "Hz", label: "Update rate" },
] as const;

/** What it means on the aircraft. How SkyAnchor navigates is proprietary and is not described on the site. */
export const SKYANCHOR_PROPERTIES = [
  {
    title: "No radio signal to jam or spoof.",
    body: "It transmits nothing and listens for nothing.",
  },
  {
    title: "Everything it needs is on board.",
    body: "No link to the ground station is needed to hold a position.",
  },
  {
    title: "Accuracy that holds for the whole flight.",
    body: "5.6 m median over 32 minutes without GPS input, against the aircraft’s own GPS.",
  },
] as const;

/** How it goes on an aircraft, in the words of the specification below. */
export const SKYANCHOR_FIT = {
  title: ["Fits your aircraft.", "Speaks MAVLink."],
  body: "Position, heading and uncertainty go to your autopilot over MAVLink: PX4 and ArduPilot, others on request. Mounting is customised or modular, for quadrotors, VTOL and fixed-wing aircraft.",
  picture: {
    src: "/imagery/field/site-shelter-aircraft.jpg",
    alt: "Karta’s fixed-wing test aircraft, with four lift rotors, on a folding stand beside the shelter and laptop at the test site.",
    width: 1140,
    height: 692,
    caption: "Pictured: Karta’s test aircraft at the field site.",
  },
} as const;

/** Positions on the module picture, in percent from its top left corner. */
export const SKYANCHOR_CALLOUTS = [
  { label: "Downward camera", x: 78, y: 68 },
  { label: "Sealed enclosure", x: 21, y: 48 },
  { label: "Mounting points", x: 24.5, y: 3.7 },
  { label: "Compute inside", x: 50, y: 33 },
] as const;

export interface SpecGroup {
  title: string;
  rows: { k: string; v: string }[];
}

export const SKYANCHOR_SPECS: SpecGroup[] = [
  {
    title: "Navigation",
    rows: [
      { k: "Method", v: "Visual navigation" },
      { k: "Output", v: "Position, heading and uncertainty" },
      { k: "Update rate", v: "5 to 10 Hz" },
      { k: "Accuracy", v: "5.6 m median, 25 m P98" },
    ],
  },
  {
    title: "Integration",
    rows: [
      { k: "Autopilots", v: "PX4 and ArduPilot; others on request" },
      { k: "Link", v: "MAVLink" },
      { k: "Airframes", v: "Quadrotors, VTOL and fixed-wing" },
      { k: "Mounting", v: "Customised or modular, to suit the aircraft" },
    ],
  },
  {
    title: "Hardware",
    rows: [
      { k: "Part number", v: SKYANCHOR.partNumber },
      { k: "Enclosure", v: "Sealed, on-vehicle" },
      { k: "Compute", v: "Embedded ARM processor, GPU-accelerated" },
      { k: "Camera", v: "Downward; multi-camera support" },
      { k: "Mass", v: "280 grams" },
      { k: "Size", v: "100 × 114 × 51 mm" },
      { k: "Power input", v: "12 V" },
    ],
  },
  {
    title: "Environment",
    rows: [
      { k: "Altitude", v: "Flown to about 2,500 m above take-off" },
      { k: "Lighting", v: "Day and low light; full dark in testing" },
      { k: "Temperature", v: "−20 to 40 °C" },
    ],
  },
];
