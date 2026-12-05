"""Select-screen / story / HUD portraits: a soft cutout of the approved Ranger art (art/<id>-approved.png, painted on a
flat slate background).

The old cutout kept or dropped each pixel outright, so the pixels where the ink outline blends into the slate stayed,
as a bluish-grey speckle around every Ranger. Here each pixel near the background gets a partial alpha from how far its
colour sits between the slate and the nearest solid colour of the Ranger, and that slate tint is taken back out of its
colour (un-mixing). Slate trapped between arm and body (flat, background-coloured, ringed by the Ranger) goes too.
Output: sprites/<id>-portrait.png at the art's own resolution, cropped to the Ranger.

usage: python3 tools/prep_portraits.py [id ...]"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage
RANGERS = ['atp','ribosome','rougher','golgi','cytoplasm','membrane','mito','nucleus','smoother','lysosome','dna','rna','mitosis','crispr']

def matte(rgb):
    rgb = rgb.astype(float); h, w, _ = rgb.shape
    ring = np.concatenate([rgb[:4].reshape(-1, 3), rgb[-4:].reshape(-1, 3), rgb[:, :4].reshape(-1, 3), rgb[:, -4:].reshape(-1, 3)])
    B = np.median(ring, 0); d = np.sqrt(((rgb - B) ** 2).sum(-1))
    border = np.zeros((h, w), bool); border[0] = border[-1] = True; border[:, 0] = border[:, -1] = True
    lab, _ = ndimage.label(d < 34); ids = np.unique(lab[border]); bg = np.isin(lab, ids[ids > 0])
    # slate trapped inside the silhouette: flat background colour, a real patch, not touching the frame
    lab, n = ndimage.label(~bg & (d < 14))
    for i in range(1, n + 1):
        s = lab == i
        if s.sum() >= 25: bg |= s
    solid = ~bg; inner = ndimage.binary_erosion(solid, iterations=2)
    if not inner.any(): inner = solid
    # the solid colour each edge pixel is a blend of: its nearest interior pixel
    _, (iy, ix) = ndimage.distance_transform_edt(~inner, return_indices=True); F = rgb[iy, ix]
    dF = np.sqrt(((F - B) ** 2).sum(-1)); dF = np.maximum(dF, 40)
    # project the pixel onto the slate→solid line: 0 = pure slate, 1 = pure Ranger
    t = ((rgb - B) * (F - B)).sum(-1) / (dF ** 2)
    band = ndimage.binary_dilation(bg, iterations=3) & ~ndimage.binary_erosion(bg, iterations=2)
    a = np.where(bg, 0.0, 1.0); a[band] = np.clip((t[band] - 0.08) / 0.84, 0, 1)
    a[bg & ~band] = 0
    a[a < 0.06] = 0
    # un-mix the slate out of partly transparent pixels
    out = rgb.copy(); soft = (a > 0) & (a < 1)
    out[soft] = np.clip(B + (rgb[soft] - B) / a[soft][:, None], 0, 255)
    # only the Ranger: drop loose specks
    lab, n = ndimage.label(a > 0)
    if n > 1:
        sizes = ndimage.sum(a > 0, lab, range(1, n + 1)); keep = lab == (1 + int(np.argmax(sizes))); a[~keep] = 0
    o = np.dstack([out, a * 255]).round().astype(np.uint8); o[a == 0, :3] = 0
    return o

def main(ids):
    for rid in ids:
        o = matte(np.array(Image.open(f'art/{rid}-approved.png').convert('RGB')))
        ys, xs = np.nonzero(o[..., 3]); o = o[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        Image.fromarray(o).save(f'sprites/{rid}-portrait.png', optimize=True); print(rid, o.shape[1], 'x', o.shape[0])

if __name__ == '__main__':
    main(sys.argv[1:] or RANGERS)
