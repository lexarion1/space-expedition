"""Where the front of the rim lies in the picture of each hall: the numbers FRONT in cut.py. It looks for the round post at the front corner, as it is in lab_1 or reactor_1. Runs like cut.py. A match below 0.5 needs a look."""
import sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.argv = sys.argv[:1]
from concurrent.futures import ThreadPoolExecutor
from cut import FRONT, H, TOP, hall
def grey(name): a = hall(name, 6); return a[..., :3].mean(2) + .08 * (1 - a[..., 3])
def patch(g, dx, dy): y, x = round(TOP + H - 24 + dy), 512 + dx; p = g[y - 30:y + 30, x - 26:x + 26]; return p - p.mean()
like = [patch(grey(n), 0, 0) for n in ('lab_1', 'reactor_1')]
def one(name):
    g = grey(name); return max((max((p * q).sum() / np.sqrt((p * p).sum() * (q * q).sum() + 1e-9) for q in like), dy) for dy in range(-85, 30) for dx in range(-6, 7, 2) for p in [patch(g, dx, dy)])
if __name__ == '__main__':
    with ThreadPoolExecutor(8) as pool:
        for n, (score, dy) in zip(FRONT, pool.map(one, FRONT)): print(f'{n:12s} {dy:4d}  match {score:.2f}  in cut.py {FRONT[n]:4d}')
