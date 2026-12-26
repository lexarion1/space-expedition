/**
 * What makes flat pictures deep. Each picture has a second one that says how near every point is (white is near).
 * A shader walks from the front to the back of it for every pixel, and so the near things move more than the far ones when the mouse moves.
 * All of them write premultiplied colour, as Phaser expects it.
 */
const HEAD = `
#extension GL_OES_standard_derivatives : enable
#extension GL_EXT_shader_texture_lod : enable
#pragma phaserTemplate(shaderName)
precision highp float;
varying vec2 outTexCoord;
uniform float uTime;
uniform float uFade;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
`
/** A sharp copy of a picture whose place jumps from one pixel to the next: how blurred it may be comes from the quad, not from the jump. */
const SHARP = `
vec4 sharp(sampler2D s, vec2 at, vec2 dx, vec2 dy) {
#ifdef GL_EXT_shader_texture_lod
  return texture2DGradEXT(s, at, dx, dy);
#else
  return texture2D(s, at);
#endif
}
`
/** Finds what the eye meets first. at: the place on the picture that this pixel would show if it were flat. shift: how far the nearest thing moves against the farthest. */
const MARCH = `
uniform sampler2D uPicture;
uniform sampler2D uDepth;
uniform vec2 uView;
uniform float uFocus;
vec3 march(vec2 at, vec2 shift, vec2 cell, vec2 size) { // xy: the place that is seen, z: how near it is
  float h = 1., step = 1. / 20., last = 1., before = 1.;
  vec2 t = at - shift * (1. - uFocus);
  float z = texture2D(uDepth, cell + clamp(t, .004, .996) * size).r;
  before = z;
  for (int i = 0; i < 20; i++) {
    if (z >= h) break;
    last = h; before = z;
    h -= step;
    t = at - shift * (h - uFocus);
    z = texture2D(uDepth, cell + clamp(t, .004, .996) * size).r;
  }
  float a = max(z - h, 0.), b = max(last - before, .0001);
  h = mix(h, last, a / (a + b));
  return vec3(clamp(at - shift * (h - uFocus), .002, .998), h);
}
`
/** Dust that hangs in the room, in two layers. What stands before it hides it. */
const MOTES = `
uniform float uMotes;
uniform vec2 uSize;
float motes(vec2 at, vec2 shift, float near) {
  float sum = 0.;
  for (int i = 0; i < 2; i++) {
    float h = i == 0 ? .55 : .85;
    if (h < near) continue;
    vec2 p = (at - shift * (h - uFocus) * 1.6) * uSize / (i == 0 ? 46. : 90.) + vec2(uTime * (.05 + .05 * h), uTime * -.06);
    vec2 g = floor(p), f = fract(p) - .5;
    float r = hash(g + h * 17.);
    if (r < .62) continue;
    f -= (vec2(hash(g + 3.7), hash(g + 9.1)) - .5) * .7;
    sum += smoothstep(.055, 0., length(f)) * (.4 + .6 * sin(uTime * (.6 + r) + r * 40.));
  }
  return max(sum, 0.) * uMotes;
}
`

/** The sky behind everything: a mist far away, and three layers of stars. uRun: how far the ship has come. uSpeed: 0 to 1, stars draw lines. */
export const SKY = `${HEAD}
uniform sampler2D uSky;
uniform vec2 uSize;
uniform vec2 uView;
uniform float uRun;
uniform float uSpeed;
uniform float uDim;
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
  float wide = uSize.x / uSize.y;
  vec2 uv = (outTexCoord - .5) * (wide > 2. ? vec2(1., 2. / wide) : vec2(wide / 2., 1.)) * .9 + .5;
  vec3 c = texture2D(uSky, uv + uView * vec2(.006, .006) + vec2(uRun * .000012, 0.)).rgb * 1.1;
  c += vec3(.72, .82, 1.) * stars(px + uView * 5. + vec2(uRun * .12, 0.), vec2(150., 74.), .95, 1.) * .8;
  c += vec3(.85, .9, 1.) * stars(px + uView * 11. + vec2(uRun * .34, 0.), vec2(230., 130.), 1.35, 21.);
  c += vec3(1., .95, .86) * stars(px + uView * 22. + vec2(uRun, 0.), vec2(460., 260.), 1.9, 63.);
  gl_FragColor = vec4(c * uDim, 1.) * uFade;
}
`

