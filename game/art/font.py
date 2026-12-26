"""font.py [FOLDER]: draws the display font "Every Sun" and writes every-sun.ttf and every-sun-bold.ttf, by default into ../public/art. Only the standard library.

A letter is a few strokes with one thickness. Every corner of a stroke is cut at 45 degrees, like the corners of the panels, and the cut is a little soft.
The strokes become outlines, the outlines of one letter are melted into one (no overlaps), and the result is packed into the tables of a TrueType file.
Units: 1000 to an em. The letters stand on y = 0 and are 700 high. There are no small letters: a to z show the capitals."""
import math, struct, sys
from pathlib import Path

TOP, UP, DOWN = 700, 930, -230   # the height of the letters, and of a line. The letters stand exactly in its middle
SOFT = .40                       # how soft the ends of a cut are. 0: sharp

# ---------------------------------------------------------------- outlines
# A contour is a closed list of pieces: (a, b) is a line, (a, c, b) is a curve with the control point c. The outside goes clockwise, holes the other way.

def cross(a, b): return a[0] * b[1] - a[1] * b[0]
def minus(a, b): return a[0] - b[0], a[1] - b[1]
def toward(a, b, d):
    n = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
    return a[0] + (b[0] - a[0]) * d / n, a[1] + (b[1] - a[1]) * d / n

def contour(points):
    """points: (x, y, cut). cut is how much of both sides the corner takes away. A right angle is cut and softened, any other corner gets one curve."""
    corners = []
    for i, (x, y, cut) in enumerate(points):
        p, before, after = (x, y), points[i - 1][:2], points[(i + 1) % len(points)][:2]
        for other in (points[i - 1], points[(i + 1) % len(points)]): cut = min(cut, .98 * math.dist(p, other[:2]) / (1 + SOFT) / (2 if other[2] else 1))   # two corners share one side
        if cut <= 0: corners.append([p]); continue
        a, b = minus(before, p), minus(after, p)
        square = abs(a[0] * b[0] + a[1] * b[1]) < .02 * math.hypot(*a) * math.hypot(*b)
        if not square: corners.append([toward(p, before, cut), p, toward(p, after, cut)]); continue
        s, a, b = cut * SOFT, toward(p, before, cut), toward(p, after, cut)
        corners.append([toward(a, before, s), a, toward(a, b, s), toward(b, a, s), b, toward(b, after, s)])
    out = []
    for i, c in enumerate(corners):
        if len(c) == 3: out.append(tuple(c))
        if len(c) == 6: out += [tuple(c[:3]), (c[2], c[3]), tuple(c[3:])]
        a, b = c[-1], corners[(i + 1) % len(corners)][0]
        if math.dist(a, b) > 1e-6: out.append((a, b))
    return out

def back(c): return [tuple(reversed(s)) for s in reversed(c)]
def area(c): return sum(cross(s[0], s[-1]) + (2 * cross(minus(s[1], s[0]), minus(s[2], s[0])) / 3 if len(s) == 3 else 0) for s in c) / 2
def clockwise(c): return back(c) if area(c) > 0 else c

# ---------------------------------------------------------------- melting: many shapes become one outline without overlaps

def at(s, t):
    if len(s) == 2: return s[0][0] + (s[1][0] - s[0][0]) * t, s[0][1] + (s[1][1] - s[0][1]) * t
    return tuple((1 - t) ** 2 * s[0][k] + 2 * t * (1 - t) * s[1][k] + t * t * s[2][k] for k in (0, 1))

def part(s, t, u):
    a, b = at(s, t), at(s, u)
    if len(s) == 2: return a, b
    c = tuple((1 - t) * (1 - u) * s[0][k] + (t * (1 - u) + u * (1 - t)) * s[1][k] + t * u * s[2][k] for k in (0, 1))
    return a, c, b

def roots(a, b, c):
    if abs(a) < 1e-9: return [-c / b] if abs(b) > 1e-12 else []
    d = b * b - 4 * a * c
    return [] if d < 0 else [(-b - math.sqrt(d)) / (2 * a), (-b + math.sqrt(d)) / (2 * a)]

def meets(s, o):
    """Where o cuts s, as places on s from 0 to 1."""
    if len(s) == 2 and len(o) == 2:
        d, e, w = minus(s[1], s[0]), minus(o[1], o[0]), minus(o[0], s[0])
        n, long = cross(d, e), math.hypot(*d)
        if abs(n) < 1e-7 * long * math.hypot(*e):   # side by side: if they lie on each other, cut where o begins and ends
            return [(minus(p, s[0])[0] * d[0] + minus(p, s[0])[1] * d[1]) / long ** 2 for p in o] if abs(cross(d, w)) < 1e-4 * long else []
        u = cross(w, d) / n
        return [cross(w, e) / n] if -1e-7 <= u <= 1 + 1e-7 else []
    if len(s) == 3 and len(o) == 2:
        e = minus(o[1], o[0]); f = [cross(e, minus(p, o[0])) for p in s]; long = e[0] ** 2 + e[1] ** 2
        inside = lambda t: -1e-7 <= (minus(at(s, t), o[0])[0] * e[0] + minus(at(s, t), o[0])[1] * e[1]) / long <= 1 + 1e-7
        return [t for t in roots(f[0] - 2 * f[1] + f[2], 2 * (f[1] - f[0]), f[0]) if 0 <= t <= 1 and inside(t)]
    if len(s) == 2: return [(math.dist(s[0], at(o, t)) / math.dist(*s)) for t in meets(o, s)]
    if s == o or s == tuple(reversed(o)): return []
    found = []
    def halve(a, b, c, d, n):   # two curves: halve both until they are points
        p, q = part(s, a, b), part(o, c, d)
        if any(min(x[k] for x in p) > max(x[k] for x in q) + 1e-9 or min(x[k] for x in q) > max(x[k] for x in p) + 1e-9 for k in (0, 1)) or len(found) > 8: return
        if n == 0: found.append((a + b) / 2); return
        m, w = (a + b) / 2, (c + d) / 2
        for x in ((a, m), (m, b)):
            for y in ((c, w), (w, d)): halve(*x, *y, n - 1)
    halve(0, 1, 0, 1, 22)
    return found

