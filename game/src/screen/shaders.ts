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
export const SHARP = `
vec4 sharp(sampler2D s, vec2 at, vec2 dx, vec2 dy) {
#ifdef GL_EXT_shader_texture_lod
  return texture2DGradEXT(s, at, dx, dy);
#else
  return texture2D(s, at);
#endif
}
`
/** Finds what the eye meets. at: the place on the picture that this pixel would show if it were flat. shift: how far the nearest thing moves against the farthest. uSoft is a slope everywhere, see depth.ts, so a few steps always find the place, and only one. */
const MARCH = `
uniform sampler2D uPicture;
uniform sampler2D uDepth;
uniform sampler2D uSoft;
uniform vec2 uView;
uniform float uFocus;
vec3 march(vec2 at, vec2 shift) { // xy: the place that is seen, z: how near it is
  vec2 t = at;
  for (int i = 0; i < 6; i++) t = at - shift * (texture2D(uSoft, clamp(t, .004, .996)).r - uFocus);
  t = clamp(t, .002, .998);
  return vec3(t, texture2D(uDepth, t).r);
}
`
/** Dust that hangs in the room, in three layers: small, soft and round, and no grain as big as the next. You see it only where light falls, and what stands before it hides it. shift: in parts of the window. uCrop: the part of the picture that fits the window (left, low, wide, high). */
const MOTES = `
uniform float uMotes;
uniform vec2 uSize;
uniform vec4 uCrop;
float motes(vec2 shift, float near) {
  float sum = 0.;
  for (int i = 0; i < 3; i++) {
    float n = float(i), h = .5 + .2 * n, wide = 30. + 24. * n;
    if (h < near) continue;
    vec2 p = (outTexCoord - shift * (h - uFocus) * 1.6) * uSize / wide + vec2(uTime * (.05 + .05 * h), uTime * -.05) + n * 7.3, g = floor(p), f = fract(p) - .5;
    float r = hash(g + h * 17.), big = hash(g + 5.1);
    if (r < .6) continue;
    f -= (vec2(hash(g + 3.7), hash(g + 9.1)) - .5) * .7;
    float d = length(f) * wide, size = .55 + (.4 + .5 * n) * big * big; // in pixels
    if (d > size * 3.) continue;
    vec2 at = uCrop.xy + (outTexCoord - f * wide / uSize) * uCrop.zw, far = 9. / uSize * uCrop.zw;
    float light = lum(texture2D(uPicture, at + far).rgb + texture2D(uPicture, at - far).rgb + texture2D(uPicture, at + far * vec2(1., -1.)).rgb) / 3.;
    sum += exp(-d * d / (size * size)) * smoothstep(.12, .55, light) * (.45 + .55 * sin(uTime * (.4 + r) + r * 40.)) * (.5 + .5 * big);
  }
  return max(sum, 0.) * uMotes;
}
`

/**
 * An old dome of iron and glass, seen from inside, instead of the sky of a picture. You stand in a ball with the radius 1, not in its middle, and look at its far wall.
 * uDome: how near something may be and still stand before the glass (0: there is no dome), where the foot of its wall is, where the horizon is, and where the top of the dome is, from the left. The picture is 1.49 times as wide as high. Below 0: it is a cave, and everything farther away than that is its dark wall. uSky, uHill: what lies outside: the sky of this world, and its hills, in the light of its sun.
 */
