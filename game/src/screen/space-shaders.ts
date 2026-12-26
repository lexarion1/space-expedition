/** Everything in space that a shader draws: the sky, six kinds of sun, worlds, asteroids, the lines around a sun, and the black hole. All of them write premultiplied colour, as Phaser expects it. */
import type { Sun } from '../rules/numbers.ts'
import { HEAD } from './shaders.ts'

/** Noise in space, so that nothing has a seam. */
const NOISE = `
float hash3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 g = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash3(g), hash3(g + vec3(1., 0., 0.)), f.x), mix(hash3(g + vec3(0., 1., 0.)), hash3(g + vec3(1., 1., 0.)), f.x), f.y),
    mix(mix(hash3(g + vec3(0., 0., 1.)), hash3(g + vec3(1., 0., 1.)), f.x), mix(hash3(g + vec3(0., 1., 1.)), hash3(g + vec3(1., 1., 1.)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return n3(p) * .53 + n3(p * 2.03 + 7.1) * .27 + n3(p * 4.1 + 3.7) * .13 + n3(p * 8.3 + 1.9) * .07; }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
`

/**
 * The sky behind everything: a mist far away, and three layers of stars. uRun: how far the ship has come. uSpeed: 0 to 1, stars draw lines. uGlow: light of a sun near by, which colours the mist.
 * uHole: a black hole bends all of it: its place on the quad in pixels, and how far from it a ring of light stands.
 */
export const SKY = `${HEAD}
uniform sampler2D uSky;
uniform vec2 uSize;
uniform vec2 uView;
uniform float uRun;
uniform float uSpeed;
uniform float uDim;
uniform vec3 uHole;
float stars(vec2 px, vec2 cell, float big, float seed) {
  vec2 g = floor(px / cell), f = (fract(px / cell) - .5) * cell;
  float r = hash(g + seed);
  if (r < .55) return 0.;
  f -= (vec2(hash(g + seed + 3.1), hash(g + seed + 7.7)) - .5) * cell * vec2(.45, .8);
  f.x /= 1. + uSpeed * 16.;
  float size = big * (.55 + .45 * hash(g + seed + 1.3));
  return smoothstep(size, size * .25, length(f)) * (.35 + .65 * (r - .55) / .45) * (.82 + .18 * sin(uTime * (.7 + 2. * r) + r * 90.));
}
void main() {
  vec2 px = outTexCoord * uSize;
  float dark = 1.;
  if (uHole.z > 0.) { // what stands right behind it becomes a ring, and inside the ring you see it once more, upside down
    vec2 d = px - uHole.xy;
    float rr = max(dot(d, d), 1.), e = uHole.z * uHole.z;
    px = uHole.xy + d * (1. - e / rr);
    dark = 1. + .9 * exp(-pow((sqrt(rr) - uHole.z) / (uHole.z * .3), 2.)); // it also gathers light
  }
  float wide = uSize.x / uSize.y;
  vec2 uv = (px / uSize - .5) * (wide > 2. ? vec2(1., 2. / wide) : vec2(wide / 2., 1.)) * .9 + .5;
  uv += uView * vec2(.006, .006) + vec2(uRun * .000012, 0.);
  uv = abs(mod(uv + 1., 2.) - 1.); // a mirror at every edge, or a bent sky would show where the picture ends
  vec3 c = texture2D(uSky, uv).rgb;
  c = (c * 1.25 + c * c * 2.4) * dark;
  c += vec3(.72, .82, 1.) * stars(px + uView * 5. + vec2(uRun * .12, 0.), vec2(150., 74.), .95, 1.) * .8;
  c += vec3(.85, .9, 1.) * stars(px + uView * 11. + vec2(uRun * .34, 0.), vec2(230., 130.), 1.35, 21.);
  c += vec3(1., .95, .86) * stars(px + uView * 22. + vec2(uRun, 0.), vec2(460., 260.), 1.9, 63.);
  gl_FragColor = vec4(c * uDim, 1.) * uFade;
}
`

/**
 * A world as a real ball: a map of its ground around it, light from one side, clouds with shadows, air that glows at the rim, and lamps where people live.
 * uShape: how wide the quad is for a height of 1. uAt: the middle of the ball. uRadius: of the ball, in half heights. uLamp: where a colony stands (from left to right, from low to high, how bright). uBack: 1 paints a piece of sky behind it.
 * uLit: 1 is normal, less is a world that no longer counts. uWarm: the colour of its sun. uVeil: 1 means that nobody knows its ground: clouds cover all of it, and nothing of the map gets into the picture.
 */
