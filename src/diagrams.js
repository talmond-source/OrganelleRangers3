/* Bio-scan diagrams: labeled illustrations drawn on a canvas for each story question.
   drawDiagram(canvas, name, options). The drawing space is 640 x 270 units (rendered at 2x for sharpness).
   Lettered markers (gold circles) point at the parts a question asks about; leader lines are thin and pale.
   Anatomy follows a high-school / intro-college textbook: double nuclear envelope with pore complexes, rough ER
   continuous with the outer nuclear membrane, smooth ER as ribosome-free tubules, Golgi with its cis face toward the ER,
   mitochondria with an inner membrane folded into cristae, everything inside the plasma membrane. */
const DGW = 640, DGH = 270;
const BASE_COL = {A:'#e8505b', T:'#f2b631', G:'#3fae7a', C:'#3d7bf0', U:'#a86cff', '?':'#2a3d55'};
const DGC = {
 ink:'#e8f6ff', soft:'#a9c7d8', lead:'#8fb4c8', mark:'#ffd36b', markInk:'#1d1404', bg0:'#0c1a2c', bg1:'#132a44',
 cyto:'#18455a', cytoEdge:'#ff89bd', nuc:'#3a2668', nucEdge:'#b48cff', rer:'#c46a2c', rerEdge:'#ffb071', ribo:'#ff5a6e',
 ser:'#1b8f86', serEdge:'#7ff1e2', golgi:'#e5b33c', golgiEdge:'#fff0b0', mito:'#e9823a', mitoIn:'#6a2a12', mitoEdge:'#ffc58a',
 lyso:'#8f2a48', lysoEdge:'#ff8fb0', lipidHead:'#f7a8c8', lipidTail:'#f3d77a', protein:'#4f8fe0', pump:'#9b6cff',
 rna:'#b99cff', dna:'#5f95ff', dna2:'#8fb6ff', aa:'#ffd36b'
};

/* ---------- drawing helpers ---------- */
function dgPath(g, fill, stroke, lw = 2, dash) {
 if (fill) { g.fillStyle = fill; g.fill(); }
 if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); }
}
function dgCirc(g, x, y, r, fill, stroke, lw) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); dgPath(g, fill, stroke, lw); }
function dgEll(g, x, y, rx, ry, rot, fill, stroke, lw, dash) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); dgPath(g, fill, stroke, lw, dash); }
function dgRect(g, x, y, w, h, r, fill, stroke, lw, dash) {
 g.beginPath(); r = Math.min(r, w / 2, h / 2); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
 dgPath(g, fill, stroke, lw, dash);
}
function dgLine(g, pts, stroke, lw = 2, dash) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); dgPath(g, null, stroke, lw, dash); }
function dgCurve(g, x1, y1, cx, cy, x2, y2, stroke, lw = 2, dash) { g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(cx, cy, x2, y2); dgPath(g, null, stroke, lw, dash); }
function dgHead(g, x, y, ang, color, size = 8) {
 g.beginPath(); g.moveTo(x, y); g.lineTo(x - size * Math.cos(ang - .45), y - size * Math.sin(ang - .45)); g.lineTo(x - size * Math.cos(ang + .45), y - size * Math.sin(ang + .45)); g.closePath(); g.fillStyle = color; g.fill();
}
function dgArrow(g, x1, y1, x2, y2, color = DGC.ink, lw = 2.5, dash) { dgLine(g, [[x1, y1], [x2 - (x2 - x1) * .02, y2 - (y2 - y1) * .02]], color, lw, dash); dgHead(g, x2, y2, Math.atan2(y2 - y1, x2 - x1), color, 6 + lw * 1.5); }
function dgCurveArrow(g, x1, y1, cx, cy, x2, y2, color = DGC.ink, lw = 2.5) { dgCurve(g, x1, y1, cx, cy, x2, y2, color, lw); dgHead(g, x2, y2, Math.atan2(y2 - cy, x2 - cx), color, 6 + lw * 1.5); }
function dgText(g, s, x, y, size = 12, color = DGC.ink, align = 'center', weight = 650) {
 g.font = weight + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif'; g.textAlign = align; g.textBaseline = 'middle';
 g.fillStyle = '#06101d'; g.fillText(s, x + 1, y + 1); g.fillStyle = color; g.fillText(s, x, y);
}
/* label with a leader line from a feature point (fx,fy) to the label anchor (lx,ly) */
function dgLabel(g, s, fx, fy, lx, ly, align, size = 12, color = DGC.ink) {
 align = align || (lx < fx ? 'right' : 'left');
 dgLine(g, [[fx, fy], [lx, ly]], DGC.lead, 1.2); dgCirc(g, fx, fy, 2.2, DGC.lead);
 const pad = align === 'right' ? -5 : align === 'left' ? 5 : 0;
 const lines = String(s).split('\n'); lines.forEach((t, i) => dgText(g, t, lx + pad, ly + (i - (lines.length - 1) / 2) * (size + 2), size, color, align));
}
function dgMark(g, letter, fx, fy, lx, ly) {
 if (lx !== undefined) { dgLine(g, [[fx, fy], [lx, ly]], DGC.mark, 1.6); dgCirc(g, fx, fy, 2.6, DGC.mark); } else { lx = fx; ly = fy; }
 dgCirc(g, lx, ly, 12, DGC.mark, '#2b1d04', 2); dgText(g, letter, lx, ly + .5, 14, DGC.markInk, 'center', 850);
}
function dgQ(g, x, y, r = 13) { dgCirc(g, x, y, r, '#102236', '#ffd36b', 2); dgText(g, '?', x, y + .5, r * 1.15, '#ffd36b', 'center', 850); }
function dgBg(g) {
 const gr = g.createLinearGradient(0, 0, 0, DGH); gr.addColorStop(0, DGC.bg1); gr.addColorStop(1, DGC.bg0); g.fillStyle = gr; g.fillRect(0, 0, DGW, DGH);
 g.fillStyle = '#1e3a57'; for (let x = 10; x < DGW; x += 20) for (let y = 10; y < DGH; y += 20) g.fillRect(x, y, 1, 1);
}
function dgCaption(g, s) { if (s) dgText(g, s, 12, DGH - 11, 11, DGC.soft, 'left', 600); }
function dgMarks(g, marks, anchors) {
 for (const [letter, key] of Object.entries(marks || {})) { const a = anchors[key]; if (a) dgMark(g, letter, a[0], a[1], a[2], a[3]); }
}
function dgSeeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const dgMid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
/* smooth closed / open curves through points */
function dgSmoothClosed(g, pts) {
 const n = pts.length; g.beginPath(); const s = dgMid(pts[n - 1], pts[0]); g.moveTo(s[0], s[1]);
 for (let i = 0; i < n; i++) { const p = pts[i], q = dgMid(pts[i], pts[(i + 1) % n]); g.quadraticCurveTo(p[0], p[1], q[0], q[1]); }
 g.closePath();
}
function dgSmoothOpen(g, pts) {
 g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
 for (let i = 1; i < pts.length - 1; i++) { const q = dgMid(pts[i], pts[i + 1]); g.quadraticCurveTo(pts[i][0], pts[i][1], q[0], q[1]); }
 const L = pts[pts.length - 1]; g.lineTo(L[0], L[1]);
}
function dgBlobPts(cx, cy, rx, ry, seed, wob = .07, n = 16, rot = 0) {
 const r = dgSeeded(seed), pts = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rot, k = 1 + (r() - .5) * 2 * wob; pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); } return pts;
}
/* a membrane-bound tube: drawn once wide in the membrane color and again narrower in the lumen color, so joins merge seamlessly */
function dgTubes(g, paths, w, edge, fill, ew = 1.4) {
 g.lineCap = 'round'; g.lineJoin = 'round';
 for (const p of paths) { dgSmoothOpen(g, p); dgPath(g, null, edge, w + ew * 2); }
 for (const p of paths) { dgSmoothOpen(g, p); dgPath(g, null, fill, w); }
 g.lineCap = 'butt'; g.lineJoin = 'miter';
}
/* plasma membrane outline: a thick pink sheet with a darker center line (the two leaflets of the bilayer) */
function dgPlasmaMembrane(g, pathFn, w = 5) { pathFn(); dgPath(g, null, DGC.cytoEdge, w); pathFn(); dgPath(g, null, '#a8446f', w * .28); }

/* ---------- reusable cell parts ---------- */
/* one nuclear pore complex, centered on the envelope at ellipse angle t: the two membranes fuse around a channel */
function dgPore(g, x, y, rx, ry, b, t, s = 1) {
 const px = x + Math.cos(t) * (rx + b / 2), py = y + Math.sin(t) * (ry + b / 2), ang = Math.atan2(Math.sin(t) / ry, Math.cos(t) / rx);
 const h = b / 2, w = 2 * h + 5 * s;
 g.save(); g.translate(px, py); g.rotate(ang);
 g.fillStyle = '#251a4c'; g.fillRect(-h - 1.2, -w / 2, b + 2.4, w); // the channel through both membranes
 for (const sg of [-1, 1]) { // the membrane wraps around each lip of the pore (outer and inner membranes are continuous here)
  g.beginPath(); g.arc(0, sg * w / 2, h, sg < 0 ? -Math.PI / 2 : Math.PI / 2, sg < 0 ? Math.PI / 2 : Math.PI * 1.5, sg > 0); dgPath(g, '#6a4aa8', '#d4bcff', 1.2);
 }
 const ring = '#f2c27a', yy = w / 2 - h * .4;
 for (const sx of [-1, 1]) for (const sy of [-1, 1]) dgCirc(g, sx * (h + .6), sy * yy, 1.35 * s + .3, ring); // cytoplasmic + nuclear rings
 g.fillStyle = 'rgba(242,194,122,.35)'; g.fillRect(-h, -1.1 * s, b, 2.2 * s); // central transport channel proteins
 g.strokeStyle = ring; g.lineWidth = .8; g.beginPath(); // cytoplasmic filaments (outside) and nuclear basket (inside)
 for (const sy of [-1, 0, 1]) { g.moveTo(h + 1.5, sy * yy * .9); g.lineTo(h + 4 * s + 1.5, sy * yy * 1.2); }
 g.moveTo(-h - 1, -yy); g.lineTo(-h - 4.5 * s, 0); g.lineTo(-h - 1, yy); g.stroke(); dgCirc(g, -h - 4.6 * s, 0, .9 * s + .2, ring);
 g.restore();
}
/* nucleus: double envelope (outer membrane, perinuclear space, inner membrane), pore complexes, chromatin, nucleolus */
function dgNucleus(g, x, y, rx, ry, o = {}) {
 const b = o.band ?? Math.max(3.2, Math.min(rx, ry) * .07), mem = '#d4bcff';
 if (o.ribo) for (let t = 0; t < 6.283; t += 4.2 / (rx + ry)) dgCirc(g, x + Math.cos(t) * (rx + b + 2.4), y + Math.sin(t) * (ry + b + 2.4), 1.45, DGC.ribo);
 dgEll(g, x, y, rx + b, ry + b, 0, '#6a4aa8', mem, 1.3); // outer membrane; the fill is the space between the two membranes
 const gr = g.createRadialGradient(x - rx * .25, y - ry * .3, 2, x, y, Math.max(rx, ry)); gr.addColorStop(0, '#47317f'); gr.addColorStop(1, '#30205c');
 dgEll(g, x, y, rx, ry, 0, gr, mem, 1.3); // inner membrane + nucleoplasm
 const hi = o.hiChromatin, cE = hi ? '#7cf7df' : '#b597f0', cH = hi ? '#55dcc4' : '#7d5bc8', r = dgSeeded(o.seed || 7);
 g.save(); g.beginPath(); g.ellipse(x, y, rx - .8, ry - .8, 0, 0, 6.283); g.clip();
 if (o.chromatin !== false) {
  const k0 = Math.max(rx, ry) / 100;
  for (let k = 0; k < 16; k++) { // heterochromatin: dense clumps lining the inner membrane
   const t = r() * 6.283, d = .88 + r() * .07, cx2 = x + Math.cos(t) * rx * d, cy2 = y + Math.sin(t) * ry * d;
   for (let j = 0; j < 8; j++) dgCirc(g, cx2 + (r() - .5) * rx * .09, cy2 + (r() - .5) * ry * .09, (1.2 + r() * 1.8) * Math.max(.6, k0), cH);
  }
  const nT = Math.round(8 + rx * ry / 700);
  for (let k = 0; k < nT; k++) { // euchromatin: fine "beads on a string" threads (DNA wound around histones)
   let px = x + (r() - .5) * rx * 1.55, py = y + (r() - .5) * ry * 1.45, ang = r() * 6.28; const pts = [[px, py]], step = Math.max(2.6, rx / 24);
   for (let j = 0; j < 11; j++) { ang += (r() - .5) * 1.7; px += Math.cos(ang) * step; py += Math.sin(ang) * step; pts.push([px, py]); }
   g.lineCap = 'round'; dgSmoothOpen(g, pts); dgPath(g, null, cE, hi ? 1.9 : 1); g.lineCap = 'butt';
   for (let j = 1; j < pts.length; j++) dgCirc(g, pts[j][0], pts[j][1], hi ? 1.8 : Math.max(1, k0 * 1.2), cE);
  }
 }
 g.restore();
 if (o.nucleolus !== false) { // nucleolus: a dense granular region with NO membrane around it
  const nx = x + rx * (o.nlx ?? .3), ny = y - ry * (o.nly ?? .12), nr = Math.min(rx, ry) * (o.nlr ?? .3);
  const ng = g.createRadialGradient(nx - nr * .3, ny - nr * .3, 1, nx, ny, nr * 1.15); ng.addColorStop(0, '#2d1956'); ng.addColorStop(1, '#170b2e');
  dgSmoothClosed(g, dgBlobPts(nx, ny, nr * 1.1, nr, 11, .1, 12)); g.fillStyle = ng; g.fill();
  const rr = dgSeeded(5); for (let i = 0; i < nr * 2.2; i++) { const a = rr() * 6.283, d = Math.sqrt(rr()) * nr * .92; dgCirc(g, nx + Math.cos(a) * d, ny + Math.sin(a) * d, .7 + rr() * .7, '#6a4ba6'); }
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + .5; dgCirc(g, nx + Math.cos(a) * nr * .42, ny + Math.sin(a) * nr * .42, nr * .17, '#3e2878'); } // fibrillar centers
 }
 if (o.pores !== false) { const n = o.nPores || Math.max(8, Math.round((rx + ry) / 9)), ts = o.poreTs || Array.from({ length: n }, (_, i) => i / n * 6.283 + (o.poreOff ?? .26)); for (const t of ts) dgPore(g, x, y, rx, ry, b, t, o.poreScale || Math.max(.7, Math.min(1.5, (rx + ry) / 160))); }
 return { b, at: (t, d = b / 2) => [x + Math.cos(t) * (rx + d), y + Math.sin(t) * (ry + d)] };
}
function dgRibo(g, x, y, s = 1) { dgCirc(g, x, y, 1.9 * s, DGC.ribo); dgCirc(g, x - .5 * s, y - .5 * s, .7 * s, '#ff9aa8'); }
/* rough ER sheets wrapped around a nucleus (ellipse center cx,cy, radii rx,ry), joined to the outer nuclear membrane.
   Ribosomes stud the cytosolic face: both outer surfaces of every sheet (the lumen is inside the sheet). */
