"""Line up a ChatGPT top-down sprite sheet (4x4 cells, background already keyed out) so every frame
stands on the same spot: feet at the same height, body centred. Writes a 4x4 sheet of 160px cells.
usage: python3 tools/td_sheet.py IN.webp OUT.webp"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage
src, out = sys.argv[1], sys.argv[2]
im = np.array(Image.open(src).convert('RGBA'))
N = im.shape[0] // 4; C = 160; FOOT = 150
sheet = np.zeros((C * 4, C * 4, 4), np.uint8)
for r in range(4):
    for c in range(4):
        cell = im[r * N:(r + 1) * N, c * N:(c + 1) * N].copy()
        a = cell[..., 3] > 40
        lab, n = ndimage.label(a)
        if n == 0: continue
        sizes = ndimage.sum(a, lab, range(1, n + 1)); main = int(np.argmax(sizes)) + 1
        ys, xs = np.where(lab == main); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
        if (r, c) == (3, 3):   # the dash frame: drop the speed lines drawn beside the body
            keep = np.zeros_like(a)
            for k in range(1, n + 1):
                ky, kx = np.where(lab == k)
                streak = ky.max() - ky.min() <= 12 and kx.max() - kx.min() >= 18
                if k == main or (not streak and kx.max() >= x0 - 4 and kx.min() <= x1 + 4 and ky.max() >= y0 - 4 and ky.min() <= y1 + 4 and sizes[k - 1] > 30): keep |= lab == k
            cell[..., 3] = np.where(ndimage.binary_dilation(keep, iterations=2), cell[..., 3], 0)
        allys, allxs = np.where(cell[..., 3] > 40); bottom = allys.max()
        legs = (lab == main) & (np.arange(N)[:, None] > y0 + (y1 - y0) * .62)
        lx = np.where(legs)[1]; cx = int(round(lx.mean())) if len(lx) else (x0 + x1) // 2
        dy, dx = FOOT - bottom, C // 2 - cx
        tile = np.zeros((C, C, 4), np.uint8)
        sy0, sx0 = max(0, -dy), max(0, -dx); ty0, tx0 = max(0, dy), max(0, dx)
        h = min(N - sy0, C - ty0); w = min(N - sx0, C - tx0)
        tile[ty0:ty0 + h, tx0:tx0 + w] = cell[sy0:sy0 + h, sx0:sx0 + w]
        sheet[r * C:(r + 1) * C, c * C:(c + 1) * C] = tile
        print(r, c, 'height', y1 - y0, 'shift', dx, dy)
Image.fromarray(sheet).save(out, 'WEBP', quality=92, method=6)
