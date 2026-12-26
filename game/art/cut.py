"""Cuts the pictures of raw/ into what the game loads, in ../public/art/. The Python inside Blender has everything it needs:

    /Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 -I cut.py [PART ...]

PART is rooms, rooms_depth, parts, sheets, scenes or skies. Without one it cuts everything, in about a minute. OUT=FOLDER writes to another place, to try something."""
import os, sys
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
def hexagon(shape, cx, cy, w, h, grow=0., soft=1.):
    """How much of each pixel lies inside a hexagon of this width and height. grow: pixels more on every side."""
    y, x = np.mgrid[:shape[0], :shape[1]].astype(np.float32); x, y = np.abs(x + .5 - cx), np.abs(y + .5 - cy); n = np.hypot(h / 4, w / 2)
    side = w / 2 + grow - x; edge = (h / 2 * w / 2 - (x * h / 4 + y * w / 2)) / n + grow
    return np.clip(np.minimum(side, edge) / soft + .5, 0, 1)

# ---------------------------------------------------------------- rooms: one exact hexagon, one frame for all
CELL = 512; W, H = 341., 302.; CX, CY = 256., 95.5 + H / 2 # a room in its cell: the rim is W wide and H high
MEASURED = { # the rim in each picture: top, left, right, and the corner at its front. measure.py finds these four numbers
 'antenna': (191, 170, 853, 808), 'bare': (189, 172, 853, 807), 'farm_a': (190, 168, 855, 806), 'farm_b': (190, 170, 852, 806), 'homes_a': (190, 169, 853, 806), 'homes_b': (163, 153, 869, 820),
 'reactor_a': (191, 169, 853, 805), 'reactor_b': (190, 169, 854, 808), 'site': (191, 169, 853, 806), 'telescope': (190, 171, 853, 807), 'workshop': (190, 170, 853, 806) }
def fitted(name, over=2):
    """The picture, moved so that its rim lies on the exact hexagon. Drawn twice as big and then made smaller."""
    top, left, right, front = MEASURED[name.split('/')[-1].replace('depth_', '')]; a = load(name); n = CELL * over
    y, x = np.mgrid[:n, :n].astype(np.float32); x, y = (x + .5) / over, (y + .5) / over; k = a.shape[1] / 1024 # a depth map may have another size
    X = (left + (x - (CX - W / 2)) / W * (right + 1 - left)) * k; Y = np.where(y <= CY + H / 2, top + (y - (CY - H / 2)) / H * (front - top), front + (y - CY - H / 2) * 2) * k
    return resize(sample(a, X - .5, Y - .5), CELL, CELL)
def outward(a):
    """Behind the frame the room goes on, like in a mirror. So nothing of the rim in the picture shows when the room moves a little."""
    y, x = np.mgrid[:CELL, :CELL].astype(np.float32); dx, dy = x + .5 - CX, y + .5 - CY; w, h = W - 34, H - 34 * H / W
    k = np.maximum(np.abs(dx) / (w / 2), (np.abs(dx) * h / 4 + np.abs(dy) * w / 2) / (h / 2 * w / 2)); f = np.where(k > 1, np.maximum(2 - k, .2) / np.maximum(k, 1e-6), 1)
    return sample(a, CX + dx * f - .5, CY + dy * f - .5)
ROOMS = ['homes_a', 'homes_b', 'farm_a', 'farm_b', 'reactor_a', 'reactor_b', 'workshop', 'antenna', 'telescope', 'site', 'bare'] # then the frame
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

def rooms():
    cells = {n: fitted('room/' + n) for n in ROOMS}; mask = hexagon((CELL, CELL), CX, CY, W, H, -8, 2)
    inside = []
    for n in ROOMS: c = outward(cells[n]); c[..., 3] = mask; inside.append(c)
    frame = cells['bare'].copy(); frame[..., 3] *= 1 - hexagon((CELL, CELL), CX, CY, W, H, -14.5, 1.2); frame[..., 3] = np.where(frame[..., 3] < .02, 0, frame[..., 3])
    save(square(atlas(inside + [frame], 4, CELL)), 'rooms', 88)
def rooms_depth():
    out = []
    for n in ROOMS:
        d = fitted('depth/depth_' + n); d[..., 3] = 1; d = outward(d)[..., :1]; m = hexagon((CELL, CELL), CX, CY, W, H, -17, 1)[..., None] > .5; lo, hi = np.percentile(d[m], [1, 99.5]); d = ((d - lo) / max(hi - lo, .05)).clip(0, 1)
        out.append(resize(np.repeat(d, 3, 2), 256, 256))
    save(square(atlas(out, 4, 256)), 'rooms_d', 82)
def parts():
    save(atlas([boxed(load('part/engine'), 512, 512, .98), boxed(load('part/shuttle'), 512, 512, .96), boxed(load('part/pod'), 512, 512, .96), np.zeros((512, 512, 4), np.float32)], 2, 512), 'parts', 88)
    p = load('part/people'); h, w = p.shape[0] // 2, p.shape[1] // 4
    save(np.concatenate([boxed(biggest(p[r * h:(r + 1) * h, c * w:(c + 1) * w]), 128, 256, .97, True) for r in range(2) for c in range(4)], 1), 'people', 90)
FACE = np.s_[20:920, 62:962] # the middle of a portrait: on the page a face is small
def sheets():
    i = load('sheet/icons'); n = i.shape[0] // 4; save(atlas([boxed(biggest(i[r * n:(r + 1) * n, c * n:(c + 1) * n]), 128, 128, .97) for r in range(4) for c in range(4)], 4, 128), 'icons', 92)
    save(atlas([resize(load(f'face/face_{i}', 3)[FACE], 320, 320) for i in range(12)], 4, 320), 'portraits', 88); save(resize(load('face/teacher', 3)[FACE], 512, 512), 'teacher', 88)
def scenes():
    for n in 'wreck sleepers mine valley village settlers freighter garden'.split(): save(resize(load(f'offer/offer_{n}', 3), 1024, 1024), f'offer_{n}', 82); save(resize(load(f'depth/depth_offer_{n}', 3), 512, 512), f'offer_{n}_d', 78)
    for n in 'earth green ocean steppe desert ice taiga scorched rock'.split(): save(resize(load(f'land/land_{n}', 3), 1024, 512), f'land_{n}', 86); save(resize(load(f'depth/depth_land_{n}', 3), 512, 256), f'land_{n}_d', 78)
    for n in 'key end'.split(): save(resize(load(f'key/{n}', 3), 2048, 1024), n, 84); save(resize(load(f'depth/depth_{n}', 3), 1024, 512), f'{n}_d', 90)
    for n in 'full empty'.split(): save(resize(load(f'class/class_{n}', 3), 1024, 1024), f'class_{n}', 86)
    save(resize(load('depth/depth_class_full', 3), 512, 512), 'class_d', 80)
def skies():
    save(resize(load('space/space_a', 3), 2048, 1024), 'space_a', 96)
    for n in 'earth green ocean steppe desert ice taiga scorched rock clouds'.split(): save(tile(resize(load('map/clouds' if n == 'clouds' else f'map/map_{n}', 3), 2048, 1024)), f'map_{n}', 76)
if __name__ == '__main__':
    for part in (rooms, rooms_depth, parts, sheets, scenes, skies):
        if part.__name__ in ONLY or not ONLY: part()
