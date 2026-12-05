/* ================= Menu backdrops: the title parade and the character-select showcase ================= */
const INTRO = {
  phase: "logo", on: false, t: 0,
  init() {}, show(on) { this.on = on; }, start() { this.phase = "cine"; this.natural = false; this.t = 0; CINE.start(); }, toLogo() { this.phase = "logo"; },
  update(dt) {
    if (!this.on) return;
    if (this.phase === "cine") { if (CINE.update(dt)) { this.phase = "logo"; this.natural = true; } return; }
    this.t += dt; const t = this.t, g = VIEW.x;
    VIEW.camX = Math.sin(t * 0.08) * 1.5; VIEW.S = 104; VIEW.setStage("environment"); VIEW.begin(dt);
    g.save(); g.fillStyle = "rgba(4,6,18,.45)"; g.fillRect(0, 0, VIEW_W, VIEW_H); g.restore();
    // the Phage looms over the city
    if (SPR.img.phage) { g.save(); g.globalAlpha = 0.5; drawFrame(g, "phage", 0, VIEW.camX + 3.2, 0.6 + Math.sin(t * 0.9) * 0.08, -1, { scale: 1.6, silhouette: "#3a1758" }); g.restore(); }
    // every Ranger runs past in a loop
    const ids = ROSTER.map((r) => r.id), spacing = 1.35, loop = (ids.length + 3) * spacing;
    ids.forEach((id, i) => { const x = ((i * spacing + t * 1.6) % loop) - loop / 2 + VIEW.camX; const hop = (Math.floor(t / 2.4) + i) % 6 === 0; const lift = hop ? Math.abs(Math.sin((t % 2.4) / 2.4 * Math.PI)) * 0.7 : 0;
      const fr = hop ? 11 : [1, 2, 3, 2][Math.floor(t * 10 + i * 1.7) % 4];
      g.save(); g.globalAlpha = 0.45; g.fillStyle = "#000"; g.beginPath(); g.ellipse(VIEW.sx(x), FLOOR_Y + 3, 0.4 * VIEW.S, 0.06 * VIEW.S, 0, 0, TAU); g.fill(); g.restore();
      drawFrame(g, id, fr, x, lift, 1, { scale: 0.62 }); });
    VIEW.end(dt);
  },
};
const SHOW = {
  parts: new Particles2D(), picks: ["atp", null], t: 0, on: false,
  setVisible(on) { this.on = on; },
  update(dt) {
    if (!this.on) return; this.t += dt; const t = this.t, g = VIEW.x, id = this.picks[0]; if (!id) return;
    VIEW.camX = 0; VIEW.S = 118; VIEW.setStage("membranes"); VIEW.begin(dt);
    g.save(); g.fillStyle = "rgba(4,6,18,.5)"; g.fillRect(0, 0, VIEW_W, VIEW_H); g.restore();
    // Single Player shows your pick on the left; Versus adds Player 2's on the right, facing in
    for (let p = 0; p < 2; p++) { const pid = this.picks[p]; if (!pid) continue; const info = BYID[pid], x = p ? 3.05 : -3.05, face = p ? -1 : 1, fl = this.flashP === p && this.flashT > 0 ? this.flashT : 0;
    const cx = VIEW.sx(x), cy = VIEW.sy(1.0), gr = g.createRadialGradient(cx, cy, 10, cx, cy, 2.2 * VIEW.S); gr.addColorStop(0, rgba(info.hex, 0.45)); gr.addColorStop(1, rgba(info.hex, 0)); g.fillStyle = gr; g.fillRect(cx - 300, cy - 300, 600, 600);
    // showcase: idle, then a quick punch, a kick, a hop and a power stance
    const k = (t + p * 2.3) % 4.6, seq = [[2.2, 0], [2.32, 4], [2.44, 5], [2.62, 6], [2.74, 7], [2.88, 8], [3.16, 9], [3.3, 10], [3.5, 11], [4.0, 8], [4.1, 0]];
    let fr = 0; for (const [end, f] of seq) if (k < end) { fr = k < 2.2 ? 0 : f; break; }
    g.save(); g.fillStyle = "rgba(0,0,0,.5)"; g.beginPath(); g.ellipse(cx, FLOOR_Y + 3, 0.6 * VIEW.S, 0.09 * VIEW.S, 0, 0, TAU); g.fill(); g.restore();
    drawFrame(g, pid, fr, x, 0, face, { scale: 1.05, squash: fr ? 1 : 1 + Math.sin(t * 3) * 0.008, flash: fl }); }
    if (this.flashT > 0) this.flashT -= dt;
    this.parts.update(dt); this.parts.draw(g);
    VIEW.end(dt);
  },
  lockFx(id, p = 0) { this.flashT = 0.25; this.flashP = p; this.parts.boom(V3(p ? 3.05 : -3.05, 0, 0), BYID[id].hex, 0.9); },
};
/* portraits for menus and the HUD: the approved Ranger art, plus the Phage's head from its sheet */
const PORTRAITS = {};
function makePortraits() {
  for (const r of ROSTER) {
    // 512 px (was 256): the story cards and select tiles show these large, and the art itself is ~400 px wide now
    const N = 512, img = SPR.port[r.id], c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
    const bg = g.createLinearGradient(0, 0, 0, N); bg.addColorStop(0, r.dark || "#1b1530"); bg.addColorStop(1, "#05040a"); g.fillStyle = bg; g.fillRect(0, 0, N, N);
    if (img) { const s = N / img.width * 1.25; g.drawImage(img, N / 2 - img.width * s / 2, N / 32, img.width * s, img.height * s); }
    PORTRAITS[r.id] = c.toDataURL();
  }
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); g.fillStyle = "#1a0d24"; g.fillRect(0, 0, 256, 256);
  const M = SPRITE_META, img = SPR.img.phage; g.drawImage(img, 0, 0, M.phageCell[0], M.phageCell[1], -150, -20, M.phageCell[0] * 1.4, M.phageCell[1] * 1.4); PORTRAITS.phage = c.toDataURL();
}
