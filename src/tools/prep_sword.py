"""Weapon sheets for the 7-second weapon specials (RNA's mRNA Malice, CRISPR's Cas9 Slasher).

usage: python3 tools/prep_sword.py          (reads art/<id>-sword.png, writes sprites/<id>-sword.png + meta)

A 4x4 ChatGPT sheet, poses in this order (pose.js XS): guard, breathe, walk1, walk2, jump rise, jump fall,
crouch, block, slash wind-up, slash, overhead wind-up, chop, rising slash, low sweep, thrust, air slash.
The weapon reaches well past the body, so these cells are bigger than the normal ones (SW x SH, feet at SB),
and each pose is centred on the BODY (its torso), not on body + weapon, so switching sheets doesn't jolt him sideways."""
import os, json, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from prep_sprites import clean, bbox, TARGET

SW, SH, SB = 560, 360, 350

def torso_x(a, x0, y0, x1, y1):
    """horizontal centre of the body: median centre of the widest opaque run in each row of the torso band"""
    al = a[..., 3] > 0; cs = []
    for y in range(y0 + int((y1 - y0) * .38), y0 + int((y1 - y0) * .72)):
        row = al[y, x0:x1 + 1]; best, bx, run, rx = 0, 0, 0, 0
        for i, v in enumerate(row):
            if v:
                if not run: rx = i
                run += 1
                if run > best: best, bx = run, rx
            else: run = 0
        if best: cs.append(x0 + bx + best / 2)
    return float(np.median(cs)) if cs else (x0 + x1) / 2

def sheet(rid):
    im = np.array(Image.open(f'art/{rid}-sword.png').convert('RGBA')); H, W, _ = im.shape; cw, ch = W // 4, H // 4
    cells = [clean(im[r*ch:(r+1)*ch, c*cw:(c+1)*cw], pockets=True) for r in range(4) for c in range(4)]
    # same height as the normal sheet: scale by the body (pose 1 is the guard stance), measured without the weapon
    b0 = bbox(cells[0]); scale = TARGET / (b0[3] - b0[1] + 1)
    out = Image.new('RGBA', (SW * 4, SH * 4), (0, 0, 0, 0)); info = []
    for i, c in enumerate(cells):
        x0, y0, x1, y1 = bbox(c); tx = torso_x(c, x0, y0, x1, y1)
        crop = Image.fromarray(c[y0:y1+1, x0:x1+1]); tw, th = max(1, round((x1-x0+1) * scale)), max(1, round((y1-y0+1) * scale))
        arr = np.array(crop.resize((tw, th), Image.LANCZOS)); arr[..., 3] = np.where(arr[..., 3] > 120, 255, 0)
        ox = round(SW / 2 - (tx - x0) * scale); oy = SB - th
        if ox < 0 or ox + tw > SW or oy < 0: print(f'  {rid} pose {i + 1} does not fit: ox {ox} w {tw} oy {oy}')
        ox = max(0, min(SW - tw, ox)); oy = max(0, oy)
        out.alpha_composite(Image.fromarray(arr), ((i % 4) * SW + ox, (i // 4) * SH + oy)); info.append([int(ox), int(oy), int(tw), int(th)])
    out.save(f'sprites/{rid}-sword.png', optimize=True); return info

if __name__ == '__main__':
    meta = json.load(open('sprites/meta.json'))
    for rid in ('rna', 'crispr'):
        if os.path.exists(f'art/{rid}-sword.png'): meta['frames'][rid + '-sword'] = sheet(rid); print(rid, 'sword ok')
    meta['swordCell'] = [SW, SH]; meta['swordBase'] = SB
    json.dump(meta, open('sprites/meta.json', 'w'))