const DOME = `
uniform vec4 uDome;
uniform vec3 uSky;
uniform vec3 uHill;
float grain(vec2 p) { vec2 g = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(g), hash(g + vec2(1., 0.)), f.x), mix(hash(g + vec2(0., 1.)), hash(g + vec2(1., 1.)), f.x), f.y); }
vec3 dome(vec3 c, vec3 hit, vec2 far) { // far: the place on the picture if everything there were very far away
  if (uDome.x < -.001) {
    far.x *= 1.49;
    vec2 q = far * 3.1 + grain(far * 5.) * .35;
    float fold = grain(far * vec2(7., 5.) + 3.) * .6 + grain(far * vec2(19., 13.)) * .4;
    vec3 stone = sharp(uPicture, vec2(.012 + .12 * abs(fract(q.x) * 2. - 1.), .58 + .22 * abs(fract(q.y) * 2. - 1.)), dFdx(far), dFdy(far)).rgb; // the rock that stands near by in the same picture
    return mix(c, (stone * 1.5 + vec3(.05, .032, .02)) * (.12 + 1.3 * fold * fold) * smoothstep(1.05, .4, far.y) + c * smoothstep(.5, .75, (c.r - c.b) / (c.r + .04)), smoothstep(-uDome.x, -uDome.x * .75, hit.z));
  }
  if (uDome.x < .001 || hit.y < uDome.y - .06 || hit.z > uDome.x) return c;
  vec3 d = normalize(vec3((far - uDome.wz) * vec2(1.71, 1.15), 1.)), eye = vec3(0., .035, -.6);
  float b = dot(eye, d);
  vec3 p = eye + d * (sqrt(b * b - dot(eye, eye) + 1.) - b);
  float high = asin(clamp(p.y, -1., 1.)), sky = lum(uSky), foot = .035 + 1.85 * (uDome.y - uDome.z), wall = p.y - foot, edge = fwidth(wall) + .001;
  float open = smoothstep(uDome.x, uDome.x * .8, hit.z) * smoothstep(-edge, edge, wall + .05);
  if (open < .001) return c;
  vec2 q = vec2(atan(p.x, p.z), high) / .165; // the ribs make triangles, a row of them is .165 high
  vec3 k = vec3(q.y, q.x + q.y * .5, q.x - q.y * .5), f = fract(k), to = (.5 - abs(f - .5)) * vec3(1., .87 * vec2(cos(high))) * .165; // how far away the three nearest ribs are
  vec3 px = fwidth(to) + .0004, thick = vec3(.0046, .0036, .0036), iron = 1. - smoothstep(thick - px, thick + px, to);
  float rib = max(iron.x, max(iron.y, iron.z)), knot = 1. - smoothstep(.011, .011 + px.x * 2., length(to.yz) + to.x * .4);
  float odd = floor(dot(uHill, vec3(97., 31., 57.))), pane = hash(floor(k.yz) + floor(k.x) * 7.3 + odd), other = hash(floor(k.zy) * 1.7 + floor(k.x) * 3.1 - odd);
  float hill = smoothstep(.012, .03, hit.z) * smoothstep(1.015, .96, far.y), low = 1. - smoothstep(.0, .3, high);
  vec3 air = uSky * (1.12 - .5 * smoothstep(-.02, .5, high)) * mix(1., clamp(lum(c) * 1.7, .5, 1.5), .4 * smoothstep(1.02, .94, far.y));
  vec3 o = mix(air, uHill * (.12 + 1.15 * lum(c)), hill * .82);
  float dust = grain(vec2(q.x * 9., q.y * 2.2)) * .6 + grain(q * 23.) * .4, ledge = f.x < .5 ? smoothstep(.055, .0, to.x) : 0., rim = smoothstep(.03, .0, min(to.x, min(to.y, to.z)));
  float dirt = clamp(.05 + .3 * pane * pane + .3 * (dust - .4) + .34 * ledge * dust + .2 * rim * dust + .16 * low, .04, .8);
  o = mix(o * (.86 + .2 * other), (sky * vec3(.74, .7, .62) + uTone * .016) * (.55 + .5 * dust), dirt); // dirt on the glass catches the light
  o += uTone * vec3(1., .8, .55) * .035 * smoothstep(.55, 1., other) * smoothstep(.0, .1, to.y); // some panes show the light of the lamps down here
  vec3 metal = (sky * .1 + uTone * vec3(.075, .058, .046)) * (.6 + .8 * dust);
  if (pane > .967) o = metal * 1.9 * (.8 + .4 * smoothstep(.3, .7, fract(q.x * 3.))); // a sheet of metal where a pane is broken
  metal += (uSky * .3 + uTone * .03) * (smoothstep(.0, .0045, to.x) * iron.x * step(.5, f.x) + smoothstep(.0, .004, to.y) * iron.y * step(.5, f.y)); // the light runs along one side of the iron
  o = mix(o, metal, max(rib, knot * .9));
  vec3 stone = (uTone * .13 + uSky * .12) * (.55 + .7 * dust) * (.75 + .5 * smoothstep(.0, .05, wall + .05)) + (uTone * .1 + uSky * .16) * smoothstep(.006, .0, abs(wall + .004)); // the low wall that carries it
  o = mix(stone, o, smoothstep(-edge, edge, wall));
  return mix(c, o, open);
}
`

/** A picture with its depth. uTone: the light of the day. uFog: a colour that hangs before everything far away, and how much of it. */
export const PAINTING = `${HEAD}${SHARP}${MARCH}${MOTES}
uniform vec2 uDeep;
uniform float uLight;
uniform vec3 uTone;
uniform vec4 uFog;
${DOME}
void main() {
  vec2 at = uCrop.xy + outTexCoord * uCrop.zw, shift = uView * uDeep;
  vec2 dx = dFdx(at), dy = dFdy(at);
  vec3 hit = march(at, shift);
  vec3 c = sharp(uPicture, hit.xy, dx, dy).rgb;
  float most = max(uTone.r, uTone.b), strong = (most - min(uTone.r, uTone.b)) / most; // in the light of a red sun nothing keeps a colour of its own
  float lamp = smoothstep(.1, .4, c.r - c.b) * smoothstep(.25, .6, lum(c)) * smoothstep(.14, .32, hit.z); // the lamps near you shine also where the sun is weak
  c = mix(mix(c, vec3(lum(c)), strong * .65 * (1. - lamp)) * mix(uTone, max(uTone, vec3(1.)), lamp), uFog.rgb * (.2 + .95 * lum(c)), uFog.a * smoothstep(.6, .04, hit.z));
  c = dome(c, hit, at + shift * uFocus);
  c += vec3(1., .86, .6) * motes(shift / uCrop.zw, hit.z) * .5;
  vec2 v = outTexCoord - .5;
  c *= uLight * (1.06 - dot(v, v) * .55);
  gl_FragColor = vec4(c, 1.) * uFade;
}
`

