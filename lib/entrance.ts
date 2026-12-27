/**
 * The entrance on the home page: it is still dark, the aircraft flies in,
 * a scan spreads over the land and lights it, and then the words rise.
 *
 * `html[data-entrance]` lasts from before the first paint (BootScript) until
 * the land is lit. While it is there the stylesheet keeps the still land dark
 * and the words back. It is "coming" until something flies, then "flying".
 * Any key, press or scroll ends it, and so does waiting too long.
 */
export const ENTRANCE = "data-entrance";
/** How long after the first paint the page waits for something to fly, and how long an entrance may last at all, in milliseconds. */
export const ENTRANCE_PATIENCE = 3000;
export const ENTRANCE_LONGEST = 8000;

export const isEntering = () => document.documentElement.hasAttribute(ENTRANCE);
export const startEntrance = () => document.documentElement.setAttribute(ENTRANCE, "flying");
export const endEntrance = () => document.documentElement.removeAttribute(ENTRANCE);
