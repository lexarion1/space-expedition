"""Cuts the pictures of raw/ into what the game loads, in ../public/art/. The Python inside Blender has everything it needs:

    /Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 -I cut.py [PART ...]

PART is halls, hull, crew, parts, sheets, scenes, skies or fine. Without one it cuts everything, in about a minute. OUT=FOLDER writes to another place, to try something."""
import os, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np, OpenImageIO as oiio

HERE = Path(__file__).resolve().parent; RAW, OUT, ONLY = HERE / 'raw', Path(os.environ.get('OUT', HERE.parent / 'public' / 'art')), sys.argv[1:]

def load(name, channels=4):
    b = oiio.ImageBuf(str(RAW / f'{name}.png')); s = b.spec(); a = np.asarray(b.get_pixels(oiio.FLOAT), np.float32).reshape(s.height, s.width, -1)
    if a.shape[2] == 1: a = np.repeat(a, 3, 2)
    if channels == 4 and a.shape[2] == 3: a = np.dstack([a, np.ones(a.shape[:2], np.float32)])
    return a[..., :channels]
def resize(a, w, h):
    """Lanczos, with the colour weighted by its alpha, so that no edge gets a halo."""
    p = a.copy()
    if a.shape[2] == 4: p[..., :3] *= p[..., 3:]
    b = oiio.ImageBuf(oiio.ImageSpec(a.shape[1], a.shape[0], a.shape[2], oiio.FLOAT)); b.set_pixels(oiio.ROI(0, a.shape[1], 0, a.shape[0]), p)
    r = np.asarray(oiio.ImageBufAlgo.resize(b, filtername='lanczos3', roi=oiio.ROI(0, w, 0, h, 0, 1, 0, a.shape[2])).get_pixels(oiio.FLOAT), np.float32).reshape(h, w, -1).clip(0, 1)
    if a.shape[2] == 4: r[..., :3] = np.where(r[..., 3:] > 1e-4, r[..., :3] / np.maximum(r[..., 3:], 1e-4), 0).clip(0, 1)
    return r
def save(a, name, quality=86):
    f = OUT / f'{name}.webp'; f.parent.mkdir(parents=True, exist_ok=True)
    spec = oiio.ImageSpec(a.shape[1], a.shape[0], a.shape[2], oiio.UINT8); spec.attribute('Compression', f'webp:{quality}'); spec.attribute('CompressionQuality', quality); spec.attribute('oiio:UnassociatedAlpha', 1)
    b = oiio.ImageBuf(oiio.ImageSpec(a.shape[1], a.shape[0], a.shape[2], oiio.FLOAT)); b.set_pixels(oiio.ROI(0, a.shape[1], 0, a.shape[0]), np.ascontiguousarray(a.clip(0, 1), np.float32))
    out = oiio.ImageOutput.create(str(f)); out.open(str(f), spec); out.write_image((a.clip(0, 1) * 255 + .5).astype(np.uint8)); out.close()
    print(f'{name}.webp {a.shape[1]}x{a.shape[0]} {f.stat().st_size // 1024} KB')
def sample(a, x, y):
    """Bilinear, at any place. Outside the picture there is nothing."""
    h, w = a.shape[:2]; x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    pad = np.zeros((h + 2, w + 2, a.shape[2]), np.float32); pad[1:-1, 1:-1] = a
    if a.shape[2] == 4: pad[..., :3] *= pad[..., 3:]
    at = lambda i, j: pad[(j + 1).clip(0, h + 1), (i + 1).clip(0, w + 1)]
    r = at(x0, y0) * (1 - fx) * (1 - fy) + at(x0 + 1, y0) * fx * (1 - fy) + at(x0, y0 + 1) * (1 - fx) * fy + at(x0 + 1, y0 + 1) * fx * fy
    if a.shape[2] == 4: r[..., :3] = np.where(r[..., 3:] > 1e-4, r[..., :3] / np.maximum(r[..., 3:], 1e-4), 0)
    return r
