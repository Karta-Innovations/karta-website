/**
 * TENERE, as set out in the November 2026 company introduction. The roadmap is
 * not published on the site, so only what works today is listed here.
 */

export const TENERE = {
  name: "TENERE",
  kind: "Swarm-native ground control station",
  status: "In production",
  headline: ["Ground control,", "built for swarms."],
  lede: "Operators set goals and limits. TENERE plans, deconflicts vehicles and adapts within them, on any MAVLink-enabled vehicle.",
  features: [
    {
      title: "Mission graphs with explicit bounds",
      body: "Waypoints, heights and the geofence volume are drawn in three dimensions before anything flies.",
    },
    {
      title: "Multi-vehicle deconfliction",
      body: "Conflicts between vehicles are resolved while the plan is being composed.",
    },
    {
      title: "After-action telemetry and decision audit",
      body: "A time-stamped record of what each vehicle did and when, kept for review.",
    },
    {
      title: "A planning surface operators can edit",
      body: "Every leg shows its height and distance, and stays readable and editable by the operator.",
    },
  ],
  modules: ["Swarm engine", "Indian grid system", "3D map generation", "Terminal guidance", "Object detection and tracking"],
} as const;

/** One screen recording, encoded twice by scripts/encode-media.sh. */
export const TENERE_FILM = {
  film: { src: "/media/tenere-mission.mp4", poster: "/media/tenere-mission-poster.jpg", width: 1600, height: 876 },
  narrow: { src: "/media/tenere-mission-narrow.mp4", poster: "/media/tenere-mission-narrow-poster.jpg", width: 720, height: 960 },
  label:
    "Screen recording of TENERE. A survey mission is planned and flown inside a three-dimensional geofence volume drawn over satellite imagery.",
  caption: "Screen recording: a survey mission flown in simulation, inside its geofence volume",
};

/** Details cut from the same recording. */
export const TENERE_DETAILS = [
  {
    src: "/imagery/tenere/plan.jpg",
    width: 395,
    height: 744,
    alt: "TENERE’s plan panel: take-off, eight waypoints and the return, each with its height and distance, a mission summary and the geofence.",
    title: "The plan",
    caption: "Every waypoint with its height and distance, the length of the whole mission, and the geofence that bounds it.",
  },
  {
    src: "/imagery/tenere/volume.jpg",
    width: 1070,
    height: 566,
    alt: "TENERE’s map in three dimensions: the route, its waypoints and the geofence volume over satellite imagery.",
    title: "The volume",
    caption: "The route and the geofence around it, drawn in three dimensions over the ground.",
  },
  {
    src: "/imagery/tenere/instruments.jpg",
    width: 710,
    height: 330,
    alt: "TENERE’s flight instruments: heading, pitch and roll around a compass, with speed, height and grid positions.",
    title: "The instruments",
    caption: "Heading, pitch and roll, speed and height, with grid positions along the foot.",
  },
] as const;