def winding(p, pieces):
    """How often the pieces go around p: count what a ray to the right crosses."""
    n = 0
    for s in pieces:
        y0, y1 = s[0][1], s[-1][1]
        if (y0 <= p[1]) == (y1 <= p[1]): continue
        if len(s) == 2: x = s[0][0] + (p[1] - y0) * (s[1][0] - s[0][0]) / (y1 - y0)
        else: x = at(s, min((t for t in roots(y0 - 2 * s[1][1] + y1, 2 * (s[1][1] - y0), y0 - p[1])), key=lambda t: abs(t - .5)))[0]
        if x > p[0]: n += 1 if y1 > y0 else -1
    return n

def upright(s):
    """A curve that turns back in y becomes two that do not."""
    if len(s) == 2: return [s]
    d = s[0][1] - 2 * s[1][1] + s[2][1]; t = (s[0][1] - s[1][1]) / d if abs(d) > 1e-9 else 0
    return [part(s, 0, t), part(s, t, 1)] if 1e-6 < t < 1 - 1e-6 else [s]

def melt(shapes):
    """shapes: (True, contours) is added, (False, contours) is cut out of what is there so far."""
    solid = [(add, [u for c in cs for s in c for u in upright(s)]) for add, cs in shapes]
    pieces = [s for _, group in solid for s in group]
    def filled(p):
        on = False
        for add, group in solid:
            if winding(p, group): on = add
        return on
    known = []
    def key(p):   # points that lie as good as on each other are one point
        for q in known:
            if abs(p[0] - q[0]) + abs(p[1] - q[1]) < .1: return q
        known.append(p); return p
    kept = {}
    for s in pieces:
        cuts = sorted({0., 1.} | {t for o in pieces if o is not s for t in meets(s, o) if 1e-6 < t < 1 - 1e-6})
        for t, u in zip(cuts, cuts[1:]):
            p = part(s, t, u)
            if math.dist(p[0], p[-1]) < .02: continue
            m, d = at(p, .5), minus(p[-1], p[0]); n = math.hypot(*d); left = (-d[1] / n * .03, d[0] / n * .03)
            l, r = filled((m[0] + left[0], m[1] + left[1])), filled((m[0] - left[0], m[1] - left[1]))
            if l == r: continue
            if l: p = tuple(reversed(p))   # what is filled lies on the right
            kept[key(p[0]), key(p[-1]), key(m)] = p
    starts = {}
    for p in kept.values(): starts.setdefault(key(p[0]), []).append(p)
    out = []
    while starts:
        first = next(iter(starts)); here, c = first, []
        while True:
            if here not in starts: raise SystemExit(f'an outline has a gap at {here}')
            ways = starts[here]; last = minus(c[-1][-1], c[-1][-2]) if c else (1, 0)
            turn = lambda p: math.atan2(cross(last, minus(p[1], p[0])), last[0] * (p[1][0] - p[0][0]) + last[1] * (p[1][1] - p[0][1]))
            p = min(ways, key=turn); ways.remove(p)   # where two parts touch in a point they stay two parts
            if not ways: del starts[here]
            c.append(p); here = key(p[-1])
            if here == first: break
        out.append(tidy(c))
    return [c for c in out if len(c) > 1]

def tidy(c):
    """Whole numbers, and no point in the middle of a straight line."""
    c = [tuple((round(x), round(y)) for x, y in s) for s in c]; c = [s for s in c if s[0] != s[-1]]
    i = 0
    while i < len(c) and len(c) > 2:
        a, b = c[i - 1], c[i]
        if len(a) == len(b) == 2 and abs(cross(minus(a[1], a[0]), minus(b[1], b[0]))) <= .8 * math.dist(*a) * math.dist(*b) / max(math.dist(*a), math.dist(*b)) and math.dist(a[0], b[1]) > max(math.dist(*a), math.dist(*b)):
            c[i] = (a[0], b[1]); del c[i - 1]
        else: i += 1
    return c

# ---------------------------------------------------------------- the letters

