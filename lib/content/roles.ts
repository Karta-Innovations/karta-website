export interface Role {
  slug: string;
  title: string;
  team: string;
  location: string;
  seniority: string;
  postedAt: string;
  status: "open" | "closed";
  /** One sentence, for search results. */
  description: string;
  summary: string;
  doYou: string[];
  responsibilities: string[];
  niceToHave: string[];
  contact: string;
}

export const ROLES: Role[] = [
  {
    slug: "edge-perception-engineer",
    title: "Edge perception engineer",
    team: "Edge stack",
    location: "Hyderabad, on-site",
    seniority: "Mid to senior",
    postedAt: "2026-05-10",
    status: "open",
    description:
      "Own perception on Karta’s unmanned platforms: visual-inertial, thermal and radar fusion that flies. On-site in Hyderabad, mid to senior.",
    summary:
      "Own the perception subsystem on unmanned platforms. Visual-inertial, thermal and mmWave radar fusion under tight power and latency budgets. You will ship code that flies in validated operating envelopes.",
    doYou: [
      "Have shipped a perception system to a production embedded target",
      "Know your way around accelerometer and gyro datasheets",
      "Care about calibrated uncertainty as much as benchmark scores",
      "Want to see what you write operate in contested conditions",
    ],
    responsibilities: [
      "Own the perception pipeline across multiple validated platform integrations",
      "Define and enforce on-platform uncertainty calibration and confidence bounds",
      "Drive sensor selection and integration on new unmanned systems",
      "Field-deploy and field-debug across the operational envelope",
    ],
    niceToHave: [
      "Exposure to ROS and DDS",
      "Field experience in monsoon or high-altitude regimes",
      "Familiarity with state-estimation literature beyond textbook EKF",
    ],
    contact: "info@kartainnovations.com",
  },
  {
    slug: "command-systems-engineer",
    title: "Command systems engineer",
    team: "TENERE",
    location: "Hyderabad, hybrid",
    seniority: "Senior",
    postedAt: "2026-05-12",
    status: "open",
    description:
      "Build TENERE’s mission composer: constraint solving, mission graphs and after-action audit for operators. Hybrid in Hyderabad, senior.",
    summary:
      "Build the mission composer that lets operators command fleets within validated bounds. Constraint solving, mission graphs, after-action audit at telemetry-frame rate. You will design the interface operators use in the worst hours of their day.",
    doYou: [
      "Have built a system humans rely on in high-stakes situations",
      "Treat an operator’s attention as a hard constraint",
      "Believe a planner should be auditable as well as fast",
      "Have read enough field reports to know what failure mode you are designing against",
    ],
    responsibilities: [
      "Architect TENERE’s mission graph and constraint solver",
      "Define the after-action audit surface from telemetry to PDF and inspection tools",
      "Partner with the navigation and autonomy teams on integration contracts",
      "Ride along on field deployments to ground designs in operating reality",
    ],
    niceToHave: [
      "Background in optimisation, planning, or formal methods",
      "Experience with mission-critical UI and control systems",
      "Working knowledge of defence procurement and system integration",
    ],
    contact: "info@kartainnovations.com",
  },
];

export function getRole(slug: string): Role | undefined {
  return ROLES.find((r) => r.slug === slug);
}