function dgRER(g, cx, cy, rx, ry, o = {}) {
 const { band = 4, d0 = 11, n = 3, sp = 11, a0 = -1.2, a1 = 1.2, th = 5 } = o, P = (d, t) => [cx + Math.cos(t) * (rx + d), cy + Math.sin(t) * (ry + d)];
 const sheets = Array.from({ length: n }, (_, i) => ({ d: d0 + i * sp, ta: a0 + (i % 2 ? .1 : 0) + i * .04, tb: a1 - (i % 2 ? 0 : .08) - i * .03 }));
 const bridges = [[band, d0, a0 + (a1 - a0) * .38], [band, d0, a0 + (a1 - a0) * .82]]; for (let i = 0; i < n - 1; i++) bridges.push([d0 + i * sp, d0 + (i + 1) * sp, i % 2 ? sheets[i].ta + .18 : sheets[i].tb - .2]);
 const arcs = (w, col) => { g.lineCap = 'round';
  for (const s of sheets) { g.beginPath(); g.ellipse(cx, cy, rx + s.d, ry + s.d, 0, s.ta, s.tb); dgPath(g, null, col, w); }
  for (const [da, db, t] of bridges) dgLine(g, [P(da, t), P(db, t)], col, w);
  g.lineCap = 'butt'; };
 arcs(th + 2.6, DGC.rerEdge); arcs(th, DGC.rer);
 for (const s of sheets) for (const sd of [-1, 1]) { const d = s.d + sd * (th / 2 + 2.3); if (d < band + 2) continue;
  for (let t = s.ta + .02; t < s.tb; t += 4.4 / (rx + d)) { if (bridges.some(([da, db, bt]) => Math.abs(bt - t) < 3.5 / (rx + d) && d > Math.min(da, db) - 4 && d < Math.max(da, db) + 4)) continue; const [px, py] = P(d, t); dgRibo(g, px, py, .85); } }
 const tip = sheets[n - 1]; return { end: P(tip.d, tip.tb), start: P(tip.d, tip.ta), outer: P(tip.d, (a0 + a1) / 2), sheet: (i, t) => P(sheets[i].d, t ?? (sheets[i].ta + sheets[i].tb) / 2) };
}
/* legacy icon form (megaform art): circular sheets around (cx,cy) */
function dgRoughER(g, cx, cy, rIn, a0, a1, n = 3) { dgRER(g, cx, cy, rIn - 9, rIn - 9, { band: 0, d0: 9, n, sp: 13, a0, a1, th: 6 }); }
/* smooth ER: a branching network of ribosome-free tubules (top-left x,y, size w,h) */
function dgSmoothER(g, x, y, w, h, seed = 4) {
 const N = [[0, .5], [.14, .18], [.16, .8], [.32, .46], [.42, .08], [.48, .9], [.58, .5], [.7, .2], [.76, .78], [.88, .44], [1, .12], [1, .8]];
 const E = [[0, 1], [0, 2], [1, 3], [2, 3], [1, 4], [3, 6], [2, 5], [5, 8], [4, 7], [6, 7], [6, 8], [7, 9], [8, 9], [9, 10], [9, 11], [4, 10], [8, 11]];
 const r = dgSeeded(seed), P = N.map(([a, b]) => [x + a * w, y + b * h]);
 const paths = E.map(([i, j]) => { const a = P[i], b = P[j], m = dgMid(a, b), dx = b[0] - a[0], dy = b[1] - a[1], k = (r() - .5) * .35; return [a, [m[0] - dy * k, m[1] + dx * k], b]; });
 const tw = Math.max(3, Math.min(w, h) * .1); dgTubes(g, paths, tw, DGC.serEdge, DGC.ser, 1.3);
 return { node: (i) => P[i] };
}
/* Golgi apparatus: a stack of curved, flattened cisternae with swollen rims; cis face (convex) points toward local -y.
   (x, y) is the top-left of a w x h box, as before; o.rot turns the stack around its center. Vesicles bud from both faces. */
function dgGolgi(g, x, y, w, h, o = {}) {
 const cx = x + w / 2, cy = y + h / 2, n = o.n || 5; g.save(); g.translate(cx, cy); g.rotate(o.rot || 0);
 const th = Math.max(3.2, h / n * .48), bow = h * .16, paths = [];
 for (let i = 0; i < n; i++) { const yy = -h / 2 + (i + .5) * h / n, L = w * (.64 + .36 * Math.sin((i + .5) / n * Math.PI)); paths.push([[-L / 2, yy + bow], [0, yy - bow], [L / 2, yy + bow]]); }
 g.lineCap = 'round';
 for (const p of paths) { dgSmoothOpen(g, p); dgPath(g, null, DGC.golgiEdge, th + 2.6); }
 for (const p of paths) { dgSmoothOpen(g, p); dgPath(g, null, DGC.golgi, th); }
 g.lineCap = 'butt';
 for (const p of paths) for (const e of [p[0], p[2]]) dgCirc(g, e[0], e[1], th * .78, DGC.golgi, DGC.golgiEdge, 1.2); // dilated rims
 const vr = Math.max(2.6, th * .72);
 if (o.vesicles !== false) {
  for (const [vx, vy] of [[-w * .22, -h / 2 - vr * 1.6], [w * .12, -h / 2 - vr * 2.4], [w * .36, -h / 2 + vr * .2]]) dgCirc(g, vx, vy, vr, DGC.golgi, DGC.golgiEdge, 1.2); // arriving at the cis face
  for (const [vx, vy] of [[-w * .3, h / 2 + vr * 1.9], [w * .05, h / 2 + vr * 2.9], [w * .34, h / 2 + vr * 1.4], [w * .5 + vr, h * .2]]) dgCirc(g, vx, vy, vr, DGC.golgi, DGC.golgiEdge, 1.2); // budding from the trans face
 }
 g.restore();
}
/* mitochondrion: outer membrane, intermembrane space, inner membrane folded into cristae, matrix with mtDNA and ribosomes */
function dgMito(g, x, y, w, h, rot = 0, o = {}) {
 const worn = o.worn, OM = worn ? '#c8b3a3' : '#ffc58a', IMS = worn ? '#9c8778' : '#f19a4c', IM = worn ? '#d8c6b8' : '#ffe2bd', MX = worn ? '#4b3c34' : '#6a2a12';
 g.save(); g.translate(x, y); g.rotate(rot);
 const t = Math.max(2.2, h * .085), lw = Math.max(.9, h * .022), iw = w - 2 * t, ih = h - 2 * t;
 dgRect(g, -w / 2, -h / 2, w, h, h / 2, IMS, OM, Math.max(1.2, lw * 1.3));           // outer membrane around the intermembrane space
 dgRect(g, -iw / 2, -ih / 2, iw, ih, ih / 2, MX, IM, lw);                             // inner boundary membrane around the matrix
 g.save(); dgRect(g, -iw / 2, -ih / 2, iw, ih, ih / 2); g.clip();
 const r = dgSeeded(Math.round(w * 7 + h));
 for (let i = 0; i < w * h / 180; i++) dgCirc(g, (r() - .5) * iw * .9, (r() - .5) * ih * .8, Math.max(.5, h * .012), worn ? '#7a665a' : '#a4502a'); // matrix granules
 if (h > 22) { for (let i = 0; i < Math.max(1, Math.round(w / 160)); i++) { const mx = (r() - .5) * iw * .6, my = (r() - .5) * ih * .25; dgEll(g, mx, my, h * .07, h * .05, r(), null, worn ? '#b9a596' : '#ffd08f', Math.max(.8, h * .012)); } // circular mtDNA
  for (let i = 0; i < w / 14; i++) dgCirc(g, (r() - .5) * iw * .85, (r() - .5) * ih * .7, Math.max(.7, h * .016), '#ff7f8c'); } // mitochondrial ribosomes
 // cristae: folds of the inner membrane; each fold encloses intermembrane space, ATP synthase knobs face the matrix
 const n = Math.max(3, Math.round(w / Math.max(9, h * .42))), fw = Math.max(1.6, h * .065), depth = ih * .62;
 const xs = Array.from({ length: n }, (_, i) => -iw / 2 + ih * .42 + i * (iw - ih * .84) / Math.max(1, n - 1));
 xs.forEach((xx, i) => { const top = i % 2 === 0, y0 = top ? -ih / 2 - 1 : ih / 2 + 1, y1 = top ? -ih / 2 + depth : ih / 2 - depth, j = (r() - .5) * fw * .8;
  g.beginPath(); g.moveTo(xx - fw / 2, y0); g.lineTo(xx - fw / 2 + j, y1 + (top ? -fw / 2 : fw / 2)); g.arc(xx + j, y1 + (top ? -fw / 2 : fw / 2), fw / 2, top ? Math.PI : 0, top ? 0 : Math.PI, !top); g.lineTo(xx + fw / 2, y0); dgPath(g, IMS, IM, lw);
  if (h > 30) for (let k = y0 + (top ? 5 : -5); top ? k < y1 : k > y1; k += top ? 5 : -5) for (const sx of [-1, 1]) dgCirc(g, xx + j * (k - y0) / (y1 - y0) + sx * (fw / 2 + 1.3), k, Math.max(.6, h * .011), IM); });
 g.restore();
 g.fillStyle = IMS; xs.forEach((xx, i) => { const yb = i % 2 === 0 ? -ih / 2 : ih / 2; g.fillRect(xx - fw / 2 + lw * .6, yb - lw * 1.2, fw - lw * 1.2, lw * 2.4); }); // each fold opens into the intermembrane space
 g.restore();
 return { t, iw, ih, xs };
}
/* lysosome: single membrane, acidic lumen full of digestive enzymes */
function dgLyso(g, x, y, r, o = {}) {
 const gr = g.createRadialGradient(x - r * .3, y - r * .35, 1, x, y, r); gr.addColorStop(0, '#a63a5c'); gr.addColorStop(1, '#6e1c38');
 dgCirc(g, x, y, r, gr, DGC.lysoEdge, Math.max(1.3, r * .08));
 const rr = dgSeeded(Math.round(r * 13)); const n = Math.max(3, r / 2.6);
 for (let i = 0; i < n; i++) { const a = rr() * 6.28, d = Math.sqrt(rr()) * r * .66, ex = x + Math.cos(a) * d, ey = y + Math.sin(a) * d, s = Math.max(1.2, r * .1);
  g.beginPath(); g.arc(ex, ey, s, .5 + a, 5.6 + a); g.lineTo(ex, ey); g.closePath(); dgPath(g, '#ffc2d4'); } // enzymes (hydrolases)
}
function dgVesicle(g, x, y, r, fill = DGC.golgi, edge = DGC.golgiEdge) { dgCirc(g, x, y, r, fill, edge, 1.4); }
/* centrosome: two centrioles at right angles in a cloud of pericentriolar material */
function dgCentrosome(g, x, y, s = 1) {
 dgCirc(g, x, y, 9 * s, 'rgba(255,236,170,.16)');
 const cyl = (cx, cy, rot) => { g.save(); g.translate(cx, cy); g.rotate(rot); dgRect(g, -6 * s, -2.6 * s, 12 * s, 5.2 * s, 1.5 * s, '#e9d98a', '#fff6cc', .8); for (let i = -1; i <= 1; i++) dgLine(g, [[-5 * s, i * 1.5 * s], [5 * s, i * 1.5 * s]], '#a08f3c', .7); g.restore(); };
 cyl(x - 2 * s, y + 1 * s, 0); cyl(x + 3 * s, y - 2 * s, Math.PI / 2);
}
/* ribosome (two subunits): large on top, small below; o.alpha < 1 for a cut-away showing tRNAs inside */
function dgRibosome(g, x, y, rx, ry, o = {}) {
 g.save(); g.globalAlpha = o.alpha ?? 1;
 dgSmoothClosed(g, dgBlobPts(x, y - ry * .3, rx, ry * .8, 21, .05, 14)); dgPath(g, '#b8384d', '#ff8a9a', 2);
 dgSmoothClosed(g, dgBlobPts(x, y + ry * .78, rx * .84, ry * .3, 9, .06, 12)); dgPath(g, '#d9566a', '#ff9aaa', 2);
 g.restore();
}
/* tRNA cloverleaf: anticodon boxes centered at x with their top at y; amino acid (if any) at the 3' end, about 88s above */
function dgTRNA(g, x, y, anti, aa, s = 1, o = {}) {
 const stride = o.stride || 13 * s, bw = o.bw || 12 * s;
 const col = o.color || DGC.rna, rung = '#efe4ff';
 g.save(); g.translate(x, y); g.scale(s, s);
 const stem = (x1, y1, x2, y2, nR) => { const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L * 4, ny = dx / L * 4;
  for (let i = 1; i < nR; i++) { const k = i / nR; dgLine(g, [[x1 + dx * k - nx, y1 + dy * k - ny], [x1 + dx * k + nx, y1 + dy * k + ny]], rung, 1.4); }
  dgLine(g, [[x1 - nx, y1 - ny], [x2 - nx, y2 - ny]], col, 2.6); dgLine(g, [[x1 + nx, y1 + ny], [x2 + nx, y2 + ny]], col, 2.6); };
 const loop = (cx, cy, r, nB) => { g.beginPath(); g.arc(cx, cy, r, 0, 6.283); dgPath(g, null, col, 2.2); for (let i = 0; i < nB; i++) { const a = i / nB * 6.283; dgCirc(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.7, col); } };
 loop(0, -10, 9, 7);                          // anticodon loop
 stem(0, -19, 0, -38, 5);                     // anticodon stem
 stem(-6, -42, -22, -42, 4); loop(-30, -42, 8, 8); // D arm
 stem(6, -42, 22, -42, 4); loop(30, -42, 8, 7);    // TΨC arm
 dgCirc(g, 0, -42, 6, '#2a1d52', col, 2);     // junction
 stem(0, -47, 0, -70, 6);                     // acceptor stem
 for (let i = 0; i < 3; i++) dgCirc(g, 4, -73 - i * 4, 1.8, col); dgLine(g, [[4, -70], [4, -80]], col, 2); // single-stranded 3' end (CCA)
 g.restore();
 String(anti || '').split('').forEach((b, i) => { const bx = x + (i - 1) * stride; dgRect(g, bx - bw / 2, y - 2, bw, 14 * s, 2, BASE_COL[b] || BASE_COL['?'], '#0b1424', 1); dgText(g, b, bx, y + 5 * s, 10 * s, b === '?' ? '#ffd36b' : '#fff', 'center', 800); });
 if (aa !== false) { const ax = x + 4 * s, ay = y - 88 * s; dgCirc(g, ax, ay, 12 * s, DGC.aa, '#7a5a10', 2); if (aa) dgText(g, aa, ax, ay, 9.5 * s, '#2b1d04', 'center', 800); }
 return { aa: [x + 4 * s, y - 88 * s] };
}
function dgBases(g, seq, x, y, w = 22, h = 22, gap = 3, label = true) {
 seq.split('').forEach((b, i) => { const bx = x + i * (w + gap); dgRect(g, bx, y, w, h, 3, BASE_COL[b] || BASE_COL['?'], '#0b1424', 1.2); if (label) dgText(g, b, bx + w / 2, y + h / 2 + .5, Math.min(14, h * .62), b === '?' ? '#ffd36b' : '#fff', 'center', 850); });
}
/* phospholipid: hydrophilic phosphate head, two hydrophobic fatty-acid tails (one kinked by a double bond) */
function dgPhospholipid(g, x, y, up = true, s = 1) {
 const d = up ? 1 : -1;
 dgLine(g, [[x - 2.4 * s, y], [x - 3 * s, y + d * 8 * s], [x - 2.2 * s, y + d * 17 * s]], DGC.lipidTail, 1.7 * s);
 dgLine(g, [[x + 2.4 * s, y], [x + 2.8 * s, y + d * 7 * s], [x + 5 * s, y + d * 11 * s], [x + 4.4 * s, y + d * 17 * s]], DGC.lipidTail, 1.7 * s);
 dgCirc(g, x, y, 5 * s, DGC.lipidHead, '#9c4f73', 1);
}
function dgBilayer(g, x0, x1, yTop, gapAt, o = {}) {
 const r = dgSeeded(17), gap = o.gap || 46;
 for (let x = x0; x <= x1; x += 12) { if (gapAt && gapAt.some(([a, b]) => x > a - 6 && x < b + 6)) continue; dgPhospholipid(g, x, yTop, true); dgPhospholipid(g, x, yTop + gap, false);
  if (o.chol && Math.round((x - x0) / 12) % 5 === 2) { const cx = x + 6, cy = yTop + 14; dgRect(g, cx - 2, cy - 1, 4, 13, 2, '#9fd37a', '#d9ffc0', .8); dgCirc(g, cx, cy - 2, 1.8, '#d9ffc0'); } } // cholesterol
}
function dgGlucose(g, x, y, r = 7, fill = '#ffe27a') {
 // pyranose ring: five carbons and one ring oxygen (red)
 const P = []; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 - Math.PI / 6; P.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
 g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); dgPath(g, fill, '#7a5b10', 1.2);
 dgCirc(g, P[5][0], P[5][1], Math.max(1.4, r * .26), '#ff5b5b');
}
/* small molecules in ball (CPK) colors: O red, C dark grey, H white */
function dgO2(g, x, y, s = 1) { dgCirc(g, x - 4 * s, y, 5 * s, '#ff4b4b', '#ffb0b0', 1); dgCirc(g, x + 4 * s, y, 5 * s, '#ff4b4b', '#ffb0b0', 1); }
function dgCO2(g, x, y, s = 1) { dgCirc(g, x - 8 * s, y, 4.6 * s, '#ff4b4b', '#ffb0b0', 1); dgCirc(g, x + 8 * s, y, 4.6 * s, '#ff4b4b', '#ffb0b0', 1); dgCirc(g, x, y, 5 * s, '#4a4f5a', '#c3c9d4', 1); }
function dgH2O(g, x, y, s = 1) { dgCirc(g, x - 4.6 * s, y + 3.4 * s, 3 * s, '#f4f7ff', '#9aa', .8); dgCirc(g, x + 4.6 * s, y + 3.4 * s, 3 * s, '#f4f7ff', '#9aa', .8); dgCirc(g, x, y, 4.6 * s, '#ff4b4b', '#ffb0b0', 1); }
function dgPhage(g, x, y, s = 1, angle = 0) {
 g.save(); g.translate(x, y); g.rotate(angle); g.scale(s, s);
 g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.lineTo(Math.cos(a) * 16, -40 + Math.sin(a) * 19); } g.closePath(); dgPath(g, '#a9e3d2', '#e8fff8', 1.6);
 dgRect(g, -5, -22, 10, 30, 2, '#8fa6b0', '#dbe8ee', 1.2); for (let i = 0; i < 6; i++) dgLine(g, [[-5, -18 + i * 5], [5, -18 + i * 5]], '#5d7480', 1);
 dgRect(g, -10, 8, 20, 4, 1, '#dbe8ee'); for (const sx of [-1, 1]) for (const k of [0, 1]) dgLine(g, [[sx * (4 + k * 4), 12], [sx * (14 + k * 8), 24], [sx * (12 + k * 10), 36]], '#dbe8ee', 1.4);
 g.restore();
}
/* a replicated chromosome: two sister chromatids joined at the centromere (or one chromatid if single) */
function dgChromosome(g, x, y, s = 1, color = '#ff8fd0', rot = 0, single = false, len = 1) {
 g.save(); g.translate(x, y); g.rotate(rot); g.lineCap = 'round'; const L = 10 * s * len, k = 2.4 * s;
 if (single) dgLine(g, [[0, -L], [k * .5, 0], [0, L]], color, 3.6 * s);
 else { for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * (k + 2 * s), -L); g.quadraticCurveTo(sx * k * .25, 0, sx * (k + 2 * s), L); dgPath(g, null, color, 3.6 * s); } dgCirc(g, 0, 0, 1.9 * s, '#fff2fb'); }
 g.lineCap = 'butt'; g.restore();
}
/* one cell at a stage of mitosis. 4 chromosomes = 2 homologous pairs (one long, one short; pink and blue copies) */
function dgMitosisCell(g, cx, cy, stage, r = 52) {
 const pink = '#ff8fd0', blue = '#8fd0ff', S = r / 52, chrom = [[pink, 1], [blue, 1], [pink, .62], [blue, .62]];
 const aster = (x, y, dir) => { dgCentrosome(g, x, y, .55 * S); for (let i = -3; i <= 3; i++) { const a = (dir > 0 ? 0 : Math.PI) + Math.PI + i * .32; dgLine(g, [[x, y], [x + Math.cos(a) * 9 * S, y + Math.sin(a) * 9 * S]], '#cfe3ff66', .8); } };
 const fill = '#1c4a5c', edge = DGC.cytoEdge;
 if (stage === 'telophase') { // cleavage furrow pinches the cell; a nuclear envelope re-forms around each set of 4 single chromosomes
  for (const sd of [-1, 1]) dgEll(g, cx + sd * 27 * S, cy, 40 * S, 44 * S, 0, null, edge, 3);
  for (const sd of [-1, 1]) dgEll(g, cx + sd * 27 * S, cy, 40 * S - 1.5, 44 * S - 1.5, 0, fill);
  for (const sd of [-1, 1]) { const nx = cx + sd * 34 * S; dgEll(g, nx, cy, 17 * S, 18 * S, 0, '#3a2668', '#c4a6ff', 1.3, [3, 2]);
   chrom.forEach(([c, len], i) => { const ox = (i % 2 ? 5 : -5) * S, oy = (i < 2 ? -4 : 6) * S; g.save(); g.translate(nx + ox, cy + oy); g.lineCap = 'round'; g.beginPath(); g.moveTo(-1, -9 * S * len); g.bezierCurveTo(4 * S, -3 * S * len, -4 * S, 3 * S * len, 1, 9 * S * len); dgPath(g, null, c, 2.2 * S); g.restore(); }); // decondensing (single chromatid) chromosomes
   dgCentrosome(g, nx + sd * 22 * S, cy - 20 * S, .5 * S); }
  dgLine(g, [[cx - 6 * S, cy], [cx + 6 * S, cy]], '#cfe3ff55', 1); // midbody remnant of the spindle
  return;
 }
 const stretch = stage === 'anaphase' ? 1.2 : 1;
 dgEll(g, cx, cy, r * stretch, r, 0, fill, edge, 3);
 const L = cx - r * stretch + 11 * S, R = cx + r * stretch - 11 * S;
 if (stage === 'prophase') { // chromosomes condense; envelope breaks up; centrosomes move apart and the spindle starts to form
  dgEll(g, cx, cy + 4 * S, r * .6, r * .54, 0, 'rgba(58,38,104,.55)', '#c4a6ff', 1.3, [5, 4]);
  [[-12, -6, .5], [13, -10, -.6], [-8, 18, -.3], [16, 14, .9]].forEach(([dx, dy, rot], i) => dgChromosome(g, cx + dx * S, cy + 4 * S + dy * S, .9 * S, chrom[i][0], rot, false, chrom[i][1]));
  const ay = cy - r * .72; dgLine(g, [[cx - 14 * S, ay], [cx + 14 * S, ay]], '#cfe3ff66', 1); aster(cx - 15 * S, ay, -1); aster(cx + 15 * S, ay, 1);
 } else if (stage === 'metaphase') { // chromosomes line up on the metaphase plate; kinetochore fibers from both poles
  aster(L, cy, -1); aster(R, cy, 1);
  for (const dy of [-r * .55, r * .55]) dgCurve(g, L, cy, cx, cy + dy, R, cy, '#cfe3ff40', 1); // polar fibers
  [-27, -9, 9, 25].forEach((dy, i) => { const y = cy + dy * S; dgLine(g, [[L, cy], [cx - 4 * S, y]], '#cfe3ff88', 1); dgLine(g, [[R, cy], [cx + 4 * S, y]], '#cfe3ff88', 1); dgChromosome(g, cx, y, .85 * S, chrom[i][0], Math.PI / 2, false, chrom[i][1]); });
 } else if (stage === 'anaphase') { // sister chromatids separate: 4 single chromosomes move to each pole, centromere first
  aster(L, cy, -1); aster(R, cy, 1); dgLine(g, [[cx - 26 * S, cy], [cx + 26 * S, cy]], '#cfe3ff55', 1);
  [-22, -7, 8, 22].forEach((dy, i) => { const [c, len] = chrom[i]; for (const sd of [-1, 1]) { const x = cx + sd * r * .55, y = cy + dy * .75 * S; dgLine(g, [[sd < 0 ? L : R, cy], [x, y]], '#cfe3ff88', 1);
   g.save(); g.translate(x, y); g.lineCap = 'round'; const a = 10 * S * len; dgLine(g, [[sd * a * .9, -a * .5], [0, 0], [sd * a * .9, a * .5]], c, 3 * S); g.restore(); } });
 }
}