def letters(V, H, FIG):
    """V: how thick a stroke is that goes up, H: one that goes sideways. FIG: the width of every number. Gives name -> (shapes, room on the left, room on the right, fixed width or None)."""
    CUT = 122 + (V - 100) * .35              # the corners of a big letter
    wide = lambda w: w * 1.07 + (V - 100) * .5   # bold letters are a little wider, so that their holes stay open
    L, T, B = V / 2, TOP - H / 2, H / 2      # the middle of a stroke at the left, at the top and on the ground
    MID = 362                                # where the middle bars lie: a little above the real middle, because that looks like the middle

    def thick(a, b, w):
        d = minus(b, a); n = math.hypot(*d)
        return w * math.hypot(V * d[1] / n, H * d[0] / n)
    def stroke(points, w=1, cut=None, ends='', closed=False):
        """A line of even thickness through these points: (x, y) or (x, y, its own cut). ends 'h': the ends are cut level, for slanting strokes; 'v': upright."""
        cut = CUT if cut is None else cut; n = len(points); sides = [], []
        for i, p in enumerate(points):
            q = p[:2]; a = points[i - 1][:2] if closed or i else None; b = points[(i + 1) % n][:2] if closed or i < n - 1 else None
            lines = [((x, y), thick(x, y, w) / 2) for x, y in ((a, q), (q, b)) if x and y]
            for side, sign in zip(sides, (1, -1)):
                def moved(line):
                    (x, y), t = line; d = minus(y, x); k = sign * t / math.hypot(*d)
                    return (q[0] - d[1] * k, q[1] + d[0] * k), d
                (o, d) = moved(lines[0])
                if len(lines) == 1:
                    e = {'h': (1, 0), 'v': (0, 1)}.get(ends)
                    if e: k = cross(minus(q, o), e) / cross(d, e); o = (o[0] + d[0] * k, o[1] + d[1] * k)
                    side.append((*o, 0)); continue
                o2, d2 = moved(lines[1]); k = cross(minus(o2, o), d2) / cross(d, d2); c = p[2] if len(p) > 2 else cut
                outside = (cross(d, d2) < 0) == (sign > 0)
                t = (lines[0][1] + lines[1][1]) * .586   # so that the slanting part of a corner is as thick as the rest
                side.append((o[0] + d[0] * k, o[1] + d[1] * k, c if outside else max(c - t, min(c, 14))))
        if not closed: return True, [clockwise(contour(sides[0] + sides[1][::-1]))]
        one, two = sorted((clockwise(contour(s)) for s in sides), key=area)
        return True, [one, back(two)]
    def shape(points, cut=0): return True, [clockwise(contour([(*p[:2], p[2] if len(p) > 2 else cut) for p in points]))]
    def box(x0, y0, x1, y1): return shape([(x0, y0), (x0, y1), (x1, y1), (x1, y0)])
    def hole(s): return False, s[1]
    def ring(x0, y0, x1, y1, w=1, cut=None):
        v, h = V * w / 2, H * w / 2
        return stroke([(x0 + v, y0 + h), (x0 + v, y1 - h), (x1 - v, y1 - h), (x1 - v, y0 + h)], w, cut, closed=True)
    def lean(x0, y0, x1, y1, w=1, sides='..'):
        """A slanting stroke with level ends. sides: is x the left edge (l), the right edge (r) or the middle (.) of that end?"""
        a, b = x0, x1
        for _ in range(9):
            half = thick((a, y0), (b, y1), w) / 2 * math.hypot(b - a, y1 - y0) / abs(y1 - y0)
            a, b = (x + {'l': half, 'r': -half, '.': 0}[s] for x, s in zip((x0, x1), sides))
        return stroke([(a, y0), (b, y1)], w, ends='h')
    def level(dx, dy, w=1): return thick((0, 0), (dx, dy), w) * math.hypot(dx, dy) / abs(dy)   # how wide such a slanting stroke is if you cut it level
    def turned(shapes, w, h=TOP):
        flip = lambda p: (w - p[0], h - p[1])
        return [(add, [[tuple(flip(p) for p in s) for s in c] for c in cs]) for add, cs in shapes]
    def moved(shapes, dx, dy): return [(add, [[tuple((p[0] + dx, p[1] + dy) for p in s) for s in c] for c in cs]) for add, cs in shapes]
    stem = lambda x=0, y0=0, y1=TOP: box(x, y0, x + V, y1)

    def tip(cut, least=0): return max(least, H + (1 + SOFT) * (cut - .293 * (V + H)) + 8)   # how long the end of a stroke is after its last corner

    G = {}
    # How much room a side needs: an upright stroke the most, a cut corner less, an open or slanting side the least
    S, R, O, D = 84, 68, 44, 22
    def put(name, shapes, left, right, width=None): G[name] = (shapes, left, right, width)

    w = wide(700); flat = V * 1.24; low = 158
    put('A', [lean(0, 0, w / 2 - flat / 2, TOP, .97, 'll'), lean(w, 0, w / 2 + flat / 2, TOP, .97, 'rr'), box(w * .2, low, w * .8, low + H)], D, D)
    w = wide(630); b = w - L
    put('B', [stem(), stroke([(L, T), (b - 20, T), (b - 20, MID), (L, MID)], cut=CUT * .8), stroke([(L, MID), (b, MID), (b, B), (L, B)], cut=CUT * .86)], S, R - 4)
    w = wide(640); b = w - L; e = tip(CUT, 196)
    put('C', [stroke([(b, TOP - e), (b, T), (L, T), (L, B), (b, B), (b, e)])], R, O + 8)
    w = wide(660); b = w - L
    put('D', [stem(), stroke([(L, T), (b, T), (b, B), (L, B)], cut=CUT * 1.36)], S, R)
    w = wide(560)
    put('E', [stem(), box(0, TOP - H, w, TOP), box(0, MID - B, w - 52, MID + B), box(0, 0, w, H)], S, O)
    w = wide(545)
    put('F', [stem(), box(0, TOP - H, w, TOP), box(0, MID - B - 24, w - 58, MID + B - 24)], S, D + 8)
    w = wide(660); b = w - L
    put('G', [stroke([(b, TOP - e + 10), (b, T), (L, T), (L, B), (b, B), (b, MID - 30, 0), (w * .53, MID - 30)])], R, R + 6)
    w = wide(650)
    put('H', [stem(), stem(w - V), box(0, MID - B, w, MID + B)], S, S)
    put('I', [stem()], S, S)
    w = wide(530)
    put('J', [stroke([(w - L, TOP), (w - L, B), (L, B), (L, tip(CUT, 210))])], O, S - 4)
    w = wide(640)
    arm = lambda y: V * .5 + (y - 300) * (w - V * 1.2) / 400   # the middle of the upper arm
    put('K', [lean(w * .22, 520, w, 0, 1, '.r'), hole(shape([(arm(0), 0), (-900, 0), (-900, 900), (arm(900), 900)])), stroke([(arm(100), 100), (arm(TOP), TOP)], .98, ends='h'), hole(box(-900, -9, 0, 900)), stem()], S, D - 6)
    w = wide(530)
    put('L', [stem(), box(0, 0, w, H)], S, D + 4)
    w = wide(790) + (V - 100) * .5; flat = V * 1.1
    put('M', [stem(), stem(w - V), lean(0, TOP, w / 2 + flat / 2, 172, .93, 'lr'), lean(w, TOP, w / 2 - flat / 2, 172, .93, 'rl')], S, S)
    w = wide(670)
    put('N', [stem(), stem(w - V), lean(0, TOP, w, 0, .95, 'lr')], S, S)
    w = wide(690)
    put('O', [ring(0, 0, w, TOP)], R, R)
    w = wide(610); b = w - L; m = 290
    put('P', [stem(), stroke([(L, T), (b, T), (b, m), (L, m)], cut=CUT * .95)], S, O)
    w = wide(690)
    put('Q', [ring(0, 0, w, TOP), stroke([(w - CUT / 2 - V * .7 - 62, CUT / 2 + V * .7 + 62), (w - CUT * .38, CUT * .38)], .97), lean(w - CUT, CUT, w, 0, .97), shape([(w - CUT * 1.6, 0), (w - CUT * .6, CUT * .6), (w, 0)])], R, R - 34)
    w = wide(640); b = w - L - 8; m = 304
    put('R', [stem(), stroke([(L, T), (b, T), (b, m), (L, m)], cut=CUT * .95), lean(w * .46, m, w, 0, 1.02, '.r')], S, D + 8)
    w = wide(620); b = w - L; e = tip(CUT * .92)
    put('S', [stroke([(b, TOP - e), (b, T), (L, T), (L, MID), (b, MID), (b, B), (L, B), (L, e)], cut=CUT * .92)], O + 12, O + 12)
    w = wide(610)
    put('T', [box(0, TOP - H, w, TOP), stem(w / 2 - L)], D + 6, D + 6)
    w = wide(655)
    put('U', [stroke([(L, TOP), (L, B), (w - L, B), (w - L, TOP)])], S - 4, S - 4)
    w = wide(690); flat = V * 1.2
    put('V', [lean(0, TOP, w / 2 - flat / 2, 0, .97, 'll'), lean(w, TOP, w / 2 + flat / 2, 0, .97, 'rr')], D - 4, D - 4)
    w = wide(1000) + (V - 100) * .8; flat = V * 1.12; q = w * .268
    put('W', [lean(0, TOP, q - flat / 2, 0, .95, 'll'), lean(w / 2 - flat / 2, TOP, q + flat / 2, 0, .92, 'lr'), lean(w / 2 + flat / 2, TOP, w - q - flat / 2, 0, .92, 'rl'), lean(w, TOP, w - q + flat / 2, 0, .95, 'rr')], D - 2, D - 2)
    w = wide(660)
    put('X', [lean(12, TOP, w, 0, .98, 'lr'), lean(w - 12, TOP, 0, 0, .98, 'rl')], D - 4, D - 4)
    w = wide(660); x = w / 2; j = 278; h = level(x - L, TOP - j, .97)
    put('Y', [shape([(0, TOP), (h, TOP), (x, TOP - (x - h) * (TOP - j) / (x - L)), (w - h, TOP), (w, TOP), (x + L, j), (x + L, 0), (x - L, 0), (x - L, j)])], D - 6, D - 6)
    w = wide(600)
    put('Z', [box(8, TOP - H, w - 4, TOP), box(0, 0, w, H), lean(w - 4, TOP - H, 0, H, 1, 'rl')], O, O)

    # Numbers: narrower than letters, and all with one width, so that they never move when they change
    w = FIG - 2 * (60 - (V - 100) * .16); b = w - L; c = CUT * .92; e = tip(c); fig = lambda name, shapes: put(name, shapes, None, None, FIG)
    fig('zero', [ring(0, 0, w, TOP, cut=CUT)])
    x = w * .60
    fig('one', [stem(x - V), box(x - V - w * .36, 0, x + w * .30, H), lean(x, TOP, x - V - w * .36 + 10, 470, .94, 'rl'), hole(box(x, 0 + H, x + 200, TOP + 10)), hole(box(-200, 400, x - V - w * .36 + 10, 600))])
    h = 0
    for _ in range(9): h = level(b - h, 398 - H) / 2
    fig('two', [stroke([(L, TOP - e), (L, T), (b, T), (b, 398, c * .8), (h, H)], cut=c, ends='h'), box(0, 0, w, H)])
    low = [stroke([(w * .34, MID), (b, MID), (b, B), (L, B), (L, e)], cut=c)]
    fig('three', low + [stroke([(L + 8, TOP - e), (L + 8, T), (b - 16, T), (b - 16, MID), (w * .34, MID)], cut=c * .92)])
    x = w * .80
    fig('four', [stem(x - V), box(-14, 142, w + 14, 142 + H), lean(x, TOP, -14, 142 + H, 1, 'rl'), hole(box(x, 142 + H, x + 200, TOP + 10))])
    fig('five', [stroke([(w - 14, T), (L + 6, T, 0), (L + 6, MID + 44, 0), (b, MID + 44), (b, B), (L, B), (L, e)], cut=c)])
    six = [ring(0, 0, w, MID + 66, cut=c), box(0, MID + 66 - H, CUT * 1.5, MID + 66), stroke([(b - 4, TOP - tip(CUT)), (b - 4, T), (L, T), (L, 230)], cut=CUT)]
    fig('six', six); fig('nine', turned(six, w))
    x = w * .36
    fig('seven', [box(0, TOP - H, w, TOP), lean(w, TOP - H, x - V * .5, 0, 1.02, 'rl')])
    fig('eight', [ring(0, 0, w, MID + B, cut=c * .92), ring(18, MID - B, w - 18, TOP, cut=c * .86)])

    # Signs
    dot = V * .96 + 22; tail = dot * .95
    comma = [shape([(0, dot), (dot, dot), (dot, 0), (dot * .52, -tail), (dot * .04, -tail), (dot * .34, 0), (0, 0)])]
    colon = 500 - dot
    put('period', [box(0, 0, dot, dot)], 62, 62)
    put('comma', comma, 56, 60)
    put('colon', [box(0, 60, dot, 60 + dot), box(0, colon, dot, colon + dot)], 70, 70)
    put('semicolon', moved(comma, 0, 60) + [box(0, colon, dot, colon + dot)], 66, 70)
    put('ellipsis', [box(i * dot * 2.15, 0, i * dot * 2.15 + dot, dot) for i in range(3)], 62, 62)
    put('periodcentered', [box(0, 350 - dot / 2, dot, 350 + dot / 2)], 70, 70)
    put('exclam', [box((dot - V) / 2, dot + 76, (dot + V) / 2, TOP), box(0, 0, dot, dot)], 76, 76)
    w = wide(540); x = w * .50
    put('question', [stroke([(L, TOP - e), (L, T), (w - L, T), (w - L, 366), (x, 366, c * .62), (x, dot + 72)], cut=c), box(x - dot / 2, 0, x + dot / 2, dot)], O - 6, O)
    q = V * .92; gap = V * .85
    put('quotesingle', [box(0, 478, q, TOP)], 62, 62)
    put('quotedbl', [box(0, 478, q, TOP), box(q + gap, 478, 2 * q + gap, TOP)], 62, 62)
    tick = [shape([(0, TOP), (dot, TOP), (dot, TOP - dot * .7), (dot * .5, TOP - dot * 1.75), (0, TOP - dot * 1.75), (dot * .3, TOP - dot * .7), (0, TOP - dot * .7)])]
    put('quoteright', tick, 48, 48); put('quoteleft', turned(tick, dot, 2 * TOP - dot * 1.75), 48, 48)
    two = lambda s: s + moved(s, dot * 1.5, 0)
    put('quotedblright', two(tick), 48, 48); put('quotedblleft', two(turned(tick, dot, 2 * TOP - dot * 1.75)), 48, 48)
    put('quotedblbase', moved(two(tick), 0, dot - TOP), 48, 48)
    put('hyphen', [box(0, 350 - B, 270, 350 + B)], 56, 56)
    put('endash', [box(0, 350 - B, 470, 350 + B)], 60, 60)
    put('emdash', [box(0, 350 - B, 800, 350 + B)], 60, 60)
    put('underscore', [box(0, -130, 560, -130 + H)], 0, 0)
    put('slash', [lean(0, -40, 330 + V * .4, TOP + 40, .92, 'lr')], 26, 26)
    w = 150 + V * .9
    bow = [stroke([(w - V * .6, TOP + 74), (L, TOP - 96), (L, 96), (w - V * .6, -74)], cut=80, ends='h')]
    put('parenleft', bow, 62, 30); put('parenright', turned(bow, max(edges(bow[0][1]))), 30, 62)
    hook = [stem(0, -74, TOP + 74), box(0, TOP + 74 - H, 220, TOP + 74), box(0, -74, 220, -74 + H)]
    put('bracketleft', hook, 72, 36); put('bracketright', turned(hook, 220), 36, 72)
    # What stands next to numbers has their width too
    m = 460; x, y = m / 2, 350
    fig('plus', [box(0, y - B, m, y + B), box(x - L * .94, y - m / 2, x + L * .94, y + m / 2)])
    fig('minus', [box(0, y - B, m, y + B)])
    fig('plusminus', [box(0, 412 - B, m, 412 + B), box(x - L * .94, 412 - 200, x + L * .94, 412 + 200), box(0, 12, m, 12 + H)])
    fig('equal', [box(0, y + 98 - B, m, y + 98 + B), box(0, y - 98 - B, m, y - 98 + B)])
    fig('divide', [box(0, y - B, m, y + B), box(x - dot / 2, y + 125, x + dot / 2, y + 125 + dot), box(x - dot / 2, y - 125 - dot, x + dot / 2, y - 125)])
    bars = lambda size, w, y: [stroke([(0, y + side * size), (2 * size, y - side * size)], w) for side in (1, -1)]
    fig('multiply', bars(160, .96, y))
    angle = [stroke([(m - 30, y + 215), (40, y), (m - 30, y - 215)], ends='v', cut=0)]
    fig('less', angle); fig('greater', turned(angle, m, 2 * y))
    w = wide(860); r = 340 + (V - 100) * .55
    put('percent', [ring(0, TOP - r - 10, r, TOP, .84, CUT * .72), ring(w - r, 0, w, r + 10, .84, CUT * .72), lean(w * .24, 0, w * .76, TOP, .84)], R - 14, R - 14)
    w = wide(690); y = 196
    put('ampersand', [stroke([(w - V * .7, 0), (w * .235, 452, 40), (w * .235, T), (w * .62, T), (w * .62, 446, 70), (L, 262, 70), (L, B), (w * .64, B, 60), (w - L, 330)], cut=c * .8, ends='h')], O, D)
    w = 660; k = .86
    put('numbersign', [lean(120, 0, 200, TOP, k, 'll'), lean(390, 0, 470, TOP, k, 'll'), box(0, 190, w - 40, 190 + H * k), box(40, 432, w, 432 + H * k)], 34, 34)

    # Arrows and marks: as high as letters, so they can stand in a line of text
    y = 350; m = 610 + (V - 100) * 1.7; k = V / math.sqrt(2) * 1.02; h = 232 + (V - 100) * .4
    head = lambda: shape([(m, y), (m - h, y + h), (m - h - 2 * k, y + h), (m - 2 * k, y), (m - h - 2 * k, y - h), (m - h, y - h)])
    right = [box(0, y - B, m - k * 1.5, y + B), head()]
    spin = lambda shapes: [(add, [[tuple((p[1] - y + h, p[0] + 350 - m / 2) for p in s) for s in c] for c in cs]) for add, cs in shapes]
    clean = lambda shapes: [(add, [clockwise(c) for c in cs]) for add, cs in shapes]
    put('arrowright', right, 60, 60); put('arrowleft', turned(right, m, 2 * y), 60, 60)
    up = clean(spin(right)); put('arrowup', up, 60, 60); put('arrowdown', turned(up, 2 * h), 60, 60)
    put('checkmark', [stroke([(0, 330), (190, 140), (560, 550)], 1.08, 0)], 50, 50)
    put('multiplicationx', bars(212, 1.1, 350), 60, 60)
    star = lambda big, small, cy: [(320 + (small if i % 2 else big) * math.sin(math.pi * i / 5), cy + (small if i % 2 else big) * math.cos(math.pi * i / 5)) for i in range(10)]
    put('blackstar', [shape(star(395, 186, 326))], 40, 40)
    put('whitestar', [shape(star(395, 186, 326)), hole(shape(star(395 - V * 1.28, 186 - V * .60, 326)))], 40, 40)
    n = 220; octo = lambda r, cx=n, cy=350: shape([(cx - r, cy - r), (cx - r, cy + r), (cx + r, cy + r), (cx + r, cy - r)], r * .62)
    put('blackcircle', [octo(n)], 60, 60); put('whitecircle', [octo(n), hole(octo(n - V * .9))], 60, 60); put('bullet', [octo(120, 120)], 60, 60)
    point = [shape([(0, 130), (0, 570), (330, 350)])]
    put('triangleright', point, 60, 60); put('triangledown', [shape([(0, 510), (440, 510), (220, 180)])], 60, 60)
    put('triangleup', [shape([(0, 190), (440, 190), (220, 520)])], 60, 60); put('triangleleft', turned(point, 330), 60, 60)

    # Letters with marks
    def marked(name, base, marks): shapes, l, r, _ = G[base]; put(name, shapes + marks, l, r)
    middle = lambda base: sum(edges(melt(G[base][0]))) / 2
    d = V * 1.05; high = TOP + 74
    for name, base in (('Adieresis', 'A'), ('Odieresis', 'O'), ('Udieresis', 'U')):
        x = middle(base); marked(name, base, [box(x - 46 - d, high, x - 46, high + d), box(x + 46, high, x + 46 + d, high + d)])
    x = middle('E') + 12
    marked('Eacute', 'E', [lean(x - 78, high - 6, x + 98, high + 138, .82, '..')]); marked('Egrave', 'E', [lean(x + 78, high - 6, x - 98, high + 138, .82, '..')])
    x = middle('N')
    marked('Ntilde', 'N', [stroke([(x - 178, high + 6), (x - 74, high + 76, 50), (x + 74, high + 20, 50), (x + 178, high + 90)], .74, ends='v')])
    x = middle('C')
    marked('Ccedilla', 'C', [stroke([(x + 10, 20), (x + 10, -60, 0), (x + 76, -60), (x + 76, -186), (x - 82, -186)], .62, 50)])
    return G

