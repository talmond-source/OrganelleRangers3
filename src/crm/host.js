/* ================= OR3 host for the Cell Rescue missions (replaces embed.js and the mission/index.html frame) =================
   The mission rules are Cell Rescue's own code, unchanged; this file starts one mission inside Organelle Rangers'
   page and swaps the look to OR3's: the fighter sprites, the painted Domain rooms, OR3's audio. */
const HOST = { o: null, sent: false, rating: false };
save = function () {};                                     // the story keeps its own save
const HR = 3;                                              // hi-res atlas: 3x Cell Rescue's 128 x 112 frame
/* Cell Rescue frame order (0 idle, 1-3 run, 4-7 punch, 8-10 kick, 11 air, 12-14 blaster, 15 hurt) is OR3's main sheet order */
function or3Atlas(id) {
  const sheet = SPR.img[id]; if (!sheet) return null; const M = SPRITE_META_OR3, [cw, ch] = M.cell, k = 74 / M.target * HR;
  return Array.from({ length: 16 }, (_, i) => {
    const out = makeCanvas(128 * HR, 112 * HR), g = out.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    let src = sheet, f = i; if (i === 15 && SPR.extra[id]) { src = SPR.extra[id]; f = 1; }   // hurt: the extra sheet's hit pose
    g.drawImage(src, (f % 4) * cw, Math.floor(f / 4) * ch, cw, ch, 64 * HR - cw / 2 * k, 102 * HR - M.base * k, cw * k, ch * k);
    out.hr = true; return out; });
}
function or3Portrait(id) {
  const im = SPR.port[id]; if (!im) return null; const out = makeCanvas(120, 160), g = out.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; const s = Math.max(120 / im.naturalWidth, 160 / im.naturalHeight);
  g.drawImage(im, (120 - im.naturalWidth * s) / 2, 0, im.naturalWidth * s, im.naturalHeight * s); return out;
}
/* a Domain room as a seamless strip: the painting, then its mirror image, so the side-scrolling parallax never shows a seam */
function roomStrip(img) {
  const h = 540, w = Math.round(h * img.naturalWidth / img.naturalHeight), c = makeCanvas(w * 2, h), g = c.getContext('2d');
  g.drawImage(img, 0, 0, w, h); g.save(); g.translate(w * 2, 0); g.scale(-1, 1); g.drawImage(img, 0, 0, w, h); g.restore();
  const one = makeCanvas(w, h); one.getContext('2d').drawImage(img, 0, 0, w, h); one.strip = c; return one;   // single-screen modes draw the painting once; the side-scroller uses .strip
}
let enemyArt = null;
async function loadMissionArt() {
  if (enemyArt) return enemyArt;
  enemyArt = (async () => {
    await loadAtlas('bacteria', 4, 3, 48);
    for (const [family, info] of Object.entries(FAMILY)) { if (family === 'bacteria') continue; if (ASSETS[family + '-sheet']) await loadAtlas(family, 4, 3, info.height); else atlases[family] = atlases.bacteria.map((c) => filtered(c, info.placeholder)); }
    await loadAtlas('phage', 4, 2, 104);
    if (ASSETS['crisprmech-sheet']) { const im = await readImage(ASSETS['crisprmech-sheet']); atlases.crisprmech = Array.from({ length: 16 }, (_, i) => { const o = makeCanvas(192, 168); o.getContext('2d').drawImage(im, (i % 4) * 192, Math.floor(i / 4) * 168, 192, 168, 0, 0, 192, 168); return o; }); }
    if (ASSETS['phagefib-sheet']) await loadAtlas('phagefib', 4, 2, 104);
    for (const r of RANGERS) { atlases[r.id] = or3Atlas(r.id) || atlases.bacteria; portraits[r.id] = or3Portrait(r.id); }
    for (const name of ['environment', 'archive', 'membranes']) if (STAGE_ART[name]) environments[name] = STAGE_ART[name];
  })();
  return enemyArt;
}
/* Top-down missions (Ring Defense, Detox Spray): the Ranger's own top-down sheet (crm/art/ID-td.webp, 4x4 cells of 160px:
   rows face down, up, right; row 4 = firing down / up / right and a dash) and a painted floor (crm/art/ID-floor.webp). */