/* ---------- the diagrams ---------- */
const DIAGRAMS = {
 /* overview animal cell; o.marks = {A:'nucleus', ...}; o.highlight = 'cytoplasm'. Every organelle sits well inside the membrane. */
 cell(g, o) {
  const cx = 322, cy = 136, rx = 242, ry = 117, shape = dgBlobPts(cx, cy, rx, ry, 31, .025, 22, .1);
  const path = () => dgSmoothClosed(g, shape);
  path(); g.fillStyle = o.highlight === 'cytoplasm' ? '#23707a' : DGC.cyto; g.fill();
  if (o.highlight === 'cytoplasm') { g.save(); path(); g.clip(); g.fillStyle = 'rgba(124,247,223,.08)'; for (let x = 60; x < 600; x += 9) g.fillRect(x, 0, 2, DGH); g.restore(); }
  // cytoskeleton: microtubules radiating from the centrosome (faint)
  const cen = [366, 132]; g.save(); path(); g.clip(); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; dgLine(g, [cen, [cen[0] + Math.cos(a) * 300, cen[1] + Math.sin(a) * 160]], 'rgba(160,220,235,.09)', 1); } g.restore();
  // free ribosomes scattered through the cytosol (kept out of the organelles)
  const keep = [[250, 128, 100, 96], [418, 72, 46, 36], [400, 194, 70, 34], [150, 170, 34, 22], [492, 150, 38, 22], [330, 230, 34, 16]];
  const rr = dgSeeded(3); for (let i = 0; i < 70; i++) { const a = rr() * 6.28, d = Math.sqrt(rr()) * .86, x = cx + Math.cos(a) * d * rx, y = cy + Math.sin(a) * d * ry; if (keep.some(([kx, ky, kw, kh]) => ((x - kx) / kw) ** 2 + ((y - ky) / kh) ** 2 < 1)) continue; dgRibo(g, x, y, .8); }
  // nucleus + rough ER continuous with its outer membrane, smooth ER continuous with the rough ER
  const NX = 250, NY = 128, NRX = 56, NRY = 48;
  const rer = dgRER(g, NX, NY, NRX, NRY, { band: 4, d0: 11, n: 3, sp: 10, a0: -1.32, a1: 1.25, th: 4.6 });
  const nuc = dgNucleus(g, NX, NY, NRX, NRY, { ribo: true, band: 4 });
  dgTubes(g, [[rer.end, [rer.end[0] + 30, rer.end[1] - 6], [350, 196]]], 3.4, DGC.serEdge, DGC.ser, 1.3); // rough → smooth ER junction
  dgSmoothER(g, 344, 174, 112, 40);
  // vesicles carrying cargo from the ER to the Golgi's cis face
  dgVesicle(g, 352, 84, 3.6, DGC.rer, DGC.rerEdge); dgVesicle(g, 368, 102, 3.2, DGC.rer, DGC.rerEdge);
  dgGolgi(g, 387, 52, 64, 40, { rot: -1.95, n: 5 }); // cis face (convex) toward the ER and nucleus
  dgVesicle(g, 470, 66, 4); dgVesicle(g, 486, 96, 3.6); // secretory vesicles heading to the membrane
  dgCentrosome(g, cen[0], cen[1], .9);
  dgMito(g, 150, 170, 54, 22, -.42); dgMito(g, 492, 150, 60, 24, .38); dgMito(g, 330, 232, 50, 20, .06);
  dgLyso(g, 150, 98, 12); dgLyso(g, 507, 108, 9);
  dgPlasmaMembrane(g, path, 5);
  dgMarks(g, o.marks, {
   nucleus: [236, 140, 48, 96], roughER: [...rer.sheet(2, -.62), 300, 14], smoothER: [430, 196, 592, 220], golgi: [420, 70, 592, 80],
   mito: [150, 170, 48, 214], lysosome: [150, 98, 48, 40], cytoplasm: [200, 214, 48, 236], membrane: [cx + rx * .99, cy + 8, 600, 150]
  });
  dgCaption(g, 'Animal cell (simplified, not to scale)');
 },
 atp(g, o) {
  if (o.mode === 'molecule') { // structural formula: adenine (purine) – N9–C1′ – ribose – C5′–O– Pα – O – Pβ – O – Pγ
   const Y = 132, bond = (a, b, col = '#cfe3ff', w = 1.8) => dgLine(g, [a, b], col, w), dbl = (a, b, c) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L * 3, ny = dx / L * 3, sg = c ? Math.sign((c[0] - (a[0] + b[0]) / 2) * nx + (c[1] - (a[1] + b[1]) / 2) * ny) : 1; bond([a[0] + nx * sg + dx * .15, a[1] + ny * sg + dy * .15], [b[0] + nx * sg - dx * .15, b[1] + ny * sg - dy * .15], '#cfe3ff', 1.5); };
   const atom = (s, p, col) => { dgCirc(g, p[0], p[1], 7.5, '#132a44'); dgText(g, s, p[0], p[1] + .5, 11.5, col, 'center', 800); };
   // adenine: six-membered ring fused to a five-membered ring
   const hc = [112, Y - 4], R = 25, hv = Array.from({ length: 6 }, (_, i) => [hc[0] + Math.cos(-Math.PI / 2 + i * Math.PI / 3) * R, hc[1] + Math.sin(-Math.PI / 2 + i * Math.PI / 3) * R]); // 0 C6,1 C5,2 C4,3 N3,4 C2,5 N1
   const mid = dgMid(hv[1], hv[2]), ap = R / (2 * Math.tan(Math.PI / 5)), pc = [mid[0] + ap, mid[1]], rp = R / (2 * Math.sin(Math.PI / 5));
   const rotp = (p, a) => [pc[0] + (p[0] - pc[0]) * Math.cos(a) - (p[1] - pc[1]) * Math.sin(a), pc[1] + (p[0] - pc[0]) * Math.sin(a) + (p[1] - pc[1]) * Math.cos(a)];
   const N7 = rotp(hv[1], 2 * Math.PI / 5), C8 = rotp(N7, 2 * Math.PI / 5), N9 = rotp(C8, 2 * Math.PI / 5);
   const purine = [...hv.map((p, i) => [p, hv[(i + 1) % 6]]), [hv[1], N7], [N7, C8], [C8, N9], [N9, hv[2]]]; purine.forEach(([a, b]) => bond(a, b, '#9fc3ff', 2));
   dbl(hv[5], hv[0], hc); dbl(hv[4], hv[3], hc); dbl(hv[1], hv[2], hc); dbl(N7, C8, pc);
   const NH2 = [hv[0][0], hv[0][1] - 22]; bond(hv[0], NH2, '#9fc3ff', 2);
   // ribose (furanose): C1′ bonded to N9
   const C1 = [N9[0] + 14, N9[1] + 26], rc = [C1[0] + 22, C1[1] + 8], rv = Array.from({ length: 5 }, (_, i) => [rc[0] + Math.cos(Math.PI * 1.1 + i * 2 * Math.PI / 5) * 22, rc[1] + Math.sin(Math.PI * 1.1 + i * 2 * Math.PI / 5) * 22]);
   // rv: 0 C1′ (left), 1 O4′ (top), 2 C4′ (right), 3 C3′ (bottom right), 4 C2′ (bottom left)
   bond(N9, rv[0], '#cfe3ff', 2); rv.forEach((p, i) => bond(p, rv[(i + 1) % 5], '#ffd09a', 2));
   const OH2 = [rv[4][0] - 8, rv[4][1] + 22], OH3 = [rv[3][0] + 6, rv[3][1] + 22]; bond(rv[4], OH2); bond(rv[3], OH3);
   const C5 = [rv[2][0] + 22, rv[2][1] - 18], O5 = [C5[0] + 26, C5[1] + 8]; bond(rv[2], C5); bond(C5, O5);
   // phosphate chain
   const P = [O5[0] + 34, O5[1]], step = 64, Pa = P, Ob1 = [Pa[0] + step / 2, Pa[1]], Pb = [Pa[0] + step, Pa[1]], Ob2 = [Pb[0] + step / 2, Pb[1]], Pg = [Pb[0] + step, Pb[1]], Oend = [Pg[0] + 32, Pg[1]];
   bond(O5, Pa); bond(Pa, Ob1); bond(Ob1, Pb); bond(Pb, Ob2, '#ffd36b', 3); bond(Ob2, Pg, '#ffd36b', 3); bond(Pg, Oend);
   for (const p of [Pa, Pb, Pg]) { const up = [p[0], p[1] - 26], dn = [p[0], p[1] + 26]; bond([p[0] - 3, p[1]], [up[0] - 3, up[1]]); bond([p[0] + 3, p[1]], [up[0] + 3, up[1]]); bond(p, dn); atom('O', up, '#ff8a8a'); atom('O⁻', dn, '#ff8a8a'); }
   // atom labels
   atom('N', hv[5], '#8fb8ff'); atom('N', hv[3], '#8fb8ff'); atom('N', N7, '#8fb8ff'); atom('N', N9, '#8fb8ff'); dgText(g, 'NH₂', NH2[0], NH2[1] - 4, 11.5, '#8fb8ff', 'center', 800);
   atom('O', rv[1], '#ff8a8a'); dgText(g, 'OH', OH2[0], OH2[1] + 3, 11, '#ff8a8a', 'center', 800); dgText(g, 'OH', OH3[0], OH3[1] + 3, 11, '#ff8a8a', 'center', 800); atom('O', O5, '#ff8a8a');
   for (const p of [Pa, Pb, Pg]) { dgCirc(g, p[0], p[1], 10, '#3a2a05', '#ffd84a', 1.6); dgText(g, 'P', p[0], p[1] + .5, 13, '#ffd84a', 'center', 850); }
   atom('O', Ob1, '#ff8a8a'); atom('O', Ob2, '#ff8a8a'); atom('O⁻', Oend, '#ff8a8a');
   // group brackets
   const brk = (x0, x1, y, s, col) => { dgLine(g, [[x0, y - 5], [x0, y], [x1, y], [x1, y - 5]], col, 1.4); dgText(g, s, (x0 + x1) / 2, y + 12, 11.5, col, 'center', 750); };
   brk(hv[4][0] - 8, N7[0] + 6, 214, 'adenine', '#9fc3ff'); brk(rv[0][0] - 4, rv[2][0] + 6, 236, 'ribose (sugar)', '#ffd09a'); brk(Pa[0] - 14, Oend[0] + 8, 194, 'three phosphate groups', '#ffd84a');
   dgText(g, 'ATP  (adenosine triphosphate)', 320, 22, 15, DGC.ink, 'center', 750);
   dgMarks(g, o.marks, { adenine: [hc[0] - 8, hc[1] + 4, 40, 70], ribose: [rc[0], rc[1], 306, 250], bond: [(Pb[0] + Ob2[0]) / 2 + 6, Pb[1] - 2, Ob2[0] + 10, 60] });
   dgCaption(g, '');
   return;
  }
  // ATP ⇄ ADP + Pi cycle
  const mini = (x, y, n) => { // adenine (fused rings) – ribose (pentagon) – phosphates
   g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + Math.PI / 6; g.lineTo(x - 42 + Math.cos(a) * 9, y + Math.sin(a) * 9); } g.closePath(); dgPath(g, '#3c7fe8', '#bcd8ff', 1.4);
   g.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + Math.PI; g.lineTo(x - 28 + Math.cos(a) * 7.5, y + Math.sin(a) * 7.5); } g.closePath(); dgPath(g, '#2f63c8', '#bcd8ff', 1.4);
   g.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 - Math.PI / 2; g.lineTo(x - 10 + Math.cos(a) * 9, y + 4 + Math.sin(a) * 9); } g.closePath(); dgPath(g, '#f4a742', '#ffe0a8', 1.4);
   for (let i = 0; i < n; i++) { dgLine(g, [[x + 1 + i * 18, y], [x + 9 + i * 18, y]], '#cfe3ff', 2); dgCirc(g, x + 9 + i * 18, y, 8, '#ffd84a', '#7a5a10', 1.4); dgText(g, 'P', x + 9 + i * 18, y + .5, 9, '#3a2a05', 'center', 850); } };
  mini(160, 135, 3); dgText(g, 'ATP', 165, 105, 18, DGC.ink, 'center', 800); dgText(g, 'charged', 165, 160, 11, DGC.soft);
  if (o.hide === 'products') { dgRect(g, 420, 112, 120, 46, 8, '#102236', '#ffd36b', 2, [5, 4]); dgText(g, '?', 480, 135, 24, '#ffd36b', 'center', 850); }
  else { mini(462, 135, 2); dgText(g, '+', 514, 135, 18); dgCirc(g, 534, 135, 8, '#ffd84a', '#7a5a10', 1.4); dgText(g, 'P', 534, 135.5, 9, '#3a2a05', 'center', 850); dgText(g, 'ADP  +  Pᵢ', 480, 105, 18, DGC.ink, 'center', 800); dgText(g, 'discharged', 480, 160, 11, DGC.soft); }
  dgCurveArrow(g, 205, 112, 320, 50, 425, 108, '#ffd36b', 3);
  dgArrow(g, 320, 80, 320, 30, '#ff8f70', 3); dgText(g, 'energy released → powers pumps, movement, building', 320, 18, 12, '#ffb49e', 'center', 700);
  dgCurveArrow(g, 425, 162, 320, 222, 205, 160, '#7cf7df', 3);
  if (o.hide === 'energyIn') { dgArrow(g, 320, 262, 320, 210, '#7cf7df', 3); dgQ(g, 360, 246, 13); dgText(g, 'energy in from…', 300, 246, 12, '#9ef6e6', 'right', 700); }
  else { dgArrow(g, 320, 262, 320, 210, '#7cf7df', 3); dgText(g, 'energy in from breaking down food (glucose)', 336, 250, 12, '#9ef6e6', 'left', 700); }
  dgCaption(g, 'The ATP cycle');
 },
 /* translation: mRNA read 5′→3′ through the small subunit; P site (peptide chain) on the left, A site (incoming tRNA) on the right */
 translation(g, o) {
  const codons = o.codons || ['AUG', 'GGC', 'UUU', 'UAA'], bw = 19, bg = 2, cg = 8, cw = 3 * bw + 2 * bg, x0 = 320 - (codons.length * cw + (codons.length - 1) * cg) / 2, my = 200;
  const cx = (i) => x0 + i * (cw + cg) + cw / 2;
  dgLine(g, [[24, my + 10], [616, my + 10]], DGC.rna, 2.5);
  codons.forEach((c, i) => { const x = x0 + i * (cw + cg); dgBases(g, c, x, my, bw, 20, bg);
   if (o.bracket === i) dgRect(g, x - 5, my - 6, cw + 10, 32, 5, null, '#ffd36b', 2.5, [5, 4]); });
  dgText(g, 'mRNA', 22, my + 24, 12, DGC.rna, 'left', 750); dgText(g, '5′', 20, my + 10, 11, DGC.soft); dgText(g, '3′', 622, my + 10, 11, DGC.soft);
  if (o.at >= 0) {
   const A = o.at === 0 ? 1 : o.at, Pp = A - 1, rcx = (cx(Pp) + cx(A)) / 2;
   dgRibosome(g, rcx, 150, 112, 66, { alpha: .58 });
   dgLine(g, [[rcx - 100, my + 10], [rcx + 100, my + 10]], DGC.rna, 2.5); codons.forEach((c, i) => dgBases(g, c, x0 + i * (cw + cg), my, bw, 20, bg)); // the mRNA runs through the small subunit (seen through the cut-away)
   for (const [i, s] of [[Pp - 1, 'E'], [Pp, 'P'], [A, 'A']]) if (i >= -1) dgText(g, s, (i >= 0 ? cx(i) : cx(0) - cw - cg), 92, 11, '#ffd0d8', 'center', 850);
   const trA = (i, anti, aa) => dgTRNA(g, cx(i), my - 16, anti, aa, .8, { stride: bw + bg, bw });
   const comp = { A: 'U', U: 'A', G: 'C', C: 'G' }, antiOf = (c) => c.split('').map((b) => comp[b]).join('');
   if (o.stop) { // stop codon in the A site: a release factor (a protein, not a tRNA) binds; the finished chain is let go
    const P1 = trA(Pp, antiOf(codons[Pp]), false); const rf = [cx(A), my - 50];
    dgSmoothClosed(g, dgBlobPts(rf[0], rf[1], 24, 32, 44, .08, 12)); dgPath(g, '#5bd1b4', '#c9fff0', 2); dgText(g, 'release', rf[0], rf[1] - 6, 8.5, '#06231b', 'center', 800); dgText(g, 'factor', rf[0], rf[1] + 6, 8.5, '#06231b', 'center', 800);
    const ch = (o.chain || []).slice().reverse(); ch.forEach((aa, k) => { const p = [P1.aa[0] - k * 25, P1.aa[1] - k * 12]; if (k) dgLine(g, [[P1.aa[0] - (k - 1) * 25, P1.aa[1] - (k - 1) * 12], p], DGC.aa, 3); dgCirc(g, p[0], p[1], 11, DGC.aa, '#7a5a10', 2); dgText(g, aa, p[0], p[1], 9, '#2b1d04', 'center', 800); });
   } else {
    const showP = o.at > 0 || (o.chain && o.chain.length);
    if (o.at === 0) { trA(0, o.trna || 'UAC', o.aa || ''); } // start: initiator tRNA pairs with AUG in the P site
    else {
     const P1 = trA(Pp, antiOf(codons[Pp]), false);
     const ch = o.chain || []; // the growing chain hangs from the tRNA in the P site
     ch.slice().reverse().forEach((aa, k) => { const p = [P1.aa[0] - k * 25, P1.aa[1] - k * 12]; if (k) dgLine(g, [[P1.aa[0] - (k - 1) * 25, P1.aa[1] - (k - 1) * 12], p], DGC.aa, 3); dgCirc(g, p[0], p[1], 11, DGC.aa, '#7a5a10', 2); dgText(g, aa, p[0], p[1], 9, '#2b1d04', 'center', 800); });
     if (o.trna) { const T = trA(A, o.trna, o.aa || ''); }
    }
    if (showP && !o.marks) { const n = (o.chain || []).length, ex = cx(Pp) + 3 - (n - 1) * 25, ey = 114 - (n - 1) * 12; dgLabel(g, 'growing protein chain', ex - 8, ey - 8, ex - 40, ey - 40, 'center', 11, '#ffe39b'); }
   }
   if (!o.marks) dgLabel(g, 'ribosome', rcx + 104, 118, 560, 46, 'left');
   dgCaption(g, 'Translation at the ribosome');
  } else dgCaption(g, 'A strand of mRNA');
 },
 er(g, o) {
  if (o.mode === 'zoom') { // a cut through one rough-ER cisterna: membrane-bound ribosomes push new proteins through a channel into the lumen
   const mT = 118, mB = 196, mem = (y) => { dgRect(g, 22, y, 596, 12, 6, '#e48f4c', DGC.rerEdge, 1.6); dgLine(g, [[26, y + 6], [614, y + 6]], '#8c4417', 1.2); };
   dgRect(g, 22, mT + 6, 596, mB - mT, 0, '#4a2412'); mem(mT); mem(mB);
   dgText(g, 'cytosol', 610, 30, 11, '#9ef6e6', 'right', 700); dgText(g, 'cytosol', 610, 252, 11, '#9ef6e6', 'right', 700); dgText(g, 'inside the ER (lumen)', 384, 186, 12, '#ffcfa6', 'center', 700);
   dgLine(g, [[22, 82], [618, 82]], DGC.rna, 2.2); dgText(g, 'mRNA', 30, 70, 11, DGC.rna, 'left', 700);
   const lens = [1, 2.2, 3.4];
   [140, 290, 440].forEach((x, i) => { // large subunit sits on the translocon channel, small subunit on top, mRNA between them
    dgRect(g, x - 6, mT - 1, 12, 14, 3, DGC.protein, '#a8d4ff', 1.2);
    dgSmoothClosed(g, dgBlobPts(x, 100, 27, 14, 5 + i, .06, 12)); dgPath(g, '#b8384d', '#ff8a9a', 2);
    dgSmoothClosed(g, dgBlobPts(x, 74, 20, 8, 9 + i, .06, 10)); dgPath(g, '#d9566a', '#ff9aaa', 2);
    const pts = [[x, mT + 2]]; for (let k = 1; k < 4 + lens[i] * 5; k++) pts.push([x + (k % 2 ? 6 : -6) + (k > 6 ? (k - 6) * 3 : 0), mT + 8 + k * 6 * Math.min(1, 7 / k)]);
    g.lineCap = 'round'; dgSmoothOpen(g, pts.filter((p) => p[1] < mB - 8)); dgPath(g, null, '#ffd36b', 2.4); g.lineCap = 'butt';
    if (i === 2) dgSmoothClosed(g, dgBlobPts(x + 46, 166, 13, 10, 4, .18, 10)), dgPath(g, '#ffd36b88', '#ffd36b', 1.6); // a finished protein folding in the lumen
   });
   [220, 520].forEach((x, i) => { // ribosomes on the other side of the sheet (also its cytosolic face)
    dgRect(g, x - 6, mB - 1, 12, 14, 3, DGC.protein, '#a8d4ff', 1.2);
    dgSmoothClosed(g, dgBlobPts(x, mB + 24, 25, 12, 15 + i, .06, 12)); dgPath(g, '#b8384d', '#ff8a9a', 2);
    dgSmoothClosed(g, dgBlobPts(x, mB + 46, 18, 7, 19 + i, .06, 10)); dgPath(g, '#d9566a', '#ff9aaa', 2);
    g.lineCap = 'round'; dgSmoothOpen(g, [[x, mB + 2], [x + 5, mB - 8], [x - 4, mB - 18], [x + 6, mB - 28]]); dgPath(g, null, '#ffd36b', 2.4); g.lineCap = 'butt'; });
   dgLabel(g, '?', 140, 96, 84, 30, 'right', 18, '#ffd36b');
   dgLabel(g, 'new protein chain entering the ER', 446, 150, 606, 228, 'right', 11);
   dgLabel(g, 'ER membrane', 600, mT + 4, 612, 100, 'right', 11);
   dgCaption(g, 'Zoomed-in view of rough ER');
   return;
  }
  // route: nucleus (left edge) → rough ER (continuous with the envelope) → transport vesicle → ?
  dgRect(g, 0, 0, DGW, DGH, 0, DGC.cyto);
  const rer = dgRER(g, -60, 135, 120, 112, { band: 6, d0: 13, n: 3, sp: 13, a0: -.9, a1: .9, th: 6 });
  dgNucleus(g, -60, 135, 120, 112, { band: 6, ribo: true, nucleolus: false, seed: 3, poreOff: .1 });
  dgText(g, 'nucleus', 22, 135, 12, '#e3d0ff', 'left', 750);
  // a transport vesicle buds from the ER tip
  const vx = 160, vy = 135; dgVesicle(g, vx, vy, 16, DGC.rer, DGC.rerEdge); g.lineCap = 'round'; dgSmoothOpen(g, [[vx - 8, vy + 3], [vx - 3, vy - 6], [vx + 2, vy + 5], [vx + 8, vy - 3]]); dgPath(g, null, '#ffd36b', 2.2); g.lineCap = 'butt';
  dgLabel(g, 'vesicle with a new protein', vx, vy - 16, vx, 46, 'center', 12);
  dgArrow(g, vx + 24, vy, 470, vy, DGC.ink, 3, [7, 6]);
  dgRect(g, 480, 85, 120, 100, 12, '#102236', '#ffd36b', 2, [6, 5]); dgText(g, '?', 540, 135, 34, '#ffd36b', 'center', 850);
  dgLabel(g, 'rough ER', rer.sheet(2, .55)[0], rer.sheet(2, .55)[1], 200, 250, 'left', 12);
  dgCaption(g, '');
 },
 golgi(g, o) {
  const sugar = (x, y, s = 1) => { // a branched sugar chain (glycan): small sugar rings on branches
   const pts = [[x, y], [x + 5 * s, y - 6 * s], [x + 10 * s, y - 12 * s], [x + 3 * s, y - 14 * s], [x + 15 * s, y - 8 * s]];
   dgLine(g, [pts[0], pts[1], pts[2]], '#ff9fd0', 1.3); dgLine(g, [pts[1], pts[3]], '#ff9fd0', 1.3); dgLine(g, [pts[2], pts[4]], '#ff9fd0', 1.3);
   for (const p of pts.slice(1)) dgCirc(g, p[0], p[1], 2.3 * s, '#ff6fb0', '#ffd0e6', .7); };
  const prot = (x, y, tag) => { g.lineCap = 'round'; dgSmoothOpen(g, [[x - 10, y + 2], [x - 5, y - 6], [x, y + 4], [x + 5, y - 5], [x + 10, y + 1]]); dgPath(g, null, '#4fb2ff', 3); g.lineCap = 'butt'; if (tag) sugar(x + 9, y - 2, tag); };
  if (o.mode === 'tags') {
   dgGolgi(g, 240, 60, 170, 130, { rot: -Math.PI / 2, n: 6, vesicles: false }); // cis face to the left (toward the ER), trans face to the right
   dgVesicle(g, 120, 140, 18, DGC.rer, DGC.rerEdge); prot(120, 141, 0); dgText(g, 'vesicle from the ER', 120, 176, 11, DGC.soft);
   dgArrow(g, 142, 136, 214, 128, DGC.ink, 2.5);
   prot(262, 92, 0); prot(300, 120, .7); prot(334, 156, 1); // tags grow as the protein moves from cis to trans
   dgVesicle(g, 500, 122, 22); prot(496, 128, 1);
   dgArrow(g, 420, 124, 472, 124, DGC.ink, 2.5);
   dgText(g, 'cis face', 214, 42, 11, '#ffe7a0', 'center', 700); dgText(g, 'trans face', 420, 42, 11, '#ffe7a0', 'center', 700);
   dgLabel(g, 'sugar-chain tag', 350, 144, 420, 214, 'left', 11, '#ffb7da');
   dgLabel(g, 'Golgi apparatus', 320, 66, 320, 22, 'center', 12);
   dgText(g, 'tagged protein ready to ship', 500, 160, 11, DGC.soft);
   dgCaption(g, 'Proteins are modified as they move through the Golgi');
   return;
  }
  // routes from the Golgi to three destinations
  dgGolgi(g, 40, 76, 160, 104, { rot: -Math.PI / 2, n: 5, vesicles: false }); dgText(g, 'Golgi', 120, 228, 12, '#ffe7a0', 'center', 750);
  dgVesicle(g, 222, 128, 15); prot(222, 130, .6); dgRect(g, 160, 26, 130, 30, 6, '#102236', '#ffd36b', 1.5); dgText(g, 'Cargo: ' + (o.cargo || 'protein'), 225, 41, 11, '#ffe39b', 'center', 750);
  dgLine(g, [[222, 113], [222, 58]], '#ffd36b', 1.2);
  const dest = { outside: 'out of the cell', membrane: 'into the membrane', lysosome: 'to a lysosome' };
  const ys = [60, 135, 210];
  const memPatch = (x, y) => { for (let k = -2; k <= 2; k++) { const yy = y + k * 11; dgLine(g, [[x - 3, yy - 2], [x + 6, yy - 2]], DGC.lipidTail, 1.4); dgLine(g, [[x - 3, yy + 2], [x + 6, yy + 2]], DGC.lipidTail, 1.4); dgLine(g, [[x + 10, yy - 2], [x + 19, yy - 2]], DGC.lipidTail, 1.4); dgLine(g, [[x + 10, yy + 2], [x + 19, yy + 2]], DGC.lipidTail, 1.4); dgCirc(g, x - 4, yy, 4, DGC.lipidHead); dgCirc(g, x + 20, yy, 4, DGC.lipidHead); } };
  Object.entries(o.routes || { A: 'outside', B: 'membrane', C: 'lysosome' }).forEach(([letter, kind], i) => {
   const y = ys[i]; dgArrow(g, 245, 128, 412, y, '#cfe3ff', 2.4, [6, 5]);
   const ix = 440;
   if (kind === 'lysosome') dgLyso(g, ix + 8, y, 22);
   else {
    memPatch(ix, y); dgText(g, 'in', ix - 16, y - 22, 9, DGC.soft); dgText(g, 'out', ix + 34, y - 22, 9, DGC.soft);
    if (kind === 'membrane') { dgRect(g, ix - 10, y - 7, 36, 14, 6, DGC.protein, '#a8d4ff', 1.5); sugar(ix + 26, y - 2, .8); } // protein now spans the membrane, sugar tag outside
    else { for (let k = 0; k < 5; k++) dgCirc(g, ix + 40 + (k % 2) * 9, y - 14 + k * 7, 2.8, '#4fb2ff'); } // contents released outside
   }
   dgText(g, dest[kind], 512, y, 12, DGC.ink, 'left', 650);
   if (!o.named) dgMark(g, letter, 245 + (412 - 245) * .58, 128 + (y - 128) * .58);
  });
  dgCaption(g, 'Where should the Golgi send this vesicle?');
 },
 cytosol(g, o) {
  const r = dgSeeded(11), water = (x, y) => dgH2O(g, x, y, .62);
  if (o.mode === 'diffusion') {
   dgRect(g, 20, 16, 600, 214, 18, '#123f52', '#7cf7df', 2); dgLine(g, [[320, 30], [320, 232]], '#7cf7df', 1, [4, 6]);
   for (let i = 0; i < 46; i++) dgGlucose(g, 40 + r() * 260, 36 + r() * 170, 6);
   for (let i = 0; i < 6; i++) dgGlucose(g, 340 + r() * 260, 36 + r() * 170, 6);
   dgText(g, 'crowded side', 170, 252, 12, DGC.ink); dgText(g, 'less crowded side', 470, 252, 12, DGC.ink);
   return;
  }
  if (o.mode === 'contents') {
   dgRect(g, 20, 16, 600, 230, 18, '#123f52', '#7cf7df', 2);
   g.save(); dgRect(g, 20, 16, 600, 230, 18); g.clip();
   for (let i = 0; i < 3; i++) { const y = 40 + i * 80; dgCurve(g, 20, y, 320, y + 40 - i * 30, 620, y + 10, 'rgba(180,230,240,.25)', 3); } // cytoskeleton filaments
   g.restore();
   for (let i = 0; i < 64; i++) { const x = 36 + r() * 568, y = 30 + r() * 200; if (x > 430 && y > 176) continue; water(x, y); }
   for (let i = 0; i < 6; i++) dgGlucose(g, 60 + r() * 360, 40 + r() * 140, 7);
   for (let i = 0; i < 6; i++) { const x = 60 + r() * 360, y = 40 + r() * 150; dgCirc(g, x, y, 5, i % 2 ? '#c7d0ff' : '#ffb04a'); dgText(g, i % 2 ? '−' : '+', x, y, 9, '#2b1704', 'center', 900); }
   for (let i = 0; i < 4; i++) { const x = 80 + r() * 340, y = 50 + r() * 140; dgSmoothClosed(g, dgBlobPts(x, y, 14, 9, 30 + i, .2, 10, r() * 3)); dgPath(g, '#c46ad6', '#f2b7ff', 1.5); }
   dgRect(g, 440, 180, 172, 58, 8, '#0c2533f0', '#4b8c9a', 1);
   water(456, 196); dgText(g, 'water', 466, 196, 11, DGC.ink, 'left'); dgGlucose(g, 526, 196, 6); dgText(g, 'sugars', 536, 196, 11, DGC.ink, 'left');
   dgCirc(g, 456, 220, 5, '#ffb04a'); dgText(g, 'salts (ions)', 466, 220, 11, DGC.ink, 'left'); dgEll(g, 540, 220, 9, 6, 0, '#c46ad6'); dgText(g, 'proteins', 552, 220, 11, DGC.ink, 'left');
   dgCaption(g, 'Zoomed-in view of cytosol');
   return;
  }
  // glycolysis: glucose (6 carbons) → 2 pyruvate (3 carbons each); net gain 2 ATP and 2 NADH
  dgGlucose(g, 130, 128, 30); dgText(g, 'glucose', 130, 178, 13, '#ffe7a0', 'center', 750); dgText(g, '6 carbons', 130, 194, 10.5, DGC.soft);
  for (let i = 0; i < 4; i++) dgSmoothClosed(g, dgBlobPts(214 + i * 34, 128, 11, 8, 40 + i, .2, 9)), dgPath(g, '#5f8fd8', '#bcd8ff', 1.2);
  dgArrow(g, 176, 128, 352, 128, DGC.ink, 3); dgText(g, 'glycolysis: a chain of 10 enzyme steps', 264, 100, 12, '#9ef6e6', 'center', 750);
  const pyr = (x, y) => { dgLine(g, [[x - 14, y], [x + 14, y]], '#cfe3ff', 2); for (const dx of [-14, 0, 14]) dgCirc(g, x + dx, y, 6, '#4a4f5a', '#c3c9d4', 1.2); dgCirc(g, x + 14, y - 10, 4, '#ff4b4b'); dgCirc(g, x, y + 10, 4, '#ff4b4b'); };
  pyr(410, 92); pyr(410, 164); dgText(g, '2 pyruvate (3 carbons each)', 410, 200, 12, '#ffcf9a', 'center', 750);
  dgText(g, '+ 2 ATP', 530, 110, 15, '#ffd36b', 'center', 800); dgText(g, '+ 2 NADH', 530, 146, 15, '#9fe8ff', 'center', 800);
  dgCaption(g, 'Glycolysis: the first step in breaking down glucose');
 },
 membrane(g, o) {
  const top = 98;
  const glyco = (x, y) => { dgLine(g, [[x, y], [x, y - 14], [x - 6, y - 22]], '#ff9fd0', 1.3); dgLine(g, [[x, y - 14], [x + 6, y - 24]], '#ff9fd0', 1.3); for (const p of [[x, y - 8], [x, y - 14], [x - 6, y - 22], [x + 6, y - 24]]) dgCirc(g, p[0], p[1], 2.4, '#ff6fb0', '#ffd0e6', .7); };
  if (o.mode === 'parts') {
   dgBilayer(g, 40, 600, top, [[296, 344], [452, 488]], { chol: true });
   dgRect(g, 296, top - 12, 48, 70, 12, DGC.protein, '#a8d4ff', 2); dgRect(g, 314, top - 12, 12, 70, 4, '#0d2a4a'); // channel protein (spans the bilayer)
   dgSmoothClosed(g, dgBlobPts(470, top + 22, 18, 34, 7, .08, 12)); dgPath(g, '#6f9fe8', '#c6dcff', 1.6); glyco(470, top - 12); // glycoprotein with its sugar chain outside
   dgSmoothClosed(g, dgBlobPts(160, top + 64, 22, 9, 3, .1, 10)); dgPath(g, '#7fb0ff', '#c6dcff', 1.4); // peripheral protein on the inner face
   for (let i = 0; i < 9; i++) { dgH2O(g, 60 + i * 64, 50 + (i % 2) * 10, .6); dgH2O(g, 80 + i * 64, 204 + (i % 2) * 10, .6); }
   dgText(g, 'water outside the cell', 30, 28, 11, '#9fd0ff', 'left', 650); dgText(g, 'water inside the cell', 30, 244, 11, '#9fd0ff', 'left', 650);
   if (o.marks) dgMarks(g, o.marks, { head: [196, top, 196, 40], tails: [400, top + 24, 560, 24], protein: [330, top + 50, 400, 232] });
   else { dgLabel(g, 'phosphate heads (attracted to water)', 196, top, 230, 22, 'left', 11); dgLabel(g, 'fatty-acid tails (avoid water)', 400, top + 24, 420, 236, 'left', 11); dgLabel(g, 'transport protein', 320, top + 58, 344, 250, 'center', 11); dgLabel(g, 'cholesterol', 250, top + 20, 260, 226, 'center', 10); }
   dgCaption(g, 'Cell membrane (phospholipid bilayer)');
   return;
  }
  const isPump = o.mode === 'pump', barrier = o.mode === 'barrier';
  dgBilayer(g, 40, 600, top, barrier ? [] : [[290, 350]]);
  if (!barrier) {
   if (isPump) { // a pump: changes shape using energy from ATP (on the inside) to move molecules against their gradient
    dgSmoothClosed(g, dgBlobPts(320, top + 22, 30, 40, 12, .06, 12)); dgPath(g, DGC.pump, '#d7c2ff', 2); dgRect(g, 312, top - 4, 16, 40, 6, '#2b1d55');
    dgGlucose(g, 320, top + 8, 6); dgRect(g, 296, top + 76, 48, 22, 6, '#ffd84a', '#7a5a10', 1.5); dgText(g, 'ATP', 320, top + 87, 12, '#3a2a05', 'center', 850); dgArrow(g, 320, top + 76, 320, top + 66, '#ffd84a', 2);
   } else { // glucose crosses through a carrier protein (GLUT): facilitated diffusion, no energy needed
    for (const sd of [-1, 1]) { dgSmoothClosed(g, dgBlobPts(320 + sd * 14, top + 22, 16, 40, 20 + sd, .06, 12)); dgPath(g, DGC.protein, '#a8d4ff', 2); }
    dgRect(g, 314, top - 18, 12, 82, 6, '#0d2a4a'); dgGlucose(g, 320, top + 22, 6);
   }
  }
  dgText(g, 'OUTSIDE the cell', 40, 26, 12, '#9fd0ff', 'left', 800); dgText(g, 'INSIDE the cell', 40, 246, 12, '#9fd0ff', 'left', 800);
  if (barrier) {
   dgCirc(g, 220, 50, 13, '#ff6fa8', '#ffd0e4', 2); dgText(g, '+', 220, 50, 15, '#3a0820', 'center', 900); dgLine(g, [[220, 64], [232, top - 12]], '#ff6fa8', 2, [4, 3]); dgText(g, '✕', 240, top - 14, 18, '#ff6b7f', 'center', 900);
   dgLabel(g, 'charged toxin', 234, 44, 290, 36, 'left', 11);
   dgO2(g, 455, 60, 1); dgArrow(g, 456, 72, 456, 200, '#9fe8ff', 2, [5, 4]); dgO2(g, 455, 214, 1);
   dgText(g, 'O₂ slips through', 470, 60, 11, '#c8f2ff', 'left', 700);
   return;
  }
  const out = o.outside ?? 8, ins = o.inside ?? 2;
  const OUT = [[70, 46], [130, 72], [188, 42], [242, 70], [402, 46], [452, 74], [506, 50], [560, 74]], IN = [[92, 196], [170, 220], [236, 190], [410, 220], [470, 192], [528, 222], [580, 194], [132, 236]];
  OUT.slice(0, out).forEach(([x, y]) => dgGlucose(g, x, y, 7)); IN.slice(0, ins).forEach(([x, y]) => dgGlucose(g, x, y, 7));
  dgText(g, out + ' molecules', 600, 26, 12, '#ffe7a0', 'right', 750); dgText(g, ins + ' molecules', 600, 246, 12, '#ffe7a0', 'right', 750);
  dgLabel(g, isPump ? 'pump protein' : 'glucose transport protein', 348, top + 40, 380, 168, 'left', 11);
  dgCaption(g, '');
 },
 mito(g, o) {
  if (o.mode === 'gradient') { // inner mitochondrial membrane: the electron transport chain pumps H⁺ out; H⁺ flows back through ATP synthase
   const mT = 112, mB = 152, r = dgSeeded(4);
   dgBilayer(g, 24, 616, mT + 4, [[78, 112], [164, 202], [252, 288], [450, 492]], { gap: 32 });
   dgText(g, 'intermembrane space (lots of H⁺)', 30, 22, 12, '#ffcf9a', 'left', 750); dgText(g, 'matrix (little H⁺)', 30, 252, 12, '#ffcf9a', 'left', 750);
   for (let i = 0; i < 26; i++) { const x = 40 + r() * 390, y = 40 + r() * 48; dgCirc(g, x, y, 7, '#ff6b8a'); dgText(g, 'H⁺', x, y, 7.5, '#fff', 'center', 800); }
   for (let i = 0; i < 4; i++) { const x = 330 + r() * 90, y = 196 + r() * 34; dgCirc(g, x, y, 7, '#ff6b8a'); dgText(g, 'H⁺', x, y, 7.5, '#fff', 'center', 800); }
   [[95, 30], [183, 26], [270, 28]].forEach(([x, w], i) => { dgSmoothClosed(g, dgBlobPts(x, mT + 20, w / 2 + 2, 30, 50 + i, .08, 12)); dgPath(g, '#4f8fe0', '#a8d4ff', 2); dgArrow(g, x, mT + 44, x, mT - 18, '#ff8fa8', 2.4); });
   dgCurveArrow(g, 70, mT + 58, 180, mT + 76, 262, mT + 52, '#9fe8ff', 1.6); dgText(g, 'electrons', 180, mT + 88, 10, '#9fe8ff');
   dgText(g, 'electron transport chain', 183, mT + 106, 11, '#cfe3ff', 'center', 700);
   // ATP synthase: rotor in the membrane, stalk, and the F1 head projecting into the matrix
   const sx = 471; dgRect(g, sx - 20, mT - 2, 40, 44, 10, '#6f5ad8', '#cbbcff', 2); dgRect(g, sx - 4, mT + 40, 8, 22, 2, '#8a74f0', '#cbbcff', 1.5); dgLine(g, [[sx + 22, mT + 8], [sx + 26, mT + 70]], '#cbbcff', 3);
   for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; dgCirc(g, sx + Math.cos(a) * 14, mT + 78 + Math.sin(a) * 9, 9, i % 2 ? '#8a74f0' : '#a693ff', '#e2dbff', 1.2); }
   dgArrow(g, sx, 64, sx, mT + 30, '#ff6b8a', 3);
   dgText(g, 'ATP synthase', 540, mT - 40, 12, '#e3dcff', 'center', 750);
   dgText(g, 'ADP + Pᵢ  →', 588, 236, 12, DGC.ink, 'right', 700); dgQ(g, 612, 236, 12); dgLine(g, [[sx + 22, mT + 84], [556, 224]], DGC.lead, 1.2);
   dgText(g, 'inner membrane', 612, mT - 12, 10, '#ffe2bd', 'right', 700);
   dgCaption(g, '');
   return;
  }
  if (o.mode === 'equation') { // glucose is split in the cytosol first; pyruvate enters the mitochondrion
   dgText(g, 'CYTOSOL', 30, 22, 11, '#9ef6e6', 'left', 800);
   dgGlucose(g, 62, 96, 16); dgText(g, 'glucose', 62, 124, 12, '#ffe7a0', 'center', 750);
   dgArrow(g, 84, 96, 160, 112, DGC.ink, 2.2); dgText(g, 'glycolysis', 118, 88, 10.5, '#9ef6e6', 'center', 700);
   for (const dy of [-8, 10]) { dgLine(g, [[170, 120 + dy], [190, 120 + dy]], '#cfe3ff', 1.6); for (const dx of [0, 10, 20]) dgCirc(g, 170 + dx, 120 + dy, 4, '#4a4f5a', '#c3c9d4', 1); }
   dgText(g, 'pyruvate', 180, 146, 11, '#ffcf9a', 'center', 700);
   dgArrow(g, 196, 122, 238, 130, DGC.ink, 2.2);
   dgMito(g, 330, 135, 190, 80, 0);
   if (o.full) { dgO2(g, 70, 206, 1.2); dgText(g, 'O₂ (oxygen)', 70, 230, 12, '#ff9a9a', 'center', 750); } else { dgQ(g, 64, 206, 14); dgText(g, 'gas', 96, 206, 12, DGC.soft, 'left'); }
   dgArrow(g, 96, 198, 240, 162, DGC.ink, 2.2);
   dgArrow(g, 428, 112, 520, 64, DGC.ink, 2.4); dgCO2(g, 560, 58, 1.3); dgText(g, 'CO₂', 560, 82, 12, '#cfe3ff', 'center', 750);
   dgArrow(g, 428, 135, 520, 135, DGC.ink, 2.4); dgH2O(g, 560, 130, 1.4); dgText(g, 'H₂O', 560, 154, 12, '#9fd0ff', 'center', 750);
   dgArrow(g, 428, 158, 520, 206, '#ffd36b', 3); dgText(g, 'lots of ATP', 568, 214, 13, '#ffd36b', 'center', 800);
   dgCaption(g, 'Aerobic cellular respiration');
   return;
  }
  const M = dgMito(g, 320, 132, 470, 168, 0);
  const top = 132 - 84, inT = 132 - M.ih / 2, cr = M.xs[2] + 320;
  if (o.marks) dgMarks(g, o.marks, { outer: [200, top + 1, 120, 20], inner: [cr - 4, inT + 40, 480, 20], matrix: [M.xs[5] + 320 - 22, 132 + 34, 540, 238] });
  else { dgLabel(g, 'outer membrane', 200, top + 1, 120, 20, 'center', 11); dgLabel(g, 'inner membrane (folded into cristae)', cr - 4, inT + 40, 470, 18, 'center', 11); dgLabel(g, 'matrix', M.xs[5] + 320 - 22, 132 + 34, 540, 238, 'center', 11); }
  dgCaption(g, 'Mitochondrion (cut open)');
 },
 nucleus(g, o) {
  if (o.mode === 'transcription') {
   dgRect(g, 0, 0, DGW, DGH, 0, DGC.cyto);
   g.save(); g.beginPath(); g.rect(0, 0, DGW, DGH); g.clip();
   const NX = 90, NRX = 300, NRY = 170, pt = .3;
   dgNucleus(g, NX, 135, NRX, NRY, { chromatin: false, nucleolus: false, band: 7, poreTs: [-.45, -.15, pt, .62], poreScale: 1.4 });
   g.restore();
   dgText(g, 'NUCLEUS', 26, 24, 12, '#e3d0ff', 'left', 800); dgText(g, 'CYTOPLASM', 470, 24, 12, '#9ef6e6', 'left', 800);
   // DNA double helix (right-handed), unwound where RNA polymerase is copying the gene
   dgHelix(g, 26, 340, 104, 13, { open: [130, 240], openAmp: 22, k: .085 });
   dgSmoothClosed(g, dgBlobPts(186, 106, 46, 30, 8, .07, 14)); dgPath(g, 'rgba(70,140,220,.55)', '#9fd0ff', 2);
   const pore = [NX + Math.cos(pt) * (NRX + 3.5), 135 + Math.sin(pt) * (NRY + 3.5)];
   const m = [[196, 122], [222, 150], [268, 176], [330, pore[1] - 6], [pore[0] - 6, pore[1]], [pore[0] + 12, pore[1] + 2], [470, pore[1] + 4], [560, pore[1] + 2]];
   g.lineCap = 'round'; dgSmoothOpen(g, m); dgPath(g, null, '#c08cff', 3.4); g.lineCap = 'butt';
   dgRibosome(g, 530, pore[1] - 8, 30, 18);
   dgLabel(g, 'DNA (the gene)', 70, 104, 70, 56, 'center', 11); dgLabel(g, 'RNA polymerase', 186, 80, 236, 40, 'left', 11); dgLabel(g, 'mRNA copy', 262, 172, 230, 236, 'center', 11);
   dgLabel(g, 'nuclear pore', pore[0], pore[1] + 6, 420, 244, 'left', 11); dgLabel(g, 'ribosome', 540, pore[1] - 22, 572, 120, 'center', 11);
   dgCaption(g, '');
   return;
  }
  dgRect(g, 0, 0, DGW, DGH, 0, DGC.cyto);
  const r = dgSeeded(9); for (let i = 0; i < 90; i++) { const x = r() * DGW, y = r() * DGH; if (((x - 320) / 212) ** 2 + ((y - 135) / 130) ** 2 < 1) continue; dgRibo(g, x, y, .9); }
  // rough ER continuing from the outer nuclear membrane, top-left and bottom-right
  const er1 = dgRER(g, 320, 135, 172, 92, { band: 9, d0: 16, n: 2, sp: 13, a0: 3.6, a1: 4.15, th: 6 });
  dgRER(g, 320, 135, 172, 92, { band: 9, d0: 16, n: 2, sp: 13, a0: .32, a1: .78, th: 6 });
  const N = dgNucleus(g, 320, 135, 172, 92, { band: 9, hiChromatin: o.highlight === 'chromatin', nPores: 16, poreOff: 0, ribo: true, nlx: .28, nly: .14, nlr: .32 });
  const poreR = [320 + 172 + 4.5, 135], nucl = [320 + 172 * .28, 135 - 92 * .14], env = N.at(-Math.PI / 2 + .2);
  if (o.marks) dgMarks(g, o.marks, { envelope: [env[0], env[1], 140, 20], pore: [poreR[0] + 3, poreR[1], 600, 135], nucleolus: [nucl[0], nucl[1] + 10, 500, 240] });
  else { dgLabel(g, 'nuclear envelope (double membrane)', env[0], env[1], 200, 14, 'center', 11); dgLabel(g, 'nuclear pore', poreR[0] + 3, poreR[1], 600, 135, 'right', 11); dgLabel(g, 'nucleolus', nucl[0], nucl[1] + 10, 500, 240, 'center', 11); dgLabel(g, 'chromatin (DNA + proteins)', 250, 165, 150, 246, 'center', 11); dgLabel(g, 'rough ER', er1.outer[0], er1.outer[1], 70, 24, 'center', 11); }
  if (o.highlight === 'chromatin') dgText(g, 'highlighted threads', 320, 254, 11, '#7cf7df', 'center', 750);
  dgCaption(g, '');
 },
 smoothER(g, o) {
  if (o.mode === 'liver') {
   dgRect(g, 70, 24, 500, 210, 30, DGC.cyto, DGC.cytoEdge, 4);
   dgNucleus(g, 160, 130, 46, 40, { band: 4 });
   dgSmoothER(g, 230, 40, 140, 70); dgSmoothER(g, 250, 140, 160, 70); dgSmoothER(g, 400, 70, 140, 80);
   const pill = (x, y) => { dgRect(g, x - 12, y - 6, 24, 12, 6, '#ff7a7a', '#ffd0d0', 1.2); dgRect(g, x, y - 6, 12, 12, 0, '#f2f2f2'); dgRect(g, x - 12, y - 6, 24, 12, 6, null, '#ffd0d0', 1.2); };
   pill(40, 70); pill(40, 120); dgArrow(g, 56, 96, 110, 104, DGC.ink, 2);
   dgText(g, 'drugs & alcohol in', 40, 46, 11, DGC.ink, 'left', 700);
   dgText(g, 'broken down → removed', 600, 252, 11, '#9ef6e6', 'right', 700);
   dgText(g, 'liver cell', 570, 14, 11, '#ffb7da', 'right', 700);
   dgCaption(g, 'Liver cell (simplified)');
   return;
  }
  if (o.mode === 'calcium') {
   for (let i = 0; i < 4; i++) { const y = 40 + i * 52; dgRect(g, 40, y, 560, 34, 16, '#b9455e', '#ff9aaf', 2); for (let x = 60; x < 590; x += 34) dgLine(g, [[x, y + 4], [x, y + 30]], '#7a2236', 2); }
   for (let i = 0; i < 4; i++) dgSmoothER(g, 60 + i * 140, 70 + (i % 2) * 52, 120, 26);
   const r = dgSeeded(8); for (let i = 0; i < 18; i++) { const x = 80 + r() * 480, y = 60 + r() * 150; dgCirc(g, x, y, 7, '#e7f7ff', '#7fb8d8', 1.2); dgText(g, 'Ca', x, y, 6.5, '#123', 'center', 800); }
   dgLabel(g, 'smooth ER (sarcoplasmic reticulum)', 190, 96, 190, 18, 'center', 11); dgLabel(g, 'Ca²⁺ released', 330, 150, 470, 18, 'center', 11);
   dgText(g, 'muscle fibers  →', 584, 252, 11, '#ffb7c6', 'right', 700); dgQ(g, 606, 252, 11);
   return;
  }
  dgSmoothER(g, 50, 60, 200, 120);
  dgLabel(g, 'smooth ER', 150, 70, 150, 26, 'center', 12);
  for (let i = 0; i < 5; i++) dgPhospholipid(g, 290 + i * 14, 120 + (i % 2) * 6, true, 1);
  dgText(g, 'lipids (phospholipids)', 320, 176, 11, '#ffd9a8', 'center', 700);
  dgArrow(g, 370, 128, 470, 128, DGC.ink, 3, [7, 6]);
  dgRect(g, 480, 80, 120, 96, 12, '#102236', '#ffd36b', 2, [6, 5]); dgText(g, '?', 540, 128, 34, '#ffd36b', 'center', 850);
  dgCaption(g, 'Lipids built here are used to build…');
 },
 lysosome(g, o) {
  if (o.mode === 'ph') { // proton pumps in the lysosome membrane use ATP to pump H⁺ in, keeping the inside acidic
   const LX = 170, LY = 96, LR = 62; dgLyso(g, LX, LY, LR);
   const r = dgSeeded(6); for (let i = 0; i < 14; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * LR * .72, x = LX + Math.cos(a) * d, y = LY + Math.sin(a) * d; dgCirc(g, x, y, 5.4, '#ff6b8a'); dgText(g, 'H⁺', x, y, 6, '#fff', 'center', 800); }
   for (const a of [-.4, .9, 2.4]) { const x = LX + Math.cos(a) * LR, y = LY + Math.sin(a) * LR; g.save(); g.translate(x, y); g.rotate(a); dgRect(g, -6, -7, 12, 14, 4, '#6f5ad8', '#cbbcff', 1.4); dgArrow(g, 12, 0, -3, 0, '#ff8fa8', 1.8); g.restore(); }
   dgText(g, 'lysosome', LX, 20, 13, '#ffb7c6', 'center', 750); dgText(g, 'pH ≈ 5', 248, 70, 16, '#fff', 'left', 850); dgText(g, 'H⁺ pumps', 248, 118, 11, '#cbbcff', 'left', 700);
   dgText(g, 'cytosol', 470, 70, 13, '#9ef6e6', 'center', 750); dgText(g, 'pH ≈ 7.2', 470, 100, 16, '#fff', 'center', 850);
   for (const [x, y] of [[420, 140], [520, 46]]) { dgCirc(g, x, y, 5.4, '#ff6b8a'); dgText(g, 'H⁺', x, y, 6, '#fff', 'center', 800); }
   const gr = g.createLinearGradient(40, 0, 600, 0); ['#e8333b', '#f27a2b', '#f4c534', '#8fcf43', '#34b26a', '#2e9ad4', '#4c55c8', '#7a3fb8'].forEach((c, i, a) => gr.addColorStop(i / (a.length - 1), c));
   dgRect(g, 40, 196, 560, 22, 6, null); g.fillStyle = gr; g.fill();
   for (let p = 0; p <= 14; p += 1) { const x = 40 + p / 14 * 560; dgLine(g, [[x, 218], [x, 224]], DGC.soft, 1); if (p % 2 === 0) dgText(g, String(p), x, 234, 10, DGC.soft); }
   dgText(g, 'acidic', 44, 182, 11, '#ff9a9a', 'left', 700); dgText(g, 'neutral', 320, 182, 11, '#bfe8a8', 'center', 700); dgText(g, 'basic', 596, 182, 11, '#c0b0ff', 'right', 700);
   dgArrow(g, 210, 150, 40 + 5 / 14 * 560, 194, '#ff8fb0', 2); dgArrow(g, 470, 124, 40 + 7.2 / 14 * 560, 194, '#9ef6e6', 2);
   return;
  }
  if (o.mode === 'burst') {
   const path = () => dgRect(g, 30, 20, 580, 230, 34); path(); g.fillStyle = DGC.cyto; g.fill();
   dgNucleus(g, 500, 78, 58, 44, { band: 4 });
   dgMito(g, 140, 80, 96, 38, -.2);
   // a damaged mitochondrion being digested next to the leak (ragged outer edge)
   dgMito(g, 520, 200, 92, 36, .25, { worn: true }); for (let i = 0; i < 10; i++) dgCirc(g, 482 + i * 8, 186 + (i % 3) * 8, 3, DGC.cyto);
   g.beginPath(); g.arc(300, 150, 46, .5, 5.5); dgPath(g, DGC.lyso, DGC.lysoEdge, 2.5); // ruptured lysosome membrane
   dgText(g, '!', 290, 150, 30, '#ffd36b', 'center', 900);
   const r = dgSeeded(2); for (let i = 0; i < 18; i++) { const a = -.55 + r() * 1.1, d = 52 + r() * 110, x = 300 + Math.cos(a) * d, y = 150 + Math.sin(a) * d * .7; g.beginPath(); g.arc(x, y, 3.4, .5, 5.6); g.lineTo(x, y); g.closePath(); dgPath(g, '#ffc2d4'); }
   dgPlasmaMembrane(g, path, 4);
   dgLabel(g, 'digestive enzymes leaking out', 380, 168, 360, 238, 'left', 11);
   dgLabel(g, 'lysosome bursting', 266, 116, 200, 236, 'center', 11);
   return;
  }
  // autophagy: a double membrane wraps a worn-out part → autophagosome → fuses with a lysosome → enzymes digest it → ?
  dgMito(g, 72, 128, 84, 34, -.2, { worn: true }); dgText(g, 'worn-out\nmitochondrion'.split('\n')[0], 72, 186, 11, DGC.soft); dgText(g, 'mitochondrion', 72, 200, 11, DGC.soft);
  dgArrow(g, 122, 128, 146, 128, DGC.ink, 2.2);
  // phagophore: a cup of double membrane closing around it
  g.beginPath(); g.arc(196, 128, 46, .8, 5.48); dgPath(g, null, '#cfe3ff', 2.4); g.beginPath(); g.arc(196, 128, 40, .86, 5.42); dgPath(g, null, '#cfe3ff', 2.4); dgMito(g, 196, 128, 64, 28, -.2, { worn: true });
  dgText(g, 'membrane wraps it', 196, 196, 11, DGC.soft);
  dgArrow(g, 250, 128, 272, 128, DGC.ink, 2.2);
  dgCirc(g, 320, 128, 44, '#1e3f58', '#cfe3ff', 2.4); dgCirc(g, 320, 128, 38, null, '#cfe3ff', 2.4); dgMito(g, 320, 128, 60, 26, -.2, { worn: true }); // autophagosome (double membrane)
  dgText(g, 'autophagosome', 320, 196, 11, DGC.soft);
  dgArrow(g, 372, 128, 394, 128, DGC.ink, 2.2);
  dgLyso(g, 440, 104, 22); dgCirc(g, 448, 146, 30, '#5c2e44', '#cfe3ff', 2.2); dgMito(g, 448, 146, 42, 20, -.2, { worn: true }); for (let i = 0; i < 8; i++) { const a = i * .8; g.beginPath(); g.arc(448 + Math.cos(a) * 18, 146 + Math.sin(a) * 14, 2.6, .5, 5.6); g.lineTo(448 + Math.cos(a) * 18, 146 + Math.sin(a) * 14); g.closePath(); dgPath(g, '#ffc2d4'); }
  dgText(g, 'fuses with a lysosome', 444, 196, 11, DGC.soft);
  dgArrow(g, 486, 128, 520, 128, DGC.ink, 2.2); dgQ(g, 560, 128, 18);
  dgCaption(g, 'Recycling a worn-out part (autophagy)');
 },
 dna(g, o) {
  if (o.mode === 'replication') { // semi-conservative: each copy keeps one original strand and gains one new strand
   const old = '#3d7bf0', fresh = '#ff9a3c';
   dgHelix(g, 26, 214, 135, 22, { k: 4 * Math.PI / 214, c1: old, c2: old });
   dgText(g, 'original DNA', 110, 96, 12, DGC.ink, 'center', 750);
   dgCurve(g, 214, 113, 260, 110, 300, 62, old, 5); dgCurve(g, 214, 157, 260, 160, 300, 208, old, 5);
   dgSmoothClosed(g, dgBlobPts(232, 135, 18, 26, 3, .06, 10)); dgPath(g, '#5bd1b4', '#c9fff0', 2); dgLabel(g, 'helicase\n(unzips)', 232, 112, 232, 40, 'center', 10);
   dgLine(g, [[300, 62], [580, 62]], old, 5); dgLine(g, [[320, 96], [580, 96]], fresh, 5); for (let x = 330; x < 580; x += 14) dgLine(g, [[x, 66], [x, 92]], '#c9d6e8', 2.6);
   dgLine(g, [[300, 208], [580, 208]], old, 5); for (const [a, b] of [[320, 380], [390, 470], [480, 580]]) dgLine(g, [[a, 174], [b - 4, 174]], fresh, 5); for (let x = 330; x < 580; x += 14) dgLine(g, [[x, 178], [x, 204]], '#c9d6e8', 2.6);
   dgSmoothClosed(g, dgBlobPts(326, 96, 16, 12, 7, .08, 10)); dgPath(g, '#b68cff', '#e8dcff', 1.6); dgSmoothClosed(g, dgBlobPts(326, 174, 16, 12, 8, .08, 10)); dgPath(g, '#b68cff', '#e8dcff', 1.6);
   dgLabel(g, 'DNA polymerase', 342, 96, 420, 132, 'left', 10);
   dgText(g, 'copy 1', 600, 78, 12, DGC.ink, 'center', 750); dgText(g, 'copy 2', 600, 192, 12, DGC.ink, 'center', 750);
   dgRect(g, 26, 216, 214, 44, 8, '#0c2533e6', '#4b8c9a', 1); dgLine(g, [[40, 228], [70, 228]], old, 5); dgText(g, 'original strand', 78, 228, 11, DGC.ink, 'left'); dgLine(g, [[40, 248], [70, 248]], fresh, 5); dgText(g, 'newly built strand', 78, 248, 11, DGC.ink, 'left');
   return;
  }
  // base pairs between two antiparallel sugar-phosphate backbones; A–T held by 2 hydrogen bonds, G–C by 3
  const pairs = o.pairs, n = pairs.length, w = 44, gap = 18, x0 = 320 - (n * (w + gap) - gap) / 2, yT = 58, yB = 214;
  const rail = (y) => { dgLine(g, [[x0 - 30, y], [x0 + n * (w + gap) + 10, y]], '#7d93b0', 3); pairs.forEach((_, i) => { const x = x0 + i * (w + gap) + w / 2; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 - Math.PI / 2; g.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); } g.closePath(); dgPath(g, '#f4a742', '#ffe0a8', 1.2); if (i < n) dgCirc(g, x + (w + gap) / 2, y, 5, '#ffd84a', '#7a5a10', 1.2); }); };
  rail(yT); rail(yB);
  pairs.forEach(([a, b], i) => {
   const x = x0 + i * (w + gap), cxp = x + w / 2;
   dgLine(g, [[cxp, yT + 8], [cxp, 72]], '#cfe3ff', 2); dgLine(g, [[cxp, 200], [cxp, yB - 8]], '#cfe3ff', 2);
   dgRect(g, x, 72, w, 54, 5, BASE_COL[a], '#0b1424', 1.5); dgText(g, a, cxp, 99, 22, '#fff', 'center', 850);
   const blank = b === '?';
   dgRect(g, x, 146, w, 54, 5, blank ? '#102236' : BASE_COL[b], blank ? '#ffd36b' : '#0b1424', 1.5, blank ? [5, 4] : null); dgText(g, b, cxp, 173, 22, blank ? '#ffd36b' : '#fff', 'center', 850);
   if (!blank && a !== '?') { const nb = (a === 'G' || a === 'C') ? 3 : 2; for (let k = 0; k < nb; k++) { const bx = cxp + (k - (nb - 1) / 2) * 10; dgLine(g, [[bx, 128], [bx, 144]], '#e8f6ff', 1.6, [2, 2]); } }
  });
  if (o.marks) for (const [letter, i] of Object.entries(o.marks)) dgMark(g, letter, x0 + i * (w + gap) + w / 2, 240);
  dgText(g, '5′', x0 - 40, yT, 11, DGC.soft); dgText(g, '3′', x0 + n * (w + gap) + 20, yT, 11, DGC.soft); dgText(g, '3′', x0 - 40, yB, 11, DGC.soft); dgText(g, '5′', x0 + n * (w + gap) + 20, yB, 11, DGC.soft);
  dgText(g, 'sugar-phosphate backbone', x0 - 34, 34, 11, DGC.soft, 'left');
  dgCaption(g, '');
 },
 rna(g, o) {
  if (o.mode === 'compare') {
   dgRect(g, 30, 22, 280, 220, 12, '#10233a', '#3d7bf0', 2); dgRect(g, 330, 22, 280, 220, 12, '#1a1638', '#a86cff', 2);
   dgText(g, 'DNA', 170, 42, 18, '#a8c8ff', 'center', 850); dgText(g, 'RNA', 470, 42, 18, '#d4b8ff', 'center', 850);
   dgHelix(g, 60, 280, 78, 12, { k: .1 }); // double helix
   g.lineCap = 'round'; const sp = []; for (let i = 0; i <= 22; i++) sp.push([360 + i * 10, 78 + Math.sin(i * .6) * 8]); dgSmoothOpen(g, sp); dgPath(g, null, '#c08cff', 3.4); for (let i = 1; i < 22; i += 2) dgLine(g, [sp[i], [sp[i][0], sp[i][1] + 10]], '#e9dcff', 2); g.lineCap = 'butt';
   dgBases(g, 'ATGC', 92, 106, 34, 30, 6); dgBases(g, 'A?GC', 392, 106, 34, 30, 6);
   dgText(g, 'two strands (double helix)', 170, 158, 12, DGC.ink); dgText(g, 'one strand', 470, 158, 12, DGC.ink);
   dgText(g, 'sugar: deoxyribose', 170, 184, 12, DGC.soft); dgText(g, 'sugar: ribose', 470, 184, 12, DGC.soft);
   dgText(g, 'stays in the nucleus', 170, 210, 12, DGC.soft); dgText(g, 'can leave the nucleus', 470, 210, 12, DGC.soft);
   return;
  }
  if (o.mode === 'transcribe') { // RNA polymerase reads the template strand 3′→5′ and builds mRNA 5′→3′
   const t = o.template || 'TAC';
   dgSmoothClosed(g, dgBlobPts(320, 122, 190, 96, 13, .05, 18)); dgPath(g, 'rgba(70,140,220,.28)', '#7fb6ff', 2, [6, 4]);
   dgText(g, 'RNA polymerase', 320, 38, 12, '#9fd0ff', 'center', 750);
   dgLine(g, [[60, 170], [580, 170]], '#3d7bf0', 5); dgText(g, 'DNA template strand', 70, 190, 12, '#a8c8ff', 'left', 750); dgText(g, '3′', 48, 170, 11, DGC.soft); dgText(g, '5′', 594, 170, 11, DGC.soft);
   dgBases(g, t, 245, 122, 40, 40, 10); for (let i = 0; i < t.length; i++) dgLine(g, [[265 + i * 50, 162], [265 + i * 50, 170]], '#cfe3ff', 2);
   for (let i = 0; i < t.length; i++) dgLine(g, [[265 + i * 50, 104], [265 + i * 50, 120]], '#c9d6e8', 2, [3, 3]);
   dgBases(g, '???', 245, 62, 40, 40, 10); dgLine(g, [[200, 58], [400, 58]], '#c08cff', 4); dgText(g, 'new mRNA', 190, 58, 12, '#d4b8ff', 'right', 750); dgText(g, '5′', 410, 46, 11, DGC.soft);
   for (const [x, y, b] of [[470, 92, 'G'], [520, 120, 'U'], [490, 140, 'A'], [140, 90, 'C']]) { dgRect(g, x - 9, y - 9, 18, 18, 3, BASE_COL[b], '#0b1424', 1); dgText(g, b, x, y, 10, '#fff', 'center', 850); }
   dgText(g, 'free RNA nucleotides', 520, 70, 10, DGC.soft, 'center');
   dgCaption(g, 'Transcription');
   return;
  }
  if (o.mode === 'strands') {
   for (let i = 0; i < 40; i++) { const y = 40 + i * 4.6, a = Math.sin(i / 6) * 32; dgCirc(g, 120 + a, y, 2.6, '#3d7bf0'); dgCirc(g, 120 - a, y, 2.6, '#7aa8ff'); if (i % 4 === 0) dgLine(g, [[120 - a, y], [120 + a, y]], '#c9d6e8', 1.5); }
   g.beginPath(); for (let i = 0; i <= 30; i++) g.lineTo(320 + Math.sin(i / 5) * 22, 40 + i * 6); dgPath(g, null, '#a86cff', 4);
   'AUGCUA'.split('').forEach((b, i) => { const y = 52 + i * 29, x = 320 + Math.sin((y - 40) / 6 / 5) * 22; dgRect(g, x + 8, y - 8, 18, 16, 3, BASE_COL[b]); dgText(g, b, x + 17, y, 10, '#fff', 'center', 850); });
   const shapes = ['#ffd36b', '#7cf7df', '#ff8fb0', '#a8d4ff', '#c7f27a']; for (let i = 0; i < 7; i++) { const y = 46 + i * 28, x = 520 + (i % 2 ? 14 : -14); if (i) dgLine(g, [[520 + ((i - 1) % 2 ? 14 : -14), y - 28], [x, y]], '#cfe3ff', 2.5); dgCirc(g, x, y, 11, shapes[i % 5], '#0b1424', 1.5); }
   dgMarks(g, o.marks, { dna: [120, 140, 60, 236], rna: [320, 140, 380, 236], protein: [520, 140, 590, 236] });
   return;
  }
  // trio: mRNA (the message), tRNA (delivers amino acids), ribosome (made of rRNA + protein)
  const my = 202; dgLine(g, [[30, my + 10], [610, my + 10]], DGC.rna, 2.5); dgBases(g, 'AUGGGCUUU', 160, my, 22, 20, 2, true);
  dgText(g, '5′', 22, my + 10, 11, DGC.soft); dgText(g, '3′', 620, my + 10, 11, DGC.soft);
  dgRibosome(g, 231, 150, 104, 68, { alpha: .55 }); dgLine(g, [[130, my + 10], [332, my + 10]], DGC.rna, 2.5); dgBases(g, 'AUGGGCUUU', 160, my, 22, 20, 2, true);
  // ribosomal RNA visible through the cut-away: folded strands inside the subunits
  g.save(); dgSmoothClosed(g, dgBlobPts(231, 150 - 68 * .3, 104, 68 * .8, 21, .05, 14)); g.clip(); g.globalAlpha = .55; const rr = dgSeeded(14); for (let k = 0; k < 6; k++) { const pts = []; let px = 180 + rr() * 170, py = 110 + rr() * 50; for (let j = 0; j < 7; j++) { px += (rr() - .5) * 30; py += (rr() - .5) * 20; pts.push([px, py]); } dgSmoothOpen(g, pts); dgPath(g, null, '#ffc1cc', 1.4); } g.restore();
  const t1 = dgTRNA(g, 195, my - 16, 'UAC', 'Met', .8, { stride: 24, bw: 20 }), t2 = dgTRNA(g, 267, my - 16, 'CCG', 'Gly', .8, { stride: 24, bw: 20 });
  dgLine(g, [[t1.aa[0] + 10, t1.aa[1]], [t2.aa[0] - 10, t2.aa[1]]], DGC.aa, 3, [4, 3]);
  const named = !o.marks;
  if (named) { dgLabel(g, 'mRNA (message)', 520, my + 10, 560, 246, 'center', 11); dgLabel(g, 'tRNA (delivers amino acids)', 291, 152, 450, 60, 'left', 11); dgLabel(g, 'ribosome, built from rRNA', 150, 124, 90, 40, 'center', 11); }
  dgMarks(g, o.marks, { mrna: [520, my + 10, 560, 246], trna: [291, 152, 470, 60], rrna: [150, 124, 90, 50] });
 },
 mitosis(g, o) {
  const cellAt = (cx, cy, stage, r = 52) => dgMitosisCell(g, cx, cy, stage, r);
  if (o.mode === 'count') {
   cellAt(140, 128, 'metaphase', 62); dgText(g, '4 chromosomes', 140, 212, 13, DGC.ink, 'center', 750); dgText(g, 'parent cell', 140, 230, 11, DGC.soft);
   dgArrow(g, 220, 130, 300, 130, DGC.ink, 3); dgText(g, 'mitosis', 260, 112, 12, '#9ef6e6', 'center', 750);
   for (const [x, y] of [[400, 80], [520, 180]]) { dgCirc(g, x, y, 44, '#1c4a5c', DGC.cytoEdge, 3); dgEll(g, x, y, 22, 20, 0, '#3a2668', '#c4a6ff', 1.3); dgQ(g, x, y, 13); }
   dgText(g, 'daughter cells', 470, 252, 11, DGC.soft);
   return;
  }
  const cells = o.cells || [], n = cells.length, step = 600 / n;
  cells.forEach((st, i) => { const cx = 20 + step * (i + .5); cellAt(cx, 118, st, n > 3 ? 48 : 56); dgMark(g, 'ABCD'[i], cx, 228); });
 },
 crispr(g, o) {
  if (o.mode === 'guide') { // the guide RNA base-pairs with a DNA target strand running the opposite way (antiparallel)
   dgText(g, 'guide RNA', 120, 52, 13, '#d4b8ff', 'left', 750); dgBases(g, o.guide, 220, 36, 30, 30, 6); dgText(g, '5′', 206, 51, 10, DGC.soft); dgText(g, '3′', 412, 51, 10, DGC.soft);
   Object.entries(o.targets).forEach(([letter, seq], i) => { const y = 106 + i * 52; dgMark(g, letter, 186, y + 15); dgBases(g, seq, 220, y, 30, 30, 6); dgText(g, '3′', 206, y + 15, 10, DGC.soft); dgText(g, '5′', 412, y + 15, 10, DGC.soft); dgText(g, 'DNA target', 432, y + 15, 12, DGC.soft, 'left'); });
   dgCaption(g, 'Which DNA target pairs with the guide RNA?');
   return;
  }
  if (o.mode === 'cut') { // Cas9 clamps the DNA; the guide RNA pairs with one strand next to a PAM site
   const yT = 150, yB = 178;
   for (const [a, b] of [[24, 236], [404, 616]]) { dgLine(g, [[a, yT], [b, yT]], '#3d7bf0', 6); dgLine(g, [[a, yB], [b, yB]], '#3d7bf0', 6); for (let x = a + 8; x < b; x += 15) dgLine(g, [[x, yT + 4], [x, yB - 4]], '#c9d6e8', 2.4); }
   dgCurve(g, 236, yT, 320, yT - 40, 404, yT, '#3d7bf0', 6); dgLine(g, [[236, yB], [404, yB]], '#3d7bf0', 6); // the DNA is opened inside Cas9
   dgSmoothClosed(g, dgBlobPts(300, 128, 150, 88, 4, .06, 16)); dgPath(g, 'rgba(15,111,105,.62)', '#6bf4dc', 3); // Cas9 (two lobes)
   dgCurve(g, 300, 48, 296, 128, 300, 208, 'rgba(107,244,220,.45)', 2, [5, 4]);
   dgLine(g, [[250, yB - 12], [384, yB - 12]], '#c08cff', 5); for (let x = 256; x < 384; x += 12) dgLine(g, [[x, yB - 10], [x, yB - 4]], '#e9dcff', 2); // guide pairs with the target strand
   g.lineCap = 'round'; dgSmoothOpen(g, [[250, yB - 12], [214, 120], [236, 74], [280, 78], [300, 104]]); dgPath(g, null, '#c08cff', 5); g.lineCap = 'butt';
   dgRect(g, 406, yT - 9, 40, 18, 4, '#ffd36b88', '#ffd36b', 1.6); dgText(g, 'PAM', 426, yT - 22, 10, '#ffe39b', 'center', 800);
   dgQ(g, 392, 164, 14);
   dgLabel(g, 'Cas9 protein', 420, 70, 520, 40, 'left', 12); dgLabel(g, 'guide RNA', 236, 76, 130, 40, 'right', 12); dgLabel(g, 'DNA', 560, yB, 590, 230, 'center', 12); dgLabel(g, 'matching sequence', 318, yB - 12, 250, 238, 'center', 11);
   return;
  }
  // library: bacterial chromosome holding a CRISPR array — identical repeats (grey) between unique spacers copied from viruses
  dgRect(g, 146, 56, 448, 178, 89, '#2b5a3a', '#9ff2b4', 4); dgRect(g, 152, 62, 436, 166, 83, null, '#6fcf8b', 1.6); // membrane + cell wall
  const cols = ['#ff8f70', '#7cf7df', '#ffd36b', '#c08cff'];
  dgText(g, 'bacterium (no nucleus)', 370, 80, 12, '#cfffd9', 'center', 750);
  dgEll(g, 370, 150, 150, 46, 0, null, '#a9e7ff', 2.2); dgText(g, 'circular chromosome', 370, 210, 10, '#a9e7ff', 'center', 700);
  const ax = 236, ay = 104;
  for (let i = 0; i < 4; i++) { const x = ax + i * 58; g.beginPath(); g.moveTo(x, ay); g.lineTo(x + 8, ay - 9); g.lineTo(x + 16, ay); g.lineTo(x + 8, ay + 9); g.closePath(); dgPath(g, '#9aa8b8'); dgRect(g, x + 18, ay - 9, 38, 18, 3, cols[i]); }
  dgLabel(g, 'CRISPR array: saved virus DNA pieces', 330, 114, 370, 172, 'center', 11);
  if (o.mode === 'phage') {
   dgPhage(g, 92, 108, 1.4, .9);
   g.beginPath(); g.moveTo(130, 130); g.quadraticCurveTo(170, 150, 190, 110); g.quadraticCurveTo(215, 80, 240, 106); dgPath(g, null, cols[2], 3);
  } else {
   [[60, 40, 0], [70, 180, 2], [610, 30, 1], [612, 170, 3]].forEach(([x, y, c], i) => { dgPhage(g, x, y + 20, .7, (i - 1.5) * .2); dgRect(g, x - 9, y + 46, 18, 6, 2, cols[c]); });
   dgText(g, 'viruses from earlier attacks', 90, 252, 11, DGC.soft, 'left');
  }
 }
};
/* DNA double helix along a horizontal axis. Right-handed: the strand in front runs down-right ("\").
   o.open = [x0, x1] unwinds a bubble (transcription), o.k = twist rate, o.c1/o.c2 strand colors */