# ---------------------------------------------------------------- the halls of the ship: every picture is bent a little, until its rim lies on the same exact hexagon
KINDS = 'homes farm reactor workshop telescope antenna lab'.split(); LEVELS = '12ab'
HALL = 1024; W = 840.; K = .44228; H = 2 * K * W; TOP = 44.; FOOT = .2471 * W # in its cell: the rim is W wide and H high and begins at TOP, its edges rise by K, and the hull goes FOOT farther down
FRONT = { # how much higher than in lab_1 the post at the front of the rim lies, in pixels of the cell. measure.py finds it
 'antenna_1': -27, 'antenna_2': -31, 'antenna_a': -37, 'antenna_b': -37, 'bare': -23, 'farm_1': -8, 'farm_2': -30, 'farm_a': -37, 'farm_b': -36, 'homes_1': -42, 'homes_2': -58, 'homes_a': -58, 'homes_b': -61, 'lab_1': 0, 'lab_2': -9,
 'lab_a': -14, 'lab_b': -13, 'reactor_1': 0, 'reactor_2': -7, 'reactor_a': -28, 'reactor_b': -42, 'site': -31, 'telescope_1': -31, 'telescope_2': -37, 'telescope_a': -37, 'telescope_b': -33, 'workshop_1': -31, 'workshop_2': -36, 'workshop_a': -45, 'workshop_b': -47 }
def edge(x, y, q):
    """A straight line through most of these points. What sticks out above it (boxes, rails) counts less."""
    A = np.c_[np.ones_like(x), x]; w = np.ones_like(y)
    for _ in range(60): c = np.linalg.lstsq(A * w[:, None], y * w, rcond=None)[0]; r = y - A @ c; w = np.sqrt(np.where(r > 0, q, 1 - q) / np.maximum(np.abs(r), .5))
    return c
def hall(name, front=None):
    a = load('module/' + name); m = a[..., 3] > .5; xs = np.where(m.any(0))[0]; l, r = xs[0], xs[-1]; cx, w = (l + r) / 2, r - l; top = np.array([np.argmax(m[:, x]) if m[:, x].any() else 9999 for x in range(a.shape[1])], float)
    L, R = np.arange(int(l + .1 * w), int(cx - .05 * w)), np.arange(int(cx + .05 * w), int(r - .1 * w)); (a0, a1), (b0, b1) = edge(L.astype(float), top[L], .7), edge(R.astype(float), top[R], .7)
    ay = a0 + a1 * (b0 - a0) / (a1 - b1); rise = (b1 - a1) / 2; rows = np.arange(int(ay + rise * w / 2 + .06 * w), int(ay + rise * w / 2 + .32 * w)); side = [[np.where(m[y])[0][k] for y in rows] for k in (0, -1)]
    lx, rx = np.percentile(side[0], 60), np.percentile(side[1], 40); kx = (rx - lx) * .9845 / W; ky = kx * rise / K; foot = np.where(m.any(1))[0][-1] + 1
    f0 = (FRONT[name] if front is None else front) - 6.; y, x = np.mgrid[:HALL, :HALL].astype(np.float32); x += .5; y += .5; d = np.minimum(np.abs(x - 512), W / 2); up, low = TOP + K * d, TOP + H - K * d; f = f0 * (1 - .4 * d / W)
    old = np.where(y <= up, y, np.where(y <= low, up + (y - up) * (low + f - up) / (low - up), low + f)); Y = ay + (old - TOP) * ky + np.maximum(y - low, 0) * (foot - ay - (H + f0) * ky) / FOOT; return sample(a, (lx + rx) / 2 + (x - 512) * kx - .5, Y - .5)