def edges(contours):
    xs = [p[0] for c in contours for s in c for p in s]
    return min(xs), max(xs)

NAMES = {'.': 'period', ',': 'comma', ':': 'colon', ';': 'semicolon', '!': 'exclam', '?': 'question', "'": 'quotesingle', '"': 'quotedbl', '-': 'hyphen', '‑': 'hyphen', '–': 'endash', '—': 'emdash', '−': 'minus', '+': 'plus', '±': 'plusminus', '×': 'multiply', '÷': 'divide', '=': 'equal', '<': 'less', '>': 'greater',
         '/': 'slash', '%': 'percent', '(': 'parenleft', ')': 'parenright', '[': 'bracketleft', ']': 'bracketright', '_': 'underscore', '&': 'ampersand', '#': 'numbersign', '→': 'arrowright', '←': 'arrowleft', '↑': 'arrowup', '↓': 'arrowdown', '✓': 'checkmark', '✕': 'multiplicationx', '★': 'blackstar', '☆': 'whitestar', '·': 'periodcentered', '•': 'bullet', '…': 'ellipsis',
         '●': 'blackcircle', '○': 'whitecircle', '▸': 'triangleright', '◂': 'triangleleft', '▾': 'triangledown', '▴': 'triangleup', '▼': 'triangledown', '▲': 'triangleup', '‘': 'quoteleft', '’': 'quoteright', '“': 'quotedblleft', '”': 'quotedblright', '„': 'quotedblbase',
         'Ä': 'Adieresis', 'Ö': 'Odieresis', 'Ü': 'Udieresis', 'É': 'Eacute', 'È': 'Egrave', 'Ñ': 'Ntilde', 'Ç': 'Ccedilla', ' ': 'space', '\u00a0': 'space', '\u2009': 'thinspace', '\u202f': 'thinspace',
         **dict(zip('0123456789', 'zero one two three four five six seven eight nine'.split())), **{chr(c): chr(c) for c in range(65, 91)}}