/**
 * A world as a real ball: a map of its ground around it, light from one side, clouds with shadows, air that glows at the rim, and lamps where people live.
 * uShape: how wide the quad is for a height of 1. uAt: the middle of the ball. uRadius: of the ball, in half heights. uLamp: where a colony stands (from left to right, from low to high, how bright). uBack: 1 paints a piece of sky behind it. uLit: 1 is normal, less is a world that no longer counts.
 */
export const PLANET = `${HEAD}
uniform sampler2D uMap;
uniform sampler2D uClouds;
uniform vec3 uSun;
uniform vec3 uAir;
uniform float uRadius;
uniform float uSpin;
uniform float uTilt;
uniform float uCloud;
uniform float uHaze;
uniform float uRing;
uniform float uPixels;
uniform float uDetail;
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
  sum.rgb += uAir * glow * lit;
  sum.a = max(sum.a, glow * lit * .6);
  float ring = 0., back = 1.;
  vec2 q = vec2(p.x * .94 + p.y * .34, (p.y * .94 - p.x * .34) / .24);
  float rr = length(q);
  if (uRing > 0.) {
    float band = smoothstep(1.32, 1.4, rr) * smoothstep(2.05, 1.9, rr);
    ring = band * (.4 + .35 * sin(rr * 46.) * sin(rr * 17.) + .2) * uRing;
    back = q.y > 0. ? 1. : 0.;
    vec3 tint = mix(vec3(.62, .55, .47), vec3(.9, .82, .7), .5 + .5 * sin(rr * 31.)) * (.35 + .65 * lit);
    if (back > .5 || r > 1.) sum = mix(sum, vec4(tint, 1.), clamp(ring, 0., 1.) * .8);
  }
  if (r < 1.) {
    vec3 n = vec3(p, sqrt(1. - r * r));
    float ct = cos(uTilt), st = sin(uTilt);
    vec3 m = vec3(n.x * ct + n.y * st, -n.x * st + n.y * ct, n.z);
    vec2 at = place(m) + vec2(uSpin, 0.);
    float cosy = max(.25, sqrt(1. - m.y * m.y));
    vec2 toSun = vec2(sun.x * ct + sun.y * st, -sun.x * st + sun.y * ct) * vec2(.5 / cosy, 1.);
    vec3 ground = around(uMap, at, uDetail);
    float rise = lum(around(uMap, at - toSun * .006, uDetail + 2.6)) - lum(around(uMap, at + toSun * .006, uDetail + 2.6)); // the side that looks to the sun is brighter: broad mountains, the small ones are in the picture
    float day = dot(n, sun);
    float light = smoothstep(-.12, .5, day) * (.4 + .68 * max(day, 0.));
    float sea = smoothstep(.015, .12, ground.b - ground.r) * (1. - smoothstep(.45, .75, lum(ground)));
    vec3 c = ground * (1. + clamp(rise * 1.5, -.3, .3));
    float shine = pow(max(dot(reflect(-sun, n), vec3(0., 0., 1.)), 0.), 22.) * sea;
    vec2 drift = at + vec2(uTime * .0006, 0.);
    float cloud = lum(around(uClouds, drift, uDetail)), ahead = lum(around(uClouds, drift + toSun * .008, uDetail));
    float low = 1. - uCloud, thick = smoothstep(low * .8, low * .8 + .42, cloud + uCloud * uCloud * .55), shade = smoothstep(low * .8, low * .8 + .42, ahead + uCloud * uCloud * .55);
    c *= 1. - .45 * shade * (1. - thick);
    c += vec3(1., .92, .78) * shine * .6 * (1. - thick);
    vec3 dawn = mix(vec3(1.25, .62, .34), vec3(1.), smoothstep(-.05, .4, day));
    c *= light * dawn;
    vec3 white = uTone * vec3(.95, .97, 1.) * (.5 + .42 * cloud + 1.3 * clamp(cloud - ahead + .12, 0., .4)) * light * dawn;
    c = mix(c, white, thick * .94);
    float rim = pow(1. - n.z, 2.6);
    vec3 fog = mix(uAir, vec3(.78, .72, .38), uHaze);
    c = mix(c, fog * light * 1.05, uHaze * (.34 + .4 * rim));
    c += fog * rim * (.25 + .95 * smoothstep(-.3, .6, day)) * (1. - .8 * clamp(c, 0., 1.)); // on bright ground the air adds little, or it would all turn white
    c += ground * vec3(.05, .07, .12) * (1. - thick * .5); // a little light from the stars, so the night side is not a hole
    if (uLamp.z > 0.) {
      vec3 home = normalize(vec3(uLamp.x, uLamp.y, sqrt(max(.05, 1. - dot(uLamp.xy, uLamp.xy)))));
      float far = distance(n, home);
      vec2 g = floor(n.xy * 74.), f = fract(n.xy * 74.) - .5;
      float s = hash(g * .73 + uLamp.w), q = hash(g * 1.31 + uLamp.w + 9.3), size = .12 + .3 * q; // no lamp stands in line with another one
      f -= (vec2(q, hash(g * .57 + uLamp.w + 21.7)) - .5) * .62;
      float lamp = smoothstep(size, size * .2, length(f)) * step(.72 + far * 2.6 - uLamp.z * .34, s) * smoothstep(.25, .03, far);
      c += vec3(1., .72, .34) * (lamp * 1.5 + smoothstep(.2, 0., far) * .28) * uLamp.z * (.8 + .2 * sin(uTime * 2. + s * 30.)) * (1. - thick * .3);
    }
    float solid = smoothstep(1., 1. - edge, r);
    sum.rgb = mix(sum.rgb, c, solid);
    sum.a = max(sum.a, solid);
    if (uRing > 0. && back < .5) {
      vec3 tint = mix(vec3(.62, .55, .47), vec3(.9, .82, .7), .5 + .5 * sin(rr * 31.)) * (.4 + .6 * lit);
      sum = mix(sum, vec4(tint, 1.), clamp(ring, 0., 1.) * .8);
    }
  }
  sum.rgb *= uLit;
  gl_FragColor = sum * uFade;
}
`

