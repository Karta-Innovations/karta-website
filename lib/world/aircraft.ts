import { AIR, lightUniforms, sunward, type Light } from "./air";
import type { Skin } from "./airframe";
import { buildCerana, ELEVON, LAMPS, LIFTERS, PUSHER, REACH, SPAN, type Part } from "./cerana";
import { pose, type Flight } from "./flight";
import { compiled, mesh, nextFrame, program, shadowMap, type GL, type Mesh } from "./gl";
import { clamp, identity, lookAt, multiply, orthographic, rotationY, rotationZ, scaling, sub, translation, type M4, type V3 } from "./math";

const ATTRIBUTES = ["position", "normal", "paint"] as const;

/** The moving surfaces, for the shaders: from, to, where the hinge line is, and how it slopes. */
const ELEVON_AT = `const vec4 ELEVON = vec4(${[ELEVON.from, ELEVON.to, ELEVON.at, ELEVON.slope].map((x) => x.toFixed(4)).join(", ")});`;
/** The wings bend upward with the square of the way out. The body does not. */
const BENT = `float bent(float x) { float out_ = max(abs(x) / ${(SPAN / 2).toFixed(4)} - 0.12, 0.0); return uFlex * 1.15 * out_ * out_; }`;

const VERTEX = /* glsl */ `
in vec3 position;
in vec3 normal;
in vec4 paint;
uniform mat4 uModel, uPart, uView, uSunView;
uniform float uFlex;
/* How far the surface behind each wing is moved. */
uniform vec2 uMoved;
${ELEVON_AT}
${BENT}
out vec3 vAt, vNormal, vShade, vOwn;
out vec4 vPaint;

void main() {
  vec4 p = uPart * vec4(position, 1.0);
  vec3 n = mat3(uPart) * normal;
  float reach = abs(p.x);
  if (paint.x == 0.0 && reach > ELEVON.x + 0.001 && reach < ELEVON.y - 0.001) {
    float hinge = ELEVON.z + ELEVON.w * reach;
    float behind = max(p.z - hinge, 0.0);
    float turn = p.x < 0.0 ? uMoved.x : uMoved.y;
    p.y += behind * sin(turn);
    p.z -= behind * (1.0 - cos(turn));
    if (behind > 0.0) { float c = cos(turn), s = sin(turn); n = vec3(n.x, n.y * c + n.z * s, n.z * c - n.y * s); }
  }
  vOwn = p.xyz;
  p.y += bent(p.x);
  float lean = (bent(p.x + 0.001) - bent(p.x - 0.001)) / 0.002;
  n = normalize(vec3(n.x - lean * n.y, n.y + lean * n.x, n.z));
  vec4 world = uModel * p;
  vAt = world.xyz;
  vNormal = mat3(uModel) * n;
  vPaint = paint;
  vec4 s = uSunView * vec4(world.xyz + normalize(vNormal) * 0.004 * length(uModel[0].xyz), 1.0);
  vShade = s.xyz * 0.5 + 0.5;
  gl_Position = uView * world;
}`;

