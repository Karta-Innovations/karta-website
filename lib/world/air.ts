import { mix, mix3, normalize, type V3 } from "./math";

/**
 * The light at one moment of the day. Everything is lit from these few
 * colours: the sky is drawn from them, the haze fades into them, and the
 * aircraft and the water reflect them, so nothing can look pasted in.
 */
export type Light = {
  /** Where the sun is, as compass bearing and height, in radians. */
  bearing: number;
  height: number;
  sun: V3;
  zenith: V3;
  high: V3;
  low: V3;
  /** The horizon under the sun, and the one behind the viewer. */
  near: V3;
  far: V3;
  ground: V3;
  /** A soft light from beside the camera, on the aircraft alone. */
  fill: V3;
  exposure: number;
  /** How quickly the distance fades, per kilometre. */
  haze: number;
  stars: number;
  clouds: number;
  /** How much of the sun itself is left to see. */
  disc: number;
  /** How much of its own colour the land keeps: 0 is grey, 1 all of it. */
  vivid: number;
  /** How closely the colour keeps to the sun: 0 all along that side of the sky, 1 only around it. */
  tight: number;
};

const colour = (hex: number, strength = 1): V3 =>
  [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((c) => ((c / 255) ** 2.2) * strength) as V3;

/** The colour that comes out of the last step below, "develop", for one channel: this finds what has to go in. */
const before = (develop: (x: number) => number, wanted: number, most: number) => {
  let [low, high] = [0, most];
  for (let n = 0; n < 40; n++) {
    const middle = (low + high) / 2;
    if (develop(middle) < wanted) low = middle;
    else high = middle;
  }
  return low;
};
/** The light that shows as just this colour on the screen, so that a scene can meet the page it lies in. */
export function shown(hex: number, exposure = 1): V3 {
  const [r, g, b] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]
    .map((c) => before((s) => s + (s * s * (3 - 2 * s) - s) * 0.42, c / 255, 1))
    .map((s) => (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
  const grey = r * 0.2126 + g * 0.7152 + b * 0.0722;
  return [r, g, b].map((c) => before((x) => (x * (1 + x * 0.18)) / (1 + x * 0.92), Math.max(0, grey + (c - grey) / 1.08), 6) / exposure) as V3;
}

/** Dusk for the opening, a clear morning for the aircraft over pale pages, the same with the light going behind haze, and the two dark grounds of the page as weather. */
export const LIGHTS = {
  /** The opening: the last of the sun: orange around it and along the horizon, blue-grey overhead. */
  dusk: {
    bearing: 0,
    height: 0.03,
    sun: colour(0xffc290, 2.1),
    zenith: shown(0x1a2f4e),
    high: shown(0x3d587c),
    low: shown(0xb0897a),
    near: shown(0xf39440),
    far: shown(0x6c7488),
    ground: colour(0x66707c, 0.5),
    fill: colour(0xe9edf4, 0.62),
    exposure: 1.0,
    haze: 0.07,
    stars: 0,
    clouds: 0.7,
    disc: 1,
    vivid: 1.15,
    tight: 1,
  },
  /** The same a little later, as the page leaves it. */
  ember: {
    bearing: 0,
    height: 0.02,
    sun: colour(0xff9a62, 1.4),
    zenith: shown(0x182437),
    high: shown(0x2c3d59),
    low: shown(0x746468),
    near: shown(0xc96c34),
    far: shown(0x434f66),
    ground: colour(0x59636f, 0.45),
    fill: colour(0xdfe3ee, 0.55),
    exposure: 1.0,
    haze: 0.08,
    stars: 0,
    clouds: 0.75,
    disc: 1,
    vivid: 1.1,
    tight: 1,
  },
  morning: {
    bearing: 0,
    height: 0.04,
    sun: colour(0xffe0bc, 2.6),
    zenith: shown(0x98a6b4),
    high: shown(0xb6c0c9),
    low: shown(0xe2e2e1),
    near: shown(0xffd9ab),
    far: shown(0xb3bcc4),
    ground: colour(0xb3aea6, 0.45),
    fill: colour(0xfff0de, 0.5),
    exposure: 1.0,
    haze: 0.07,
    stars: 0,
    clouds: 0.95,
    disc: 1,
    vivid: 1.45,
    tight: 0,
  },
  haze: {
    bearing: 0,
    height: -0.03,
    sun: colour(0xffb070, 1.6),
    zenith: shown(0x2f5f80),
    high: shown(0x547f98),
    low: shown(0xa8948a),
    near: shown(0xe0935a),
    far: shown(0x4f7389),
    ground: colour(0x1d262f, 0.4),
    fill: colour(0xf1f3f3, 0.34),
    exposure: 1.05,
    haze: 0.11,
    stars: 0.25,
    clouds: 0.7,
    disc: 0,
    vivid: 1.3,
    tight: 0,
  },
  /** The land goes down into the slate of the page itself. */
  slate: {
    bearing: 0,
    // Just high enough for the light to find the slopes that face it.
    height: 0.012,
    sun: colour(0xffb27c, 2.0),
    zenith: shown(0x697072),
    high: shown(0x61686a),
    low: shown(0x6d7476),
    near: shown(0x82888a),
    far: shown(0x384044),
    ground: colour(0x3a4860, 1.0),
    fill: colour(0xf1f3f3, 0.6),
    exposure: 1.05,
    haze: 0.12,
    stars: 0,
    clouds: 0.35,
    disc: 0,
    vivid: 0.85,
    tight: 0,
  },
  night: {
    bearing: 0,
    height: -0.12,
    sun: colour(0xf1f3f3, 0.4),
    zenith: shown(0x0c1d2a),
    high: shown(0x16374a),
    low: shown(0x2f4258),
    near: shown(0x4a5468),
    far: shown(0x1d3448),
    ground: colour(0x14191b, 0.6),
    fill: colour(0xf1f3f3, 0.34),
    exposure: 1.15,
    haze: 0.12,
    stars: 1,
    clouds: 0.25,
    disc: 0,
    vivid: 1.2,
    tight: 0,
  },
} satisfies Record<string, Light>;

export function mixLight(a: Light, b: Light, t: number): Light {
  const out = {} as Record<keyof Light, number | V3>;
  for (const key of Object.keys(a) as (keyof Light)[]) {
    const [from, to] = [a[key], b[key]];
    out[key] = typeof from === "number" ? mix(from, to as number, t) : mix3(from, to as V3, t);
  }
  return out as Light;
}

/** Toward the sun. It never goes quite below the horizon, so there is always a last light from one side. */
export const sunward = ({ bearing, height }: Light): V3 =>
  normalize([Math.sin(bearing) * Math.cos(height), Math.sin(Math.max(height, 0.035)), -Math.cos(bearing) * Math.cos(height)]);

export const lightUniforms = (light: Light) => ({
  uSun: sunward(light),
  uSunColour: light.sun,
  uZenith: light.zenith,
  uHigh: light.high,
  uLow: light.low,
  uNear: light.near,
  uFar: light.far,
  uGround: light.ground,
  uExposure: light.exposure,
  uHaze: light.haze / 1000,
  uStars: light.stars,
  uClouds: light.clouds,
  uDisc: light.disc,
  uVivid: light.vivid,
  uTight: light.tight,
});

/** Shared by every shader: the sky as a function of direction, and the last step from light to screen. */
export const AIR = /* glsl */ `
uniform vec3 uSun, uSunColour, uZenith, uHigh, uLow, uNear, uFar, uGround;
uniform float uExposure, uHaze, uStars, uClouds, uDisc, uVivid, uTight;

/* The clear sky in one direction. A rough surface sees it blurred: soft goes from 0 to 1. */
vec3 clearSky(vec3 d, float soft) {
  float up = max(d.y, 0.0) + soft * 0.08;
  vec2 level = d.xz / max(length(d.xz), 1e-4);
  float side = pow(clamp(dot(level, normalize(uSun.xz)) * 0.5 + 0.5, 0.0, 1.0), 1.0 + 5.0 * uTight);
  side = mix(side * side * (3.0 - 2.0 * side), 0.5, soft * 0.35);
  float reach = mix(9.5, 5.2, side);
  vec3 c = mix(uZenith, uHigh, exp(-up * 2.3));
  c = mix(c, mix(mix(uFar, uHigh, 0.35), uLow, side), exp(-up * reach * (0.95 + 0.75 * uTight)));
  c = mix(c, mix(uFar, uNear, side * side * side), exp(-up * reach * (2.9 + 1.5 * uTight)));
  float toSun = max(dot(d, uSun), 0.0);
  c += uSunColour * (0.03 * pow(toSun, mix(9.0, 3.0, soft)) + 0.085 * pow(toSun, mix(70.0, 8.0, soft)) * (1.0 - soft * 0.5) + 0.34 * pow(toSun, 700.0) * (1.0 - soft));
  return c;
}

/* Light arriving from all round on a surface that faces n. */
vec3 skylight(vec3 n) {
  vec3 over = clearSky(normalize(vec3(n.x, abs(n.y) * 0.55 + 0.28, n.z)), 1.0);
  return mix(uGround, over, smoothstep(-0.75, 0.6, n.y));
}

float dither(vec2 at) { return fract(52.9829189 * fract(dot(at, vec2(0.06711056, 0.00583715)))) - 0.5; }

/* Light to screen: a soft shoulder, so the glow round the sun keeps its colour, and a grain too fine to see that stops banding. */
vec3 develop(vec3 light, vec2 at) {
  vec3 x = light * uExposure;
  x = x * (1.0 + x * 0.18) / (1.0 + x * 0.92);
  x = mix(vec3(dot(x, vec3(0.2126, 0.7152, 0.0722))), x, 1.08);
  vec3 s = mix(12.92 * x, 1.055 * pow(max(x, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, x));
  /* The curve below turns back on itself past white, so nothing may be brighter. */
  s = clamp(s, 0.0, 1.0);
  /* A little more weight in the shadows, as on film. */
  s = mix(s, s * s * (3.0 - 2.0 * s), 0.42);
  return s + dither(at) / 150.0;
}
`;