def clipped(c):
    """Above its front edge a hall ends where the next one begins. The hull below may stick out a little."""
    y, x = np.mgrid[:HALL, :HALL].astype(np.float32); d = np.abs(x + .5 - 512); y += .5; low = TOP + H - K * d; ins = np.minimum(W / 2 + 2 - d, (y - TOP - K * d + 7) * .91); c = c.copy(); c[..., 3] *= np.where(y < low - 4, np.clip(ins + .5, 0, 1), np.clip(W / 2 + 14 - d, 0, 1)); return c
def atlas(cells, cols, size): 
    out = np.zeros((-(-len(cells) // cols) * size, cols * size, cells[0].shape[2]), np.float32)
    for i, c in enumerate(cells): out[(i // cols) * size:(i // cols + 1) * size, (i % cols) * size:(i % cols + 1) * size] = c
    return out
def square(a): # a texture with a power of two on both sides can have smaller copies of itself, and those never flicker
    n = max(a.shape[:2]); out = np.zeros((n, n, a.shape[2]), np.float32); out[:a.shape[0], :a.shape[1]] = a; return out
def tile(a, much=48):
    """A map goes around a ball: its left and right edges have to meet."""
    n = a.shape[1]; t = np.linspace(.5, 0, much, dtype=np.float32)[None, :, None]; out = a.copy()
    out[:, :much] = a[:, :much] * (1 - t) + a[:, n - much:][:, ::-1] * t; out[:, n - much:] = (a[:, n - much:][:, ::-1] * (1 - t) + a[:, :much] * t)[:, ::-1]; return out
def boxed(a, w, h, fill=.94, bottom=False):
    """One figure or icon, cut at its edges and put into the middle of a cell, or on its floor."""
    m = a[..., 3] > .12; ys, xs = np.where(m.any(1))[0], np.where(m.any(0))[0]; c = a[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1].copy()
    c[..., 3] = ((c[..., 3] - .06) / .9).clip(0, 1); k = min(w * fill / c.shape[1], h * fill / c.shape[0]); c = resize(c, max(1, round(c.shape[1] * k)), max(1, round(c.shape[0] * k)))
    out = np.zeros((h, w, 4), np.float32); y = h - c.shape[0] - 2 if bottom else (h - c.shape[0]) // 2; x = (w - c.shape[1]) // 2; out[y:y + c.shape[0], x:x + c.shape[1]] = c; return out
def biggest(a):
    """Only the figure itself: a neighbour that reaches into the cell is taken away. Works on whole columns and rows that are empty."""
    m = a[..., 3] > .12; col = m.any(0); mid = a.shape[1] // 2
    if not col[mid]: mid = int(np.argmin(np.where(col, np.abs(np.arange(len(col)) - mid), 1e9)))
    l, r = mid, mid
    while l > 0 and col[l - 1]: l -= 1
    while r < len(col) - 1 and col[r + 1]: r += 1
    out = a.copy(); out[:, :l] = 0; out[:, r + 1:] = 0; return out

def halls():
    names = [[f'{k}_{l}' for l in LEVELS] for k in KINDS] + [['bare', 'site']]
    with ThreadPoolExecutor(6) as pool: made = dict(zip(sum(names, []), pool.map(lambda n: clipped(hall(n)), sum(names, []))))
    pink = made['farm_b']; grey = pink[..., :3] @ np.float32([.3, .59, .11]); pink[..., :3] = np.clip(grey[..., None] * .4 + pink[..., :3] * .6, 0, 1) * np.float32([1.04, 1, .98]) # its lamps are too loud next to the other halls
    for k, row in zip(KINDS + ['other'], names): save(atlas([made[n] for n in row], 2, HALL), f'hall_{k}', 86)
    small = [resize(made[n], 256, 256) for row in names for n in row] + [boxed(load(f'part/engines_{l}'), 256, 256, .98) for l in LEVELS] # for lists on the page
    save(atlas(small, 6, 256), 'rooms', 86)
def hull():
    save(atlas([boxed(load(f'part/engines_{l}'), 1024, 1024, .98) for l in LEVELS], 2, 1024), 'engines', 86); save(atlas([boxed(load(f'part/{n}'), 1024, 1024, .98) for n in ('bow', 'tanks', 'radiator')], 2, 1024), 'hull', 86)
def crew():
    """The people who walk (base/crew.py), each with a soft shadow at the feet."""
    who = {n: load(f'crew/{n}') for n in ('mechanic', 'pilot', 'science', 'garden', 'cook', 'child')}
    def other(p, low, high, to, grey=1): # the same person in other clothes: colours between low and high, on a circle of 0 to 1, become another one
        c = p[..., :3]; top, bot = c.max(-1), c.min(-1); d = np.maximum(top - bot, 1e-6); r, g, b = c[..., 0], c[..., 1], c[..., 2]; h = np.where(top == r, (g - b) / d % 6, np.where(top == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
        k = (np.clip((h - low) / .02, 0, 1) * np.clip((high - h) / .02, 0, 1) * np.clip((top - bot) / np.maximum(top, 1e-6) / .15, 0, 1))[..., None]; to = np.array(to, np.float32); q = p.copy(); q[..., :3] = c * (1 - k) + (top[..., None] * to * grey) * k; return q
    a = np.concatenate([*who.values(), other(who['pilot'], .47, .68, (1, .93, .82), 1.25), other(who['child'], .1, .19, (.36, .72, .78))], 0); n = a.shape[1] // 32; y, x = np.mgrid[:a.shape[0], :a.shape[1]].astype(np.float32); a[..., :3] = np.where(a[..., 3:] > 1e-4, a[..., :3] / np.maximum(a[..., 3:], 1e-4), 0) # they come multiplied with their alpha
    x, y = (x % n + .5) / n - .5, (y % n + .5) / n - .5; dark = np.clip(1 - np.hypot(x / .27, (y - .325) / .14), 0, 1) ** .7 * .66; dark *= np.isin(np.arange(a.shape[0])[:, None] // n // 4, (5, 7)) * -.2 + 1
    c = np.clip(a[..., :3] * 1.06, 0, 1); c = c * .45 + c * c * (3 - 2 * c) * .55; g = c.mean(-1, keepdims=True); a[..., :3] = np.clip(g + (c - g) * 1.12, 0, 1); al = a[..., 3]; out = al + dark * (1 - al); a[..., :3] = np.where(out[..., None] > 1e-4, a[..., :3] * al[..., None] / np.maximum(out, 1e-4)[..., None], 0); a[..., 3] = out; save(square(a), 'crew', 92)
def parts():
    save(atlas([boxed(load('part/shuttle'), 512, 512, .96), boxed(load('part/pod'), 512, 512, .96)], 2, 512), 'parts', 88)
    who = [] # the people who stay on a world: one row in coats, one in suits
    one = lambda c: biggest(biggest(c).transpose(1, 0, 2)).transpose(1, 0, 2)
    for n in ('coat', 'suit'): p = load(f'part/crowd_{n}'); h, w = p.shape[0] // 2, p.shape[1] // 4; who.append(np.concatenate([boxed(one(p[r * h:(r + 1) * h, c * w:(c + 1) * w]), 160, 320, .97, True) for r in range(2) for c in range(4)], 1))
    save(np.concatenate(who, 0), 'people', 90)
FACE = np.s_[20:920, 62:962] # the middle of a portrait: on the page a face is small
def sheets():
    i = load('sheet/icons'); n = i.shape[0] // 4; save(atlas([boxed(biggest(i[r * n:(r + 1) * n, c * n:(c + 1) * n]), 128, 128, .97) for r in range(4) for c in range(4)], 4, 128), 'icons', 92)
    save(atlas([resize(load(f'face/face_{i}', 3)[FACE], 320, 320) for i in range(12)], 4, 320), 'portraits', 88); save(resize(load('face/teacher', 3)[FACE], 512, 512), 'teacher', 88)
def scenes():
    for n in 'wreck sleepers mine valley village settlers freighter garden station engine'.split(): save(resize(load(f'offer/offer_{n}', 3), 1024, 1024), f'offer_{n}', 82); save(resize(load(f'depth/depth_offer_{n}', 3), 512, 512), f'offer_{n}_d', 78)
    for n in 'earth green ocean steppe desert ice taiga scorched rock'.split(): save(resize(load(f'land/land_{n}', 3), 1024, 512), f'land_{n}', 86); save(resize(load(f'depth/depth_land_{n}', 3), 512, 256), f'land_{n}_d', 78)
    for n in 'key end'.split(): save(resize(load(f'key/{n}', 3), 2048, 1024), n, 84); save(resize(load(f'depth/depth_{n}', 3), 1024, 512), f'{n}_d', 90)
    for n in 'full empty'.split(): save(resize(load(f'class/class_{n}', 3), 1024, 1024), f'class_{n}', 86)
    save(resize(load('depth/depth_class_full', 3), 512, 512), 'class_d', 80)
def blur(a, much): # the picture goes on at its edges
    f = np.exp(-2 * (np.pi * much) ** 2 * (np.fft.fftfreq(a.shape[0])[:, None] ** 2 + np.fft.rfftfreq(a.shape[1])[None] ** 2)); return np.fft.irfft2(np.fft.rfft2(a) * f, a.shape)
FINE = {'rock': (1000, 160), 'ice': (640, 300), 'taiga': (760, 180), 'green': (800, 380), 'steppe': (700, 330), 'desert': (760, 215), 'scorched': (900, 380)} # where on its map the ground is most like itself
def fine():
    """What the ground looks like from near by: only the small things of a piece of its map, grey, and it goes on at all four edges. The shader lays it over the ground under the ship, finer than the map itself is."""
    n, m = 512, 96
    for name, (x, y) in FINE.items():
        a = load(f'map/map_{name}', 3)[..., :3] @ np.float32([.3, .59, .11]); a = a - blur(a, 14); a = a / (blur(a * a, 60) ** .5 + .012); a = np.clip(a[y:y + n + m, x:x + n + m], -3, 3) # everywhere the same contrast
        t = np.linspace(0, np.pi / 2, m, dtype=np.float32); up, down = np.sin(t), np.cos(t) # both weights squared make one, so the seam is not paler than the rest
        a[:, :m] = a[:, :m] * up + a[:, n:] * down; a = a[:, :n]; a[:m] = a[:m] * up[:, None] + a[n:] * down[:, None]; a = a[:n]
        save(np.repeat((.5 + a / 6)[..., None], 3, 2), f'fine_{name}', 80)
    r = np.random.default_rng(4); k = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]) * n; puff = 0 # clouds: heaps on heaps, each of them round above and torn below
    for size, much in ((6, 1.), (12, .62), (25, .4), (50, .26), (100, .16)):
        g = np.fft.irfft2(np.fft.rfft2(r.standard_normal((n, n))) * np.exp(-((k - size) / (size * .45)) ** 2), (n, n)); puff = puff + much * (1 - np.abs(g / g.std()) * .9)
    puff = (puff - puff.mean()) / puff.std(); save(np.repeat((.5 + puff / 6)[..., None], 3, 2).astype(np.float32), 'fine_clouds', 80)
def skies():
    save(resize(load('space/space_a', 3), 2048, 1024), 'space_a', 96)
    for n in 'earth green ocean steppe desert ice taiga scorched rock clouds'.split(): save(tile(resize(load('map/clouds' if n == 'clouds' else f'map/map_{n}', 3), 2048, 1024)), f'map_{n}', 76)
if __name__ == '__main__':
    for part in (halls, hull, crew, parts, sheets, scenes, skies, fine):
        if part.__name__ in ONLY or not ONLY: part()
