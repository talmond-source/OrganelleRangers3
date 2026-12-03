"""DNA Ranger's Helix Drill poses (approved ChatGPT sheet art/dna-drill.png, 2x2 on white).

usage: python3 tools/prep_drill.py          (writes sprites/dna-sword.png + meta)

Poses: 0 crouched wind-up, 1 rising drill uppercut, 2 and 3 airborne with the drill overhead (the helix
twisted half a turn between them, so alternating them spins the drill). The drill reaches far past the body,
so the poses go in the big weapon cells (SW x SH, feet at SB) and load as the "sword" sheet: pose.js
LOOKS.drill draws them (DNA has no weapon buff, so nothing else ever uses this sheet).
The drill poses stick out of the ChatGPT grid (the overhead drill rises into the top row), so the sheet is
split at the gaps between poses, not at the grid lines. Scale: helmet crest to belt is 189 px in this art
and 94.5 px in DNA's in-game guard pose, so 0.5."""
import os, json, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from prep_sprites import clean_white, bbox
from prep_sword import SW, SH, SB, torso_x

SCALE = 0.5
SPLIT_X, SPLIT_Y = 627, 545   # the white gaps between the four poses in the 1254 x 1254 art

def sheet():
    im = np.array(Image.open('art/dna-drill.png').convert('RGBA')); H, W, _ = im.shape
    boxes = [(0, 0, SPLIT_X, SPLIT_Y), (SPLIT_X, 0, W, SPLIT_Y), (0, SPLIT_Y, SPLIT_X, H), (SPLIT_X, SPLIT_Y, W, H)]
    out = Image.new('RGBA', (SW * 4, SH), (0, 0, 0, 0)); info = []
    for i, (a, b, c, d) in enumerate(boxes):
        cell = clean_white(im[b:d, a:c].copy(), keep_all=True)   # keep the spin lines around the drill
        x0, y0, x1, y1 = bbox(cell)
        # centre on the torso: the body under the belt line, so the drill arm doesn't pull him sideways
        tx = torso_x(cell, x0, y0 + (y1 - y0) // 3, x1, y1)
        crop = Image.fromarray(cell[y0:y1 + 1, x0:x1 + 1]); tw, th = round((x1 - x0 + 1) * SCALE), round((y1 - y0 + 1) * SCALE)
        arr = np.array(crop.resize((tw, th), Image.LANCZOS)); arr[..., 3] = np.where(arr[..., 3] > 120, 255, 0)
        ox, oy = round(SW / 2 - (tx - x0) * SCALE), SB - th
        if ox < 0 or ox + tw > SW or oy < 0: print(f'  drill pose {i + 1} does not fit: ox {ox} w {tw} oy {oy}')
        ox = max(0, min(SW - tw, ox)); oy = max(0, oy)
        out.alpha_composite(Image.fromarray(arr), (i * SW + ox, oy)); info.append([int(ox), int(oy), int(tw), int(th)])
    out.save('sprites/dna-sword.png', optimize=True); return info

if __name__ == '__main__':
    meta = json.load(open('sprites/meta.json'))
    meta['frames']['dna-sword'] = sheet(); print('dna drill ok', meta['frames']['dna-sword'])
    json.dump(meta, open('sprites/meta.json', 'w'))