export const PLANET = `${HEAD}${NOISE}
uniform sampler2D uMap;
uniform sampler2D uClouds;
uniform vec3 uSun;
uniform vec3 uAir;
uniform vec3 uWarm;
uniform float uRadius;
uniform float uSpin;
uniform float uTilt;
uniform float uCloud;
uniform float uVeil;
uniform float uHaze;
uniform float uRing;
uniform float uPixels;
uniform float uDetail;
uniform float uLean;
uniform vec4 uLamp;
uniform float uBack;
uniform float uLit;
uniform vec3 uTone;
uniform vec2 uShape;
uniform vec2 uAt;
uniform vec2 uView;
vec2 place(vec3 n) { return vec2(atan(n.x, n.z) / 6.2831853, asin(clamp(n.y, -1., 1.)) / 3.14159265 + .5); }
vec3 around(sampler2D s, vec2 at, float detail) { // the two ends of the map meet behind the ball, and there the step from pixel to pixel would jump
  float a = fract(at.x), b = fract(at.x + .5) - .5;
  return texture2D(s, vec2(fwidth(a) < fwidth(b) + .001 ? a : b, at.y), detail).rgb;
}
float lamps(vec2 at, float far) { // no lamp stands in line with another one
  vec2 g = floor(at), f = fract(at) - .5;
  float s = hash(g * .73 + uLamp.w), q = hash(g * 1.31 + uLamp.w + 9.3), size = .12 + .3 * q;
  f -= (vec2(q, hash(g * .57 + uLamp.w + 21.7)) - .5) * .62;
  return smoothstep(size, size * .2, length(f)) * step(.72 + far * 2.6 - uLamp.z * .34, s) * smoothstep(.25, .03, far) * (.8 + .2 * sin(uTime * 2. + s * 30.));
}
void main() {
  vec2 p = ((outTexCoord - .5) * uShape - uAt) * 2. / uRadius;
  float r = length(p), edge = 2.4 / (uPixels * uRadius);
  vec4 sum = vec4(0.);
  vec3 sun = normalize(uSun);
  if (uBack > 0.) {
    vec2 px = (outTexCoord * uShape + uView * .02) * 9., g = floor(px), f = fract(px) - .5;
    float s = hash(g + uSpin * 91.);
    f -= (vec2(hash(g + 2.3), hash(g + 5.9)) - .5) * .8;
    sum = vec4(vec3(.018, .026, .055) + vec3(.02, .035, .07) * outTexCoord.y + vec3(.75, .85, 1.) * smoothstep(.045, 0., length(f)) * step(.6, s) * s, 1.);
  }
  float lit = smoothstep(-.45, .9, dot(vec3(p / max(r, .001), 0.), sun));
  float out1 = max(r - 1., 0.), glow = (exp(-out1 * 15.) * .55 + exp(-out1 * 5.) * .2) * smoothstep(1. / uRadius, 1. + .25 * (1. / uRadius - 1.), r); // also under the soft edge of the ball, or there would be a dark line
  if (out1 <= 0.) glow = .75;
  vec3 air = uAir * mix(vec3(1.), uWarm, .7);
  sum.rgb += air * glow * lit;
  sum.a = max(sum.a, glow * lit * .6);
  float ring = 0., back = 1.;
  vec2 q = vec2(p.x * .94 + p.y * .34, (p.y * .94 - p.x * .34) / .24);
  float rr = length(q);
  if (uRing > 0.) {
    float band = smoothstep(1.32, 1.4, rr) * smoothstep(2.05, 1.9, rr);
    ring = band * (.4 + .35 * sin(rr * 46.) * sin(rr * 17.) + .2) * uRing;
    back = q.y > 0. ? 1. : 0.;
    vec3 tint = mix(vec3(.62, .55, .47), vec3(.9, .82, .7), .5 + .5 * sin(rr * 31.)) * (.35 + .65 * lit) * uWarm;
    if (back > .5 || r > 1.) sum = mix(sum, vec4(tint, 1.), clamp(ring, 0., 1.) * .8);
  }
  if (r < 1.) {
    vec3 n = vec3(p, sqrt(1. - r * r));
    float ct = cos(uTilt), st = sin(uTilt), cl = cos(uLean), sl = sin(uLean), big = smoothstep(260., 900., uPixels * uRadius * .5);
    vec3 m = vec3(n.x, n.y * cl - n.z * sl, n.z * cl + n.y * sl); // lean: you look down on its middle, not on its pole, where the map is drawn out
    m = vec3(m.x * ct + m.y * st, -m.x * st + m.y * ct, m.z);
    vec2 at = place(m) + vec2(uSpin, 0.);
    float cosy = max(.25, sqrt(1. - m.y * m.y)), fine = 0., grain = 0.;
    vec2 toSun = vec2(sun.x * ct + sun.y * st, -sun.x * st + sun.y * ct) * vec2(.5 / cosy, 1.);
    if (big > 0.) { // so near, the map alone would be blurred
      float a = uSpin * 6.2831853;
      vec3 w = vec3(m.x * cos(a) + m.z * sin(a), m.y, m.z * cos(a) - m.x * sin(a));
      grain = (n3(w * 74.) * .5 + n3(w * 151.) * .3 + n3(w * 330.) * .2 - .5) * big;
      fine = (n3(w * 38. + uTime * .01) * .5 + n3(w * 83.) * .3 + n3(w * 190.) * .2 - .5) * big;
    }
    vec3 ground = around(uMap, at, uDetail) * (1. + grain * .5);
    float rise = lum(around(uMap, at - toSun * .006, uDetail + 2.6)) - lum(around(uMap, at + toSun * .006, uDetail + 2.6)); // the side that looks to the sun is brighter: broad mountains, the small ones are in the picture
    float day = dot(n, sun);
    float light = smoothstep(-.12, .5, day) * (.4 + .68 * max(day, 0.));
    float sea = smoothstep(.015, .12, ground.b - ground.r) * (1. - smoothstep(.45, .75, lum(ground)));
    vec3 c = ground * (1. + clamp(rise * 1.5, -.3, .3));
    float shine = pow(max(dot(reflect(-sun, n), vec3(0., 0., 1.)), 0.), 70.) * sea;
    vec2 drift = at + vec2(uTime * .0006, 0.);
    float cloud = lum(around(uClouds, drift, uDetail)) + fine * .3, ahead = lum(around(uClouds, drift + toSun * .008, uDetail)) + fine * .3;
    float low = 1. - uCloud, thick = smoothstep(low * .8, low * .8 + .42, cloud + uCloud * uCloud * .55), shade = smoothstep(low * .8, low * .8 + .42, ahead + uCloud * uCloud * .55);
    if (big > 0. && uVeil < 1.) { // near you the map says only where there are clouds. Noise makes them, soft and torn at their edges
      float blur = log2(uPixels * uRadius * .5 * 6.283 / 2048.), a = uSpin * 6.2831853 + uTime * .0038;
      vec3 w = vec3(m.x * cos(a) + m.z * sin(a), m.y, m.z * cos(a) - m.x * sin(a)), v = w + (n3(w * 7.) - .5) * .06;
      float puff = n3(v * 11.) * .3 + n3(v * 24. + 5.) * .26 + n3(v * 51.) * .2 + n3(v * 107.) * .14 + n3(v * 229.) * .1 - .5;
      float here = lum(around(uClouds, drift, blur + 2.4)) * .75 + cloud * .25, there = lum(around(uClouds, drift + toSun * .006, blur + 3.2));
      float much = here * 1.5 + puff * 1.25 - low * .62 + .1, soft = smoothstep(.02, .78, much);
      thick = mix(thick, soft * (.45 + .55 * soft), big);
      shade = mix(shade, smoothstep(.1, .9, there * 1.5 + puff * .9 - low * .62 + .1) * .8, big);
      vec3 s = vec3(sun.x, sun.y * cl - sun.z * sl, sun.z * cl + sun.y * sl); // the sun in the space of the clouds, for the side of each heap that is in the light
      s = vec3(s.x * ct + s.y * st, -s.x * st + s.y * ct, s.z);
      s = v + vec3(s.x * cos(a) + s.z * sin(a), s.y, s.z * cos(a) - s.x * sin(a)) * .014;
      float heap = (n3(v * 24. + 5.) - n3(s * 24. + 5.)) * .8 + (n3(v * 51.) - n3(s * 51.)) * .6;
      cloud = mix(cloud, .5 * smoothstep(0., 1.3, much), big);
      ahead = mix(ahead, cloud + (there - here) * .35 - heap * .75 + .02, big);
    }
    thick = max(uVeil, thick);
    c *= 1. - .45 * shade * (1. - thick);
    c += vec3(1., .92, .78) * shine * .45 * (1. - thick) * (.6 + .8 * fine);
    vec3 dawn = mix(vec3(1.25, .62, .34), vec3(1.), smoothstep(-.05, .4, day));
    c *= light * dawn;
    vec3 white = mix(vec3(lum(uTone)), uTone, mix(.3, 1., uVeil)) * vec3(.93, .97, 1.) * (.5 + .42 * cloud + 1.3 * clamp(cloud - ahead + .12, 0., .4)) * light * dawn;
    if (uVeil > .01) { // nobody knows what is below: thick clouds in soft bands, and nothing shines through
      float a = uSpin * 6.2831853 + uTime * .004;
      vec3 w = vec3(m.x * cos(a) + m.z * sin(a), m.y, m.z * cos(a) - m.x * sin(a));
      float swirl = fbm(w * 2.1 + uSpin * 7.), kind = fract(uSpin * 7.31), band = fbm(vec3(w.x * 1.7, w.y * mix(2.6, 9., kind) + swirl * mix(4.2, 1.6, kind), w.z * 1.7) + uSpin * 13.), wisp = n3(vec3(w.x * 9., w.y * 30. + swirl * 9., w.z * 9.));
      float much = clamp((band - .5) * 2.1 + .5 + (wisp - .5) * .2 + (cloud - .3) * .16 + fine * .3, 0., 1.);
      vec3 deep = uTone * uTone * vec3(.4, .37, .4), top = mix(uTone, vec3(1.), .28) * .98;
      white = mix(white, mix(deep, top, much) * (.9 + .2 * swirl) * light * dawn, uVeil);
    }
    c = mix(c, white, thick * mix(.94, 1., uVeil));
    float rim = pow(1. - n.z, 2.6);
    vec3 fog = mix(uAir, vec3(.78, .72, .38), uHaze);
    c = mix(c, fog * light * 1.05, uHaze * (.34 + .4 * rim));
    c += fog * rim * (.25 + .95 * smoothstep(-.3, .6, day)) * (1. - .8 * clamp(c, 0., 1.)); // on bright ground the air adds little, or it would all turn white
    c *= uWarm;
    c += mix(ground, uTone * (.3 + .4 * cloud), uVeil) * vec3(.05, .07, .12) * (1. - thick * .5); // a little light from the stars, so the night side is not a hole
    if (uLamp.z > 0.) {
      vec3 home = normalize(vec3(uLamp.x, uLamp.y, sqrt(max(.05, 1. - dot(uLamp.xy, uLamp.xy)))));
      float far = distance(n, home);
      float lamp = big < 1. ? lamps(n.xy * 74., far) * (1. - big) : 0.;
      if (big > 0.) lamp += lamps(n.xy * 250., far * 1.7) * big * (1. - sea) * mix(1., .6, smoothstep(0., .4, day)); // so near, it is a small town
      c += vec3(1., .72, .34) * (lamp * 1.5 + smoothstep(.2, 0., far) * mix(.28, .07, big) * (.9 + .1 * sin(uTime * 2.))) * uLamp.z * (1. - thick * mix(.3, .8, big));
    }
    float solid = smoothstep(1., 1. - edge, r);
    sum.rgb = mix(sum.rgb, c, solid);
    sum.a = max(sum.a, solid);
    if (uRing > 0. && back < .5) {
      vec3 tint = mix(vec3(.62, .55, .47), vec3(.9, .82, .7), .5 + .5 * sin(rr * 31.)) * (.4 + .6 * lit) * uWarm;
      sum = mix(sum, vec4(tint, 1.), clamp(ring, 0., 1.) * .8);
    }
  }
  sum.rgb *= uLit;
  gl_FragColor = sum * uFade;
}
`