NAMES.update({c.lower(): n for c, n in list(NAMES.items()) if c.isalpha()})

# Pairs that would show a gap, and how much closer they stand. A mark on a letter changes nothing
LIKE = {'A': ['A', 'Adieresis'], 'O': ['O', 'Odieresis', 'C', 'Ccedilla', 'G', 'Q'], 'U': ['U', 'Udieresis']}
PAIRS = {'AV': -46, 'VA': -46, 'AW': -34, 'WA': -34, 'AY': -54, 'YA': -54, 'AT': -54, 'TA': -54, 'AO': -14, 'OA': -14, 'AU': -8, 'UA': -8, 'LT': -62, 'LV': -56, 'LW': -40, 'LY': -66, 'LO': -14, 'LU': -6, 'PA': -52, 'FA': -44, 'TO': -14, 'OT': -14, 'TJ': -50, 'PJ': -44, 'FJ': -40,
         'OV': -12, 'VO': -12, 'OY': -20, 'YO': -20, 'OW': -8, 'WO': -8, 'OX': -18, 'XO': -18, 'KO': -20, 'RT': -10, 'RV': -10, 'RY': -14, 'DY': -18, 'DA': -18, 'DT': -14, 'DV': -12, 'DX': -20, 'YS': -10, 'SY': -8, 'BY': -12, 'BT': -8, 'BV': -8,
         'T.': -70, 'T,': -70, 'V.': -60, 'V,': -60, 'Y.': -70, 'Y,': -70, 'P.': -70, 'P,': -70, 'F.': -60, 'F,': -60, 'W.': -40, 'W,': -40, 'L’': -60, "L'": -60, 'L”': -60, 'L"': -60, 'T-': -40, '-T': -30, 'L-': -30, 'Y-': -30, '-Y': -30, 'T:': -20, 'V:': -10, 'Y:': -20}