/** The sun: a ball that boils, and light around it that only adds to what is there. uSolar: how big the ball is, in half sizes of the quad. */
export const SUN = `${HEAD}
uniform float uSolar;
float noise(vec2 p) { vec2 g = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(g), hash(g + vec2(1., 0.)), f.x), mix(hash(g + vec2(0., 1.)), hash(g + vec2(1., 1.)), f.x), f.y); }
void main() {
  vec2 q = (outTexCoord - .5) * 2., p = q / uSolar;
  float r = length(p), out1 = max(r - 1., 0.), end = smoothstep(1., .35, length(q)), a = atan(p.y, p.x);
  float rays = noise(vec2(a * 3.8, uTime * .05)) * .6 + noise(vec2(a * 9.5 + 7., out1 * .3 - uTime * .08)) * .4;
  vec3 c = vec3(1., .56, .2) * exp(-out1 * 2.1) * 1.05 + vec3(1., .46, .16) * exp(-out1 * .5) * (.1 + .42 * rays) + vec3(.8, .42, .2) * .1 / (1. + out1 * out1 * .08);
  c += vec3(1., .74, .48) * exp(-abs(p.y) * 4.5) * exp(-out1 * .2) * .45; // the long line that a lens draws
  float halo = (length(q) - .56) / .035; // and the ring that a filter draws, with the colours of a rainbow
  c += (.5 + .5 * cos(vec3(0., 2.1, 4.2) + halo * 1.9)) * exp(-halo * halo * .7) * .035;
  float ball = smoothstep(1.03, .97, r);
  if (r < 1.03) {
    float mu = sqrt(max(0., 1. - min(r * r, 1.))), g = noise(p * (9. - 3. * mu) + uTime * .06) * .6 + noise(p * 21. - uTime * .09) * .4;
    c = mix(c, mix(vec3(1., .5, .13), vec3(1., .96, .86), pow(mu, .5)) * (1.02 + .34 * (g - .5)), ball);
  }
  gl_FragColor = vec4(c * end, ball) * uFade;
}
`

