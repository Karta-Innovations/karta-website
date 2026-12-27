import { AIR, lightUniforms, type Light } from "./air";
import type { Framed } from "./camera";
import { caughtUp, compiled, mesh, mirror, nextFrame, picture, program, screen, type GL } from "./gl";
import { drawGround, HIGHEST, LAND_SIZE, VILLAGES, WATER_LEVEL } from "./ground";
import { multiply, randomFrom, type V3 } from "./math";

export { LAND_SIZE } from "./ground";

const SIZE = LAND_SIZE.toFixed(1);

/** Cloudy noise and the time, for whichever parts of a shader ask for them. */
const GRAIN = /* glsl */ `
#ifndef GRAIN
#define GRAIN
uniform sampler2D uGrain;
uniform float uTime;
#endif
`;

/** What the air adds between the eye and a place: a low mist over the ground, and beyond it the colour of the sky. */
const HAZE = /* glsl */ `${GRAIN}
uniform float uMist;
uniform vec4 uPage;
/* How thick the air is on the way to a place, and the low mist apart from it. */
vec2 thickness(vec3 eye, vec3 at) {
  vec3 way = at - eye;
  float far_ = length(way);
  float drop = clamp(way.y / 46.0, -30.0, 30.0);
  float slab = abs(drop) > 0.001 ? (1.0 - exp(-drop)) / drop : 1.0;
  float low = uMist * exp(-max(eye.y - 14.0, 0.0) / 46.0) * slab * far_;
  /* The mist lies in banks, and they drift. */
  low *= 0.3 + 1.7 * smoothstep(0.36, 0.7, texture(uGrain, at.xz * 0.00061 + uTime * vec2(0.0005, 0.0003)).r);
  return vec2(uHaze * far_ + pow(far_ / 21000.0, 3.0), low);
}
vec3 throughAir(vec3 light, vec3 eye, vec3 at) {
  vec3 d = normalize(at - eye);
  vec2 thick = thickness(eye, at);
  float air = thick.x, low = thick.y;
  vec3 sky = clearSky(normalize(vec3(d.x, 0.012, d.z)), 0.0);
  float toSun = pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSun.x, 0.0, uSun.z))), 0.0), 6.0);
  vec3 shade = mix(uFar * 0.34 + uHigh * 0.3, sky * 0.4, 0.06 + 0.2 * toSun);
  vec3 inAir = mix(shade, sky, 1.0 - exp(-air * 1.1));
  /* Where the page has a colour of its own, the distance is that colour. */
  inAir = mix(inAir, uPage.rgb, uPage.a);
  return mix(inAir, light, exp(-air - low));
}`;

/**
 * The scan that lights the land in the entrance. It runs outward over the
 * ground as a bright front with a mesh behind it, and what it has passed comes
 * into its own colours. It is measured in doublings of distance, so it crosses
 * the picture evenly although it ends at the horizon.
 */
const SCAN = /* glsl */ `
/* Its middle, how far the front has come, and whether there is a scan at all. */
uniform vec4 uScan;
const vec3 UNSEEN = vec3(0.078, 0.098, 0.106);
const vec3 FRONT = vec3(1.0, 0.31, 0.12);
const vec3 MESH = vec3(1.0, 0.72, 0.62);
/* How long ago the front came past, less than nothing where it is still to come. */
float passed(vec2 at) { return uScan.z - min(log2(distance(at, uScan.xy) / 60.0 + 1.0), 7.2); }
/* "net" is where there is mesh to see, and "edge" how much of the front itself shows. */
vec3 scanned(vec3 shown, float behind, float net, float edge) {
  if (uScan.w == 0.0) return shown;
  float lit = smoothstep(0.7, 2.6, behind);
  vec3 c = mix(mix(UNSEEN, shown, 0.1), shown, lit);
  if (behind < -0.4) return c;
  float front = behind > 0.0 ? exp(-behind * 7.0) : exp(behind * 26.0);
  float after = smoothstep(-0.02, 0.05, behind) * exp(-max(behind, 0.0) * 0.75) * (1.0 - lit);
  return c + FRONT * front * edge + mix(MESH, FRONT, exp(-behind * 1.6)) * net * (after * 1.05 + front * 0.8);
}
/* A net of triangles laid over the ground, each side a pixel or so wide, with a knot where they meet. */
float net(vec2 p, vec2 blur, float cell) {
  vec3 q = vec3(p, p.x - p.y) / cell;
  vec3 wide = max(vec3(blur, blur.x + blur.y) / cell, 1e-5);
  vec3 off = abs(fract(q - 0.5) - 0.5);
  vec3 line = clamp(1.25 - off / wide, 0.0, 1.0) * (1.0 - smoothstep(0.12, 0.4, wide));
  float knot = clamp(2.4 - length(off.xy / wide.xy), 0.0, 1.0) * (1.0 - smoothstep(0.06, 0.2, max(wide.x, wide.y)));
  return max(max(line.x, line.y) * 0.6, max(line.z * 0.4, knot));
}
/* Larger with distance, one size passing into the next. */
float netAt(vec2 p, float far_) {
  vec2 blur = fwidth(p);
  float size = log2(max(far_, 120.0) / 14.0), whole = floor(size);
  return mix(net(p, blur, exp2(whole)), net(p, blur, exp2(whole + 1.0)), size - whole);
}`;

