"""sheet.py OUT COLS CELL_W CELL_H FILE...: a contact sheet on a dark ground, to look at many pictures at once. Runs like cut.py."""
import sys, OpenImageIO as o, numpy as np
out, cols, w, h, files = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5:]
rows = -(-len(files) // cols); sheet = np.zeros((rows * h, cols * w, 3), np.float32) + np.array([.05, .06, .10], np.float32)
for i, f in enumerate(files):
    b = o.ImageBuf(f); s = b.spec(); k = min(w / s.width, h / s.height); W, H = max(1, int(s.width * k)), max(1, int(s.height * k))
    r = o.ImageBufAlgo.resize(b, filtername='lanczos3', roi=o.ROI(0, W, 0, H, 0, 1, 0, s.nchannels)); a = np.asarray(r.get_pixels(o.FLOAT)).reshape(H, W, -1)
    y, x = (i // cols) * h + (h - H) // 2, (i % cols) * w + (w - W) // 2; cell = sheet[y:y + H, x:x + W]
    rgb = a[..., :3] if a.shape[2] >= 3 else np.repeat(a[..., :1], 3, 2)
    sheet[y:y + H, x:x + W] = rgb + cell * (1 - a[..., 3:4]) if a.shape[2] == 4 else rgb
img = o.ImageBuf(o.ImageSpec(sheet.shape[1], sheet.shape[0], 3, o.UINT8)); img.set_pixels(o.ROI(0, sheet.shape[1], 0, sheet.shape[0]), np.clip(sheet, 0, 1)); img.write(out); print(out, sheet.shape)