# ---------------------------------------------------------------- the file

def number(v): return struct.pack('>h', v)
def glyph(contours):
    """One entry of the table glyf. Points: (x, y, on the line?)."""
    if not contours: return b'', 0, 0
    points, ends = [], []
    for c in contours:
        for s in c: points += [(*p, i == 0) for i, p in enumerate(s[:-1])]
        ends.append(len(points) - 1)
    xs, ys = [p[0] for p in points], [p[1] for p in points]
    flags, bx, by, x, y = [], b'', b'', 0, 0
    for px, py, on in points:
        f = 1 if on else 0
        for d, short, same in ((px - x, 2, 16), (py - y, 4, 32)):
            if d == 0: f |= same; data = b''
            elif abs(d) < 256: f |= short | (same if d > 0 else 0); data = bytes([abs(d)])
            else: data = number(d)
            if short == 2: bx += data
            else: by += data
        flags.append(f); x, y = px, py
    packed, i = b'', 0
    while i < len(flags):
        n = 1
        while i + n < len(flags) and flags[i + n] == flags[i] and n < 256: n += 1
        packed += bytes([flags[i] | 8, n - 1]) if n > 2 else bytes([flags[i]]) * n; i += n
    data = struct.pack('>5h', len(contours), min(xs), min(ys), max(xs), max(ys)) + b''.join(struct.pack('>H', e) for e in ends) + b'\0\0' + packed + bx + by
    return data + b'\0' * (-len(data) % 4), len(points), len(contours)