const FRAGMENT = /* glsl */ `
${AIR}
in vec3 vAt, vNormal, vShade, vOwn;
in vec4 vPaint;
uniform vec3 uEye, uTint, uFill;
uniform sampler2DShadow uShadow;
uniform float uShadowSize, uFade, uBlur, uSpin;
out vec4 colour;
${ELEVON_AT}

float edge(float x) { return clamp(0.5 - x / max(fwidth(x), 1e-6), 0.0, 1.0); }
float box(vec2 p, vec2 middle, vec2 half_, float round_) {
  vec2 q = abs(p - middle) - half_ + round_;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - round_;
}
float line(float d, float width) { return edge(abs(d) - width); }

float shade() {
  if (any(greaterThan(abs(vShade - 0.5), vec3(0.499)))) return 1.0;
  float sum = 0.0;
  for (int x = -1; x <= 1; x++)
    for (int y = -1; y <= 1; y++)
      sum += texture(uShadow, vec3(vShade.xy + vec2(x, y) * 1.3 / uShadowSize, vShade.z - 0.0012));
  return sum / 9.0;
}

/* Carbon cloth: a twill of dark threads, each catching the light on its own slant. */
float weave(vec2 p) {
  p *= 260.0;
  float fine = max(fwidth(p.x), fwidth(p.y));
  vec2 cell = floor(p);
  float over = step(1.0, mod(cell.x + cell.y, 2.0) + 0.001);
  float twill = 0.5 + 0.5 * sin((p.x + p.y) * 3.14159);
  return mix(mix(0.35, 1.0, over * 0.6 + twill * 0.4), 0.72, smoothstep(0.25, 0.8, fine));
}

void main() {
  vec3 view = normalize(uEye - vAt);
  vec3 n = normalize(vNormal);
  if (dot(n, view) < 0.0) n = -n;
  float kind = floor(vPaint.x + 0.5);
  float u = vPaint.y, v = vPaint.z, side = vPaint.w;

  if (kind == 5.0 && side > 0.5) {
    float blade = pow(0.5 + 0.5 * cos(12.566371 * (u - uSpin)), 3.0);
    float reach = smoothstep(0.06, 0.3, v) * (1.0 - smoothstep(0.985, 1.005, v));
    float tip = smoothstep(0.93, 0.975, v) * reach;
    float glint = pow(max(dot(reflect(-view, n), uSun), 0.0), 10.0);
    vec3 tone = skylight(n) * 0.16 + uSunColour * (0.012 + glint * 0.24);
    float cover = reach * (0.05 + 0.15 * blade) + tip * 0.03;
    float alpha = clamp(cover * uBlur * uFade, 0.0, 1.0);
    colour = vec4(develop(tone, gl_FragCoord.xy) * alpha, alpha);
    return;
  }

  vec3 base = vec3(0.79, 0.79, 0.8);
  float rough = 0.46, shine = 0.04, dark = 0.0, glow = 0.0, coat = 0.0;
  vec3 accent = vec3(1.0, 0.076, 0.01);

  if (kind == 0.0) {
    float x = vOwn.x, z = vOwn.z, reach = abs(x);
    /* The nose is dark, cut on a slant, and a dark hatch runs back from it along the top. */
    float cut = z + 0.36 - 5.4 * min(x * x, 0.012);
    float nose = reach < 0.13 ? (side > 0.0 ? edge(cut + 0.06 * smoothstep(0.02, 0.09, reach)) : edge(cut + 0.05)) : 0.0;
    float hatch = side > 0.0 ? edge(box(vec2(x, z), vec2(0.0, -0.215), vec2(0.049 - 0.03 * smoothstep(-0.2, 0.0, z), 0.165), 0.03)) : 0.0;
    dark = max(nose, hatch);
    /* The lines between panels. */
    float seams = 0.0;
    seams = max(seams, line(box(vec2(x, z), vec2(0.0, 0.13), vec2(0.038, 0.13), 0.02), 0.0009) * step(0.0, side));
    seams = max(seams, line(reach - 0.4, 0.0008) * (1.0 - edge(reach - 0.3)));
    float hinge = ELEVON.z + ELEVON.w * reach;
    float on = edge(ELEVON.x - reach) * edge(reach - ELEVON.y);
    seams = max(seams, line(z - hinge, 0.0014) * on);
    seams = max(seams, max(line(reach - ELEVON.x, 0.0016), line(reach - ELEVON.y, 0.0016)) * edge(hinge - z));
    seams = max(seams, 0.6 * line(reach - 1.0, 0.001));
    base = mix(base, vec3(0.1), 0.72 * seams * (1.0 - dark));
    base = mix(base, vec3(0.045, 0.049, 0.057), dark);
    rough = mix(rough, 0.36, dark);
    coat = 0.35 * (1.0 - dark) + 0.5 * dark;
  } else if (kind == 1.0) {
    base = vec3(0.044, 0.049, 0.054) * (0.5 + 1.1 * weave(vec2(v * 0.19, u * 0.24)));
    rough = 0.24; coat = 0.9;
  } else if (kind == 2.0) { base = vec3(0.05, 0.053, 0.06); rough = 0.38; coat = 0.2; }
  else if (kind == 3.0) { base = vec3(0.055); rough = 0.3; shine = 0.34; }
  else if (kind == 5.0) { base = vec3(0.02); rough = 0.34; coat = 0.3; }
  else if (kind == 4.0) { base = accent * 0.72; rough = 0.34; shine = 0.1; glow = 0.05; }
  base *= uTint;

  float facing = max(dot(n, view), 0.0);
  float lit = max(dot(n, uSun), 0.0);
  float shadow = lit > 0.0 ? shade() : 0.0;

  vec3 half_ = normalize(view + uSun);
  float a = rough * rough, nh = max(dot(n, half_), 0.0), k = a * 0.5;
  float d = a * a / (3.14159 * pow(nh * nh * (a * a - 1.0) + 1.0, 2.0));
  float g = 1.0 / mix(4.0 * max(lit, 0.05) * max(facing, 0.05), 1.0, k);
  float edgeOn = shine + (1.0 - shine) * pow(1.0 - max(dot(half_, view), 0.0), 5.0);
  float wrapLight = max(dot(n, uSun) * 0.8 + 0.2, 0.0) - lit * 0.8;
  vec3 light = uSunColour * shadow * (base * lit * 0.9 + min(d * g * edgeOn * lit, 6.0));
  light += uSunColour * base * wrapLight * 0.16;

  /* The sky from all round, and mirrored at the edges. */
  float rim = shine + (max(1.0 - rough, shine) - shine) * pow(1.0 - facing, 5.0);
  float under = mix(0.62, 1.0, smoothstep(-0.7, 0.3, n.y));
  light += base * skylight(n) * 1.32 * under;
  float toward = max(dot(n, normalize(vec3(uSun.x, 0.34, uSun.z))) * 0.62 + 0.38, 0.0);
  light += base * uNear * toward * toward * toward * 0.3 * under;
  light += base * uFill * (0.35 + 0.65 * max(dot(n, normalize(view + vec3(0.0, 0.7, 0.0))), 0.0)) * mix(0.55, 1.0, under);
  vec3 back = reflect(-view, n);
  float open_ = mix(0.4, 1.0, smoothstep(-0.3, 0.2, back.y));
  light += clearSky(back, rough) * rim * open_;
  /* A clear lacquer over the paint: a second, sharper reflection. */
  float gloss = coat * (0.04 + 0.96 * pow(1.0 - facing, 5.0));
  light = light * (1.0 - gloss) + clearSky(back, 0.12) * gloss * open_;
  light += coat * uSunColour * shadow * min(pow(nh, 420.0) * 1.6, 3.0);
  light += uTint * accent * glow;

  colour = vec4(develop(light, gl_FragCoord.xy) * uFade, uFade);
}`;

