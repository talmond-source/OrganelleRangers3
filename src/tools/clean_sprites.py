"""Cleans the cutouts of the fighter sprite sheets in sprites/ in place (run after prep_sprites.py).

usage: python3 tools/clean_sprites.py [SHEET ...]      (no names: every sheet)

What it fixes, in this order, frame by frame:
 1. Chewed edges on the Cell Rescue base sheets (<id>.png, phage.png). The first cutout treated anything
    pale as background, so white boots and gloves lost bites along their edges. The source art's own
    alpha says where the character really is: small bites (up to 3 px) that the source calls solid are
    filled back in from the source.
 2. Background trapped between an arm and the body ("pockets"). Telling a pocket from a white glove or a
    belt by colour alone is not reliable, so the pockets were picked by eye and listed in
    sprite_pockets.json (sheet, frame origin, point). Each listed pocket is cut out with its soft rim.
 3. The grey rim left from the old white background just outside the dark outline is peeled off.
 4. Pale specks hanging outside the outline are dropped, and so are loose islands of a few pixels.
Hand fixes already in sprites/ are kept: nothing here redraws a frame, it only adds back bitten-off
pixels from the source and removes background.
"""
import sys, os, json
import numpy as np
from scipy import ndimage
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import prep_sprites as P

SPR, ART = os.path.join(ROOT, 'sprites'), os.path.join(ROOT, 'art')
# sheets whose source has a half-opaque background matte (alpha ~210) rather than a transparent one
MATTE = {'ribosome', 'golgi', 'membrane', 'lysosome', 'crispr'}

def lum(rgb): return rgb[..., 0] * .3 + rgb[..., 1] * .59 + rgb[..., 2] * .11

def _nb(m):
    p = np.pad(m, 1); return p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]

def cell_size(name):
    if name.startswith('phage'): return (400, 320)
    if name.endswith('-sword.png'): return (560, 360)   # weapon sheets use bigger cells (prep_sword.py, prep_drill.py)
    return (320, 256)