const CLOUDS = /* glsl */ `${GRAIN}
/* Long bands of high cloud, lit from under by a sun that has almost gone. Given back by moving water, their finest threads cannot be seen. */
vec3 withClouds(vec3 sky, vec3 d, bool threads) {
  float up = max(d.y, 0.0);
  vec2 p = d.xz / (up + 0.11);
  mat2 lie = mat2(0.956, 0.292, -0.292, 0.956);
  vec2 q = lie * p + vec2(uTime * 0.004, 0.0);
  float broad = texture(uGrain, q * vec2(0.021, 0.055) + 0.13).r;
  float band = texture(uGrain, q * vec2(0.043, 0.21) + 0.37 + broad * 0.11).r;
  float wisp = texture(uGrain, q * vec2(0.16, 0.74) + broad * 0.17 + band * 0.05).r;
  float fine = threads ? texture(uGrain, q * vec2(0.52, 1.9) + band * 0.2).r : 0.5;
  float body = broad * 0.46 + band * 0.4 + wisp * 0.24 + (fine - 0.5) * 0.12;
  float thick = smoothstep(0.5, 0.72, body);
  thick *= smoothstep(0.012, 0.1, up) * (1.0 - smoothstep(0.5, 0.9, up)) * uClouds;
  float side = pow(max(dot(normalize(vec3(d.x, 0.03, d.z)), normalize(vec3(uSun.x, 0.03, uSun.z))), 0.0), 1.0 + 1.6 * uTight);
  side = side * side;
  /* Lower cloud is warmer, higher cloud keeps the grey of the sky, and the far edge of each band catches the light. */
  vec3 lit = mix(uLow * 1.15, mix(uNear * 1.18, uLow * mix(1.3, 1.05, uTight), smoothstep(0.05, 0.42, up)), (side * 0.85 + 0.1) * mix(1.0, 1.0 - 0.85 * smoothstep(0.06, 0.34, up), uTight));
  lit = mix(lit, uHigh * 1.35, uTight * 0.8 * smoothstep(0.08, 0.36, up));
  vec3 dim = mix(uHigh * 0.9, uLow * 0.55, 0.35);
  float edge = smoothstep(0.78, 0.52, body) * 0.7 + (wisp - 0.38) * 1.2;
  return mix(sky, mix(dim, lit, clamp(edge, 0.0, 1.0)), thick * 0.86);
}`;

const SKY_VERTEX = /* glsl */ `
in vec2 corner;
uniform vec3 uRight, uUp, uAhead;
out vec3 vWay;
void main() {
  vWay = uAhead + corner.x * uRight + corner.y * uUp;
  gl_Position = vec4(corner, 1.0, 1.0);
}`;

const SKY_FRAGMENT = /* glsl */ `
${AIR}
${CLOUDS}
${SCAN}
in vec3 vWay;
out vec4 colour;

float chance(vec3 p) {
  uvec3 q = uvec3(ivec3(floor(p)) + 4096) * uvec3(1597334673U, 3812015801U, 2798796415U);
  uint n = (q.x ^ q.y ^ q.z) * 1597334673U;
  return float(n >> 8) / 16777215.0;
}

void main() {
  vec3 d = normalize(vWay);
  d.y = max(d.y, 0.0);
  vec3 c = clearSky(d, 0.0);
  if (uStars > 0.01 && d.y > 0.02) {
    vec3 cell = d * 170.0;
    float seed = chance(cell);
    float star = smoothstep(0.3, 0.0, length(fract(cell) - 0.5)) * step(0.985, seed) * (0.3 + 0.7 * fract(seed * 917.0));
    c += vec3(0.72, 0.76, 1.0) * star * uStars * smoothstep(0.02, 0.35, d.y) * 0.55;
  }
  /* The sun, a little dimmer toward its foot, where the air is thickest. */
  float off = acos(clamp(dot(d, uSun), -1.0, 1.0));
  float disc = smoothstep(0.0135, 0.0095, off) * uDisc;
  float foot = smoothstep(uSun.y - 0.013, uSun.y + 0.012, d.y);
  c = mix(c, uSunColour * mix(vec3(1.6), vec3(5.0, 7.5, 18.0), foot), disc);
  c = withClouds(c, d, true);
  /* Shafts of light that fan out from the sun, turning slowly. */
  vec2 from = vec2(d.x - uSun.x, d.y - uSun.y + 0.02);
  float turn = atan(from.x, from.y);
  float shaft = texture(uGrain, vec2(turn * 0.42 + uTime * 0.0012, 0.31)).r * 0.6 + texture(uGrain, vec2(turn * 1.1 - uTime * 0.0017, 0.77)).r * 0.4;
  c += uNear * smoothstep(0.42, 0.72, shaft) * exp(-length(from) * 4.2) * smoothstep(0.0, 0.05, length(from)) * uDisc * mix(0.34, 0.13, uTight);
  /* The sky lights from the horizon upward once the front has got there. */
  colour = vec4(scanned(develop(c, gl_FragCoord.xy), uScan.z - 7.1 - d.y * 5.0, 0.0, 0.0), 1.0);
}`;

