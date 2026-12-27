/** Everything in space that a shader draws: the sky, six kinds of sun, worlds, asteroids, the lines around a sun, and the black hole. All of them write premultiplied colour, as Phaser expects it. */
import type { Sun } from '../rules/numbers.ts'
import { HEAD, SHARP } from './shaders.ts'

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
 * Every sun has a sky of its own: the same picture, but turned, in a mirror, moved, and in another colour. uTurnA, uTintA: here. uTurnB, uTintB: where you fly. uShift: how far both are moved. uBlend: how much of the second one you see.
 */
export const SKY = `${HEAD}
uniform sampler2D uSky;
uniform vec2 uSize;
uniform vec2 uView;
uniform float uRun;
uniform float uSpeed;
uniform float uDim;
uniform vec3 uHole;
uniform vec4 uTurnA;
uniform vec4 uTurnB;
uniform vec4 uShift;
uniform vec3 uTintA;
uniform vec3 uTintB;
uniform float uBlend;
vec3 mist(vec2 q, vec4 turn, vec2 shift, vec3 tint) {
  vec2 uv = vec2(dot(q, turn.xy), dot(q, turn.zw)) * vec2(.45, .9) + .5 + shift;
  uv = abs(mod(uv + 1., 2.) - 1.); // a mirror at every edge, or a bent sky would show where the picture ends
  vec3 c = texture2D(uSky, uv).rgb;
  return (c * 1.25 + c * c * 2.4) * tint;
}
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
  vec2 q = (px / uSize - .5) * (wide > 2. ? vec2(2., 2. / wide) : vec2(wide, 1.)) + uView * vec2(.0133, .0067) + vec2(uRun * .000027, 0.); // in heights of the picture
  vec3 c = uBlend < 1. ? mist(q, uTurnA, uShift.xy, uTintA) : vec3(0.);
  if (uBlend > 0.) c = mix(c, mist(q, uTurnB, uShift.zw, uTintB), uBlend);
  c *= dark;
  c += vec3(.72, .82, 1.) * stars(px + uView * 5. + vec2(uRun * .12, 0.), vec2(150., 74.), .95, 1.) * .8;
  c += vec3(.85, .9, 1.) * stars(px + uView * 11. + vec2(uRun * .34, 0.), vec2(230., 130.), 1.35, 21.);
  c += vec3(1., .95, .86) * stars(px + uView * 22. + vec2(uRun, 0.), vec2(460., 260.), 1.9, 63.);
  gl_FragColor = vec4(c * uDim, 1.) * uFade;
}
`

/**
 * A world as a real ball: a map of its ground around it, light from one side, clouds with shadows, air that glows at the rim, and lamps where people live.
 * uShape: how wide the quad is for a height of 1. uAt: the middle of the ball. uRadius: of the ball, in half heights. uBack: 1 paints a piece of sky behind it.
 * uLamp: where a colony stands (from left to right, from low to high), how bright it is, and 1 if people live everywhere. You see its lamps only where it is night.
 * uFine, uPuff: what ground and clouds look like from near by. No map is big enough for a world that fills the window, so these small things lie over it. uRough: how much of them.
 * uLit: 1 is normal, less is a world that no longer counts. uWarm: the colour of its sun. uVeil: 1 means that nobody knows its ground: clouds cover all of it, and nothing of the map gets into the picture.
 */
