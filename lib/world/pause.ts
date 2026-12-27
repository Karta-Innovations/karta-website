/** One switch that holds every live scene still. It lasts for the visit, and `data-paused` tells the stylesheet. */

let paused = false;
const listeners = new Set<() => void>();

export const isPaused = () => paused;

export function setPaused(value: boolean) {
  paused = value;
  document.documentElement.toggleAttribute("data-paused", value);
  listeners.forEach((listener) => listener());
}

export function onPause(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