const SHADOW_FRAGMENT = "void main() {}";

const LAMP_VERTEX = /* glsl */ `
in vec2 corner;
uniform mat4 uModel, uView;
uniform vec3 uLamp;
uniform float uFlex, uSize;
uniform vec2 uCanvas;
${BENT}
out vec2 vCorner;
void main() {
  vec3 p = uLamp;
  p.y += bent(p.x);
  gl_Position = uView * uModel * vec4(p, 1.0);
  vCorner = corner;
  gl_Position.xy += corner * uSize * 2.0 / uCanvas * gl_Position.w;
}`;

const LAMP_FRAGMENT = /* glsl */ `
in vec2 vCorner;
uniform vec3 uColour;
uniform float uPower;
out vec4 colour;
void main() {
  float r = length(vCorner);
  float core = smoothstep(0.2, 0.06, r), halo = pow(max(1.0 - r, 0.0), 3.0) * 0.34;
  vec3 c = (mix(uColour, vec3(1.0), core * 0.75) * core + uColour * halo) * uPower;
  colour = vec4(c, max(max(c.r, c.g), c.b) * 0.7);
}`;

export type View = {
  /** From the world to the screen. */
  matrix: M4;
  eye: V3;
  /** The size of the canvas in its own pixels. */
  canvas: [number, number];
};

export type Pose = {
  flight: Flight;
  size?: number;
  fade?: number;
  tint?: V3;
  lamps?: number;
  /** How large the lights look, for an aircraft seen from far off at night. */
  glow?: number;
};

export type Aircraft = { draw(view: View, light: Light, pose: Pose, seconds: number): void };

/** Its shape is worked out once, however many canvases it is drawn on. */
const shapes = new Map<number, ReturnType<typeof buildCerana>>();
function shaped(detail: number) {
  const known = shapes.get(detail) ?? buildCerana(detail);
  shapes.set(detail, known);
  return known;
}