const LAND_VERTEX = /* glsl */ `
in vec2 corner;
uniform mat4 uView;
uniform vec2 uOrigin;
uniform float uCell, uSink, uTexel;
uniform sampler2D uShape;
out vec3 vAt;
void main() {
  vec2 at = uOrigin + corner * uCell;
  float height = textureLod(uShape, at / ${SIZE}, max(log2(uCell / uTexel) - 0.5, 0.5)).r * ${HIGHEST.toFixed(1)};
  vAt = vec3(at.x, height - uSink, at.y);
  gl_Position = uView * vec4(vAt, 1.0);
}`;

const LAND_FRAGMENT = /* glsl */ `
${AIR}
${CLOUDS}
${HAZE}
${SCAN}
in vec3 vAt;
uniform vec3 uEye;
uniform sampler2D uLook, uRelief, uReflection;
uniform vec2 uCanvas;
uniform float uSunRise, uMirror, uMirrored;
out vec4 colour;

void main() {
  if (uMirror > 0.0 && vAt.y < uMirror + 0.4) discard;
  vec2 p = vAt.xz / ${SIZE};
  vec3 way = vAt - uEye;
  float far_ = length(way);
  vec3 view = -way / far_;
  vec4 look = texture(uLook, p), relief = texture(uRelief, p);
  float close_ = 1.0 - smoothstep(200.0, 1500.0, far_);
  float wet = smoothstep(0.1, 0.55, clamp(look.a * 2.0 - 1.0, 0.0, 1.0));
  vec3 light = vec3(0.0);

  if (wet < 1.0) {
    vec3 base = look.rgb * look.rgb;
    /* Haze takes the colour out of the land before it takes its shape. */
    base = mix(vec3(dot(base, vec3(0.3, 0.55, 0.15))), base, uVivid);
    base = max(base, 0.0);
    vec3 n = normalize(vec3(relief.r * 2.0 - 1.0, 1.0, relief.g * 2.0 - 1.0));
    float grain = texture(uGrain, vAt.xz * 0.031).r * 0.55 + texture(uGrain, vAt.zx * 0.0071).r * 0.45;
    base *= mix(1.0, 0.42 + 1.16 * grain, 0.2 + 0.7 * close_);
    /* Close by, clods and leaves. */
    float near_ = 1.0 - smoothstep(120.0, 620.0, far_);
    base *= 1.0 + near_ * ((texture(uGrain, mat2(0.8, 0.6, -0.6, 0.8) * vAt.xz * 0.027).r - 0.5) * 0.9 + (texture(uGrain, mat2(0.36, 0.93, -0.93, 0.36) * vAt.xz * 0.083).r - 0.5) * 0.8);
    /* Occlusion: less of the sky reaches a gully, a hedge or the foot of a grove, and what is left there is deeper in colour. */
    float open_ = relief.b * (1.0 - 0.5 * smoothstep(0.04, 0.4, textureLod(uLook, p, 2.5).a) * step(look.a, 0.5) * step(textureLod(uLook, p, 2.5).a, 0.5));
    base = mix(base * base * 1.5, base, 0.35 + 0.65 * open_);
    light = base * skylight(n) * open_ * open_ * 1.12;
    float sunlit = smoothstep(-0.006, 0.022, uSunRise - relief.a * 0.5);
    light += base * uSunColour * (0.012 + 0.07 * uDisc + max(dot(n, uSun), 0.0) * 1.5) * sunlit * relief.b;
  }

  /* Water gives back the sky, a little broken by the wind. */
  if (wet > 0.0) {
    vec2 w = vAt.xz;
    float calm = smoothstep(0.42, 0.66, texture(uGrain, w * 0.0013 + uTime * 0.0008).r);
    vec2 v = mat2(0.8, 0.6, -0.6, 0.8) * w, u = mat2(0.28, 0.96, -0.96, 0.28) * w;
    vec2 ripple = 0.5 * (vec2(texture(uGrain, v * vec2(0.061, 0.023) + uTime * vec2(0.011, 0.007)).r, texture(uGrain, u * vec2(0.019, 0.073) - uTime * vec2(0.008, 0.012)).r) - 0.5);
    ripple += vec2(texture(uGrain, u * 0.177 + uTime * 0.021).r, texture(uGrain, v * 0.213 - uTime * 0.019).r) - 0.5;
    vec3 wave = normalize(vec3(ripple * mix(0.075, 0.014, calm) * mix(0.3, 1.0, close_), 1.0).xzy);
    vec3 back_ = reflect(-view, wave);
    back_.y = abs(back_.y) + 0.006;
    back_ = normalize(back_);
    float edgeOn = 0.03 + 0.97 * pow(1.0 - max(dot(view, wave), 0.0), 4.0);
    vec3 mirror = withClouds(clearSky(back_, 0.0), back_, false);
    /* What stands round the water, drawn upside down beforehand and broken by the same ripples. */
    float level = uMirrored * smoothstep(${(WATER_LEVEL + 1).toFixed(1)}, ${(WATER_LEVEL + 0.4).toFixed(1)}, vAt.y);
    if (level > 0.0) {
      vec2 seen = gl_FragCoord.xy / uCanvas + vec2(wave.x, wave.z * 1.6) * mix(0.16, 0.5, close_);
      /* Ripples draw it out toward the viewer. */
      vec4 stands = vec4(0.0);
      for (int n = 0; n < 5; n++) stands += texture(uReflection, clamp(seen + vec2(0.0, float(n) * 0.0042), 0.002, 0.998)) * (0.32 - 0.06 * float(n));
      vec3 there = stands.rgb * stands.rgb * 4.0 / max(stands.a * stands.a, 0.01);
      mirror = mix(mirror, there, stands.a * level);
    }
    float toSun = max(dot(back_, uSun), 0.0);
    mirror += uSunColour * (3.4 * pow(toSun, 1400.0) + 0.8 * pow(toSun, 160.0) + 0.1 * pow(toSun, 30.0)) * uDisc;
    vec3 surface = mix(uGround * 0.05, mirror * 0.96, max(edgeOn, 0.55));
    light = mix(light, surface, wet);
  }
  light = throughAir(light, uEye, vAt);
  if (uMirror > 0.0) { colour = vec4(sqrt(clamp(light * 0.25, 0.0, 1.0)), 1.0); return; }
  vec3 shown = develop(light, gl_FragCoord.xy);
  if (uScan.w > 0.0) {
    float seen = exp(-far_ / 7000.0) * (1.0 - 0.6 * wet);
    shown = scanned(shown, passed(vAt.xz), netAt(vAt.xz, far_) * seen, 0.5 * exp(-far_ / 12000.0));
  }
  colour = vec4(shown, 1.0);
}`;