/**
 * The plane of the worlds: every orbit is a line that stays sharp however you look at it, dust that shines near the sun, and a belt of stones.
 * uEye: the place it looks at, which way, and how steeply down. uLens: how far away, where that place lies on the quad, and the lens in pixels.
 * uRing: how far out each orbit is, how bright, how much of it is only a dotted line, and how warm its colour is.
 */
export const PLANE = `${HEAD}
uniform vec2 uSize;
uniform vec4 uEye;
uniform vec4 uLens;
uniform vec4 uRing[9];
uniform vec2 uBelt;
uniform float uDust;
void main() {
  vec2 px = vec2(outTexCoord.x, 1. - outTexCoord.y) * uSize;
  float a = (px.x - uLens.y) / uLens.w, b = (uLens.z - px.y) / uLens.w, sp = sin(uEye.w), cp = cos(uEye.w), down = sp - b * cp;
  if (down < .002) discard;
  float t = uLens.x * sp / down, cy = cos(uEye.z), sy = sin(uEye.z);
  vec2 near = vec2(a * t, -uLens.x * cp + t * (b * sp + cp)), at = uEye.xy + vec2(near.x * cy - near.y * sy, near.x * sy + near.y * cy);
  float r = length(at), angle = atan(at.y, at.x), one = max(length(vec2(dFdx(r), dFdy(r))), .00001); // how much one pixel is, out there
  vec3 c = vec3(0.);
  for (int i = 0; i < 9; i++) {
    vec4 ring = uRing[i];
    if (ring.x <= 0.) continue;
    float far = abs(r - ring.x) / one, dots = smoothstep(.0, .12, abs(fract(angle * ring.x * 9.) - .5) - .16);
    float line = smoothstep(1.35, .35, far) + exp(-far * .22) * .16;
    c += mix(vec3(.42, .56, .86), vec3(1., .7, .32), ring.w) * line * ring.y * mix(1., dots, ring.z) / (1. + one * 14.);
  }
  float dust = exp(-r * .95) * .5 + exp(-r * .34) * .09;
  c += vec3(1., .62, .34) * dust * uDust * (.72 + .28 * hash(floor(px * .7)));
  float belt = smoothstep(uBelt.x, uBelt.x + .12, r) * smoothstep(uBelt.y, uBelt.y - .12, r);
  if (belt > 0.) {
    c += vec3(.5, .46, .42) * belt * .045;
    for (int i = 0; i < 3; i++) {
      float n = float(i), rows = 9. + 7. * n, around = floor((90. + 70. * n) * (.6 + r * .35));
      vec2 g = vec2(floor((angle / 6.2831853 + .5) * around), floor(r * rows)), f = vec2(fract((angle / 6.2831853 + .5) * around), fract(r * rows)) - .5;
      float h = hash(g + n * 17.3), big = (.05 + .11 * h * h);
      f -= (vec2(hash(g + 3.1), hash(g + 8.7)) - .5) * .7;
      float size = length(f * vec2(6.2831853 * r / around, 1. / rows)), edge = max(one * .9, big / rows * .5);
      c += vec3(.86, .76, .66) * smoothstep(edge, edge * .3, size) * step(.45, h) * belt * (.28 + .5 * h) * min(1., big / rows / one);
    }
  }
  gl_FragColor = vec4(c, 0.) * uFade;
}
`