/**
 * One hall of the ship. Its picture is a photograph, and everything in it that could move does: lamps swell and dim, dishes turn, plants sway, the water of a reactor boils, sparks jump, and the floor lies deeper than the rim.
 * uCell: which of the 2 x 2 pictures. uRows: how many rows the sheet has. uFlip: 1 shows it as in a mirror. uPart: 0 is all of it, 1 only the walls in front of the people. uCold: 0 is work, 0.5 nobody is here, 1 there is no energy.
 * uSweep: 0 to 1, a line of light builds the hall from the bottom to the top. uSun, uSide: the colour of the sun out there, and from which side it shines on the hull, -1 to 1. uGlint: how far to the right its brightest light lies, in sizes.
 * uKind: the number of the kind (lively() in shape.ts), uBetter: 0 to 2, how good the room is. uWave: the breath of its lamps, -1 to 1. uTilt: how far its floor has moved. uMove, uTurn: what turns in it. uSoft: how much a copy of the picture has to be blurred to be only light. uDoorA, uDoorB: from which doors light falls in, right, low right, low left, left, high left, high right.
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
uniform vec2 uHot;
uniform float uNew;
uniform float uSeed;
uniform float uSweep;
uniform vec3 uSun;
uniform float uSide;
uniform float uGlint;
uniform float uKind;
uniform float uBetter;
uniform float uWave;
uniform vec2 uTilt;
uniform vec4 uMove;
uniform vec4 uTurn;
uniform vec3 uLine;
uniform vec3 uLean;
uniform float uPink;
uniform float uSoft;
uniform vec3 uDoorA;
uniform vec3 uDoorB;
vec4 pic(vec2 at, float blur) { at.x = mix(at.x, 1. - at.x, uFlip); return texture2D(uPicture, vec2(uCell.x + clamp(at.x, .002, .998), uRows - 1. - uCell.y + clamp(at.y, .002, .998)) * vec2(.5, 1. / uRows), blur); }
float noise(vec2 p) { vec2 g = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(g), hash(g + vec2(1., 0.)), f.x), mix(hash(g + vec2(0., 1.)), hash(g + vec2(1., 1.)), f.x), f.y); }
float rim(vec2 p, float low) { vec2 q = abs(p - vec2(512., 415.5 + low)); return max(q.x / 420., (q.y + q.x * .4423) / 371.5); } // 1 on the edge
float is(float n) { return 1. - step(.5, abs(uKind - n)); }
float pool(vec2 p, vec2 at, vec2 size) { vec2 d = (p - at) / size; return exp(-dot(d, d)); }
vec3 white(vec3 c) { return c + max(min(c.r, c.b) - c.g, 0.) * uPink * vec3(-.28, .68, -.08); } // half of the colour of the pink lamps, and white light on what grows there
void main() {
  vec2 at = outTexCoord, p = vec2(at.x, 1. - at.y) * 1024.;
  float e = rim(p, 0.), front = smoothstep(.922, .934, e) * step(330., p.y); // the wall that you look over, and the hull below it
  float over = smoothstep(.944, .954, e) * step(330., p.y); // the same wall where it hides people: only the rail, and no floor
  if (uPart > .5 && over < .01) discard;
  float inner = 1. - smoothstep(.62, .93, rim(p, 60.)), isle = rim(p, 77.), ground = rim(p, 86.);
  float work = uLive * (1. - smoothstep(0., .45, uCold)), night = smoothstep(0., .5, uCold), dead = smoothstep(.72, 1., uCold), better = min(uBetter, 1.), best = max(uBetter - 1., 0.);
  at += (uView * vec2(.0135, .0100) + uTilt) * inner * mix(1., .5, smoothstep(.74, .5, isle)) * uLive; // the floor lies four metres below the rim, and the machines stand up from it
  if (uMove.z > 0.) { // a dish or a tube looks somewhere else
    float w = smoothstep(1., .66, length((p - uMove.xy) / uMove.zw)) * work;
    if (w > 0.) { vec2 o = p - uTurn.xy; float a = uTurn.z * w; o = vec2(o.x * cos(a) + o.y * sin(a), o.y * cos(a) - o.x * sin(a)); o.x /= mix(1., uTurn.w, w); at += (uTurn.xy + o - p) * vec2(1., -1.) / 1024.; }
  }
  vec4 s = pic(at, -.6);
  if (s.a < .004) discard;
  if (better > 0.) { // a better room has a second row of windows in its hull: the light of the same windows once more, lower down
    float d = abs(p.x - 512.); vec2 w = vec2(d - (d < 80. ? 46. : d < 148. ? 114. : d < 214. ? 180. : d < 280. ? 246. : 312.), p.y - 928. + d * .4423); // from the middle of its window
    vec3 more = pic(vec2(512. + sign(p.x - 512.) * (46. + w.x), 1024. - (787. - (46. + w.x) * .4423 + 74. + w.y)) / 1024., .9).rgb;
    s.rgb = max(s.rgb, more * .86 * front * smoothstep(26., 18., abs(w.x)) * smoothstep(24., 15., abs(w.y)) * smoothstep(.25, .80, max(more.r, more.g)));
  }
  if (is(1.) + is(2.) + is(6.) + is(7.) > .5) { // plants sway
    float leaf = smoothstep(.02, .10, s.g - max(s.r * .92, s.b * 1.15)) * smoothstep(.34, .22, s.g - max(s.r, s.b)) * inner;
    s = mix(s, pic(at + vec2(sin(uTime * 1.1 + at.x * 34. + at.y * 21.), cos(uTime * .8 + at.y * 40.) * .7) * .0042 * work, -.6), leaf);
  }
  vec2 o = vec2(at.x, 1. - at.y) * 1024.; o.x = abs(o.x - 512.); // the line in the floor, where it is in the picture. uLine: half as wide, its front corner, its back corner. uLean: how its three kinds of sides run
  vec3 edge = vec3(o.x - uLine.x - uLean.x * (o.y - 480.), o.y + o.x * uLean.y - uLine.y, uLine.z + o.x * uLean.z - o.y); float off = max(edge.x, max(edge.y, edge.z));
  float strip = smoothstep(9., 5., abs(off) - 4. * is(3.)) * smoothstep(.28, .52, lum(s.rgb)) * (1. - front);
  float n = (fract((edge.x > max(edge.y, edge.z) ? o.y * 1.3 : o.x * 1.1) / 48.) - .5) * 48.; // from the next small lamp in it
  vec3 c = white(s.rgb), near = white(pic(at, uSoft - 1.7).rgb), far = white(pic(at + vec2(0., .055), uSoft).rgb); // near, far: the light around what shines, and the light that falls from the lamps on the walls
  strip *= 1. - is(2.) * smoothstep(.22, .42, (max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b))) / max(lum(c), .01)); // not on a plant that hangs over it
  c *= mix(1., mix(.36, .66, uPink * step(max(edge.x, edge.y), edge.z)), strip); // steam hangs over the back of the pink one
  float most = max(c.r, max(c.g, c.b)), least = min(c.r, min(c.g, c.b)), grey = lum(c);
  float lamp = smoothstep(.72, .98, most), warm = smoothstep(.08, .35, c.r - c.b), cold = smoothstep(.12, .45, c.b - c.r);
  float floors = smoothstep(.97, .90, ground) * (1. - front), walls = (1. - floors) * (1. - front) * smoothstep(.985, .95, e), hull = max(smoothstep(.93, .97, e), front);
  vec2 b = p / 44. + uSeed * 5.; float h = uTime * .45 + uSeed, breath = mix(noise(b + floor(h) * 7.3), noise(b + floor(h) * 7.3 + 7.3), smoothstep(0., 1., fract(h))); // light swells and dims in soft clouds: a border would cut things in half
  float one = 1. - .9 * inner * max(is(3.), max(is(5.), is(6.))); // big shining things are one
  float lift = lamp * (.34 * uWave + .32 * (breath - .45)) * one + (1. - hull) * .10 * uWave, low = mix(-.30, -.12, lamp), high = mix(.45, .12, lamp); // low: no light makes a bright place dark. high: and none makes it a white spot
  if (cold * inner > .01) { // light in water
    float boil = noise(p * .07 + vec2(0., uTime * 2.1)) * .6 + noise(p * .15 - vec2(uTime * .7, uTime * -3.4)) * .4;
    lift += cold * inner * most * ((boil - .42) * .9 + .22 * uWave); low -= .24 * cold * inner * is(3.); high += .3 * cold * inner * is(3.);
  }
  float welds = max(is(4.), is(8.)), spark = smoothstep(.80, 1., c.r) * smoothstep(.45, .62, c.g) * smoothstep(.95, .55, c.b) * inner * smoothstep(.55, .98, most) * welds;
  float turn = atan(p.y - 480., p.x - 512.); // a slow wave of light runs around the island
  lift += lamp * (1. - warm) * inner * (.5 + .5 * cos(turn * 2. - uTime * .8 + uSeed)) * .16;
  vec3 glow = vec3(0.);
  if (work > 0. && inner > 0.) {
    if (is(1.) > .5) { // somebody goes to bed, and somebody gets up
      vec2 b = p / vec2(66., 54.) + uSeed * 3.; float h = uTime * .13 + uSeed, on = smoothstep(.28, .60, mix(noise(b + floor(h) * 7.3), noise(b + floor(h) * 7.3 + 7.3), smoothstep(.35, .65, fract(h))) + .08 * better);
      lift += smoothstep(.72, .62, isle) * mix(-.30, .16 * smoothstep(.10, .45, most), on);
    } else if (is(2.) > .5) lift += smoothstep(.74, .66, isle) * (.42 * sin(p.y * .021 + p.x * .004 - uTime * .55) + .10 * sin(uTime * .9)); // its lamps go over the beds, row after row
    else if (welds > .5) { // somebody welds: a hard light, and its shine on everything around it
      float on = step(.50, noise(vec2(uTime * .55, uSeed * 5.1))), arc = on * (.35 + .65 * step(.4, noise(vec2(uTime * 21., uSeed)))) * smoothstep(.70, .5, isle), hot = smoothstep(.10, .42, near.r - near.b);
      glow += (vec3(.85, .92, 1.) * spark * 1.3 + vec3(1., .72, .42) * hot * (.16 + grey * .9)) * arc;
      lift += spark * on * (step(.45, noise(vec2(uTime * 17. + p.x * .02, uSeed + p.y * .01))) - .4) * .7;
      c = mix(c, near * .62, spark * (1. - on) * .8); // then it only glows
    } else if (is(7.) > .5) { // screens and samples
      float flash = step(.93, noise(vec2(uTime * 1.3 + uSeed * 9., 4.)));
      lift += cold * (breath - .45) * .7; glow += vec3(.62, .95, 1.) * flash * pool(p, vec2(430. + 160. * hash(vec2(floor(uTime * .6), uSeed)), 440.), vec2(110., 90.)) * (.2 + grey);
    } else if (is(6.) > .5 && length((p - uMove.xy) / uMove.zw) > .7) { vec2 b = floor(p / 13.), f = abs(fract(p / 13.) - .5); float w = hash(b + 3.); lift += smoothstep(.25, .6, most) * smoothstep(.1, .35, most - least) * smoothstep(.5, .3, max(f.x, f.y)) * (step(.5, noise(vec2(uTime * (1. + w * 2.) + w * 70., w))) - .3) * .9; } // small lamps of the machines
  }
  c *= 1. + clamp(lift * work, low, high + .5 * spark);
  c = pow(c, vec3(.86)) * 1.12; // the picture is darker than a screen in a bright room
  c *= mix(1., .60 + .40 * smoothstep(.95, .70, ground), floors) * mix(1., mix(.70, 1.08, smoothstep(.95, 1.14, ground)), walls); // where the floor meets a wall it is dark: the hall is deep
  c += far * vec3(1., .86, .66) * floors * (.13 + .13 * uWave * uLive) * (1. - night); // the lamps on the walls shine on the floor
  vec3 tone = is(3.) > .5 || is(7.) > .5 || is(6.) > .5 ? vec3(.42, .86, 1.) : is(2.) > .5 ? vec3(.80, 1., .55) : vec3(1., .74, .40);
  float run = best * pow(.5 + .5 * cos(turn * 2. - uTime * 1.1), 6.);
  float dot2 = 11. + .7 * exp2(12. - 2. * uSoft); // from far away a lamp is as big as a pixel of the window
  c += tone * (exp(-(n * n + off * off) / dot2) * sqrt(11. / dot2) * smoothstep(12., 6., abs(off)) * mix(strip, 1. - front, smoothstep(14., 24., dot2)) + exp(-(n * n + off * off) / 190.) * lum(near) * (1. - front) * .30) * (.45 + .2 * better + .5 * run) * (1. + .25 * uWave * uLive); // a row of small lamps in the floor
  c += vec3(1., .74, .40) * lum(far) * (1. - hull) * .10 * better; // a better room is warmer and brighter
  c *= 1. + (1. - hull) * (.14 * better + .03 * best - .06);
  c += glow * work;
  if (night > 0.) {
    float calm = 1. - .42 * smoothstep(.25, 1., grey); vec3 still = grey * calm * vec3(.86, .97, 1.04), out0 = pow(grey, .82) * calm * vec3(.62, .74, .80); // nobody is here: one cold light is left. no energy: not even that
    vec3 dim = mix(still * .80, out0 * .62, dead);
    float in_ = 0.; for (int i = 0; i < 6; i++) { float a = float(i) * 1.0472; in_ += (i == 0 ? uDoorA.x : i == 1 ? uDoorA.y : i == 2 ? uDoorA.z : i == 3 ? uDoorB.x : i == 4 ? uDoorB.y : uDoorB.z) * pool(p, vec2(512. + cos(a) * 345., 490. + sin(a) * 264.), vec2(95., 74.)); }
    dim += vec3(1., .70, .42) * in_ * (grey * .85 + .03) * (1. - hull); // light falls in from the next room
    float beat = .62 + .38 * sin(uTime * 1.9 * uLive + uSeed), red = pool(p, vec2(318., 262.), vec2(118., 96.)), two = pool(p, vec2(716., 590.), vec2(110., 88.)); // no energy: two red lamps
    dim += dead * vec3(1., .13, .07) * ((red * beat + two * (1.24 - beat)) * (grey * 1.7 + .045) * (1. - hull) + (pool(p, vec2(318., 172.), vec2(15., 10.)) * beat + pool(p, vec2(716., 640.), vec2(13., 9.)) * (1.24 - beat)) * 1.5);
    c = mix(c, dim, night * (1. - front * .35 * (1. - dead)));
  }
  c -= max(c - .72, 0.) * .5; // light never becomes a white spot
  float dx = (p.x - 512.) / 485. - uGlint + (p.y - 512.) / 1400., sheen = exp(-dx * dx * .42); // the sun reaches only what lies outside, and its light wanders over it
  float face = p.x < 512. ? -1. : 1., lit = clamp(.35 + .65 * face * uSide, 0., 1.) * step(415., p.y) + .5 * step(p.y, 415.);
  c += (c * uSun * lit * (.8 + 1.5 * sheen) + uSun * lit * (.03 + .035 * sheen * smoothstep(.02, .25, grey))) * hull;
  c += c * uSun * floors * sheen * .3 * (1. - .6 * inner) * (1. - dead); // some of it falls in through the roof
  c -= max(c - .76, 0.) * .5 * (1. - hull);
  c *= uLight;
  c += mix(vec3(.25, .78, 1.), vec3(1., .76, .34), uHot.y) * max(uHot.x, uHot.y) * (smoothstep(.90, .985, e) * (1. - smoothstep(1., 1.03, e)) * .55 + smoothstep(.962, .980, e) * (1. - smoothstep(.998, 1.012, e)) * .45); // under the mouse, or open: only its edge shines
  c += vec3(1., .74, .35) * uNew * (.05 + .22 * grey);
  float alpha = s.a * mix(1., over, uPart);
  if (uSweep < 1.) {
    float high = 1. - (p.y - 30.) / 980., line = uSweep * 1.12 - .06 + (noise(vec2(p.x * .03, uTime * 3.)) - .5) * .03, d = high - line;
    float net = max(step(.90, fract(p.x / 21.)), step(.90, fract(p.y / 21.)));
    float glow = exp(-abs(d) * 90.) + exp(-abs(d) * 14.) * .25 + step(0., d) * exp(-d * 9.) * net * .5;
    float there = 1. - smoothstep(-.004, .004, d);
    c = c * there + vec3(.45, .9, 1.) * glow * s.a * mix(1., over, uPart);
    alpha *= max(there, min(1., glow * .6));
  }
  gl_FragColor = vec4(c * alpha, alpha) * uFade;
}
`

/**
 * What stands outside: an engine, the bridge, a mast, tanks. uTurn: how far it is turned around its upright axis, in radians. uWave: the breath of its lamps. uGlint: how far to the right the brightest light of the sun lies, in its own widths.
 * uPush: 0 to 1, how hard an engine works. uHeat: the colour of its fire, black for everything else. uOld: 1 for an engine that somebody has found: bare metal, rust and holes, and a deep blue light that does not burn evenly.
 */