/**
 * An asteroid: a real lump. A ray looks for its surface: a ball that is squeezed, dented and full of holes. uPits: where the big craters are, and how big. It has no air, so its night side is black.
 * uRadius: of the lump, in half heights of the quad. uTurn: how it has tumbled. Small stones fly around it.
 */
export const ROCK = `${HEAD}${NOISE}
uniform sampler2D uMap;
uniform vec3 uSun;
uniform vec3 uWarm;
uniform float uRadius;
uniform float uPixels;
uniform vec3 uTurn;
uniform vec4 uPits[5];
uniform float uSeed;
uniform float uLit;
uniform float uBack;
uniform vec2 uShape;
uniform vec2 uAt;
uniform vec2 uView;
mat3 tumble(vec3 a) {
  vec3 s = sin(a), c = cos(a);
  return mat3(c.y * c.z, c.y * s.z, -s.y, s.x * s.y * c.z - c.x * s.z, s.x * s.y * s.z + c.x * c.z, s.x * c.y, c.x * s.y * c.z + s.x * s.z, c.x * s.y * s.z - s.x * c.z, c.x * c.y);
}
float lump(vec3 p) { // how far it is to the surface, more or less
  float d = length(p * vec3(1., 1.3, 1.14)) - .84 - (dot(sin(p * 1.9 + uSeed), cos(p.zxy * 1.6 + uSeed * 1.7)) * .15 + dot(sin(p * 4.3 + uSeed * 2.3), cos(p.yzx * 3.7 + uSeed)) * .06) * (1. - .75 * smoothstep(.15, .62, abs(p.y))); // its upper side is not too rough, because a ship may stand over it. Waves instead of noise: this runs up to forty times for each pixel
  for (int i = 0; i < 5; i++) {
    vec4 pit = uPits[i];
    vec3 v = p - pit.xyz;
    float xx = dot(v, v) / (pit.w * pit.w);
    if (xx < 1.9) { float edge = sqrt(xx) - 1.02; d += pit.w * (.3 - .24 * pit.w) * (1. - smoothstep(.12, 1., xx) - .36 * exp(-edge * edge * 38.)); }
  }
  return d;
}
float pocks(vec3 p) { // many small craters, one in most cells. Each fits into its cell, so nobody has to look at the cells around it
  vec3 g = floor(p), f = p - g - .5;
  vec2 k = g.xy + g.z * vec2(37.3, 17.9) + uSeed;
  float h = hash(k), w = .09 + .17 * h * h, x = length(f - (vec3(h, hash(k + 3.1), hash(k + 7.7)) - .5) * .26) / w;
  return x < 1.4 && h > .2 ? w * (.5 * (1. - smoothstep(.15, 1., x * x)) - .16 * exp(-(x - 1.02) * (x - 1.02) * 34.)) : 0.;
}
const mat3 ASKEW = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6);
vec3 skinOf(vec3 p, vec3 w, float k) { // the map from three sides. Only its middle: at its poles it is drawn out
#define SIDE(q) texture2D(uMap, vec2(abs(mod(q.x * .5 * k + .3, 2.) - 1.), .24 + .52 * abs(mod(q.y * k + .4, 2.) - 1.))).rgb
  return SIDE(p.zy) * w.x + SIDE(p.xz) * w.y + SIDE(p.xy) * w.z;
}
float close(vec3 p, float big) {
  float d = lump(p) - dot(sin(p * 9.1 + uSeed), cos(p.zxy * 8.3)) * .012 - (n3(p * 9. + 3.) - .5) * .05 - (n3(p * 23.) - .5) * .022;
  if (big > 0.) { vec3 q = ASKEW * p, s = ASKEW * q; d += (pocks(p * 2.3 + .4) * .42 + pocks(q * 4.1) * .24 + pocks(s * 7.9 + 2.) * .125 + pocks(q.zxy * 17.) * .058 + pocks(s.yzx * 37.) * .026 - (n3(p * 71.) - .5) * .009) * big; }
  return d;
}
vec3 stone(vec2 p, vec3 sun, out float cover) { // the small ones: flat lumps with light on them
  vec3 c = vec3(0.);
  cover = 0.;
  for (int i = 0; i < 6; i++) {
    float k = float(i), h = hash(vec2(k, uSeed)), a = k * 2.4 + uSeed + uTime * (.05 + .05 * h), far = 1.35 + .5 * hash(vec2(k + 3., uSeed)), big = .02 + .034 * h * h;
    vec3 at = vec3(cos(a) * far, sin(a) * far * (.22 + .3 * h) + (h - .5) * .5, sin(a));
    if (at.z < 0. && length(at.xy) < .95) continue;
    vec2 v = (p - at.xy) / big;
    if (dot(v, v) > 1.8) continue; // nearly every pixel leaves here
    float r = length(v), size = .6 + .62 * n3(vec3(v / max(r, .01) * 1.6, k * 3. + uTime * .12)), e = 2.5 / (uPixels * uRadius * big);
    float in1 = smoothstep(size + e, size - e, r);
    if (in1 <= 0.) continue;
    vec3 n = normalize(vec3(v / size, sqrt(max(.05, 1. - r * r / size / size))) + (vec3(n3(vec3(v * 2.6, k)), n3(vec3(v * 2.6, k + 9.)), .5) - .5) * 1.5);
    c = mix(c, vec3(.5, .47, .44) * (max(dot(n, sun), 0.) * 1.2 + .012) * (.6 + .8 * n3(vec3(v * 7., k))), in1);
    cover = max(cover, in1);
  }
  return c;
}
void main() {
  vec2 p = ((outTexCoord - .5) * uShape - uAt) * 2. / uRadius;
  vec3 sun = normalize(vec3(uSun.xy, uSun.z * .55)); // harder from the side than on a world with air
  vec4 sum = vec4(0.);
  if (uBack > 0.) {
    vec2 px = (outTexCoord * uShape + uView * .02) * 9., g = floor(px), f = fract(px) - .5;
    float s = hash(g + uSeed);
    f -= (vec2(hash(g + 2.3), hash(g + 5.9)) - .5) * .8;
    sum = vec4(vec3(.018, .026, .055) + vec3(.02, .035, .07) * outTexCoord.y + vec3(.75, .85, 1.) * smoothstep(.045, 0., length(f)) * step(.6, s) * s, 1.);
  }
  float cover;
  vec3 small = stone(p, sun, cover) * uWarm;
  sum = mix(sum, vec4(small, 1.), cover);
  float r2 = dot(p, p);
  if (r2 < 1.35) {
    mat3 way = tumble(uTurn);
    float reach = sqrt(1.35 - r2), t = 0., d = 0., near = 9.;
    vec3 from = way * vec3(p, reach), dir = way * vec3(0., 0., -1.), at = from;
    for (int i = 0; i < 18; i++) {
      d = lump(at);
      near = min(near, d);
      if (d < .005 || t > 2. * reach) break;
      t += d * .84;
      at = from + dir * t;
    }
    float one = 2. / (uPixels * uRadius), solid = smoothstep(.012 + one * 1.5, .004, near);
    if (solid > 0. && t < 2. * reach + .1) {
      float big = smoothstep(26., 90., uPixels * uRadius * .5), e = max(.0035, one * .9), c0 = close(at, big);
      vec3 n = normalize(vec3(close(at + vec3(e, 0., 0.), big), close(at + vec3(0., e, 0.), big), close(at + vec3(0., 0., e), big)) - c0), s = way * sun, w = abs(n); // in its own space
      w = w * w * w; w /= w.x + w.y + w.z;
      vec3 skin = skinOf(at, w, .55);
      vec3 fine = skinOf(at + 3.1, w, 2.4);
      skin = mix(skin, skin * (.35 + lum(fine) * 2.1), .75 * big * (1. - .8 * big));
      float dust = fbm(at * 4.3 + uSeed), dirt = fbm(at * 19. + dust * 2.);
      skin = mix(skin, mix(vec3(.2, .185, .17), vec3(.47, .44, .4), smoothstep(.3, .7, dust * .55 + dirt * .45)), .74 * big); // near by the map would look brushed: dust and gravel instead
      skin *= 1. + ((n3(at * 88.) - .5) * .42 + (n3(at * 203.) - .5) * .4) * big;
      float day = dot(n, s), shade = 1.;
      if (day > 0.) { float far = .05; for (int i = 0; i < 5; i++) { float h = lump(at + s * far); shade = min(shade, .5 + h * 9. / (.2 + far)); if (shade <= 0. || far > 1.) break; far += max(.07, h); } shade = clamp(shade, 0., 1.); }
      float deep = clamp(lump(at * .94) * 6. + 1.35, .45, 1.15); // the bottom of a hole gets less light
      vec3 c = (skin * .55 + lum(skin) * vec3(.62, .57, .52)) * (max(day, 0.) * shade * mix(1.75, .95, big) * deep) * uWarm;
      c += skin * vec3(.012, .015, .024) * (.6 + .4 * n.y);
      sum = mix(sum, vec4(c, 1.), solid);
    }
  }
  sum.rgb *= uLit;
  gl_FragColor = sum * uFade;
}
`

