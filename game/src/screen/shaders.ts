/**
 * What makes flat pictures deep. Each picture has a second one that says how near every point is (white is near).
 * A shader walks from the front to the back of it for every pixel, and so the near things move more than the far ones when the mouse moves.
 * All of them write premultiplied colour, as Phaser expects it.
 */
export const HEAD = `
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

/**
 * One hall of the ship. Its picture is a photograph, and everything in it that could move does: lamps breathe and flicker, plants sway, the water of a reactor boils, sparks jump, and the floor lies deeper than the rim.
 * uCell: which of the 2 x 2 pictures. uRows: how many rows the sheet has. uFlip: 1 shows it as in a mirror. uPart: 0 is all of it, 1 only the walls in front of the people. uCold: 0 is work, 0.5 nobody is here, 1 there is no energy.
 * uSweep: 0 to 1, a line of light builds the hall from the bottom to the top. uSun, uSide: the colour of the sun out there, and from which side it shines on the hull, -1 to 1.
 * The numbers are the ones of cut.py: the rim is 840 wide and 743 high in a cell of 1024, and its middle lies at 415.5 from the top.
 */
export const HALL = `${HEAD}
uniform sampler2D uPicture;
uniform vec2 uView;
uniform vec2 uCell;
uniform float uRows;
uniform float uFlip;
uniform float uPart;
uniform float uLight;
uniform float uLive;
uniform float uCold;
uniform float uHot;
uniform float uNew;
uniform float uSeed;
uniform float uSweep;
uniform vec3 uSun;
uniform float uSide;
vec4 pic(vec2 at) { at.x = mix(at.x, 1. - at.x, uFlip); return texture2D(uPicture, vec2(uCell.x + clamp(at.x, .002, .998), uRows - 1. - uCell.y + clamp(at.y, .002, .998)) * vec2(.5, 1. / uRows), -.6); }
float noise(vec2 p) { vec2 g = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(g), hash(g + vec2(1., 0.)), f.x), mix(hash(g + vec2(0., 1.)), hash(g + vec2(1., 1.)), f.x), f.y); }
float rim(vec2 p, float low) { vec2 q = abs(p - vec2(512., 415.5 + low)); return max(q.x / 420., (q.y + q.x * .4423) / 371.5); } // 1 on the edge
void main() {
  vec2 at = outTexCoord, p = vec2(at.x, 1. - at.y) * 1024.;
  float e = rim(p, 0.), front = smoothstep(.922, .934, e) * step(330., p.y); // the wall that you look over, and the hull below it
  if (uPart > .5 && front < .01) discard;
  float inner = 1. - smoothstep(.62, .93, rim(p, 60.));
  at += uView * vec2(.0085, .0065) * inner * uLive; // the floor lies four metres below the rim
  vec4 s = pic(at);
  if (s.a < .004) discard;
  float leaf = smoothstep(.02, .10, s.g - max(s.r * .92, s.b * 1.15)) * inner; // plants sway
  if (leaf > .01) s = mix(s, pic(at + vec2(sin(uTime * 1.1 + at.x * 70. + at.y * 40.), cos(uTime * .9 + at.y * 90.)) * .0011 * uLive), leaf);
  vec3 c = s.rgb;
  float most = max(c.r, max(c.g, c.b)), least = min(c.r, min(c.g, c.b));
  float lamp = smoothstep(.72, .98, most), warm = smoothstep(.08, .35, c.r - c.b), cold = smoothstep(.12, .45, c.b - c.r);
  vec2 g = floor(p / 34.); float who = hash(g + uSeed), t = uTime * (.5 + who) + who * 40.;
  float breath = sin(t) * .5 + .5, wink = step(.965, noise(vec2(uTime * 5. + who * 90., who * 7.))) * step(.72, who); // each lamp has a rhythm of its own, and a few of them flicker
  float lift = lamp * (.10 * breath - .02) - lamp * wink * .35;
  float boil = noise(p * .07 + vec2(0., uTime * 2.1)) * .6 + noise(p * .15 - vec2(uTime * .7, uTime * -3.4)) * .4; // light in water
  lift += cold * inner * most * (boil - .42) * .9;
  float spark = smoothstep(.80, 1., c.r) * smoothstep(.45, .62, c.g) * smoothstep(.95, .55, c.b) * inner * smoothstep(.55, .98, most);
  lift += spark * (step(.45, noise(vec2(uTime * 17. + p.x * .02, uSeed + p.y * .01))) - .55) * .8 * step(.5, noise(vec2(uTime * .8, uSeed * 3.)) + .25);
  float turn = atan(p.y - 480., p.x - 512.); // a slow wave of light runs around the island
  lift += lamp * (1. - warm) * inner * (.5 + .5 * cos(turn * 2. - uTime * .8 + uSeed)) * .16;
  c *= 1. + lift * uLive * (1. - uCold);
  c = pow(c, vec3(.86)) * 1.12; // the picture is darker than a screen in a bright room
  float grey = lum(c), night = smoothstep(.0, 1., uCold);
  vec3 dead = vec3(grey) * vec3(.34, .46, .74) * (1. - lamp * .75);
  c = mix(c, dead, night * .9) * mix(1., .62, night);
  c += vec3(.95, .08, .04) * smoothstep(.75, 1., uCold) * (.75 + .25 * sin(uTime * 2.4)) * (inner * grey * .55 + lamp * .5); // no energy: only the red lamps
  float hull = max(smoothstep(.93, .97, e), front); // the sun reaches only what lies outside
  float face = p.x < 512. ? -1. : 1., lit = clamp(.35 + .65 * face * uSide, 0., 1.) * step(415., p.y) + .5 * step(p.y, 415.);
  c += c * uSun * hull * lit * 1.5 + uSun * hull * lit * .035;
  c *= uLight;
  c += vec3(.25, .78, 1.) * uHot * (smoothstep(.90, .985, e) * (1. - smoothstep(1., 1.03, e)) * .55 + inner * .045);
  c += vec3(1., .74, .35) * uNew * (.05 + .22 * grey);
  float alpha = s.a * mix(1., front, uPart);
  if (uSweep < 1.) {
    float high = 1. - (p.y - 30.) / 980., line = uSweep * 1.12 - .06 + (noise(vec2(p.x * .03, uTime * 3.)) - .5) * .03, d = high - line;
    float net = max(step(.90, fract(p.x / 21.)), step(.90, fract(p.y / 21.)));
    float glow = exp(-abs(d) * 90.) + exp(-abs(d) * 14.) * .25 + step(0., d) * exp(-d * 9.) * net * .5;
    float there = 1. - smoothstep(-.004, .004, d);
    c = c * there + vec3(.45, .9, 1.) * glow * s.a * mix(1., front, uPart);
    alpha *= max(there, min(1., glow * .6));
  }
  gl_FragColor = vec4(c * alpha, alpha) * uFade;
}
`

/** The fire of an engine. The nozzle is at the right edge of the quad. uHeat: the colour at the nozzle, uTail: farther away. uPush: 0 to 1. uThin: 0 is a flame, 1 a beam. */
export const PLUME = `${HEAD}
uniform vec3 uHeat;
uniform vec3 uTail;
uniform float uPush;
uniform float uThin;
uniform float uSeed;
float noise(vec2 p) { vec2 g = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(g), hash(g + vec2(1., 0.)), f.x), mix(hash(g + vec2(0., 1.)), hash(g + vec2(1., 1.)), f.x), f.y); }
void main() {
  float x = 1. - outTexCoord.x, y = (outTexCoord.y - .5) * 2., far = .16 + .84 * uPush; // x: from the nozzle to the end
  float wide = mix(.42 + .30 * x, .40 - .16 * x, uThin), body = exp(-pow(abs(y) / max(wide, .02), 2.) * 3.2), reach = smoothstep(far, 0., x);
  float n = noise(vec2(x * 9. + uTime * 13. + uSeed, y * 5.)) * .6 + noise(vec2(x * 23. + uTime * 27., y * 11. + uSeed)) * .4;
  float rings = 1. + .30 * uThin * sin(x * 46. - uTime * 3.) * exp(-x * 4.);
  float light = body * reach * (.55 + .7 * mix(n, .6, uThin * .7)) * rings, core = exp(-pow(abs(y) / (wide * .42), 2.) * 3.) * reach * reach;
  vec3 c = mix(uHeat, uTail, smoothstep(0., .7, x)) * light + vec3(1.) * core * .55 * (.4 + uPush);
  c *= (.30 + .9 * uPush) * smoothstep(0., .02, x);
  gl_FragColor = vec4(c, 0.) * uFade;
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
  c = pow(c, vec3(.8)) * 1.12; // the window for it is small, and the picture was made for a big dark one
  float g = lum(c), lamp = smoothstep(.5, .95, c.r);
  c = mix(c, vec3(g) * vec3(.62, .72, 1.02), uGloom * .5 * (1. - lamp * .6)) * (1. - uGloom * .38);
  c += vec3(1., .66, .28) * who.g * 1.5 * (.85 + .15 * sin(uTime * 9. + hit.x * 80.));
  c += vec3(1., .86, .6) * motes(at, shift, hit.z) * .5;
  gl_FragColor = vec4(c, 1.) * uFade;
}
`
