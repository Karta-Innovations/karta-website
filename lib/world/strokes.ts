import type { View } from "./aircraft";
import { program, type GL } from "./gl";
import type { V3 } from "./math";

/**
 * Lines in the air: a route, a track, a signal. Each keeps its width on the
 * screen however far away it runs, and can fade along its length or break
 * into dashes.
 */
export type Stroke = {
  points: V3[];
  /** In pixels of the page. */
  width: number;
  /** As written in the stylesheet, from 0 to 1. */
  colour: V3;
  /** One value for the whole line, or one for each point. */
  alpha: number | number[];
  /** Metres drawn, then metres left out. */
  dash?: [on: number, off: number];
  /** Metres by which the dashes are moved along. */
  slide?: number;
};

export type Strokes = { draw(view: View, ratio: number, strokes: Stroke[]): void };

const VERTEX = /* glsl */ `
in vec2 corner;
in vec4 from;
in vec4 to;
in vec4 ink;
in vec4 dash;
uniform mat4 uView;
uniform vec2 uCanvas;
uniform float uRatio;
out float vAcross, vHalf, vAlong, vAlpha;
out vec3 vInk;
out vec2 vDash;
void main() {
  vec4 a = uView * vec4(from.xyz, 1.0), b = uView * vec4(to.xyz, 1.0);
  float cutA = 0.0, cutB = 1.0;
  const float near = 0.06;
  if (a.w < near && b.w < near) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (a.w < near) cutA = (near - a.w) / (b.w - a.w);
  if (b.w < near) cutB = (near - a.w) / (b.w - a.w);
  vec4 p = mix(a, b, cutA), q = mix(a, b, cutB);
  vec2 way = (q.xy / q.w - p.xy / p.w) * uCanvas;
  way = length(way) > 1e-4 ? normalize(way) : vec2(1.0, 0.0);
  float half_ = ink.w * uRatio * 0.5;
  float t = corner.x;
  vec4 at = mix(p, q, t);
  float reach = half_ + 1.0;
  /* Each piece ends exactly where the next begins: any overlap would show as a bead on a line that can be seen through. */
  at.xy += vec2(-way.y, way.x) * corner.y * reach * 2.0 / uCanvas * at.w;
  gl_Position = at;
  float along = mix(cutA, cutB, t);
  vAcross = corner.y * reach;
  vHalf = half_;
  vAlong = mix(dash.z, dash.w, along);
  vAlpha = mix(from.w, to.w, along);
  vInk = ink.rgb;
  vDash = dash.xy;
}`;

const FRAGMENT = /* glsl */ `
in float vAcross, vHalf, vAlong, vAlpha;
in vec3 vInk;
in vec2 vDash;
out vec4 colour;
void main() {
  float cover = clamp(vHalf + 0.5 - abs(vAcross), 0.0, 1.0);
  if (vDash.y > 0.0) {
    float at = mod(vAlong, vDash.x + vDash.y);
    float soft = max(fwidth(vAlong), 1e-4);
    /* Too fine to tell apart in the distance, dashes become a paler line. */
    float dashed = clamp((vDash.x - at) / soft + 0.5, 0.0, 1.0) * clamp(at / soft + 0.5, 0.0, 1.0);
    cover *= mix(dashed, vDash.x / (vDash.x + vDash.y), smoothstep(0.25, 0.7, soft / (vDash.x + vDash.y)));
  }
  float a = cover * vAlpha;
  colour = vec4(vInk * a, a);
}`;

const NAMES = ["corner", "from", "to", "ink", "dash"] as const;
const FLOATS = 16;

export function createStrokes(gl: GL): Strokes {
  const paint = program(gl, VERTEX, FRAGMENT, NAMES);
  const array = gl.createVertexArray();
  const corners = gl.createBuffer();
  const store = gl.createBuffer();
  let room = 0;
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, store);
  for (let n = 0; n < 4; n++) {
    gl.enableVertexAttribArray(n + 1);
    gl.vertexAttribPointer(n + 1, 4, gl.FLOAT, false, FLOATS * 4, n * 16);
    gl.vertexAttribDivisor(n + 1, 1);
  }
  gl.bindVertexArray(null);

  return {
    draw(view, ratio, strokes) {
      const data: number[] = [];
      for (const { points, width, colour, alpha, dash = [0, 0], slide = 0 } of strokes) {
        const strength = (n: number) => (typeof alpha === "number" ? alpha : alpha[n]);
        let along = slide;
        for (let n = 1; n < points.length; n++) {
          const [a, b] = [points[n - 1], points[n]];
          const run = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
          data.push(...a, strength(n - 1), ...b, strength(n), ...colour, width, ...dash, along, along + run);
          along += run;
        }
      }
      const count = data.length / FLOATS;
      if (!count) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, store);
      if (count > room) {
        room = count + 64;
        gl.bufferData(gl.ARRAY_BUFFER, room * FLOATS * 4, gl.DYNAMIC_DRAW);
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(data));
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      paint.use();
      paint.set({ uView: view.matrix, uCanvas: view.canvas, uRatio: ratio });
      gl.bindVertexArray(array);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.bindVertexArray(null);
      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
    },
  };
}