/** What every sun begins with. uSolar: how big its ball is, in half sizes of the quad. uPixels: the same in pixels. uDown: how steeply you look down on the plane of its worlds, as a sine. q: from -1 to 1 on the quad. p: in radii of the ball. */
const SUNNY = `${HEAD}${NOISE}
uniform float uSolar;
uniform float uPixels;
uniform float uDown;
uniform vec3 uDull;
vec3 ember(vec3 c) { return uDull.r > .99 ? c : c * mix(c, vec3(lum(c)), .25) * uDull; } // one that you flew past: only its heart still glows. Less light alone would make a flat brown disc of it
float line(float across, float along, float wide, float far) { return exp(-abs(across) / wide) * exp(-abs(along) / far); }
vec3 film(vec3 c) { float m = max(c.r, max(c.g, c.b)); vec3 x = c / max(m, 1.); return mix(x, min(x * 1.7 + .12, 1.), 1. - exp((1. - max(m, 1.)) * .8)); } // too much light turns pale like on film, and does not change its colour
vec3 halo(vec2 q) { float h = (length(q) - .56) / .035; return (.5 + .5 * cos(vec3(0., 2.1, 4.2) + h * 1.9)) * exp(-h * h * .7) * .03; } // the ring that a filter draws, with the colours of a rainbow
`
const YELLOW = `${SUNNY}
void main() {
  vec2 q = (outTexCoord - .5) * 2., p = q / uSolar;
  float r = length(p), o = max(r - 1., 0.), end = smoothstep(1., .3, length(q)), near = smoothstep(9., 40., uPixels);
  vec3 d = vec3(p / max(r, .001), 0.);
  float rays = n3(vec3(d.xy * 2.7, uTime * .05)) * .6 + n3(vec3(d.xy * 7.5, o * .3 - uTime * .08)) * .4, breath = 1. + .05 * sin(uTime * .7) + .03 * sin(uTime * 1.9);
  vec3 c = vec3(1., .56, .2) * exp(-o * 2.1) * 1.05 + vec3(1., .46, .16) * exp(-o * .5) * (.1 + .44 * rays) * breath + vec3(.8, .42, .2) * .1 / (1. + o * o * .08);
  c += vec3(1., .74, .48) * line(p.y, o, .22, 5.) * .45 + halo(q); // the long line that a lens draws
  float tongue = n3(vec3(d.xy * 5.5, uTime * .1 + 3.)), high = pow(tongue, 3.) * .62; // fire that stands up from its edge
  c += vec3(1., .42, .12) * smoothstep(high, high * .2, o) * (.35 + .9 * n3(vec3(d.xy * 26., o * 9. - uTime * .35))) * step(.02, high) * .8 * near;
  float ball = smoothstep(1.025, .965, r);
  if (r < 1.03) {
    float mu = sqrt(max(0., 1. - min(r * r, 1.)));
    vec3 n = vec3(p, mu);
    n.xz *= turn(uTime * .02);
    float warp = n3(n * 4. + uTime * .05), cells = 1. - abs(2. * n3(n * 19. + warp * 2. + vec3(0., 0., uTime * .11)) - 1.), grain = n3(n * 47. - uTime * .16);
    float heat = pow(mu, .62) * (.74 + .16 * near) + near * smoothstep(0., .5, mu) * ((cells - .62) * .3 + (grain - .5) * .22 * smoothstep(50., 150., uPixels) + (warp - .5) * .5);
    vec3 s = mix(mix(vec3(.9, .26, .04), vec3(1., .6, .17), smoothstep(.0, .46, heat)), vec3(1., .95, .8), smoothstep(.42, 1.04, heat)) * 1.05;
    s = mix(s, c, pow(1. - mu, 2.6)); // its edge melts into the light around it
    c = mix(c, s, ball);
  }
  gl_FragColor = vec4(ember(film(c)) * end, ball) * uFade;
}
`
const RED = `${SUNNY}
float arch(vec2 p, float a, float big, float t) { // a loop of fire that stands on its edge
  vec2 at = vec2(cos(a), sin(a)), v = p - at * .97;
  v = vec2(dot(v, vec2(-at.y, at.x)), dot(v, at));
  v.y /= 1.35;
  float r = length(v) + (n3(vec3(v * 9., t * .6)) - .5) * .05, wide = .02 + .05 * smoothstep(0., big, v.y);
  return exp(-pow((r - big) / wide, 2.)) * step(0., v.y) * (.45 + .8 * n3(vec3(v * 16., t * 1.3)));
}
void main() {
  vec2 q = (outTexCoord - .5) * 2., p = q / uSolar;
  float r = length(p), o = max(r - 1., 0.), end = smoothstep(1., .25, length(q)), near = smoothstep(9., 40., uPixels), breath = 1. + .1 * sin(uTime * .45) + .05 * sin(uTime * 1.3);
  vec3 d = vec3(p / max(r, .001), 0.);
  float rays = n3(vec3(d.xy * 2.2, uTime * .04)) * .7 + n3(vec3(d.xy * 6., o * .5 - uTime * .06)) * .3;
  vec3 c = vec3(1., .2, .05) * exp(-o * 3.4) * .75 + vec3(.9, .13, .04) * exp(-o * .9) * (.08 + .42 * rays) * breath + vec3(.5, .08, .04) * .12 / (1. + o * o * .4);
  float high = pow(n3(vec3(d.xy * 4.2, uTime * .07)), 2.6) * .5;
  c += vec3(1., .24, .06) * smoothstep(high, high * .1, o) * (.3 + n3(vec3(d.xy * 19., o * 8. - uTime * .3))) * .75 * near;
  for (int i = 0; i < 3; i++) {
    float k = float(i), t = uTime * .06 + k * .37, turnNo = floor(t), life = fract(t), a = 6.2831853 * hash(vec2(turnNo, k)), up = sin(life * 3.14159);
    c += vec3(1., .36, .1) * arch(p, a, .1 + (.16 + .14 * hash(vec2(k, turnNo + 5.))) * sqrt(life), uTime) * up * up * 1.5 * near;
  }
  float ball = smoothstep(1.02, .97, r);
  if (r < 1.02) {
    float mu = sqrt(max(0., 1. - min(r * r, 1.)));
    vec3 n = vec3(p, mu);
    n.xz *= turn(uTime * .012);
    float warp = fbm(n * 2.6 + vec3(0., uTime * .02, 0.)), big = fbm(n * 5.2 + warp * 2.6 + vec3(0., 0., uTime * .035)), thread = 1. - abs(2. * n3(n * 22. + big * 5. + uTime * .05) - 1.), grain = n3(n * 52. - uTime * .08);
    float where = n3(n * 2.7 + 11.) * .72 + n3(n * 9. + 4.) * .22 + thread * .06, spots = smoothstep(.61, .72, where) * smoothstep(.0, .35, mu), rim = smoothstep(.52, .61, where) * (1. - smoothstep(.61, .67, where));
    float heat = .2 + .42 * pow(mu, .7) + near * ((big - .5) * .72 + (thread - .62) * .26 + (grain - .5) * .16) + rim * .12;
    heat *= 1. - .7 * spots * near;
    vec3 s = mix(vec3(.26, .016, .008), vec3(.86, .13, .025), smoothstep(.04, .42, heat));
    s = mix(s, vec3(1.15, .52, .17), smoothstep(.42, .98, heat));
    s = mix(s, c, pow(1. - mu, 3.) * .92);
    c = mix(c, s, ball);
  }
  gl_FragColor = vec4(ember(film(c)) * end, ball) * uFade;
}
`
const BLUE = `${SUNNY}
void main() {
  vec2 q = (outTexCoord - .5) * 2., p = q / uSolar;
  float r = length(p), o = max(r - 1., 0.), end = smoothstep(1., .35, length(q)), near = smoothstep(9., 36., uPixels), flick = 1. + .06 * sin(uTime * 2.3) + .05 * sin(uTime * 5.1);
  vec3 d = vec3(p / max(r, .001), 0.);
  float rays = n3(vec3(d.xy * 9., uTime * .12)), needles = pow(n3(vec3(d.xy * 26., uTime * .07)), 3.);
  vec3 c = vec3(.5, .74, 1.) * exp(-o * 1.5) * 1.25 + vec3(.24, .5, 1.) * exp(-o * .34) * (.2 + .22 * rays + .5 * needles) + vec3(.16, .34, 1.) * .16 / (1. + o * o * .05);
  for (int i = 0; i < 3; i++) { // hard rays, as the mirror of a telescope draws them
    vec2 v = turn(1.0471976 * float(i) + .5236 * 1.) * p;
    c += (vec3(.72, .87, 1.) * line(v.x, v.y, .075, 4.4) + vec3(.3, .55, 1.) * line(v.x, v.y, .3, 5.5) * .35) * flick;
  }
  c += vec3(.5, .75, 1.) * line(p.y, p.x, .09, 6.5) * .5 + halo(q) * 1.6;
  float ball = smoothstep(1.05, .95, r);
  if (r < 1.05) {
    float mu = sqrt(max(0., 1. - min(r * r, 1.)));
    vec3 n = vec3(p, mu);
    float cells = n3(n * 9. + uTime * .3) * .6 + n3(n * 23. - uTime * .4) * .4;
    c = mix(c, mix(vec3(.5, .74, 1.15), vec3(1., 1.03, 1.1), smoothstep(.05, .6, mu + near * (cells - .5) * .5)) * 1.12, ball * (1. - pow(1. - mu, 2.6)));
  }
  gl_FragColor = vec4(ember(c) * end, ball) * uFade;
}
`
/** Two suns so near to each other that they touch: gas flows over from the one to the other, and some of it is thrown out in a spiral. */
const TWO = `${SUNNY}
void main() {
  vec2 q = (outTexCoord - .5) * 2., p = q / uSolar;
  float near = smoothstep(9., 36., uPixels), a = uTime * .28, end = smoothstep(1., .3, length(q)), tip = mix(.3, uDown, .75);
  vec3 way = vec3(cos(a), sin(a) * tip, -sin(a) * sqrt(1. - tip * tip)); // from the middle to the first one. z: towards you
  vec3 c1 = way * .7, c2 = -way * .9;
  float R1 = .86, R2 = .6, d1 = length(p - c1.xy) - R1, d2 = length(p - c2.xy) - R2;
  float k = .5, h = clamp(.5 + .5 * (d2 - d1) / k, 0., 1.), d = mix(d2, d1, h) - k * h * (1. - h), o = max(d, 0.);
  vec3 d3 = vec3(p / max(length(p), .001), 0.);
  float rays = n3(vec3(d3.xy * 2.8, uTime * .06)) * .6 + n3(vec3(d3.xy * 8., -uTime * .1)) * .4;
  vec3 warm = vec3(1., .47, .14), cold = vec3(.42, .62, 1.);
  vec3 c = mix(cold, warm, h) * exp(-o * 2.) * 1.05 + mix(vec3(.45, .58, 1.), vec3(1., .46, .17), h) * exp(-o * .5) * (.1 + .42 * rays) + vec3(.62, .42, .42) * .09 / (1. + o * o * .1);
  vec2 flat2 = vec2(p.x, p.y / tip); // gas that both of them throw out
  float rad = length(flat2), arm = cos(atan(flat2.y, flat2.x) - a + 2.6 * log(max(rad, .3)) - .5);
  c += mix(vec3(1., .5, .22), vec3(.55, .68, 1.), smoothstep(-.6, .6, dot(flat2, c2.xy - c1.xy))) * pow(arm * arm, 4.) * smoothstep(1.2, 2., rad) * exp(-(rad - 1.4) * .62) * .85 * (.35 + n3(vec3(flat2 * 2.6, uTime * .2)));
  c += vec3(1., .8, .66) * line(p.y, max(abs(p.x) - 1.2, 0.), .16, 4.6) * .3 + halo(q);
  float ball = smoothstep(.02, -.03, d);
  if (d < .03) {
    float front = way.z > 0. ? smoothstep(.12, -.1, d1) : 1. - smoothstep(.12, -.1, d2), share = mix(h, front, smoothstep(.35, .85, abs(way.z))), mu = sqrt(clamp(1. - pow(1. + d / mix(R2, R1, share), 2.), 0., 1.)); // whoever is in front covers the other one
    vec3 n = vec3(p, mu + share * 5.);
    float cells = 1. - abs(2. * n3(n * 11. + vec3(0., 0., uTime * .13)) - 1.), grain = n3(n * 27. - uTime * .2), touch = exp(-pow((d1 - d2) / .3, 2.)) * (1. - smoothstep(.5, .95, abs(way.z))), heat = pow(mu, .55) * .95 + near * ((cells - .62) * .26 + (grain - .5) * .18) + touch * .3;
    vec3 one = mix(mix(vec3(1., .3, .06), vec3(1.03, .6, .18), smoothstep(0., .5, heat)), vec3(1.04, .95, .78), smoothstep(.42, 1.05, heat));
    vec3 two = mix(mix(vec3(.24, .42, 1.05), vec3(.5, .72, 1.1), smoothstep(0., .4, heat)), vec3(1., 1.03, 1.12), smoothstep(.36, .85, heat));
    c = mix(c, mix(two, one, share) * 1.05 + vec3(.8, .66, .6) * touch * .4, ball * (1. - pow(1. - mu, 2.6))); // where they touch it is brightest
  }
  gl_FragColor = vec4(ember(film(c)) * end, ball) * uFade;
}
`
/** What is left of a dead sun: a tiny ball that turns and turns, and its light goes around in two beams, like that of a lighthouse. Around it hangs the shell that it has thrown off. */
const DEAD = `${SUNNY}
float beam(vec2 p, vec3 dir, float seed) {
  float flat1 = length(dir.xy);
  vec2 d = dir.xy / max(flat1, .001);
  float along = dot(p, d), across = abs(p.x * d.y - p.y * d.x), wide = .16 + along * .1;
  if (along < 0.) return 0.;
  return exp(-pow(across / wide, 2.) * 1.6) * exp(-along * .05 / max(flat1, .12)) * smoothstep(0., 1.4, along) * (.62 + .5 * n3(vec3(along * .5 - uTime * 3., across * 2., seed))) * (.35 + .65 * flat1) * (1. + .5 * dir.z);
}
void main() {
  vec2 q = (outTexCoord - .5) * 2., p = q / uSolar;
  float r = length(p), o = max(r - 1., 0.), Q = length(q), end = smoothstep(1., .55, Q), a = uTime * .95, tilt = .5;
  vec3 dir = vec3(cos(a) * .86, .0, sin(a) * .86) + vec3(-.22, .46, 0.); // it turns around an axis that leans
  dir = normalize(dir);
  float flash = pow(max(dir.z, 0.), 7.) + pow(max(-dir.z, 0.), 7.) * .5, pulse = .8 + .2 * sin(uTime * 19.);
  vec3 c = vec3(.74, .88, 1.) * exp(-o * .42) * (.85 + 1.2 * flash) + vec3(.3, .55, 1.) * exp(-o * .11) * (.16 + .3 * flash);
  c += vec3(.62, .84, 1.) * (beam(p, dir, 1.) + beam(p, -dir, 5.)) * .95 * pulse;
  c += vec3(.8, .92, 1.) * line(p.y, p.x, .16, 9.) * (.5 + .8 * flash);
  float R = .6 + .05 * (n3(vec3(q * 2.2, 4.)) - .5), rim = exp(-pow((Q - R) / .055, 2.)), inside = smoothstep(R + .02, R - .3, Q) * smoothstep(.0, R, Q); // the shell: threads of gas
  float threads = pow(1. - abs(2. * fbm(vec3(q * 5.5, uTime * .012)) - 1.), 5.), fine = pow(1. - abs(2. * n3(vec3(q * 17., 3. + uTime * .02)) - 1.), 3.);
  c += (vec3(.95, .26, .2) * rim * (.12 + .9 * threads) + vec3(.16, .62, .66) * exp(-pow((Q - R + .06) / .07, 2.)) * (.1 + .7 * threads * fine) + vec3(.2, .34, .52) * inside * (.05 + .22 * threads)) * .42;
  float ball = smoothstep(1.3, .7, r);
  c = mix(c, vec3(.95, 1.02, 1.12) * (1. + .25 * flash), ball);
  gl_FragColor = vec4(ember(c) * end, ball) * uFade;
}
`
/** A young sun, in the disc of dust from which its worlds are made. The front half of the disc lies before it. */
const YOUNG = `${SUNNY}
float dust(vec2 v, float rad) { // how thick it is there. What is near the sun goes around faster
  float a = atan(v.y, v.x), s = 0., t = uTime * .55 / pow(max(rad, .6), 1.5);
  for (int i = 0; i < 2; i++) { // two layers that take turns, so that it never winds up
    float f = fract(uTime * .021 + float(i) * .5), b = a - (f - .5) * 47. * .55 / pow(max(rad, .6), 1.5);
    s += (1. - abs(2. * f - 1.)) * (fbm(vec3(cos(b) * rad * .9, sin(b) * rad * .9, float(i) * 9. + rad * .8)) * .65 + n3(vec3(cos(b) * 3., sin(b) * 3., rad * 5.)) * .35);
  }
  float rings = .72 + .28 * sin(rad * 5.4 + 1.) * smoothstep(1.4, 2.4, rad);
  float gap = 1. - .78 * exp(-pow((rad - 2.55) / .13, 2.)) - .6 * exp(-pow((rad - 3.62) / .16, 2.)) - .4 * exp(-pow((rad - 1.86) / .07, 2.));
  return clamp(s * 1.9 - .3, .08, 1.) * rings * gap * smoothstep(1.12, 1.4, rad) * smoothstep(5.6, 3.9, rad);
}
void main() {
  vec2 q = (outTexCoord - .5) * 2., p = q / uSolar;
  float r = length(p), o = max(r - 1., 0.), end = smoothstep(1., .5, length(q)), near = smoothstep(9., 36., uPixels), tip = max(uDown, .13), breath = 1. + .08 * sin(uTime * .8);
  vec3 d = vec3(p / max(r, .001), 0.);
  float mist = fbm(vec3(p * .5, uTime * .02)), wide = exp(-pow(p.y / (tip * 3.4 + .7), 2.)) * exp(-pow(p.x / 4.6, 2.));
  vec3 c = vec3(1., .62, .3) * exp(-o * 1.7) * 1.05 * breath + vec3(1., .4, .16) * exp(-o * .55) * (.16 + .3 * mist) + vec3(.62, .26, .2) * wide * (.06 + .5 * mist * mist) + vec3(.5, .3, .4) * .05 / (1. + o * o * .05);
  c += vec3(.5, .68, 1.) * exp(-abs(p.x) / (.12 + abs(p.y) * .06)) * exp(-abs(p.y) * .42) * smoothstep(.8, 1.6, abs(p.y)) * .34 * (.6 + .6 * n3(vec3(p.x * 4., abs(p.y) * 1.6 - uTime * 1.2, 2.))); // gas that it blows out, up and down
  float mu = sqrt(max(0., 1. - min(r * r, 1.))), ball = smoothstep(1.03, .97, r);
  if (r < 1.03) {
    vec3 n = vec3(p, mu);
    float cells = 1. - abs(2. * n3(n * 13. + uTime * .16) - 1.), grain = n3(n * 31. - uTime * .2);
    c = mix(c, mix(vec3(1., .5, .16), vec3(1.03, .92, .72), smoothstep(.1, .9, pow(mu, .6) + near * mu * ((cells - .6) * .3 + (grain - .5) * .3 * smoothstep(60., 160., uPixels)))) * 1.05, ball * (1. - pow(1. - mu, 2.4)));
  }
  vec2 v = vec2(p.x, p.y / tip);
  float rad = length(v), cover = ball;
  if (rad < 5.6 && (r > .99 || p.y < 0.)) {
    float much = dust(v, rad), hot = exp(-(rad - 1.1) * .62), side = 1. + .3 * p.x / max(rad, 1.);
    vec3 gas = mix(mix(vec3(.42, .17, .13), vec3(1., .45, .16), smoothstep(.08, .5, hot)), vec3(1.08, .88, .6), smoothstep(.5, 1., hot)) * (.55 + 1.35 * hot) * side;
    float thick = clamp(much * 1.15, 0., .95) * mix(1., .25 + .75 * smoothstep(3., 1.4, rad), ball); // in front of the sun itself it is only a haze
    c = mix(c, c * .2 + gas * (.3 + much * 1.1), thick);
    cover = max(ball * (1. - thick * .2), thick * .85);
  }
  gl_FragColor = vec4(ember(film(c)) * end, cover * end) * uFade;
}
`
/** One source for each kind of sun. ours: the sun of Earth. */
export const SUNS: Record<Sun | 'ours', string> = { ours: YELLOW, yellow: YELLOW, red: RED, blue: BLUE, two: TWO, dead: DEAD, young: YOUNG }
/** How many radii of its ball a quad must reach, so that its light ends softly. */
export const REACH: Record<Sun | 'ours', number> = { ours: 13, yellow: 13, red: 7, blue: 17, two: 11, dead: 46, young: 10 }