const TREE_VERTEX = /* glsl */ `
in vec2 corner;
in vec4 tree;
uniform mat4 uView;
uniform vec3 uEye, uRight;
uniform sampler2D uShape;
uniform float uReach;
out vec2 vUv;
out vec3 vAt;
out float vTone;
void main() {
  vec2 at = uEye.xz + mod(tree.xy - uEye.xz + ${SIZE} * 0.5, ${SIZE}) - ${SIZE} * 0.5;
  float size = tree.z * (1.0 - smoothstep(uReach * 0.72, uReach, distance(at, uEye.xz)));
  float ground = textureLod(uShape, at / ${SIZE}, 1.0).r * ${HIGHEST.toFixed(1)};
  vec3 across = normalize(vec3(uRight.x, 0.0, uRight.z));
  vAt = vec3(at.x, ground - 0.5, at.y) + across * corner.x * size * 0.5 + vec3(0, corner.y * size, 0);
  vUv = vec2((floor(tree.w) + 0.03 + 0.94 * (corner.x * 0.5 + 0.5)) / 4.0, 1.0 - corner.y);
  vTone = fract(tree.w);
  gl_Position = size < 0.1 ? vec4(2, 2, 2, 1) : uView * vec4(vAt, 1.0);
}`;

const TREE_FRAGMENT = /* glsl */ `
${AIR}
${HAZE}
${SCAN}
in vec2 vUv;
in vec3 vAt;
in float vTone;
uniform vec3 uEye;
uniform sampler2D uTrees;
uniform float uMirror;
out vec4 colour;
void main() {
  vec4 t = texture(uTrees, vUv);
  float cover = clamp((t.a - 0.4) / max(fwidth(t.a), 0.02) + 0.5, 0.0, 1.0);
  if (cover < 0.02) discard;
  vec3 view = normalize(uEye - vAt);
  vec3 leaf = mix(mix(vec3(0.02, 0.026, 0.018), vec3(0.042, 0.046, 0.03), vTone), mix(vec3(0.032, 0.076, 0.014), vec3(0.12, 0.165, 0.024), vTone), uVivid);
  /* The foot of a crown stands in its own shade. */
  leaf *= mix(0.45, 1.0, smoothstep(0.95, 0.3, vUv.y));
  vec3 light = leaf * (skylight(normalize(vec3(view.x, 0.4 + t.g, view.z))) * (0.25 + 1.3 * t.g * t.g));
  float through = pow(max(dot(-view, uSun), 0.0), 6.0);
  light += leaf * uSunColour * through * smoothstep(0.55, 0.95, t.g) * 0.9;
  light = throughAir(light, uEye, vAt);
  if (uMirror > 0.0) {
    if (cover < 0.5 || vAt.y < uMirror) discard;
    colour = vec4(sqrt(clamp(light * 0.25, 0.0, 1.0)), 1.0);
    return;
  }
  vec3 shown = develop(light, gl_FragCoord.xy);
  colour = vec4(scanned(shown, passed(vAt.xz), 0.35 * t.g, 0.4), cover);
}`;

/** What a tree takes from the ground: the shade right under it, and a long shadow away from a low sun. */
const SHADE_VERTEX = /* glsl */ `
in vec2 corner;
in vec4 tree;
uniform mat4 uView;
uniform vec3 uEye, uSun;
uniform sampler2D uShape;
uniform float uReach, uDisc;
out vec3 vAt;
out vec2 vOver;
out float vLong;
void main() {
  vec2 at = uEye.xz + mod(tree.xy - uEye.xz + ${SIZE} * 0.5, ${SIZE}) - ${SIZE} * 0.5;
  float size = tree.z * (1.0 - smoothstep(uReach * 0.72, uReach, distance(at, uEye.xz)));
  vec2 away = -normalize(uSun.xz), across = vec2(-away.y, away.x);
  vLong = 1.0 + 4.6 * uDisc;
  /* Measured in crowns: the foot of the tree is 0, 0. */
  vOver = vec2(corner.x * 1.25, mix(-1.25, vLong + 0.4, corner.y));
  at += (across * vOver.x + away * vOver.y) * size * 0.56;
  vAt = vec3(at.x, textureLod(uShape, at / ${SIZE}, 1.0).r * ${HIGHEST.toFixed(1)} + 0.3, at.y);
  gl_Position = size < 0.1 ? vec4(2, 2, 2, 1) : uView * vec4(vAt, 1.0);
}`;