export const PLANET = `${HEAD}${NOISE}${SHARP}
uniform sampler2D uMap;
uniform sampler2D uClouds;
uniform sampler2D uFine;
uniform sampler2D uPuff;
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
uniform float uRough;
uniform float uLean;
uniform vec4 uLamp;
uniform float uBack;
uniform float uLit;
uniform vec3 uTone;
uniform vec2 uShape;
uniform vec2 uAt;
uniform vec2 uView;
vec2 place(vec3 n) { return vec2(atan(n.x, n.z) / 6.2831853, asin(clamp(n.y, -1., 1.)) / 3.14159265 + .5); }
vec2 stepX, stepY; // how far it is on the map from this pixel to the next one
vec3 around(sampler2D s, vec2 at, float detail) { return sharp(s, at, stepX * exp2(detail), stepY * exp2(detail)).rgb; }
float puff(vec2 at, float far) { return texture2D(uPuff, at * vec2(far * 2., far)).r - .5; }
float fine(vec2 at, float far, float kind) { // two pieces of it take turns, so that nobody ever sees the same thing twice side by side
  float k = kind * 9., i = floor(k), f = k - i;
  vec2 q = at * vec2(far * 2., far), dx = stepX * vec2(far * 2., far), dy = stepY * vec2(far * 2., far);
  float a = sharp(uFine, q + sin(vec2(3., 7.) * i), dx, dy).r, b = sharp(uFine, q + sin(vec2(3., 7.) * (i + 1.)), dx, dy).r;
  return mix(a, b, smoothstep(.2, .8, f - .4 * (a - b))) - .5;
}
float lamps(vec3 w, float size) { // they stand on the ground. No lamp stands in line with another one
  vec3 at = w * size, g = floor(at), f = at - g - .5;
  float h = hash3(g + 7.7);
  f -= (vec3(h, hash3(g + 3.1), hash3(g + 5.3)) - .5) * .7;
  return exp(-dot(f, f) * 26.) * step(.3, h) * (.35 + h * h);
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
  vec3 n = vec3(p, sqrt(max(1. - r * r, 0.)));
  float ct = cos(uTilt), st = sin(uTilt), cl = cos(uLean), sl = sin(uLean);
  vec3 m = vec3(n.x, n.y * cl - n.z * sl, n.z * cl + n.y * sl); // lean: you look down on its middle, not on its pole, where the map is drawn out
  m = vec3(m.x * ct + m.y * st, -m.x * st + m.y * ct, m.z);
  vec2 at = place(m) + vec2(uSpin, 0.);
  stepX = dFdx(at); stepY = dFdy(at);
  stepX.x -= floor(stepX.x + .5); stepY.x -= floor(stepY.x + .5); // the two ends of the map meet behind the ball. There the place jumps by a whole map, but the ground does not
  if (r < 1.) {
    float radius = uPixels * uRadius * .5, big = smoothstep(260., 900., radius), a = uSpin * 6.2831853, cosy = max(.25, sqrt(1. - m.y * m.y)), h = 0., relief = 0.;
    vec3 w = vec3(m.x * cos(a) + m.z * sin(a), m.y, m.z * cos(a) - m.x * sin(a)); // a place on the ground, in space
    vec3 s = vec3(sun.x, sun.y * cl - sun.z * sl, sun.z * cl + sun.y * sl);
    s = vec3(s.x * ct + s.y * st, -s.x * st + s.y * ct, s.z);
    vec2 toSun = vec2((s.x * m.z - s.z * m.x) / cosy * .5 / cosy, s.y * cosy - m.y * (s.x * m.x + s.z * m.z) / cosy); // on the map
    if (big > 0. && uVeil < 1.) {
      float kind = n3(w * 5.3), more = n3(w * 3.1 + 9.);
      vec2 up = toSun * .00042;
      float one = fine(at, 6., kind), two = fine(at, 17., more);
      h = one * .62 + two * .38;
      relief = one - fine(at + up * 2.2, 6., kind) + (two - fine(at + up, 17., more)) * .8;
    }
    vec2 warp = big * uRough * vec2(h, relief) * .0011; // no coast is a soft line
    vec3 ground = around(uMap, at + warp, uDetail), g1 = around(uMap, at - toSun * .006, uDetail + 2.6), g2 = around(uMap, at + toSun * .006, uDetail + 2.6), wide = (g1 + g2) * .5;
    float rise = lum(g1) - lum(g2); // the side that looks to the sun is brighter: broad mountains, the small ones are in the picture
    ground = max(ground + (ground - wide) * .45 * big, 0.);
    float day = dot(n, sun), light = smoothstep(-.12, .5, day) * (.4 + .68 * max(day, 0.));
    float sea = smoothstep(.015, .12, ground.b - ground.r) * (1. - smoothstep(.45, .75, lum(ground)));
    ground *= 1. + h * uRough * big * mix(1., .25, sea);
    vec3 c = ground * (1. + clamp(rise * 1.5, -.3, .3)) * (1. + clamp(relief * uRough * big * mix(2.1, .5, sea), -.45, .5));
    float shine = pow(max(dot(reflect(-sun, n), vec3(0., 0., 1.)), 0.), 70.) * sea;
    vec2 drift = vec2(at.x + uTilt * 3.567 + uTime * .0006, .97 - abs(.73 - at.y)); // its great storms lie where you see them, not near the pole
    float cloud = lum(around(uClouds, drift, uDetail)), ahead = lum(around(uClouds, drift + toSun * .008, uDetail)), low = 1. - uCloud, soft = 0.;
    float thick = smoothstep(low * .8, low * .8 + .42, cloud + uCloud * uCloud * .55), shade = smoothstep(low * .8, low * .8 + .42, ahead + uCloud * uCloud * .55);
    if (big > 0. && uVeil < 1.) { // near you: the big swirls and bands of the map, smaller ones between them, and heaps that are torn at their edges
      vec2 two = vec2(drift.x * 2. + .19, .5 + (at.y - .62) * 1.7), heaps = vec2(drift.x + uTime * .0002, at.y);
      float torn = puff(heaps, 7.) * .9 + puff(heaps + .37, 19.) * .5, lift = puff(heaps + toSun * .0016, 7.) * .9 + puff(heaps + toSun * .0009 + .37, 19.) * .5;
      float here = max(cloud, lum(around(uClouds, two, 1.)) * .9), there = max(lum(around(uClouds, drift + toSun * .006, 1.)), lum(around(uClouds, two + toSun * .01, 2.)) * .9);
      float some = smoothstep(0., .25, uCloud), much = (here * 1.3 + torn * (.3 + .75 * here) - low * .56 + .08) * some;
      soft = smoothstep(.02, .6, much);
      thick = mix(thick, soft, big);
      shade = mix(shade, smoothstep(.06, .7, (there * 1.3 + lift * (.3 + .75 * there) - low * .56 + .08) * some) * .9, big);
      cloud = mix(cloud, .1 + .34 * smoothstep(0., 1.15, much) + .5 * here, big);
      ahead = mix(ahead, cloud + (there - here) * .25 + (lift - torn) * .5 * (.3 + here), big);
    }
    float tear = 0.; // closed clouds do not fade: they tear open, where they are thin first
    if (uVeil > .01) tear = smoothstep(0., 1., uVeil * 1.7 - .7 * smoothstep(.22, .72, n3(m * 3.1 + uSpin * 9.) * .5 + n3(m * 8.3) * .3 + n3(m * 23.) * .2));
    thick = max(tear, thick);
    c *= 1. - .5 * shade * (1. - thick);
    c += vec3(1., .92, .78) * shine * .45 * (1. - thick) * (.8 + 2. * h);
    vec3 dawn = mix(vec3(1.2, .72, .48), vec3(1.), smoothstep(-.05, .4, day));
    c *= light * dawn;
    vec3 white = mix(vec3(.6 + .4 * lum(uTone)), uTone, uVeil) * vec3(.93, .97, 1.) * (.5 + .42 * cloud + 1.3 * clamp(cloud - ahead + .12, 0., .4)) * light * dawn;
    if (uVeil > .01) { // nobody knows what is below: thick clouds in soft bands, and nothing shines through
      float b = a + uTime * .004, tiny = big > 0. ? (n3(w * 38.) * .5 + n3(w * 83.) * .3 + n3(w * 190.) * .2 - .5) * big : 0.;
      vec3 v = vec3(m.x * cos(b) + m.z * sin(b), m.y, m.z * cos(b) - m.x * sin(b));
      float swirl = fbm(v * 2.1 + uSpin * 7.), kind = fract(uSpin * 7.31), band = fbm(vec3(v.x * 1.7, v.y * mix(2.6, 9., kind) + swirl * mix(4.2, 1.6, kind), v.z * 1.7) + uSpin * 13.), wisp = n3(vec3(v.x * 9., v.y * 30. + swirl * 9., v.z * 9.));
      float much = clamp((band - .5) * 2.1 + .5 + (wisp - .5) * .2 + (cloud - .3) * .16 + tiny * .3, 0., 1.);
      vec3 deep = uTone * mix(.42, .6, cloud), top = mix(uTone, vec3(1.), .2) * .96;
      white = mix(white, mix(deep, top, much) * (.9 + .2 * swirl) * light * dawn, uVeil);
    }
    c = mix(c, white, thick * mix(.94, 1., tear));
    float rim = pow(1. - n.z, 2.6);
    vec3 fog = mix(uAir, vec3(.78, .72, .38), uHaze);
    c = mix(c, fog * light * 1.05, uHaze * (.34 + .4 * rim));
    c += fog * rim * (.25 + .95 * smoothstep(-.3, .6, day)) * (1. - .8 * clamp(c, 0., 1.)); // on bright ground the air adds little, or it would all turn white
    c *= uWarm;
    c += mix(ground, uTone * (.3 + .4 * cloud), uVeil) * vec3(.05, .07, .12) * (1. - thick * .5); // a little light from the stars, so the night side is not a hole
    float night = smoothstep(.12, -.1, day);
    if (uLamp.z > 0. && night > 0.) {
      vec3 home = normalize(vec3(uLamp.xy, sqrt(max(.05, 1. - dot(uLamp.xy, uLamp.xy)))));
      float far = distance(n, home), l = log2(max(radius, 8.) / 5.), size = exp2(floor(l)), land = (1. - smoothstep(.0, .06, wide.b - wide.r) * (1. - smoothstep(.45, .75, lum(wide)))) * (1. - sea);
      float town = mix(smoothstep(.42, .1, far), smoothstep(.5, .68, n3(w * 6.) * .6 + n3(w * 21.) * .4), uLamp.w);
      float some = mix(lamps(w, size), lamps(w, size * 2.), fract(l)) * smoothstep(.35, .6, n3(w * 34.) + town * .3);
      c += vec3(1., .7, .36) * (some * 1.7 + .05 * smoothstep(.3, .8, n3(w * 34.))) * town * land * night * uLamp.z * (1. - thick * .85);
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
 * An asteroid: a real lump. A ray looks for its surface. How far out it lies depends only on the direction from the middle, so no piece of it can hang loose. uForm: how long it is on each side. uPits: where the big craters are, and how big. It has no air, so its night side is black.
 * uRadius: of the lump, in half heights of the quad. uTurn: how it has tumbled. uTone: dark coal, grey, or a little brown. uFine: what stone looks like from near by. Small stones fly around it.
 */
export const ROCK = `${HEAD}${NOISE}
uniform sampler2D uMap;
uniform sampler2D uFine;
uniform vec3 uSun;
uniform vec3 uWarm;
uniform float uRadius;
uniform float uPixels;
uniform vec3 uTurn;
uniform vec3 uForm;
uniform vec4 uPits[5];
uniform vec3 uTone;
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
  float l = length(p);
  vec3 u = p / l;
  float r = .92 / length(u * uForm) + (dot(sin(u * 2.1 + uSeed), cos(u.zxy * 1.7 + uSeed * 1.7)) * .06 + dot(sin(u * 5.3 + uSeed * 2.3), cos(u.yzx * 4.6 + uSeed)) * .03) * (1. - .55 * smoothstep(.5, .95, abs(u.y))) + dot(sin(u * 13.1 + uSeed), cos(u.zxy * 11.7 + uSeed * .7)) * .0075; // its upper side is not too rough, because a ship may stand over it. Waves instead of noise: this runs up to thirty times for each pixel
  for (int i = 0; i < 5; i++) {
    vec4 pit = uPits[i];
    vec3 v = u - pit.xyz;
    float xx = dot(v, v) / (pit.w * pit.w);
    if (xx < 2.2) { float edge = sqrt(xx) - 1.02; r -= pit.w * (.24 - .16 * pit.w) * (1. - smoothstep(.1, 1.05, xx) - .22 * exp(-edge * edge * 26.)); }
  }
  return l - min(r, 1.1);
}
float pocks(vec3 p, float many) { // small craters, old flat ones and fresh deep ones. Each fits into its cell, so nobody has to look at the cells around it
  vec3 g = floor(p), f = p - g - .5;
  float h = hash3(g + uSeed), k = hash3(g.zxy + uSeed + 3.7);
  if (h > many) return 0.;
  h /= many;
  float w = .07 + .23 * h * h, x = length(f - (vec3(k, hash3(g + 9.1), fract(k * 7.3)) - .5) * .3) / w;
  return x < 1.5 ? w * (.12 + .5 * k * k) * (1. - smoothstep(.05, 1.1, x * x) - .3 * exp(-(x - 1.04) * (x - 1.04) * 22.)) : 0.;
}
vec4 rubble(vec3 p, vec3 s, vec3 up, float many) { // stones that lie around: which way they look, or 0 beside them, and how dark their shadow is
  vec3 g = floor(p), f = p - g - .5;
  float h = hash3(g + uSeed + 5.3), k = fract(h * 13.7);
  if (h > many) return vec4(0.);
  vec3 v = f - (vec3(k, fract(h * 31.1), fract(h * 57.9)) - .5) * .5;
  float w = .05 + .15 * k * k, back = -dot(v, s), side = length(v + s * back);
  v -= up * dot(v, up);
  float x = length(v * (.75 + .5 * fract(vec3(h * 5.1, k * 3.3, h * 9.7)))) / (w * (.8 + .4 * n3(v / w * 1.7 + h * 90.)));
  return vec4(x < 1. ? normalize(v / w + up * sqrt(1. - x * x)) : vec3(0.), smoothstep(w * 1.05, w * .5, side) * smoothstep(w * 5., w * .8, back) * smoothstep(w * .1, w * .7, back));
}
const mat3 ASKEW = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6);
vec3 three(sampler2D map, vec3 p, vec3 w, vec2 k) { return texture2D(map, p.zy * k).rgb * w.x + texture2D(map, p.xz * k + .37).rgb * w.y + texture2D(map, p.xy * k + .71).rgb * w.z; } // from three sides
float rough(vec3 p, vec3 w, float big) { // small relief on the lump
  vec3 q = ASKEW * p, s = ASKEW * q;
  float h = lum(three(uMap, p, w, vec2(.34, .68))) * .017 + (three(uFine, p, w, vec2(1.7)).r - .5) * .0048 + (three(uFine, q.zxy + .3, w, vec2(4.6)).r - .5) * .0016 * big;
  return h - (pocks(p * 3.1 + .4, .6) * .34 + pocks(q * 7.3, .7) * .15 + (pocks(s * 17., .6) * .062 + pocks(q.zxy * 39., .6) * .026) * big);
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
    vec3 n = normalize(vec3(v / size, sqrt(max(.05, 1. - r * r / size / size))) + (vec3(n3(vec3(v * 2.6, k)), n3(vec3(v * 2.6, k + 9.)), .5) - .5) * 1.5 + (vec3(n3(vec3(v * 7.3, k)), n3(vec3(v * 7.3, k + 5.)), .5) - .5) * 1.1);
    c = mix(c, uTone * (max(dot(n, sun), 0.) * 1.2 + .012) * (.6 + .8 * n3(vec3(v * 7., k))), in1);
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
  if (r2 < 1.21) {
    mat3 way = tumble(uTurn);
    float reach = sqrt(1.21 - r2), t = 0., was = 0., near = 9.;
    vec3 from = way * vec3(p, reach), dir = way * vec3(0., 0., -1.), best = from;
    float d = lump(from), last = d;
    for (int i = 0; i < 36; i++) {
      if (d < near) { near = d; best = from + dir * t; } // a ray that only just misses it takes the colour of the place that it passes
      if (d < 0. || t > 2. * reach) break;
      was = t; last = d;
      t += max(d * .8, .02);
      d = lump(from + dir * t);
    }
    if (d < 0.) for (int i = 0; i < 3; i++) { // it is inside: go back to the surface
      float mid = mix(was, t, clamp(last / (last - d), .02, .98)), m = lump(from + dir * mid);
      if (m < 0.) { t = mid; d = m; } else { was = mid; last = m; }
      best = from + dir * mid;
    }
    float one = 2. / (uPixels * uRadius), solid = smoothstep(one * 1.6 + .001, one * .2, near);
    if (solid > 0.) {
      vec3 at = best;
      float big = smoothstep(60., 240., uPixels * uRadius * .5), some = smoothstep(14., 60., uPixels * uRadius * .5), e = max(.0016, one * .8), c0 = lump(at);
      vec3 n0 = normalize(vec3(lump(at + vec3(.008, 0., 0.)), lump(at + vec3(0., .008, 0.)), lump(at + vec3(0., 0., .008))) - c0), s = way * sun, w = abs(n0); // in its own space
      w *= w; w *= w; w /= w.x + w.y + w.z;
      vec3 u = normalize(cross(n0, abs(n0.y) < .8 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), v = cross(n0, u);
      float dust = smoothstep(.42, .66, n3(at * 3.7 + uSeed) * .65 + n3(at * 11.) * .35), h = rough(at, w, big); // where dust has gathered, everything is smooth
      vec3 n = normalize(n0 - (u * (rough(at + u * e, w, big) - h) + v * (rough(at + v * e, w, big) - h)) / e * some * (1. - .6 * dust));
      float shade = 1.;
      vec4 r1 = rubble(at * 6.3, s, n0, .4), r2 = rubble(ASKEW * at * 15. + 4., ASKEW * s, ASKEW * n0, .55), r3 = rubble(at.zxy * 34. + 9., s.zxy, n0.zxy, .6);
      vec3 map = three(uMap, at, w, vec2(.34, .68));
      float grain = three(uFine, at, w, vec2(1.7)).r - .5, fine = three(uFine, (ASKEW * at).zxy + .3, w, vec2(4.6)).r - .5, l = lum(map);
      vec3 skin = uTone * (.34 + l * 1.25) * (1. + grain * 1.1 + fine * .8 * big) * mix(1., 1.16, dust);
      vec3 up = dot(r1.xyz, r1.xyz) > 0. ? r1.xyz : dot(r2.xyz, r2.xyz) > 0. ? r2.xyz * ASKEW : r3.yzx * step(.9, big); // a stone lies here
      if (big > 0. && dot(up, up) > 0.) { n = normalize(mix(n, normalize(up + (n - n0) * 1.5), big)); skin *= 1.1; }
      else shade = 1. - max(r1.w, max(r2.w, r3.w * .6)) * big;
      float day = dot(n, s), flat1 = dot(n0, s);
      if (flat1 > -.1) { float far = .04; for (int i = 0; i < 6; i++) { float h = lump(at + n0 * .004 + s * far); shade = min(shade, .5 + h * 22. / (.25 + far)); if (shade <= 0. || far > 1.2) break; far += max(.06, h); } shade = max(shade, 0.); }
      day = max(day, 0.) * smoothstep(-.06, .06, flat1);
      vec3 c = skin * (pow(day, .72) * shade * 2.1) * uWarm;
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
vec3 ember(vec3 c) { return uDull.r > .99 ? c : mix(c, vec3(lum(c)), .35) * (.1 + .9 * lum(c)) * mix(uDull, vec3(lum(uDull)), .5); } // one that you flew past: only its heart still glows. Less light alone would make a flat brown disc of it
float line(float across, float along, float wide, float far) { return exp(-abs(across) / wide) * exp(-abs(along) / far); }
vec3 film(vec3 c) { float m = max(c.r, max(c.g, c.b)); vec3 x = c / max(m, 1.); return mix(x, min(x * 1.7 + .12, 1.), 1. - exp((1. - max(m, 1.)) * .8)); } // too much light turns pale like on film, and does not change its colour
float boil(vec3 n, float t) { // the grains of a sun, from -1 to 1: gas that comes up everywhere. Every layer is turned against the last one, so no grid is seen, and grains smaller than a pixel are not drawn
  float s = 0., a = .5, wide = 4.;
  vec3 v = n * wide + (vec3(n3(n * 3.1 + t), n3(n.zxy * 3.1 - t), n3(n.yzx * 3.1 + 5.)) - .5) * 1.6;
  for (int i = 0; i < 4; i++) {
    s += a * (n3(v + t * (1. + float(i))) - .5) * smoothstep(1.4, 3., uPixels / wide);
    v = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64) * v * 1.93 + 7.3;
    wide *= 1.93;
    a *= .78;
  }
  return s * 1.5;
}
vec3 gold(float mu, float grain) { // a yellow sun, from its rim to its middle, where it is too bright for any film
  float heat = pow(mu, .7) + grain * (.22 + .5 * (1. - mu)) * smoothstep(0., .4, mu);
  return mix(mix(vec3(1., .36, .07), vec3(1.05, .68, .26), smoothstep(.0, .5, heat)), vec3(1.14, 1.06, .92), smoothstep(.36, .86, heat));
}
vec3 steel(float mu, float grain) { // a blue one
  float heat = pow(mu, .7) + grain * (.2 + .45 * (1. - mu)) * smoothstep(0., .4, mu);
  return mix(mix(vec3(.26, .46, 1.05), vec3(.6, .8, 1.16), smoothstep(.0, .45, heat)), vec3(1.06, 1.1, 1.16), smoothstep(.34, .8, heat));
}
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
  c += vec3(1., .42, .12) * exp(-o / (.02 + high * .5)) * (.2 + .9 * n3(vec3(d.xy * 26., o * 9. - uTime * .2))) * .7 * near;
  float ball = smoothstep(1.03 + 1.5 / uPixels, .95 - 1. / uPixels, r);
  if (r < 1.1) {
    float mu = sqrt(max(0., 1. - min(r * r, 1.)));
    vec3 n = vec3(p, mu);
    n.xz *= turn(uTime * .012);
    c = mix(c, gold(mu, boil(n, uTime * .03) * near), ball * (1. - pow(1. - mu, 2.2))); // its edge melts into the light around it
  }
  gl_FragColor = vec4(ember(film(c)) * end, ball) * uFade;
}
`
const RED = `${SUNNY}
void main() {
  vec2 q = (outTexCoord - .5) * 2., p = q / uSolar;
  float r = length(p), o = max(r - 1., 0.), end = smoothstep(1., .25, length(q)), near = smoothstep(9., 40., uPixels), breath = 1. + .06 * sin(uTime * .45) + .03 * sin(uTime * 1.3);
  vec3 d = vec3(p / max(r, .001), 0.);
  float rays = n3(vec3(d.xy * 1.7, uTime * .03)) * .6 + n3(vec3(d.xy * 5.3, o * .4 - uTime * .04)) * .4;
  vec3 c = vec3(1., .33, .13) * exp(-o * 3.2) * .3 + vec3(.95, .25, .1) * exp(-o * 1.) * (.09 + .46 * rays * rays) * breath + vec3(.5, .13, .06) * .1 / (1. + o * o * .4);
  float high = .012 + .06 * pow(n3(vec3(d.xy * 13., uTime * .05)), 3.); // a low seam of fire on its edge, and here and there a cloud that stands higher
  c += vec3(1., .34, .14) * exp(-o / high) * (.12 + .5 * n3(vec3(d.xy * 31., o * 17. - uTime * .2))) * near;
  float ball = smoothstep(1.02 + 1.5 / uPixels, .97 - 1. / uPixels, r);
  if (r < 1.1) {
    float mu = sqrt(max(0., 1. - min(r * r, 1.)));
    vec3 n = vec3(p, mu);
    n.xz *= turn(uTime * .008);
    float warp = fbm(n * 2.9 + vec3(0., uTime * .015, 0.)), wide = fbm(n * 6.3 + warp * 1.8), small = smoothstep(45., 110., uPixels), tiny = smoothstep(100., 210., uPixels); // grains that would be smaller than a pixel are not drawn
    float cells = boil(n, uTime * .02), grains = boil(n.zxy + 3., uTime * .025);
    float dark = n3(n * 5.7 + 11.) * .5 + n3(n * 14. + 4.) * .3 + n3(n * 33.) * .2, belt = smoothstep(.75, .35, abs(n.y)), spot = smoothstep(.64, .8, dark) * belt, shade = smoothstep(.52, .72, dark) * belt;
    float heat = .2 + .8 * pow(mu, .9) + near * ((wide - .5) * .34 + cells * .34 * small + grains * .24 * tiny) * (1. - .3 * mu);
    heat *= 1. - near * (.12 * shade + .2 * spot);
    vec3 s = mix(vec3(.13, .008, .004), vec3(.7, .12, .035), smoothstep(.02, .44, heat));
    s = mix(s, vec3(1.04, .42, .15), smoothstep(.36, .8, heat));
    s = mix(s, vec3(1.24, .98, .74), smoothstep(.66, 1.1, heat));
    s += c * pow(1. - mu, 2.2) * .4; // the light around it lies over its edge too
    c = mix(c, s, ball);
  }
  gl_FragColor = vec4(ember(film(c)) * end, ball) * uFade;
}
`
const BLUE = `${SUNNY}
void main() {
  vec2 q = (outTexCoord - .5) * 2., p = q / uSolar;
  float r = length(p), o = max(r - 1., 0.), end = smoothstep(1., .25, length(q)), near = smoothstep(9., 36., uPixels), flick = 1. + .025 * sin(uTime * 2.3) + .02 * sin(uTime * 5.1);
  vec3 d = vec3(p / max(r, .001), 0.);
  float rays = n3(vec3(d.xy * 2.6, uTime * .05)) * .55 + n3(vec3(d.xy * 8.5, o * .3 - uTime * .09)) * .45; // its wind blows away on all sides
  vec3 c = vec3(.6, .79, 1.) * exp(-o * 1.9) * .82 + vec3(.3, .53, 1.) * exp(-o * .45) * (.14 + .62 * rays * rays) * flick + vec3(.18, .34, .9) * .16 / (1. + o * o * .07);
  c += vec3(.5, .72, 1.) * line(p.y, p.x, .16, 4.6) * .4 + halo(q);
  float ball = smoothstep(1.03 + 1.5 / uPixels, .95 - 1. / uPixels, r);
  if (r < 1.1) {
    float mu = sqrt(max(0., 1. - min(r * r, 1.)));
    vec3 n = vec3(p, mu);
    n.xz *= turn(uTime * .02);
    c = mix(c, steel(mu, boil(n, uTime * .05) * near), ball * (1. - pow(1. - mu, 2.2)));
  }
  gl_FragColor = vec4(ember(film(c)) * end, ball) * uFade;
}
`
/** Two suns that go around each other, once in five minutes. There is always a gap between them, and a thin stream of gas falls from the big one to the small one. */
const TWO = `${SUNNY}
void main() {
  vec2 q = (outTexCoord - .5) * 2., p = q / uSolar;
  float near = smoothstep(9., 36., uPixels), a = uTime * .021 + .5, end = smoothstep(1., .3, length(q));
  vec2 way = vec2(cos(a), sin(a) * .88), c1 = way * .8, c2 = -way, to = normalize(c2 - c1), off = p - c1;
  float R1 = .74, R2 = .53, r1 = length(off) / R1, r2 = length(p - c2) / R2, o1 = max(r1 - 1., 0.) * R1, o2 = max(r2 - 1., 0.) * R2;
  float h = clamp(.5 + .5 * (o2 - o1), 0., 1.);
  vec2 d = normalize(mix(p - c2, off, h) + .001);
  float rays = n3(vec3(d * 2.8, uTime * .04)) * .6 + n3(vec3(d * 8., -uTime * .06)) * .4;
  vec3 c = vec3(1., .5, .17) * exp(-o1 * 3.) * .85 + vec3(.42, .62, 1.) * exp(-o2 * 3.4) * .85 + mix(vec3(.45, .58, 1.), vec3(1., .46, .17), h) * exp(-min(o1, o2) * .55) * (.08 + .34 * rays) + vec3(.62, .42, .42) * .09 / (1. + min(o1, o2) * min(o1, o2) * .1);
  float gap = length(c2 - c1), u = dot(off, to) / gap, v = dot(off, vec2(-to.y, to.x)) - .15 * sin(clamp(u, 0., 1.) * 3.14159) , wide = mix(.085, .035, smoothstep(.35, .7, u));
  float gas = exp(-v * v / (wide * wide)) * smoothstep(.3, .44, u) * smoothstep(.86, .72, u) * (.55 + .8 * n3(vec3(u * 9. - uTime * .25, v * 14., 3.)));
  c += mix(vec3(1., .58, .3), vec3(.8, .86, 1.), smoothstep(.4, .75, u)) * gas * .8 * near;
  c += vec3(1., .8, .66) * line(p.y, max(abs(p.x) - 1.2, 0.), .16, 4.6) * .3 + halo(q);
  float s1 = smoothstep(1.03 + 1.5 / (uPixels * R1), .95 - 1. / (uPixels * R1), r1), s2 = smoothstep(1.03 + 1.5 / (uPixels * R2), .95 - 1. / (uPixels * R2), r2);
  if (r1 < 1.15) { float mu = sqrt(max(0., 1. - min(r1 * r1, 1.))); vec3 n = vec3(off / R1, mu); n.xz *= turn(uTime * .012); c = mix(c, gold(mu, boil(n, uTime * .03) * near), s1 * (1. - pow(1. - mu, 2.2))); }
  if (r2 < 1.15) { float mu = sqrt(max(0., 1. - min(r2 * r2, 1.))); vec3 n = vec3((p - c2) / R2, mu); n.xz *= turn(uTime * .02 + 2.); c = mix(c, steel(mu, boil(n, uTime * .05) * near), s2 * (1. - pow(1. - mu, 2.2))); }
  gl_FragColor = vec4(ember(film(c)) * end, max(s1, s2)) * uFade;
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
    c = mix(c, gold(mu, boil(n, uTime * .04) * near), ball * (1. - pow(1. - mu, 2.2)));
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
/** A comet, far away: a small bright head, a wide tail of dust that bends, and a thin blue one of gas. uWay: where its tails point, away from the sun. */
export const COMET = `${HEAD}${NOISE}
uniform vec2 uWay;
void main() {
  vec2 q = (outTexCoord - .5) * 2.;
  float x = dot(q, uWay), y = dot(q, vec2(-uWay.y, uWay.x)), o = max(x, 0.), open = smoothstep(-.012, .02, x);
  float bend = (y - o * o * .26) / (.007 + o * .15), thin = y / (.004 + o * .035);
  float dust = exp(-bend * bend * (bend > 0. ? 2.2 : .8)) * exp(-o * 3.) * open * (.75 + .4 * n3(vec3(x * 5. - uTime * .02, bend * 1.6, 2.)));
  float gas = exp(-thin * thin) * exp(-o * 2.2) * open * (.45 + .8 * n3(vec3(x * 13. - uTime * .12, thin * 1.4, 7.)));
  float head = exp(-dot(q, q) * 5200.) * 1.3 + exp(-length(q) * 30.) * .42;
  gl_FragColor = vec4((vec3(1., .92, .78) * dust * .6 + vec3(.46, .7, 1.) * gas * .42 + vec3(.88, 1., .95) * head) * smoothstep(1., .6, length(q)), 0.) * uFade;
}
`
/** One source for each kind of sun. ours: the sun of Earth. */
export const SUNS: Record<Sun | 'ours', string> = { ours: YELLOW, yellow: YELLOW, red: RED, blue: BLUE, two: TWO, dead: DEAD, young: YOUNG }
/** How many radii of its ball a quad must reach, so that its light ends softly. */
export const REACH: Record<Sun | 'ours', number> = { ours: 13, yellow: 13, red: 7, blue: 13, two: 11, dead: 46, young: 10 }

/**
 * The lines on which the worlds of one sun go around it. They stay sharp however you look at them. Dust shines near the sun, and around our own sun lies a belt of stones.
 * uFrom: the left lower corner of the quad in the window, in pixels from its left lower corner. uEye: the place that the camera looks at, seen from this sun, which way, and how steeply down. uLens: how far away, where that place lies in the window, and the lens in pixels.
 * uFar: 1 on a map, 0 at your ship: there the stones of the belt are pictures, see space.ts.
 * uRing: how far out each line is, how bright, how much of it is only a dotted line, and how warm its colour is.
 */
export const PLANE = `${HEAD}
uniform vec2 uSize;
uniform vec2 uFrom;
uniform vec4 uEye;
uniform vec4 uLens;
uniform vec4 uRing[4];
uniform vec2 uBelt;
uniform float uFar;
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
  float soft = mix(.34, .1, uFar), belt = smoothstep(uBelt.x, uBelt.x + soft, r) * smoothstep(uBelt.y, uBelt.y - soft, r);
  if (belt > 0.) {
    c += vec3(.5, .46, .42) * belt * .045 * mix(.55 + .9 * hash(floor(px * .7)), 1., uFar);
    if (uFar > 0.) for (int i = 0; i < 3; i++) {
      float n = float(i), rows = 9. + 7. * n, around = floor((90. + 70. * n) * (.6 + r * .35));
      vec2 g = vec2(floor((angle / 6.2831853 + .5) * around), floor(r * rows)), f = vec2(fract((angle / 6.2831853 + .5) * around), fract(r * rows)) - .5;
      float h = hash(g + n * 17.3), big = (.05 + .11 * h * h);
      f -= (vec2(hash(g + 3.1), hash(g + 8.7)) - .5) * .7;
      float size = length(f * vec2(6.2831853 * r / around, 1. / rows)), edge = max(one * .9, big / rows * .5);
      c += vec3(.86, .76, .66) * smoothstep(edge, edge * .3, size) * step(.45, h) * belt * (.28 + .5 * h) * min(1., big / rows / one) * min(1., 2.2 * one * rows / big) * uFar; // a stone right in front of you is only dust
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
  vec2 to = b / max(far, .01);
  float ring = abs(far - 2.64), one = 2.598 * 2. / (uPixels * uRadius); // the light that has gone around it, thin and sharp. It comes from the same gas: strong on the side that runs towards you, weak on the other, and uneven
  float comes = pow(.5 - .5 * to.x, 1.6), lumps = n3(vec3(to * 2.3, uTime * .06)) * .62 + n3(vec3(to * 6.5, 9. - uTime * .11)) * .38, much = (.1 + 1.35 * comes) * mix(.35, 1.5, smoothstep(.25, .75, lumps)), thick = .0003 + .0052 * comes * lumps;
  c += mix(vec3(1., .5, .2), vec3(1., .9, .74), clamp(much, 0., 1.)) * (exp(-ring * ring / (thick + one * one * .8)) * .95 + exp(-ring * 5.) * .16) * much * smoothstep(.0, 1., uGas);
  c += vec3(1., .5, .2) * (exp(-abs(far - 3.) * .62) * .1 + exp(-abs(b.y) * 1.5) * exp(-max(far - 5., 0.) * .4) * .07) * (1. - cover * .5); // and the light in the eye of the camera
  float end = smoothstep(1., .82, max(abs(outTexCoord.x - .5), abs(outTexCoord.y - .5)) * 2.);
  c = c * (1.12 / (1. + .32 * max(c.r, max(c.g, c.b)))); // very bright gas keeps its colour
  gl_FragColor = vec4(c * uGas, cover) * end * uFade;
}
`