def build(style, weight, V, H, FIG, file):
    drawn = {'.notdef': ([(True, [clockwise(contour([(0, 0, 0), (0, 700, 0), (500, 700, 0), (500, 0, 0)])), back(clockwise(contour([(60, 60, 0), (60, 640, 0), (440, 640, 0), (440, 60, 0)])))])], 60, 60, None), 'space': ([], 0, 0, 290), 'thinspace': ([], 0, 0, 120), **letters(V, H, FIG)}
    order = list(drawn); glyphs, wide = [], []
    for name in order:
        shapes, left, right, width = drawn[name]; out = melt(shapes); a, b = edges(out) if out else (0, 0)
        if width is None: width = b - a + left + right
        elif out: left = (width - (b - a)) / 2
        dx = round(left) - a; width = round(width)
        glyphs.append([[tuple((p[0] + dx, p[1]) for p in s) for s in c] for c in out]); wide.append((width, a + dx))
    data = [glyph(g) for g in glyphs]; every = [p for g in glyphs for c in g for s in c for p in s]
    x0, y0, x1, y1 = (f(p[k] for p in every) for f, k in ((min, 0), (min, 1), (max, 0), (max, 1)))
    loca, place = [0], 0
    for d, _, _ in data: place += len(d); loca.append(place)
    cmap = sorted((ord(c), order.index(n)) for c, n in NAMES.items()); codes = [c for c, _ in cmap]

    tables = {}
    tables['glyf'] = b''.join(d for d, _, _ in data)
    tables['loca'] = b''.join(struct.pack('>I', p) for p in loca)
    tables['hmtx'] = b''.join(struct.pack('>Hh', *w) for w in wide)
    right = [w - (l + max(p[0] for c in g for s in c for p in s) - min(p[0] for c in g for s in c for p in s)) for (w, l), g in zip(wide, glyphs) if g]
    tables['hhea'] = struct.pack('>HHhhhHhhhhhh4hhH', 1, 0, UP, DOWN, 0, max(w for w, _ in wide), min(l for (_, l), g in zip(wide, glyphs) if g), min(right), x1, 1, 0, 0, 0, 0, 0, 0, 0, len(order))
    tables['maxp'] = struct.pack('>I14H', 0x10000, len(order), max(p for _, p, _ in data), max(c for _, _, c in data), 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0)
    bold = weight >= 600
    when = 3881520000   # 2027-01-01, in seconds since 1904. Fixed, so that the same drawing always gives the same file
    tables['head'] = struct.pack('>IIIIHHQQ4hHHhhh', 0x10000, 0x10000, 0, 0x5F0F3CF5, 0b1011, 1000, when, when, x0, y0, x1, y1, 1 if bold else 0, 8, 2, 1, 0)
    tables['OS/2'] = struct.pack('>HhHHH10hh10sIIII4sHHHhhhHHIIhhHHH', 4, sum(w for w, _ in wide) // len(wide), weight, 7, 0, 650, 600, 0, 75, 650, 600, 0, 350, H, 350 - H // 2, 0, bytes([2, 0, 8 if bold else 5, 5, 0, 0, 0, 0, 0, 0]),
        0b11, (1 << 1) | (1 << 5) | (1 << 6), 0, 0, b'NONE', 0xC0 | 32 if bold else 0xC0, codes[0], codes[-1], UP, DOWN, 0, UP, -DOWN, 1, 0, TOP, TOP, 0, 32, 2)
    # cmap: runs of letters whose numbers go up together
    runs = []
    for c, g in cmap:
        if runs and runs[-1][1] == c - 1 and runs[-1][2] == g - c: runs[-1][1] = c
        else: runs.append([c, c, g - c])
    runs.append([0xFFFF, 0xFFFF, 1]); n = len(runs); p = 2 ** int(math.log2(n)); row = lambda f: b''.join(struct.pack('>H', f(r) & 0xFFFF) for r in runs)
    sub = struct.pack('>4H', n * 2, p * 2, int(math.log2(p)), (n - p) * 2) + row(lambda r: r[1]) + b'\0\0' + row(lambda r: r[0]) + row(lambda r: r[2]) + row(lambda r: 0)
    tables['cmap'] = struct.pack('>HH HHI HHI', 0, 2, 0, 3, 20, 3, 1, 20) + struct.pack('>HHH', 4, len(sub) + 6, 0) + sub
    pairs = {}
    for two, k in PAIRS.items():
        for a in LIKE.get(two[0], [NAMES.get(two[0])]):
            for b in LIKE.get(two[1], [NAMES.get(two[1])]): pairs[order.index(a), order.index(b)] = k
    if pairs:
        n = len(pairs); p = 2 ** int(math.log2(n))
        tables['kern'] = struct.pack('>HH HHH HHHH', 0, 1, 0, 14 + 6 * n, 1, n, p * 6, int(math.log2(p)), (n - p) * 6) + b''.join(struct.pack('>HHh', *k, v) for k, v in sorted(pairs.items()))
    words = {0: 'Drawn for the game Every Sun We Leave', 1: 'Every Sun', 2: style, 3: f'EverySun-{style} 1.0', 4: 'Every Sun' if style == 'Regular' else f'Every Sun {style}', 5: 'Version 1.000', 6: f'EverySun-{style}'}
    text = b''; rows = b''
    for i, s in words.items(): e = s.encode('utf-16-be'); rows += struct.pack('>6H', 3, 1, 0x409, i, len(e), len(text)); text += e
    tables['name'] = struct.pack('>3H', 0, len(words), 6 + len(rows)) + rows + text
    tables['post'] = struct.pack('>IIhhIIIII', 0x20000, 0, -130, H, 0, 0, 0, 0, 0) + struct.pack('>H', len(order)) + b''.join(struct.pack('>H', 258 + i) for i in range(len(order))) + b''.join(bytes([len(s)]) + s.encode() for s in order)
    tables['gasp'] = struct.pack('>4H', 1, 1, 0xFFFF, 0xF)   # smooth at every size: there are no hints

    total = lambda d: sum(struct.unpack(f'>{len(d) // 4}I', d)) & 0xFFFFFFFF
    n = len(tables); p = 2 ** int(math.log2(n)); head = struct.pack('>I4H', 0x10000, n, p * 16, int(math.log2(p)), (n - p) * 16); body = b''; at_head = 0
    for tag in sorted(tables):
        d = tables[tag]; full = d + b'\0' * (-len(d) % 4)
        if tag == 'head': at_head = 12 + 16 * n + len(body)
        head += struct.pack('>4sIII', tag.encode(), total(full), 12 + 16 * n + len(body), len(d)); body += full
    whole = bytearray(head + body); whole[at_head + 8:at_head + 12] = struct.pack('>I', (0xB1B0AFBA - total(bytes(whole))) & 0xFFFFFFFF)
    file.write_bytes(whole); print(file, len(whole), 'bytes', len(order), 'glyphs', len(NAMES), 'characters')

if __name__ == '__main__':
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / 'public' / 'art'
    build('Regular', 400, 98, 90, 650, folder / 'every-sun.ttf')
    build('Bold', 700, 146, 128, 650, folder / 'every-sun-bold.ttf')