export async function createAircraft(gl: GL, shadowSize = 1024): Promise<Aircraft> {
  const paint = program(gl, VERTEX, FRAGMENT, ATTRIBUTES);
  const depth = program(gl, VERTEX, SHADOW_FRAGMENT, ATTRIBUTES);
  const lamp = program(gl, LAMP_VERTEX, LAMP_FRAGMENT, ["corner"]);
  const quad = mesh(gl, ["corner"], { corner: { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 } }, undefined, gl.TRIANGLE_STRIP);
  const map = shadowMap(gl, shadowSize);
  const upload = ({ position, normal, paint: colours, indices }: Skin) =>
    mesh(gl, ATTRIBUTES, { position: { data: position, size: 3 }, normal: { data: normal, size: 3 }, paint: { data: colours, size: 4 } }, indices);
  const skins = shaped(shadowSize > 1024 ? 1 : 0.7);
  const parts = Object.fromEntries(Object.entries(skins).map(([name, skin]) => [name, upload(skin)])) as Record<Part, Mesh>;
  await nextFrame();
  await compiled(gl, paint, depth, lamp);

  /** Every solid piece, where it sits just now. */
  function solids(f: Flight): [Mesh, M4][] {
    const list: [Mesh, M4][] = [[parts.body, identity()]];
    // Stopped, the one behind lies a little off level, and the others along their booms, out of the wind.
    if (f.noseSpeed < 14) list.push([parts.pushBlades, multiply(translation(PUSHER), rotationZ(-f.noseAngle - 0.35))]);
    if (f.liftSpeed < 14)
      for (const { at, turn } of LIFTERS) list.push([parts.liftBlades, multiply(translation(at), rotationY(turn * f.liftAngle))]);
    return list;
  }

  return {
    draw(view, light, { flight, size = 1, fade = 1, tint = [1, 1, 1], lamps = 1, glow = 1 }, seconds) {
      const model = multiply(pose(flight), scaling(size));
      const sun = sunward(light);
      const middle = flight.position;
      const reach = REACH * size;
      const eye: V3 = [middle[0] + sun[0] * reach * 2, middle[1] + sun[1] * reach * 2, middle[2] + sun[2] * reach * 2];
      const sunView = multiply(orthographic(reach, reach, 0.01, reach * 4), lookAt(eye, middle));
      const pieces = solids(flight);
      // Both together the surfaces pitch it, and apart they roll it.
      const uMoved = [flight.elevator * 0.22 - flight.aileron * 0.3, flight.elevator * 0.22 + flight.aileron * 0.3];

      gl.disable(gl.CULL_FACE);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      depth.use();
      depth.set({ uModel: model, uView: sunView, uSunView: sunView, uFlex: flight.flex, uMoved });
      // Pushed back a little, more so where the light only grazes, or a surface would shade itself in stripes.
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(3, 6);
      map.draw(() => {
        for (const [piece, at] of pieces) {
          depth.set({ uPart: at });
          piece.draw();
        }
      });
      gl.disable(gl.POLYGON_OFFSET_FILL);

      gl.viewport(0, 0, ...view.canvas);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      paint.use();
      paint.set({
        ...lightUniforms(light),
        uModel: model,
        uView: view.matrix,
        uSunView: sunView,
        uEye: view.eye,
        uFlex: flight.flex,
        uMoved,
        uShadowSize: map.size,
        uFade: fade,
        uTint: tint,
        uFill: light.fill,
        uBlur: 0,
        uSpin: 0,
      });
      paint.texture("uShadow", 0, map.texture);
      for (const [piece, at] of pieces) {
        paint.set({ uPart: at });
        piece.draw();
      }

      // Then what can be seen through: turning propellers, and the lights.
      gl.depthMask(false);
      const blur = (speed: number) => clamp((speed - 6) / 16);
      if (flight.noseSpeed > 6) {
        paint.set({ uPart: translation(PUSHER), uBlur: blur(flight.noseSpeed), uSpin: (flight.noseAngle * 0.031) % 1 });
        parts.pushDisc.draw();
      }
      if (flight.liftSpeed > 6)
        LIFTERS.forEach(({ at, turn }, n) => {
          paint.set({ uPart: translation(at), uBlur: blur(flight.liftSpeed), uSpin: (turn * flight.liftAngle * 0.027 + n * 0.21) % 1 });
          parts.liftDisc.draw();
        });
      if (lamps > 0) {
        lamp.use();
        lamp.set({ uModel: model, uView: view.matrix, uFlex: flight.flex, uCanvas: view.canvas });
        const nearness = view.canvas[1] / Math.max(1, distance(view.eye, middle) / size);
        for (const { at, colour, blink } of LAMPS) {
          const beat = blink ? Math.exp(-((seconds % 1.4) * 9)) : 1;
          lamp.set({ uLamp: at, uColour: colour, uPower: lamps * fade * beat, uSize: clamp(nearness * (blink ? 0.085 : 0.05) * glow, 3, 64) });
          quad.draw();
        }
      }
      gl.depthMask(true);
    },
  };
}

const distance = (a: V3, b: V3) => Math.hypot(...sub(a, b));