const SHADE_FRAGMENT = /* glsl */ `
${AIR}
${HAZE}
${SCAN}
in vec3 vAt;
in vec2 vOver;
in float vLong;
uniform vec3 uEye;
uniform sampler2D uShape;
out vec4 colour;
void main() {
  float under = 0.62 * exp(-dot(vOver, vOver) * 1.7);
  vec2 q = vec2(vOver.x / 0.9, (vOver.y - vLong * 0.6) / (vLong * 0.46));
  float thrown = (1.0 - smoothstep(0.35, 1.0, length(q))) + smoothstep(0.16, 0.05, abs(vOver.x)) * step(0.0, vOver.y) * step(vOver.y, vLong * 0.5) * 0.6;
  float dark = 1.0 - (1.0 - under) * (1.0 - min(thrown, 1.0) * 0.5 * uDisc);
  dark *= exp(-dot(thickness(uEye, vAt), vec2(1.4))) * (1.0 - texture(uShape, vAt.xz / ${SIZE}).g);
  if (uScan.w > 0.0) dark *= smoothstep(0.7, 2.6, passed(vAt.xz));
  colour = vec4(mix(vec3(1.0), vec3(0.26, 0.31, 0.4), dark), 1.0);
}`;

/** Dust and pollen in the air close by. It shows against the light, as it does in life. */
const MOTE_VERTEX = /* glsl */ `
in vec2 corner;
in vec4 mote;
uniform mat4 uView;
uniform vec3 uEye, uSun;
uniform vec2 uCanvas;
uniform float uTime;
out vec2 vCorner;
out float vShine;
const vec3 ROOM = vec3(64.0, 30.0, 64.0);
void main() {
  /* It drifts by far more slowly than the ground does, or it would only be streaks. */
  vec3 drift = uTime * vec3(0.5, 0.05, 0.9) - uEye * vec3(0.05, 0.2, 0.05);
  drift += 0.7 * sin(uTime * vec3(0.31, 0.43, 0.27) + mote.w * 40.0);
  vec3 off = mod(mote.xyz * ROOM + drift, ROOM) - ROOM * 0.5;
  float far_ = length(off);
  gl_Position = uView * vec4(uEye + off, 1.0);
  float large = pow(fract(mote.w * 13.7), 7.0);
  float wide = clamp(uCanvas.y * (0.03 + 0.07 * large) / far_, uCanvas.y * 0.0017, uCanvas.y * 0.011);
  gl_Position.xy += corner * wide * 2.0 / uCanvas * gl_Position.w;
  vCorner = corner;
  float toSun = max(dot(off / far_, uSun), 0.0);
  vShine = (0.1 + 0.7 * pow(toSun, 3.0)) * smoothstep(3.5, 7.0, far_) * smoothstep(32.0, 20.0, far_);
  vShine *= (0.55 + 0.45 * sin(uTime * (0.6 + mote.w * 1.7) + mote.w * 90.0)) * mix(0.95, 0.38, large);
}`;

const MOTE_FRAGMENT = /* glsl */ `
in vec2 vCorner;
in float vShine;
uniform float uMotes;
out vec4 colour;
void main() {
  float a = smoothstep(1.0, 0.25, length(vCorner)) * vShine * uMotes;
  colour = vec4(vec3(1.0, 0.95, 0.84) * a, a);
}`;

const LAMP_VERTEX = /* glsl */ `
in vec2 corner;
in vec4 lamp;
uniform mat4 uView;
uniform vec3 uEye;
uniform vec2 uCanvas;
uniform sampler2D uShape;
uniform float uTime;
out vec2 vCorner;
out vec3 vGlow;
void main() {
  vec2 at = uEye.xz + mod(lamp.xy - uEye.xz + ${SIZE} * 0.5, ${SIZE}) - ${SIZE} * 0.5;
  float ground = textureLod(uShape, at / ${SIZE}, 1.0).r * ${HIGHEST.toFixed(1)};
  vec3 p = vec3(at.x, ground + 4.5, at.y);
  float far_ = distance(p, uEye);
  gl_Position = uView * vec4(p, 1.0);
  float wide = clamp(uCanvas.y * 3.4 / far_, 1.6, 26.0);
  gl_Position.xy += corner * wide * 2.0 / uCanvas * gl_Position.w;
  vCorner = corner;
  /* Air between makes distant lamps shiver. */
  float shiver = 0.86 + 0.14 * sin(uTime * (3.0 + 5.0 * fract(lamp.w * 7.3)) + lamp.w * 60.0);
  vGlow = mix(vec3(1.0, 0.31, 0.12), vec3(1.0, 0.76, 0.69), step(0.72, lamp.w)) * lamp.z * shiver * exp(-far_ / 5200.0) * clamp(9.0 / wide, 0.5, 2.4);
}`;