/** A picture with its depth. uCrop: the part of it that fits the window (left, low, wide, high). uTone: the light of the day. uFog: a colour that hangs before everything far away, and how much of it. */
export const PAINTING = `${HEAD}${SHARP}${MARCH}${MOTES}
uniform vec4 uCrop;
uniform vec2 uDeep;
uniform float uLight;
uniform vec3 uTone;
uniform vec4 uFog;
void main() {
  vec2 at = uCrop.xy + outTexCoord * uCrop.zw, shift = uView * uDeep;
  vec2 dx = dFdx(at), dy = dFdy(at);
  vec3 hit = march(at, shift, vec2(0.), vec2(1.));
  vec3 c = sharp(uPicture, hit.xy, dx, dy).rgb;
  float e = .006, z = texture2D(uDepth, hit.xy).r; // the light of the eye glides over what stands out
  vec2 slope = vec2(texture2D(uDepth, hit.xy + vec2(e, 0.)).r - z, texture2D(uDepth, hit.xy + vec2(0., e)).r - z);
  c *= 1. + clamp(dot(slope, uView) * 1.6, -.22, .22);
  c = mix(c * uTone, uFog.rgb * (.2 + .95 * lum(c)), uFog.a * smoothstep(.6, .04, hit.z));
  c += vec3(1., .86, .6) * motes(at, shift, hit.z) * .5;
  vec2 v = outTexCoord - .5;
  c *= uLight * (1.06 - dot(v, v) * .55);
  gl_FragColor = vec4(c, 1.) * uFade;
}
`

/** A room of the ship, from its sheet. The edge stays where it is, and what is inside moves. uGlow: how much its own lamps breathe. uCold: 0 with people in it, 1 dark. */
export const ROOM = `${HEAD}${SHARP}${MARCH}
uniform vec2 uCell;
uniform vec2 uDeep;
uniform float uLight;
uniform float uGlow;
uniform float uCold;
uniform float uHot;
uniform float uSeed;
void main() {
  vec2 at = outTexCoord, size = vec2(.25), from = vec2(uCell.x, 3. - uCell.y) * .25;
  float mask = texture2D(uPicture, from + at * size).a;
  if (mask < .004) discard;
  vec2 shift = uView * uDeep, dx = dFdx(at) * size, dy = dFdy(at) * size;
  vec3 hit = march(at, shift, from, size);
  vec3 c = sharp(uPicture, from + hit.xy * size, dx, dy).rgb;
  float lamp = smoothstep(.8, 1., max(c.r, max(c.g, c.b))), blue = smoothstep(.2, .6, c.b - c.r); // only what gives light breathes: lamps, and the water of a reactor
  float breath = sin(uTime * 1.7 + uSeed) * .5 + sin(uTime * 4.3 + uSeed * 2.) * .2;
  c *= 1. + uGlow * (lamp * .14 + blue * .3) * breath;
  float g = lum(c);
  c = mix(c, vec3(g) * vec3(.42, .55, .85), uCold * .85) * mix(1., .42, uCold) * uLight;
  c += vec3(1., .8, .45) * uHot * (.05 + .12 * g);
  gl_FragColor = vec4(c * mask, mask) * uFade;
}
`

/** The class at home: one picture with every child, one with empty chairs, and a mask that says who is there. uGloom: how bad it is, 0 to 1. */
export const CLASSROOM = `${HEAD}${SHARP}${MARCH}${MOTES}
uniform sampler2D uEmpty;
uniform sampler2D uMask;
uniform vec4 uCrop;
uniform vec2 uDeep;
uniform float uGloom;
void main() {
  vec2 at = uCrop.xy + outTexCoord * uCrop.zw, shift = uView * uDeep, dx = dFdx(at), dy = dFdy(at);
  vec3 hit = march(at, shift, vec2(0.), vec2(1.));
  vec3 who = texture2D(uMask, hit.xy).rgb; // red: this chair is empty. green: a candle stands there
  vec3 c = mix(sharp(uPicture, hit.xy, dx, dy).rgb, sharp(uEmpty, hit.xy, dx, dy).rgb, smoothstep(.25, .75, who.r));
  float g = lum(c), lamp = smoothstep(.5, .95, c.r);
  c = mix(c, vec3(g) * vec3(.62, .72, 1.02), uGloom * .5 * (1. - lamp * .6)) * (1. - uGloom * .38);
  c += vec3(1., .66, .28) * who.g * (.85 + .15 * sin(uTime * 9. + hit.x * 80.));
  c += vec3(1., .86, .6) * motes(at, shift, hit.z) * .5;
  gl_FragColor = vec4(c, 1.) * uFade;
}
`