# ---------- 1. fill bites from the source ----------
def source_render(rid):
    """The source sheet cut by its alpha alone (no colour guessing), placed exactly as prep_sprites placed it."""
    if rid == 'phage': cols, rows, target, (cw, chh), base = 4, 2, int(P.TARGET * 1.3), (400, 320), 312
    else: cols, rows, target, (cw, chh), base = 4, 4, P.TARGET, (P.CELL_W, P.CELL_H), P.BASE
    im = np.array(Image.open(os.path.join(ART, rid + '-sheet.png')).convert('RGBA')); H, W, _ = im.shape; sw, sh = W // cols, H // rows
    raws = [im[r*sh:(r+1)*sh, c*sw:(c+1)*sw] for r in range(rows) for c in range(cols)]
    cleaned = [P.clean(x) for x in raws]
    b0 = P.bbox(cleaned[0]); scale = target / (b0[3] - b0[1] + 1)
    thr = 242 if rid in MATTE else 128; M = 6
    out = np.zeros((chh * rows, cw * cols, 4), np.uint8)
    for i, (raw, c) in enumerate(zip(raws, cleaned)):
        x0, y0, x1, y1 = P.bbox(c)
        tw, th = max(1, round((x1-x0+1) * scale)), max(1, round((y1-y0+1) * scale))
        ox = round(cw / 2 + (x0 - sw / 2) * scale); oy = base - th; ox = max(0, min(cw - tw, ox)); oy = max(0, oy)
        a = raw[..., 3]; m = a >= thr
        lab, n = ndimage.label(m)
        if n > 1: sizes = ndimage.sum(m, lab, range(1, n + 1)); m = lab == (1 + int(np.argmax(sizes)))
        rgba = raw.copy(); rgba[..., 3] = np.where(m, 255, 0); rgba[~m, :3] = 0
        X0, Y0, X1, Y1 = max(0, x0-M), max(0, y0-M), min(sw-1, x1+M), min(sh-1, y1+M)
        TW, TH = max(1, round((X1-X0+1) * scale)), max(1, round((Y1-Y0+1) * scale))
        arr = np.array(Image.fromarray(rgba[Y0:Y1+1, X0:X1+1]).resize((TW, TH), Image.LANCZOS))
        arr[..., 3] = np.where(arr[..., 3] > 120, 255, 0); arr[arr[..., 3] == 0, :3] = 0
        dx, dy = ox + round((X0 - x0) * scale), oy + round((Y0 - y0) * scale)
        gx, gy = (i % cols) * cw, (i // cols) * chh
        sx0, sy0 = max(0, -dx), max(0, -dy); dx0, dy0 = max(0, dx), max(0, dy)
        ww, hh = min(TW - sx0, cw - dx0), min(TH - sy0, chh - dy0)
        out[gy+dy0:gy+dy0+hh, gx+dx0:gx+dx0+ww] = arr[sy0:sy0+hh, sx0:sx0+ww]
    return out

def fill_bites(c, src, r=3):
    om, sm = c[..., 3] > 0, src[..., 3] > 0
    k = np.ones((2*r+1, 2*r+1), bool)
    closed = ndimage.binary_closing(np.pad(om, r+1), structure=k)[r+1:-r-1, r+1:-r-1]
    add = closed & ~om & sm
    # only bites out of white parts (boots, gloves): a gap between a coloured arm and the body that the
    # first cutout opened is a real gap (background), even where the source matte calls it solid
    rgb = c[..., :3].astype(int); L = lum(rgb); light = om & (L >= 150) & (rgb.max(-1) - rgb.min(-1) < 80)
    lab, n = ndimage.label(add, structure=np.ones((3, 3)))
    keep = np.zeros_like(add)
    for k, sl in enumerate(ndimage.find_objects(lab), 1):
        y0, y1 = max(0, sl[0].start-1), sl[0].stop+1; x0, x1 = max(0, sl[1].start-1), sl[1].stop+1
        s = lab[y0:y1, x0:x1] == k
        if s.sum() > 30: continue
        ring = ndimage.binary_dilation(s, structure=np.ones((3, 3))) & ~s & om[y0:y1, x0:x1]
        if ring.any() and light[y0:y1, x0:x1][ring].mean() >= 0.7: keep[y0:y1, x0:x1] |= s
    c[keep] = src[keep]
    return int(keep.sum())

# ---------- 2. listed pockets ----------
def cut_pocket(c, y, x, kind):
    rgb = c[..., :3].astype(int); a = c[..., 3] > 0; L = lum(rgb); ch = rgb.max(-1) - rgb.min(-1)
    if kind == 'white': core = a & (rgb.min(-1) >= 225) & (ch < 20); rim = a & (L >= 150) & (ch < 40); grow = 2
    else: core = a & (L >= 140) & (ch < 70); rim = a & (L >= 100) & (ch < 90) & ~core; grow = 1
    # white slivers between legs run diagonally, so their pixels only touch corner to corner
    lab, n = ndimage.label(core, structure=np.ones((3, 3)) if kind == 'white' else None)
    if n == 0: return 0
    ys, xs = np.nonzero(core); d = (ys - y) ** 2 + (xs - x) ** 2; j = int(np.argmin(d))
    if d[j] > 25: return 0
    s = lab == lab[ys[j], xs[j]]
    if s.sum() > 900: return 0
    for _ in range(grow): s |= ndimage.binary_dilation(s) & (rim | core) & (L >= 100)
    c[s] = 0
    return int(s.sum())

# ---------- 3. grey rim outside the ink ----------
def derim(c, iters=3, chmax=62, guard=None):
    rgb = c[..., :3].astype(int); L = lum(rgb); ch = rgb.max(-1) - rgb.min(-1)
    m = c[..., 3] > 0; ink = m & (L < 72)
    near_ink = ndimage.binary_dilation(ink, iterations=2); rimlike = (L >= 72) & (ch < chmax); n = 0
    # on the base sheets, bright pixels the source art calls solid are white gloves and boots (often drawn
    # without an outline), not leftover background: never peel those
    if guard is not None: rimlike &= ~(guard & (L >= 190))
    # thin parts (the Phage's tail fibres, blades, antennae) are all edge: only peel next to a solid body
    rimlike &= ndimage.binary_opening(m, structure=np.ones((5, 5)))
    for _ in range(iters):
        up, dn, lf, rt = _nb(m); edge = m & ~(up & dn & lf & rt)
        peel = edge & rimlike & near_ink & ~ink
        if not peel.any(): break
        m &= ~peel; n += int(peel.sum())
    c[~m] = 0
    return n

# ---------- 4. specks ----------
def outer_specks(c, maxsize=40, guard=None):
    rgb = c[..., :3].astype(int); a = c[..., 3] > 0; L = lum(rgb); ch = rgb.max(-1) - rgb.min(-1)
    ink = a & (L < 80); light = a & (L >= 120) & (ch < 75)
    lab, n = ndimage.label(light); rm = np.zeros_like(a)
    if n == 0: return 0
    thick = ndimage.binary_dilation(ndimage.binary_opening(a, structure=np.ones((5, 5))), iterations=2)
    sizes = ndimage.sum(light, lab, range(1, n + 1)); objs = ndimage.find_objects(lab)
    for k in np.nonzero(sizes <= maxsize)[0] + 1:
        sl = objs[k-1]; y0, y1 = max(0, sl[0].start-1), sl[0].stop+1; x0, x1 = max(0, sl[1].start-1), sl[1].stop+1
        s = lab[y0:y1, x0:x1] == k; ring = ndimage.binary_dilation(s) & ~s
        aa = a[y0:y1, x0:x1][ring]
        if (~aa).mean() < 0.2: continue
        op = ink[y0:y1, x0:x1][ring][aa]
        # hangs outside the outline: everything solid next to it is ink (a boot edge without an outline is not)
        if guard is not None and (guard[y0:y1, x0:x1] & s).mean() > 0.5: continue
        if not thick[y0:y1, x0:x1][s].any(): continue   # part of a thin fibre or blade, not a speck on a body
        if len(op) == 0 or op.mean() >= 0.85: rm[y0:y1, x0:x1] |= s
    c[rm] = 0
    return int(rm.sum())

def islands(c, keep_min=40):
    m = c[..., 3] > 0; lab, n = ndimage.label(m)
    if n <= 1: return 0
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    keep = np.isin(lab, 1 + np.nonzero(sizes >= keep_min)[0]) | (lab == 1 + int(np.argmax(sizes)))
    drop = m & ~keep; c[drop] = 0
    return int(drop.sum())

def clean_sheet(name, pockets):
    path = os.path.join(SPR, name); A = np.array(Image.open(path).convert('RGBA')); cw, chh = cell_size(name)
    rid = name[:-4]; base = rid in P.RANGERS or rid == 'phage'
    src = source_render(rid) if base else None
    st = dict(fill=0, pocket=0, rim=0, speck=0, island=0)
    mine = [p for p in pockets if p['name'] == name]
    for gy in range(0, A.shape[0], chh):
        for gx in range(0, A.shape[1], cw):
            c = A[gy:gy+chh, gx:gx+cw]
            if not (c[..., 3] > 0).any(): continue
            if base: st['fill'] += fill_bites(c, src[gy:gy+chh, gx:gx+cw])
            for p in mine:
                if p['gy'] == gy and p['gx'] == gx: st['pocket'] += cut_pocket(c, int(round(p['y'])), int(round(p['x'])), p['kind'])
            g = (src[gy:gy+chh, gx:gx+cw, 3] > 0) if base else None
            st['rim'] += derim(c, guard=g)
            for _ in range(2):
                k = outer_specks(c, guard=g)
                if not k: break
                st['speck'] += k; st['rim'] += derim(c, guard=g)
            if not name.endswith('-sword.png'): st['island'] += islands(c)   # the drill keeps its loose spin lines
    Image.fromarray(A).save(path, optimize=True)
    return st

def main():
    pockets = json.load(open(os.path.join(HERE, 'sprite_pockets.json')))
    # the Phage is left alone: his tail fibres are thin grey lines that the rim peeler cannot tell from a rim
    names = sys.argv[1:] or sorted(f for f in os.listdir(SPR) if f.endswith('.png') and '-portrait' not in f and not f.startswith('phage'))
    for n in names: print(n, clean_sheet(n, pockets))

if __name__ == '__main__':
    main()