const LAMP_FRAGMENT = /* glsl */ `
in vec2 vCorner;
in vec3 vGlow;
uniform float uLamps;
out vec4 colour;
void main() {
  float r = length(vCorner);
  float shine = smoothstep(0.34, 0.0, r) + 0.18 * pow(max(1.0 - r, 0.0), 2.0);
  colour = vec4(vGlow * shine * uLamps, 0.0);
}`;

/** Cloudy noise that wraps round, used for cloud, ripples and grain. */
function grainPixels(size = 256) {
  const random = randomFrom(5);
  const sum = new Float32Array(size * size);
  for (let cells = 4, weight = 1; cells <= 128; cells *= 2, weight *= 0.56) {
    const grid = Float32Array.from({ length: cells * cells }, random);
    const at = (x: number, y: number) => grid[(y % cells) * cells + (x % cells)];
    const step = cells / size;
    for (let y = 0; y < size; y++) {
      const gy = Math.floor(y * step);
      let ty = y * step - gy;
      ty = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < size; x++) {
        const gx = Math.floor(x * step);
        let tx = x * step - gx;
        tx = tx * tx * (3 - 2 * tx);
        const top = at(gx, gy) * (1 - tx) + at(gx + 1, gy) * tx;
        const low = at(gx, gy + 1) * (1 - tx) + at(gx + 1, gy + 1) * tx;
        sum[y * size + x] += (top * (1 - ty) + low * ty - 0.5) * weight;
      }
    }
  }
  let most = 0;
  for (const value of sum) most = Math.max(most, Math.abs(value));
  return Uint8Array.from(sum, (value) => 127.5 + (127.5 * value) / most);
}

/** Four crowns drawn in code: two round, one flat-topped, and a palm. Brightness says how much light reaches each leaf. */
function drawTrees() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size * 4;
  canvas.height = size;
  const c = canvas.getContext("2d")!;
  const random = randomFrom(23);
  const between = (a: number, b: number) => a + (b - a) * random();
  const dab = (x: number, y: number, r: number, light: number) => {
    const g = Math.round(255 * light);
    c.fillStyle = `rgb(${g} ${g} ${g})`;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  for (const [kind, width, top, foot] of [[0, 0.4, 0.1, 0.8], [1, 0.31, 0.04, 0.84], [2, 0.45, 0.24, 0.66]]) {
    const middle = size * (kind + 0.5);
    c.fillStyle = "rgb(20 20 20)";
    c.fillRect(middle - 2.5, size * 0.5, 5, size * 0.5);
    // A crown is a few boughs, each with its own leaves, so its edge is ragged and the sky shows between.
    const boughs = Array.from({ length: 9 }, (_, n) => {
      const a = (n / 9) * Math.PI * 2 + between(-0.3, 0.3);
      const r = n === 0 ? 0 : between(0.45, 0.82);
      return [Math.cos(a) * r * width * size, ((Math.sin(a) * r * (foot - top)) / 2) * size, between(0.09, 0.15) * size] as const;
    });
    const dabs = boughs.flatMap(([bx, by, reach]) =>
      Array.from({ length: 42 }, () => {
        const a = between(0, Math.PI * 2);
        const r = Math.sqrt(random()) * reach * 1.15;
        return [bx + Math.cos(a) * r, by + Math.sin(a) * r * 0.8, r / reach] as const;
      }),
    );
    dabs.sort((a, b) => b[1] - a[1]);
    for (const [dx, dy, out] of dabs) {
      const rise = 0.5 - dy / ((foot - top) * size);
      dab(middle + dx, size * ((top + foot) / 2) + dy, between(1.4, 4.6) * (1.25 - 0.5 * out), 0.14 + 0.72 * rise * between(0.62, 1));
    }
  }
  const palm = size * 3.5;
  c.strokeStyle = "rgb(26 26 26)";
  c.lineWidth = 3.2;
  c.beginPath();
  c.moveTo(palm - 5, size);
  c.quadraticCurveTo(palm + 4, size * 0.6, palm, size * 0.24);
  c.stroke();
  for (let n = 0; n < 17; n++) {
    const a = -Math.PI / 2 + ((n - 8) / 8) * 2.35;
    const reach = size * between(0.24, 0.33);
    const [tx, ty] = [palm + Math.cos(a) * reach, size * 0.23 + Math.sin(a) * reach * 0.62 + reach * 0.36];
    c.strokeStyle = `rgb(${n % 2 ? "150 150 150" : "95 95 95"})`;
    c.lineWidth = 4.4;
    c.beginPath();
    c.moveTo(palm, size * 0.23);
    c.quadraticCurveTo(palm + Math.cos(a) * reach * 0.6, size * 0.23 + Math.sin(a) * reach * 0.8 - 3, tx, ty);
    c.stroke();
  }
  return canvas;
}

