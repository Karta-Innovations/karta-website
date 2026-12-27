/**
 * The way in to everything the live scenes are made of. It comes once, with the
 * first scene a visitor gets near. Because the scenes are asked for from here,
 * each then brings only what is its own.
 */
import "./flight";
import "./stage";

export const BUILD = {
  escort: () => import("./scenes/escort"),
  hero: () => import("./scenes/hero"),
  why: () => import("./scenes/why"),
  anchor: () => import("./scenes/anchor"),
  landing: () => import("./scenes/landing"),
  swarm: () => import("./scenes/swarm"),
  holding: () => import("./scenes/holding"),
  acknowledge: () => import("./scenes/acknowledge"),
};
