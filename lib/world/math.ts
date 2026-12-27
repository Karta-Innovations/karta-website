/** The little vector and matrix arithmetic the live scenes need. Matrices are column by column, as WebGL takes them. */

export type V3 = [x: number, y: number, z: number];
export type M4 = Float32Array;

export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;

export const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Moves toward a target at the same pace whatever the frame rate: `rate` is how many times a second it closes the gap by 63 %. */
export const follow = (from: number, to: number, rate: number, dt: number) => mix(to, from, Math.exp(-rate * dt));
/** An angle brought into the half turn either side of zero. */
export const wrap = (angle: number) => angle - TAU * Math.round(angle / TAU);

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const normalize = (a: V3): V3 => scale(a, 1 / (length(a) || 1));

export const identity = (): M4 => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

/** Applies the last matrix first, as in writing. */
export function multiply(...all: M4[]): M4 {
  return all.reduce((a, b) => {
    const out = new Float32Array(16);
    for (let column = 0; column < 4; column++)
      for (let row = 0; row < 4; row++)
        out[column * 4 + row] =
          a[row] * b[column * 4] + a[4 + row] * b[column * 4 + 1] + a[8 + row] * b[column * 4 + 2] + a[12 + row] * b[column * 4 + 3];
    return out;
  });
}

export const translation = ([x, y, z]: V3): M4 => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
export const scaling = (k: number): M4 => new Float32Array([k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1]);
export const rotationX = (a: number): M4 => rotation([1, 0, 0], a);
export const rotationY = (a: number): M4 => rotation([0, 1, 0], a);
export const rotationZ = (a: number): M4 => rotation([0, 0, 1], a);

export function rotation(axis: V3, angle: number): M4 {
  const [x, y, z] = normalize(axis);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  return new Float32Array([
    t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0,
    t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0,
    t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0,
    0, 0, 0, 1,
  ]);
}

export function perspective(fovY: number, aspect: number, near: number, far: number): M4 {
  const f = 1 / Math.tan(fovY / 2);
  const d = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (near + far) * d, -1, 0, 0, 2 * near * far * d, 0]);
}

export function orthographic(halfWidth: number, halfHeight: number, near: number, far: number): M4 {
  const d = 1 / (near - far);
  return new Float32Array([1 / halfWidth, 0, 0, 0, 0, 1 / halfHeight, 0, 0, 0, 0, 2 * d, 0, 0, 0, (near + far) * d, 1]);
}

/** The view from a point toward another. */
export function lookAt(eye: V3, target: V3, up: V3 = [0, 1, 0]): M4 {
  const z = normalize(sub(eye, target));
  const x = normalize(cross(up, z));
  const y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}

export function transform(m: M4, [x, y, z]: V3, w = 1): V3 {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12] * w,
    m[1] * x + m[5] * y + m[9] * z + m[13] * w,
    m[2] * x + m[6] * y + m[10] * z + m[14] * w,
  ];
}

/** Where a point falls on the screen, from -1 to 1 across and up; `depth` is negative behind the viewer. */
export function project(m: M4, [x, y, z]: V3) {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  const [px, py] = transform(m, [x, y, z]);
  return { x: px / w, y: py / w, depth: w };
}

/** The same numbers every time from the same seed, so a scene can be drawn again exactly. */
export function randomFrom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