/**
 * The lines on which the worlds of one sun go around it. They stay sharp however you look at them. Dust shines near the sun, and around our own sun lies a belt of stones.
 * uFrom: the left lower corner of the quad in the window, in pixels from its left lower corner. uEye: the place that the camera looks at, seen from this sun, which way, and how steeply down. uLens: how far away, where that place lies in the window, and the lens in pixels.
 * uRing: how far out each line is, how bright, how much of it is only a dotted line, and how warm its colour is.
 */
export const PLANE = `${HEAD}
uniform vec2 uSize;
uniform vec2 uFrom;
uniform vec4 uEye;
uniform vec4 uLens;
uniform vec4 uRing[4];
uniform vec2 uBelt;
uniform float uDust;
uniform vec3 uWarm;
void main() {
  vec2 px = uFrom + outTexCoord * uSize;
  float a = (px.x - uLens.y) / uLens.w, b = (px.y - uLens.z) / uLens.w, sp = sin(uEye.w), cp = cos(uEye.w), down = sp - b * cp;
  if (down < .002) discard;
  float t = uLens.x * sp / down, cy = cos(uEye.z), sy = sin(uEye.z);
  vec2 near = vec2(a * t, -uLens.x * cp + t * (b * sp + cp)), at = uEye.xy + vec2(near.x * cy - near.y * sy, near.x * sy + near.y * cy);
  float r = length(at), angle = atan(at.y, at.x), one = max(length(vec2(dFdx(r), dFdy(r))), .00001); // how much one pixel is, out there
  if (r > 3.4) discard;
  vec3 c = vec3(0.);
  for (int i = 0; i < 4; i++) {
    vec4 ring = uRing[i];
    if (ring.x <= 0.) continue;
    float far = abs(r - ring.x) / one, dots = smoothstep(.0, .12, abs(fract(angle * ring.x * 7.) - .5) - .16);
    float line = smoothstep(1.35, .35, far) + exp(-far * .22) * .16;
    c += mix(vec3(.42, .56, .86), vec3(1., .7, .32), ring.w) * line * ring.y * mix(1., dots, ring.z) / (1. + one * 5.);
  }
  c += uWarm * (exp(-r * 1.5) * .4 + exp(-r * .8) * .1) * smoothstep(3.4, 2.2, r) * uDust * (.76 + .24 * hash(floor(px * .7)));
  float belt = smoothstep(uBelt.x, uBelt.x + .1, r) * smoothstep(uBelt.y, uBelt.y - .1, r);
  if (belt > 0.) {
    c += vec3(.5, .46, .42) * belt * .045;
    for (int i = 0; i < 3; i++) {
      float n = float(i), rows = 9. + 7. * n, around = floor((90. + 70. * n) * (.6 + r * .35));
      vec2 g = vec2(floor((angle / 6.2831853 + .5) * around), floor(r * rows)), f = vec2(fract((angle / 6.2831853 + .5) * around), fract(r * rows)) - .5;
      float h = hash(g + n * 17.3), big = (.05 + .11 * h * h);
      f -= (vec2(hash(g + 3.1), hash(g + 8.7)) - .5) * .7;
      float size = length(f * vec2(6.2831853 * r / around, 1. / rows)), edge = max(one * .9, big / rows * .5);
      c += vec3(.86, .76, .66) * smoothstep(edge, edge * .3, size) * step(.45, h) * belt * (.28 + .5 * h) * min(1., big / rows / one) * min(1., 2.2 * one * rows / big); // a stone right in front of you is only dust
    }
  }
  gl_FragColor = vec4(c, 0.) * uFade;
}
`

