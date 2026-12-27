import type { View } from "./aircraft";
import { add, cross, lookAt, multiply, normalize, perspective, scale, sub, type M4, type V3 } from "./math";

export type Camera = { eye: V3; target: V3; /** Height of the view, in radians. */ fov: number; /** Leans the horizon. */ roll?: number; /** Slides the picture left and down across the lens, in half heights, as `object-position` slides a photograph. */ shift?: [number, number] };
/** `matrix` is for what is close, `distant` for the land: one range of depths cannot hold both a propeller and a horizon. */
export type Framed = View & { distant: M4; right: V3; up: V3; ahead: V3 };

export function frame({ eye, target, fov, roll = 0, shift = [0, 0] }: Camera, canvas: [number, number]): Framed {
  const aspect = canvas[0] / canvas[1];
  const ahead = normalize(sub(target, eye));
  const level = normalize(cross(ahead, [0, 1, 0]));
  const upright = cross(level, ahead);
  const [c, s] = [Math.cos(roll), Math.sin(roll)];
  const right: V3 = [level[0] * c + upright[0] * s, level[1] * c + upright[1] * s, level[2] * c + upright[2] * s];
  const up = cross(right, ahead);
  const tall = Math.tan(fov / 2);
  const facing = lookAt(eye, target, up);
  const lens = (near: number, far: number) => {
    const m = perspective(fov, aspect, near, far);
    m[8] = shift[0] / aspect;
    m[9] = shift[1];
    return m;
  };
  const [x, y] = shift;
  return {
    matrix: multiply(lens(0.05, 2000), facing),
    distant: multiply(lens(3, 60000), facing),
    eye,
    canvas,
    right: scale(right, tall * aspect),
    up: scale(up, tall),
    ahead: add(ahead, add(scale(right, x * tall), scale(up, y * tall))),
  };
}
