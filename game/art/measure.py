"""Where the rim of each room is in its picture: the four numbers of MEASURED in cut.py. Look at the result: a bright floor can fool it. Runs like cut.py."""
import OpenImageIO as o, numpy as np
from pathlib import Path
R = Path(__file__).resolve().parent / 'raw' / 'room'
def load(f):
    b = o.ImageBuf(str(f)); s = b.spec(); return np.asarray(b.get_pixels(o.FLOAT)).reshape(s.height, s.width, -1)
for f in sorted(R.glob('*.png')):
    a = load(f); m = a[..., 3] > .5; ys = np.where(m.any(1))[0]; xs = np.where(m.any(0))[0]; x0, x1, y0, y1 = xs[0], xs[-1], ys[0], ys[-1]
    cx = (x0 + x1) / 2; rgb = a[..., :3]
    # how much each pixel looks like the rim: blue-grey, neither warm nor dark
    lum = rgb.mean(2); blue = rgb[..., 2] - rgb[..., 0]
    def ring(yb, yt=y0, w=.075):  # mean along the V at the front: from the lower left corner to the front apex to the lower right corner
        h = yb - yt; t = np.linspace(0, 1, 160); W = (x1 - x0) / 2
        out = []
        for sx in (-1, 1):
            X = cx + sx * W * (1 - t); Y = yt + h * .75 + h * .25 * t
            out.append((X, Y))
        return np.concatenate([p[0] for p in out]), np.concatenate([p[1] for p in out])
    best = []
    for yb in range(720, 860):
        X, Y = ring(yb); X = np.clip(X.round().astype(int), 0, 1023)
        def val(d): return lum[np.clip((Y + d).round().astype(int), 0, 1023), X]
        # the outer edge of the rim: bright just above, dark just below
        best.append((np.median(np.stack([val(d) for d in (-14, -11, -8, -5)])) - np.median(np.stack([val(d) for d in (4, 7, 10, 13)])), yb))
    s, yb = max(best); print(f"{f.stem:10s} top {y0} left {x0} right {x1} rim front apex {yb} (score {s:.3f}) height {yb-y0}, upper corner at {np.where(m[:, x0+6])[0][0]} = {(np.where(m[:, x0+6])[0][0]-y0)/(yb-y0):.3f} of it")