/**
 * The black hole. Every ray of light is followed on its way past it, as gravity bends it: so the disc of gas behind it shows above and below it, although it is flat.
 * All lengths are radii of the hole itself. What you see as a black disc is 2.6 of them wide, because light that comes nearer never gets out. The sky around it is bent by SKY.
 * uShape: how wide the quad is for a height of 1. uRadius: of the black disc, in half heights. uTip: how steeply you look down on the disc of gas, as a sine. uRoll: how far all of it leans. uGas: how bright it is.
 */
export const HOLE = `${HEAD}${NOISE}
uniform vec2 uShape;
uniform float uRadius;
uniform float uPixels;
uniform float uTip;
uniform float uRoll;
uniform float uGas;
const float WIDE = 10.5;
vec4 gas(vec3 at, vec3 up, vec3 ray) { // what shines at this place of the disc
  float r = length(at);
  if (r < 2.35 || r > WIDE) return vec4(0.);
  vec3 x = vec3(1., 0., 0.), y = cross(up, x);
  float a = atan(dot(at, y), dot(at, x)), s = 0., fast = 2.6 / pow(r, 1.5);
  for (int i = 0; i < 2; i++) { // two layers that take turns, so that it never winds up
    float f = fract(uTime * .045 + float(i) * .5), b = a + (f - .5) * 22. * fast;
    vec2 v = vec2(cos(b), sin(b));
    s += (1. - abs(2. * f - 1.)) * (n3(vec3(v * r * .55, r * 1.1 + float(i) * 5.)) * .42 + n3(vec3(v * r * 1.1, r * 3.4)) * .34 + n3(vec3(v * r * 2., r * 8.5)) * .24);
  }
  float in1 = smoothstep(2.35, 3., r), out1 = smoothstep(WIDE, 4.6, r), much = clamp((s - .26) * 2.1, 0., 1.) * in1 * out1;
  float heat = pow(3. / r, 1.15);
  vec3 way = normalize(cross(up, at)) * sqrt(.5 / max(r - 1., .6)); // it runs around the hole nearly as fast as light: what comes towards you is brighter, and whiter
  float towards = sqrt(1. - dot(way, way)) / (1. + dot(way, ray)), bright = pow(towards, 1.75);
  heat *= mix(1., towards, .62);
  vec3 c = mix(mix(vec3(.55, .1, .03), vec3(1., .43, .12), smoothstep(.1, .5, heat)), vec3(1.12, .96, .8), smoothstep(.45, 1.15, heat));
  return vec4(c * (.3 + 1.35 * heat * heat) * bright * (.22 + much), clamp(much * 1.15 + in1 * out1 * .16, 0., 1.));
}
void main() {
  vec2 b = turn(uRoll) * ((outTexCoord - .5) * uShape * 2. / uRadius) * 2.598;
  float bb = dot(b, b), far = sqrt(bb);
  vec3 c = vec3(0.);
  float cover = 0.;
  if (far < WIDE + .5) {
    vec3 at = vec3(b, sqrt(max(WIDE * WIDE + 14. - bb, 0.))), ray = vec3(0., 0., -1.), up = vec3(0., sqrt(1. - uTip * uTip), uTip);
    float was = dot(at, up);
    bool in1 = false;
    int seen = 0;
    for (int i = 0; i < 72; i++) {
      float r2 = dot(at, at), r = sqrt(r2);
      if (r < 1.02) { in1 = true; break; }
      if (r > WIDE + 4. && dot(at, ray) > 0.) break;
      float one = r * .13;
      ray += at * (-1.5 * bb / (r2 * r2 * r)) * one;
      vec3 next = at + ray * one;
      float now = dot(next, up);
      if (was * now < 0. && cover < .97 && seen < 2) { // the third time it is thinner than a pixel. The ring below stands for it
        seen++;
        vec4 g = gas(mix(at, next, was / (was - now)), up, normalize(ray));
        if (seen == 2) g.a *= smoothstep(2.6, 2.74, far);
        c += g.rgb * g.a * (1. - cover);
        cover += g.a * (1. - cover);
      }
      was = now;
      at = next;
    }
    float one = 2.598 * 2. / (uPixels * uRadius);
    cover = max(cover, in1 && far < 2.55 ? 1. : smoothstep(2.598 + one, 2.598 - one, far));
  }
  float ring = abs(far - 2.64), one = 2.598 * 2. / (uPixels * uRadius); // the light that has gone around it, thin and sharp
  c += vec3(1., .84, .62) * (exp(-ring * ring / (.0016 + one * one * .8)) * .8 + exp(-ring * 5.) * .16) * smoothstep(.0, 1., uGas);
  c += vec3(1., .5, .2) * (exp(-abs(far - 3.) * .62) * .1 + exp(-abs(b.y) * 1.5) * exp(-max(far - 5., 0.) * .4) * .07) * (1. - cover * .5); // and the light in the eye of the camera
  float end = smoothstep(1., .82, max(abs(outTexCoord.x - .5), abs(outTexCoord.y - .5)) * 2.);
  c = c * (1.12 / (1. + .32 * max(c.r, max(c.g, c.b)))); // very bright gas keeps its colour
  gl_FragColor = vec4(c * uGas, cover) * end * uFade;
}
`