async function loadTopDown(id) {
  try { if (ASSETS[id + '-td'] && !TDART[id]) TDART[id] = await readImage(ASSETS[id + '-td']); } catch (_) {}
  try { if (ASSETS[id + '-floor'] && !TDFLOOR[id]) TDFLOOR[id] = await readImage(ASSETS[id + '-floor']); } catch (_) {}
}
const plainTdRanger = tdRanger;
tdRanger = function (x, y, face, frame, sc, alpha = 1) {
  const sh = world && world.shooter, art = TDART[ranger.id], p = sh && sh.p;
  if (!art || !p || ![SHOOTERS.mito, SHOOTERS.smoother, SHOOTERS.lysosome].includes(sh.def)) return plainTdRanger(x, y, face, frame, sc, alpha);
  // he faces the way he last moved; while spraying, the way he sprays; a punch lands left or right (the hit test is sideways)
  if (p._lx !== undefined) { const dx = p.x - p._lx, dy = p.y - p._ly; if (Math.hypot(dx, dy) > .15) p._mv = clock; if (Math.hypot(dx, dy) > .15) p._d = Math.abs(dx) > Math.abs(dy) * 1.1 ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u'); }
  p._lx = p.x; p._ly = p.y;
  let d = p._d || 'd';
  if (frame === 13 && p.dir) { const [vx, vy] = p.dir; d = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'r' : 'l') : (vy > 0 ? 'd' : 'u'); }
  const punch = frame >= 4 && frame <= 7; if (punch) d = face > 0 ? 'r' : 'l';
  const row = d === 'd' ? 0 : d === 'u' ? 1 : 2; let r = row, col;
  if (frame === 13) { r = 3; col = row; } else if (frame === 11) { r = 3; col = 3; } else if (punch) col = 3; else if (!(clock - (p._mv || -9) < .12)) col = 0; else col = [1, 0, 2, 0][Math.floor(p.walk || 0) % 4];   // walking while he is actually moving
  const k = sc * .62, g = ctx; g.fillStyle = '#03060c77'; g.beginPath(); g.ellipse(x, y + 1, 30 * sc, 8 * sc, 0, 0, 7); g.fill();
  g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.globalAlpha = alpha; g.translate(x, y); if (d === 'l') g.scale(-1, 1);
  g.drawImage(art, col * 160, r * 160, 160, 160, -80 * k, -150 * k, 160 * k, 160 * k); g.restore();
};
const plainTdFloor = tdFloor;
tdFloor = function (c0, c1, speck) { const f = ranger && TDFLOOR[ranger.id]; if (f) { ctx.drawImage(f, 0, 0, W, H); return; } return plainTdFloor(c0, c1, speck); };
/* the mission's room: its Ranger's Domain painting when there is one */
async function roomFor(id) {
  try { if (typeof domainArt === 'function') await domainArt(id); const im = DOMAIN_IMG[id] && DOMAIN_IMG[id].bg; if (im && im.naturalWidth) return roomStrip(im); } catch (_) {}
  return null;
}
const report = (type) => {
  if (HOST.sent || HOST.rating) return; if (type !== 'done') return send(type);
  HOST.rating = true; const stars = arcadeStars(world?.shooter), mins = Math.floor(run.seconds / 60), secs = String(Math.round(run.seconds % 60)).padStart(2, '0');
  mode = 'complete'; keys.clear(); taps.clear(); tone(660, .12, 'triangle'); setTimeout(() => tone(880, .18, 'triangle'), 140);
  showModal('MISSION COMPLETE', '★'.repeat(stars) + '☆'.repeat(3 - stars), 'Score ' + run.score + ' · Time ' + mins + ':' + secs + (run.retries ? ' · ' + run.retries + ' rewind' + (run.retries > 1 ? 's' : '') : '') + '. ' + (stars === 3 ? 'Perfect run!' : 'Fewer mistakes earns more stars.') + ' Your stars show on the story map.', [['Back to the story', () => { $('overlay').hidden = true; send('done', stars); }]]);
};
function send(type, stars) {
  if (HOST.sent) return; HOST.sent = true; mode = 'idle'; keys.clear(); taps.clear(); $('screen').hidden = true; CRROOT.classList.remove('playing');
  const o = HOST.o; HOST.o = null; if (o && o.done) o.done(type === 'done' ? { type, answers: run.answers, score: run.score, seconds: Math.round(run.seconds), ranger: ranger.id, stars } : { type });
}
const plainMakeWorld = makeWorld;
makeWorld = function (i) { const w = plainMakeWorld(i), def = ARCADE[ranger.id + ':' + i]; return def ? arcadeSetup(w, def) : w; };   // arcade versions of the errand missions
const playZone = loadZone;
loadZone = function (i) { if (!HOST.o || i !== HOST.o.zone) return report('done'); playZone(i); if (HOST.room) environment = HOST.room; };   // leaving the zone ends the mission
finishMission = function () { report('done'); };
goHome = function () { report('quit'); };
const firstTalk = talk;
talk = function (lines, done) {
  const o = HOST.o; if (o && o.lines && !o.told) { o.told = true; lines = o.lines.concat(lines); }
  const def = world?.shooter?.def; if (o && def && Object.values(ARCADE).includes(def) && !o.arcadeTold) { o.arcadeTold = true; lines = [[ranger.id, def.line], ['crispr', def.controls]]; }
  return firstTalk(lines, done);
};
pause = function () {
  if (mode === 'play') { mode = 'pause'; showModal('PAUSED', ranger.title, 'Take a breather. The mission will wait.', [['Resume', () => { $('overlay').hidden = true; mode = 'play'; canvas.focus(); }], ['Restart mission', () => { HOST.o.told = HOST.o.arcadeTold = false; loadZone(HOST.o.zone); }], ['Save & story map', () => report('quit')]]); }
  else if (mode === 'pause') { $('overlay').hidden = true; mode = 'play'; canvas.focus(); }
};
/* touchscreens: Cell Rescue's own on-screen controls, shown exactly where OR3 shows its touch pad (and nowhere else) */
const plainSetTouch = setTouch;
setTouch = function (on) { plainSetTouch(!!(typeof TOUCH !== 'undefined' && TOUCH) && on); };
touchUI.on = null; setTouch(true);
/* while someone talks or a panel is open the controls get out of the way; the base-pair and aiming missions are played by touching the picture */
(() => { const sp = $('speech'), ov = $('overlay');
  const sync = () => { CRROOT.classList.toggle('talking', !sp.hidden || !ov.hidden); CRROOT.classList.toggle('bases', !!(world && world.shooter && world.shooter.def === ARCADE['dna:0']));
    CRROOT.classList.toggle('panelTop', !!(world && (world.clash || (world.fin && /^type/.test(world.fin.phase)))));   // a question or letter panel fills the top: pop-ups drop to the bottom
    CRROOT.classList.toggle('wheel', !!(world && world.shooter && (world.shooter.phase === 'build' || [SHOOTERS.ribosome, SHOOTERS.mitosis, SHOOTERS.mito, SHOOTERS.smoother, SHOOTERS.lysosome, ARCADE['dna:0']].includes(world.shooter.def)))); };
  new MutationObserver(sync).observe(sp, { attributes: true, attributeFilter: ['hidden'] }); new MutationObserver(sync).observe(ov, { attributes: true, attributeFilter: ['hidden'] }); setInterval(sync, 150); sync();
  sp.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; e.preventDefault(); nextLine(); }); })();
mode = 'idle';
last = performance.now(); requestAnimationFrame(tick);
return {
  /* o = { mission: Ranger id, zone, name, lines, done(result) } */
  async start(o) {
    const i = RANGERS.findIndex((r) => r.id === o.mission); if (i < 0) { o.done && o.done({ type: 'error' }); return; }
    HOST.o = o; HOST.sent = false; HOST.rating = false;
    try { if (typeof AUDIO !== 'undefined') { if (AUDIO.ctx) audioContext = AUDIO.ctx; muted = !AUDIO.on; } } catch (_) {}
    await loadMissionArt(); await loadTopDown(o.mission); HOST.room = await roomFor(o.mission);
    selected = i; ranger = RANGERS[i]; profile.name = o.name || 'Ranger';
    run = { id: Date.now(), seconds: 0, answers: [], retries: 0, score: 0 };
    $('screen').hidden = false; CRROOT.classList.add('playing'); last = performance.now();
    playZone(o.zone); if (HOST.room) environment = HOST.room; canvas.focus();
  },
  quit() { if (HOST.o) send('quit'); },
  _probe(code) { return eval(code); },   // test scripts read the mission's state (tools/_crm*.js)
};