/** Reads a small copy of a texture back from the graphics card, once it is ready. */
async function readBack(gl: GL, texture: WebGLTexture, level: number, size: number) {
  const from = gl.createFramebuffer();
  const store = gl.createBuffer();
  const pixels = new Uint8Array(size * size * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, from);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, level);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) {
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, store);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, pixels.byteLength, gl.STREAM_READ);
    gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    await caughtUp(gl);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, store);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(from);
  gl.deleteBuffer(store);
  return pixels;
}

/** Where trees stand, read off the land: the more likely one is there, the more there are. */
function plant(look: Uint8Array, size: number, count: number) {
  const random = randomFrom(7);
  const trees = new Float32Array(count * 4);
  const likely = (u: number, v: number) => look[((((Math.floor(v * size) + size) % size) * size + ((Math.floor(u * size) + size) % size)) << 2) + 3] / 127.5;
  let planted = 0;
  for (let tries = 0; planted < count && tries < count * 40; tries++) {
    const [u, v] = [random(), random()];
    const here = likely(u, v);
    if (here > 0.98 || here < random() * 0.9 + 0.04) continue;
    const byWater = [[0.012, 0], [-0.012, 0], [0, 0.012], [0, -0.012]].some(([x, y]) => likely(u + x, v + y) > 1.5);
    const palm = random() < (byWater ? 0.55 : 0.06);
    const tall = palm ? 9 + 5 * random() : 4 + 6.5 * random() ** 2;
    trees.set([u * LAND_SIZE, v * LAND_SIZE, tall, (palm ? 3 : Math.floor(random() * 3)) + random() * 0.98], planted * 4);
    planted++;
  }
  return trees.subarray(0, planted * 4);
}

/** The lamps people have lit: most in the villages, a few out in the fields. */
function lampPlaces() {
  const random = randomFrom(41);
  const lamps: number[] = [];
  for (const [x, z, radius] of VILLAGES)
    for (let n = 0; n < 30; n++) {
      const a = random() * Math.PI * 2;
      const r = radius * 0.95 * random() ** 0.7;
      lamps.push(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.35 + 0.65 * random() ** 2, random());
    }
  for (let n = 0; n < 70; n++) lamps.push(random() * LAND_SIZE, random() * LAND_SIZE, 0.3 + 0.4 * random(), random());
  return new Float32Array(lamps);
}

/** How the air lies on the land, beyond what the light itself says. */
export type Conditions = {
  mist?: number;
  lamps?: number;
  /** A colour of the page, as light, for the land to go down into. */
  page?: V3;
  /** The scan that lights a dark land: where on the ground it began, and how far it has come, up to `SCANNED`. */
  scan?: { from: [x: number, z: number]; front: number };
  /** Whether the water gives back what stands round it. That draws the far land twice. */
  mirror?: boolean;
  /** How much dust is in the air close by, from 0 to 1. */
  motes?: number;
};
/** By now the front is past the horizon and the whole sky is lit. */
export const SCANNED = 12.2;

export type Land = {
  draw(view: Framed, light: Light, seconds: number, conditions?: Conditions): void;
  /** How high the ground is at a place, near enough to fly by. */
  heightAt(x: number, z: number): number;
};

export type LandDetail = { size: number; trees: number; reach: number; motes: number };
export const FULL_LAND: LandDetail = { size: 2048, trees: 30000, reach: 2500, motes: 2200 };
export const LIGHT_LAND: LandDetail = { size: 1024, trees: 9000, reach: 1500, motes: 700 };

const GRID = 64;
const QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