export const PART = `${HEAD}
uniform sampler2D uPicture;
uniform vec2 uCell;
uniform float uTurn;
uniform float uWave;
uniform float uLive;
uniform float uSeed;
uniform vec3 uSun;
uniform float uSide;
uniform float uGlint;
uniform float uPush;
uniform vec3 uHeat;
uniform float uOld;
float noise(vec2 p) { vec2 g = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(g), hash(g + vec2(1., 0.)), f.x), mix(hash(g + vec2(0., 1.)), hash(g + vec2(1., 1.)), f.x), f.y); }
void main() {
  vec2 at = outTexCoord; float x = at.x - .5;
  x /= cos(uTurn); at = vec2(.5 + x, .5 + (at.y - .5) * (1. - x * sin(uTurn) * .28)); // it turns: narrower, and the near side is bigger
  if (at.x < .004 || at.x > .996 || at.y < .004 || at.y > .996) discard;
  vec4 s = texture2D(uPicture, vec2(uCell.x + at.x, 1. - uCell.y + at.y) * .5, -.5);
  if (s.a < .004) discard;
  vec3 c = s.rgb; float most = max(c.r, max(c.g, c.b)), least = min(c.r, min(c.g, c.b)), grey = lum(c);
  float lamp = smoothstep(.62, .95, most), mouth = smoothstep(.42, .16, at.x) * smoothstep(.10, .30, most - least) * step(.01, uHeat.r + uHeat.b);
  float who = hash(floor(at * 26.) + uSeed), wink = step(.93, noise(vec2(uTime * 3. + who * 50., who)));
  if (uOld > .5) {
    float rust = noise(at * vec2(11., 17.) + 4.) * .55 + noise(at * vec2(53., 39.)) * .45, gone = smoothstep(.62, .86, noise(at * vec2(15., 9.) + 9.) * .75 + noise(at * 61.) * .25) * smoothstep(.20, .28, at.x) * smoothstep(.88, .80, at.x), shine = smoothstep(.45, .95, least);
    grey = min(grey, .55 + (grey - .55) * .25);
    c = mix(vec3(grey) * vec3(1.18, 1.14, 1.05), grey * vec3(1.05, .66, .44), smoothstep(.44, .66, rust)); // pale metal, and rust
    c = c * (1. - .86 * gone) * (1. - .55 * shine) + vec3(.04, .21, .48) * s.a * (gone * grey * 1.2 + (shine * 1.5 + mouth * .9) * (.45 + .55 * noise(vec2(uTime * 2.3 * uLive, 7.)) + .6 * uPush)); // where plates are gone, a deep blue light comes out
  } else {
    c *= 1. + (lamp * (.38 * uWave + .05) - lamp * wink * .4 * step(at.x, 2.)) * uLive * (1. - mouth);
    c += (c * 1.2 + uHeat * .22 * s.a) * mouth * (.10 + .9 * uPush + .16 * uWave * uLive); // light deep in the nozzle
  }
  float dx = x - uGlint, sheen = exp(-dx * dx * .9), lit = clamp(.55 + .45 * uSide, 0., 1.);
  c *= 1. + sin(uTurn) * (x < 0. ? .55 : -.55) - .10 * abs(sin(uTurn));
  c = pow(max(c, 0.), vec3(.93)) * 1.04;
  c += c * uSun * lit * (.20 + 1.0 * sheen) + uSun * lit * sheen * .025 * s.a * smoothstep(.02, .25, grey);
  gl_FragColor = vec4(min(c, vec3(1.5)), s.a) * uFade;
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

/** The class at home: one picture with every child, one with empty chairs, and a mask that says who is there. uGloom: how bad it is, 0 to 1. uCandle: for each lost child a candle on the desk: its place on the picture and its size, 0 for none. */
export const CLASSROOM = `${HEAD}${SHARP}${MARCH}${MOTES}
uniform sampler2D uEmpty;
uniform sampler2D uMask;
uniform vec2 uDeep;
uniform float uGloom;
uniform vec3 uCandle[24];
float oval(vec2 p, vec2 r, float soft) { float d = (length(p / r) - 1.) * min(r.x, r.y); return smoothstep(soft, -soft, d); }
/** A short white candle on a small dish. p: from the middle of its foot, 1 is half as wide as the candle, and the eye looks down on it. wood: the desk, and day: how bright it lies there. glow: how the flame burns now. fire: what shines by itself. */
vec3 candle(vec3 c, vec2 p, float day, float soft, float beat, float glow, inout vec3 fire) {
  const float TALL = 2.5, FLAT = .56; // the height of the candle, and how flat its round top looks from here
  c *= 1. - .5 * oval(p - vec2(.55, -.42), vec2(2.75, 1.5), .75); // the shadow of the dish
  vec3 clay = vec3(.80, .79, .77) * day, wax = vec3(1., .97, .90) * day;
  float round = clamp(p.x / 2.15, -1., 1.), rim = oval(p + vec2(0., .16), vec2(2.15, 1.2), soft), well = oval(p, vec2(1.72, .94), soft + .08);
  c = mix(c, clay * (.62 - .22 * round), rim);
  c = mix(c, clay * (.98 - .14 * round) + vec3(.30, .17, .06) * glow, oval(p, vec2(2.15, 1.2), soft));
  c = mix(c, clay * (.74 + .14 * round) + vec3(.26, .14, .05) * glow, well);
  c *= 1. - .55 * oval(p - vec2(.42, -.12), vec2(1.32, .74), .34) * well; // where the candle stands
  float y = p.y + FLAT * sqrt(max(0., 1. - p.x * p.x)), side = smoothstep(1. + soft, 1. - soft, abs(p.x)) * smoothstep(-soft, soft, y) * step(p.y, TALL), high = clamp(p.y / TALL, 0., 1.);
  float turn = clamp(p.x, -1., 1.), body = .50 + .42 * sqrt(max(0., 1. - pow(clamp((turn + .34) / 1.34, -1., 1.), 2.)));
  c = mix(c, wax * body * (.80 + .20 * high) + vec3(.62, .33, .11) * glow * high * high, side); // the light goes through the wax near the flame
  vec2 q = p - vec2(0., TALL);
  c = mix(c, wax * 1.02 + vec3(.55, .34, .13) * glow, oval(q, vec2(1., FLAT), soft));
  c = mix(c, wax * .74 + vec3(.80, .45, .15) * glow, oval(q - vec2(0., -.03), vec2(.74, FLAT * .70), soft + .06)); // what has melted
  c = mix(c, vec3(.05, .035, .03), smoothstep(.09 + soft, .09 - soft * .5, abs(q.x)) * smoothstep(-.06 - soft, .02, q.y) * smoothstep(.62 + soft, .5, q.y));
  q.x += .10 * sin(uTime * 2.3 + beat) * max(0., q.y - .5) * .4;
  float t = (q.y - .30) / 1.95, thick = .42 * pow(max(0., sin(3.1416 * pow(clamp(t, 0., 1.), .62))), .85) * (1. - .25 * t), flame = smoothstep(thick + soft + .06, thick - soft - .10, abs(q.x)) * step(0., t) * step(t, 1.);
  fire += mix(vec3(1., .52, .14), vec3(1., .90, .62), smoothstep(.0, .75, flame) * smoothstep(.05, .35, t)) * flame * glow * 1.35;
  fire += vec3(1., .56, .22) * glow * .34 * exp(-dot(q - vec2(0., 1.1), q - vec2(0., 1.1)) * .42); // the air around it
  return c;
}
void main() {
  vec2 at = uCrop.xy + outTexCoord * uCrop.zw, shift = uView * uDeep, dx = dFdx(at), dy = dFdy(at);
  vec3 hit = march(at, shift), fire = vec3(0.);
  vec2 who = texture2D(uMask, hit.xy).rg; // red: this chair is empty. green: a candle stands near
  float gone = smoothstep(.25, .75, who.r);
  vec3 c = gone < 1. ? sharp(uPicture, hit.xy, dx, dy).rgb : vec3(0.); // only at the edge of a child both pictures are needed
  if (gone > 0.) c = mix(c, sharp(uEmpty, hit.xy, dx, dy).rgb, gone);
  if (who.g > .1) for (int i = 0; i < 24; i++) {
    vec3 one = uCandle[i];
    if (one.z <= 0.) break;
    float unit = .0062 * one.z; // of the height of the picture
    vec2 p = (hit.xy - one.xy) * vec2(1.34, 1.) / unit;
    if (abs(p.x) > 14. || abs(p.y) > 10.) continue;
    float beat = one.x * 90. + one.y * 40., glow = .93 + .07 * sin(uTime * 7.3 + beat) * sin(uTime * 3.1 + beat * 1.7), air = length((p - vec2(0., .3)) * vec2(1., 1.5));
    c += c * vec3(1.6, .96, .42) * glow * exp(-air * .27) * smoothstep(14., 8., air); // its light on the wood
    fire += vec3(1., .56, .22) * glow * .10 * exp(-length(p - vec2(0., 3.5)) * .55);
    if (p.x < -4. || p.x > 5. || p.y < -3. || p.y > 6.) break; // only its light reaches this far
    float day = clamp(lum(sharp(uEmpty, one.xy - vec2(unit * 4., 0.), vec2(.02, 0.), vec2(0., .02)).rgb) * 2.4, .28, 1.);
    c = candle(c, p, day, .10 + .5 * length(dx * vec2(1.34, 1.)) / unit, beat, glow, fire);
    break; // the lights of two desks never meet
  }
  c = pow(c, vec3(.8)) * 1.12; // the window for it is small, and the picture was made for a big dark one
  float g = lum(c), lamp = smoothstep(.5, .95, c.r);
  c = mix(c, vec3(g) * vec3(.62, .72, 1.02), uGloom * .5 * (1. - lamp * .6)) * (1. - uGloom * .38);
  c += fire;
  c += vec3(1., .86, .6) * motes(shift / uCrop.zw, hit.z) * .5;
  gl_FragColor = vec4(c, 1.) * uFade;
}
`