function dgHelix(g, x0, x1, y, amp, o = {}) {
 const k = o.k || .09, c1 = o.c1 || DGC.dna, c2 = o.c2 || DGC.dna2, step = 2;
 const bump = (x) => { if (!o.open) return 0; const [a, b] = o.open, e = 18; if (x < a - e || x > b + e) return 0; if (x < a) return (x - a + e) / e; if (x > b) return (b + e - x) / e; return 1; };
 const s1 = (x) => { const w = bump(x); return (1 - w) * (y - amp * Math.cos(k * x)) + w * (y - (o.openAmp || amp * 1.6)); };
 const s2 = (x) => { const w = bump(x); return (1 - w) * (y + amp * Math.cos(k * x)) + w * (y + (o.openAmp || amp * 1.6)); };
 const seg = (f, front, col, lw) => { for (let x = x0; x < x1; x += step) { const inFront = Math.sin(k * (x + step / 2)) > 0 === front; if (bump(x) > .5 ? front : inFront) dgLine(g, [[x, f(x)], [x + step, f(x + step)]], col, lw); } };
 seg(s1, false, c1, 3.4); seg(s2, true, c2, 3.4); // back halves
 for (let x = x0 + 4; x < x1; x += 7) { const w = bump(x); if (w < .2) dgLine(g, [[x, s1(x)], [x, s2(x)]], '#c9d6e8', 1.6); else if (w > .8) { dgLine(g, [[x, s1(x)], [x, s1(x) + 6]], '#c9d6e8', 1.6); dgLine(g, [[x, s2(x)], [x, s2(x) - 6]], '#c9d6e8', 1.6); } }
 seg(s1, true, c1, 3.6); seg(s2, false, c2, 3.6); // front halves
}
function drawDiagram(canvas, name, o) {
 const g = canvas.getContext('2d'); g.setTransform(canvas.width / DGW, 0, 0, canvas.height / DGH, 0, 0); g.clearRect(0, 0, DGW, DGH);
 dgBg(g); (DIAGRAMS[name] || (() => {}))(g, o || {});
}