/** Everything is made in small steps with a frame between them, so the page stays smooth meanwhile. */
export async function createLand(gl: GL, { size, trees, reach, motes: count }: LandDetail): Promise<Land> {
  const sky = program(gl, SKY_VERTEX, SKY_FRAGMENT, ["corner"]);
  const field = program(gl, LAND_VERTEX, LAND_FRAGMENT, ["corner"]);
  const wood = program(gl, TREE_VERTEX, TREE_FRAGMENT, ["corner", "tree"]);
  const shade = program(gl, SHADE_VERTEX, SHADE_FRAGMENT, ["corner", "tree"]);
  const dust = program(gl, MOTE_VERTEX, MOTE_FRAGMENT, ["corner", "mote"]);
  const lamp = program(gl, LAMP_VERTEX, LAMP_FRAGMENT, ["corner", "lamp"]);
  const ground = await drawGround(gl, size);

  const grain = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, grain);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, grainPixels());
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  await nextFrame();
  const crowns = picture(gl, drawTrees());
  const small = 512;
  const standing = plant(await readBack(gl, ground.look, Math.log2(size / small), small), small, trees);
  const coarse = 128;
  const heights = await readBack(gl, ground.shape, Math.log2(size / coarse), coarse);
  await nextFrame();
  const forest = mesh(
    gl,
    ["corner", "tree"],
    { corner: { data: new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]), size: 2 }, tree: { data: standing, size: 4, perInstance: true } },
    undefined,
    gl.TRIANGLE_STRIP,
  );
  const places = lampPlaces();
  const lamps = mesh(gl, ["corner", "lamp"], { corner: { data: QUAD, size: 2 }, lamp: { data: places, size: 4, perInstance: true } }, undefined, gl.TRIANGLE_STRIP);
  const random = randomFrom(61);
  const specks = mesh(gl, ["corner", "mote"], { corner: { data: QUAD, size: 2 }, mote: { data: Float32Array.from({ length: count * 4 }, random), size: 4, perInstance: true } }, undefined, gl.TRIANGLE_STRIP);
  const cover = screen(gl);
  const pool = mirror(gl);

  const corners = new Float32Array((GRID + 1) ** 2 * 2);
  for (let z = 0; z <= GRID; z++) for (let x = 0; x <= GRID; x++) corners.set([x - GRID / 2, z - GRID / 2], (z * (GRID + 1) + x) * 2);
  /** All the squares, or only those the finer grid inside does not already cover. */
  const squares = (hole: number) => {
    const found: number[] = [];
    for (let z = 0; z < GRID; z++)
      for (let x = 0; x < GRID; x++) {
        if (Math.max(Math.abs(x + 0.5 - GRID / 2), Math.abs(z + 0.5 - GRID / 2)) < hole) continue;
        const a = z * (GRID + 1) + x;
        found.push(a, a + GRID + 1, a + 1, a + 1, a + GRID + 1, a + GRID + 2);
      }
    return new Uint16Array(found);
  };
  const whole = mesh(gl, ["corner"], { corner: { data: corners, size: 2 } }, squares(0));
  const ringed = mesh(gl, ["corner"], { corner: { data: corners, size: 2 } }, squares(GRID / 4 - 1));
  await compiled(gl, sky, field, wood, shade, dust, lamp);

  return {
    heightAt(x, z) {
      const cell = (value: number) => ((Math.floor((value / LAND_SIZE) * coarse) % coarse) + coarse) % coarse;
      return (heights[(cell(z) * coarse + cell(x)) * 4] / 255) * HIGHEST;
    },

    draw(view, light, seconds, { mist = 1, lamps: lit = 0.5, page, scan, mirror: mirrored = false, motes = 0 } = {}) {
      const shared = {
        ...lightUniforms(light),
        uView: view.distant,
        uEye: view.eye,
        uTime: seconds,
        uMist: mist / 1000,
        uPage: page ? [...page, 1] : [0, 0, 0, 0],
        uScan: scan ? [...scan.from, scan.front, 1] : [0, 0, 0, 0],
        uSunRise: Math.tan(light.height),
        uCanvas: view.canvas,
        uMirror: 0,
        uMirrored: mirrored,
      };
      const land = (from: number) => {
        field.use();
        field.set({ ...shared, uTexel: LAND_SIZE / size });
        field.texture("uShape", 0, ground.shape);
        field.texture("uLook", 1, ground.look);
        field.texture("uRelief", 2, ground.relief);
        field.texture("uGrain", 3, grain);
        for (let level = from; level < 7; level++) {
          const cell = 8 * 2 ** level;
          const snap = (x: number) => Math.floor(x / (cell * 2)) * cell * 2;
          field.set({ uOrigin: [snap(view.eye[0]), snap(view.eye[2])], uCell: cell, uSink: level * 0.6 });
          (level === from ? whole : ringed).draw();
        }
      };
      const woods = (share: number) => {
        wood.use();
        wood.set({ ...shared, uRight: view.right, uReach: reach });
        wood.texture("uShape", 0, ground.shape);
        wood.texture("uGrain", 3, grain);
        wood.texture("uTrees", 4, crowns);
        forest.draw(Math.floor((standing.length / 4) * share));
      };

      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);

      // What the water will give back: the same land, seen from as far below the water as the eye is above it.
      if (mirrored) {
        const upsideDown = [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * WATER_LEVEL, 0, 1];
        const seen = { ...shared };
        Object.assign(shared, { uView: multiply(view.distant, new Float32Array(upsideDown)), uEye: [view.eye[0], 2 * WATER_LEVEL - view.eye[1], view.eye[2]], uMirror: WATER_LEVEL, uMirrored: false, uMist: shared.uMist * 0.3 });
        pool.draw(view.canvas, () => {
          field.use();
          field.texture("uReflection", 5, grain);
          land(1);
          woods(1);
        });
        Object.assign(shared, seen);
      }

      gl.viewport(0, 0, ...view.canvas);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      field.use();
      field.texture("uReflection", 5, mirrored ? pool.texture() : grain);
      land(0);

      // Shade is laid on the ground before the trees that cast it.
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-2, -8);
      shade.use();
      shade.set({ ...shared, uReach: reach * 0.8 });
      shade.texture("uShape", 0, ground.shape);
      shade.texture("uGrain", 3, grain);
      forest.draw(standing.length / 4);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disable(gl.BLEND);
      gl.depthMask(true);

      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      woods(1);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);

      // The sky last, only where nothing stands in front of it.
      gl.depthMask(false);
      sky.use();
      sky.set({ ...shared, uRight: view.right, uUp: view.up, uAhead: view.ahead });
      sky.texture("uGrain", 3, grain);
      cover.draw();

      if (lit > 0) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        lamp.use();
        lamp.set({ ...shared, uLamps: lit });
        lamp.texture("uShape", 0, ground.shape);
        lamps.draw(places.length / 4);
        gl.disable(gl.BLEND);
      }
      if (motes > 0) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        dust.use();
        dust.set({ ...shared, uMotes: motes });
        specks.draw(count);
        gl.disable(gl.BLEND);
      }
      gl.depthMask(true);
    },
  };
}
