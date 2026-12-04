/* ================= Fight engine: fighters, moves, hits, meter, health bars, CPU ================= */
const FPS = 60, DT = 1 / FPS, GRAV = 34, HALF = 9.0, MAXSEP = 7.6;
const BAR_HP = 100;

/* ---------- input ---------- */
const KEYMAP = {
  p1: { left: "KeyA", right: "KeyD", up: "KeyW", down: "KeyS", punch: "KeyF", kick: "KeyG", special: "KeyH", block: "KeyR", ult: "KeyT" },
  p2: { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", punch: "KeyK", kick: "KeyL", special: "Semicolon", block: "KeyO", ult: "KeyP" },
};
const KEYS = new Set();
addEventListener("keydown", (e) => { if (e.target && e.target.closest && e.target.closest("input,textarea")) return; KEYS.add(e.code); if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault(); });
addEventListener("keyup", (e) => KEYS.delete(e.code));
addEventListener("blur", () => KEYS.clear());
/* ---------- touch pad (phones and tablets) ---------- */
const TOUCH = (() => { const q = new URLSearchParams(location.search); return q.has("touch") || (!q.has("nopad") && (matchMedia("(pointer: coarse)").matches || "ontouchstart" in window) && /Android|iPhone|iPad|iPod|Mobi|Silk/.test(navigator.userAgent + (navigator.maxTouchPoints > 1 ? " iPad" : ""))); })();
function padPress(code, down) { if (down) { if (KEYS.has(code)) return; KEYS.add(code); if (typeof APP !== "undefined") { const menu = APP.mode !== "fight"; APP.key({ code: menu && code === "KeyX" ? "Escape" : code, repeat: false, preventDefault() {} }); } } else KEYS.delete(code); }
function initPad() {
  if (!TOUCH) return; document.body.classList.add("touch"); const pad = document.getElementById("pad"); pad.hidden = false;
  const dp = document.getElementById("dpad"), DIRS = { u: "ArrowUp", d: "ArrowDown", l: "ArrowLeft", r: "ArrowRight" };
  // only touch the page when the direction actually changes, and measure the pad only when the screen changes size (both were done on every finger movement)
  const arrows = {}; for (const k in DIRS) arrows[k] = dp.querySelector("." + k); let held = "", rect = null; addEventListener("resize", () => (rect = null)); addEventListener("orientationchange", () => (rect = null));
  const setDir = (on) => { const key = (on.u ? "u" : "") + (on.d ? "d" : "") + (on.l ? "l" : "") + (on.r ? "r" : ""); if (key === held) return; held = key; for (const k in DIRS) { padPress(DIRS[k], !!on[k]); arrows[k].classList.toggle("on", !!on[k]); } };
  const aim = (e) => { const r = rect || (rect = dp.getBoundingClientRect()), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; if (Math.hypot(x, y) < 0.11) return setDir({}); const a = Math.atan2(y, x), s = Math.round(a / (Math.PI / 4)); setDir({ r: s >= -1 && s <= 1, l: s >= 3 || s <= -3, d: s >= 1 && s <= 3, u: s <= -1 && s >= -3 }); };
  dp.addEventListener("pointerdown", (e) => { rect = null; try { dp.setPointerCapture(e.pointerId); } catch (_) {} aim(e); e.preventDefault(); }); dp.addEventListener("pointermove", (e) => { if (e.buttons || e.pointerType === "touch") aim(e); });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) dp.addEventListener(ev, () => setDir({}));
  pad.querySelectorAll("[data-k]").forEach((b) => { const codes = b.dataset.k.split(","); const up = () => { b.classList.remove("on"); codes.forEach((c) => padPress(c, false)); };
    b.addEventListener("pointerdown", (e) => { try { b.setPointerCapture(e.pointerId); } catch (_) {} b.classList.add("on"); codes.forEach((c) => padPress(c, true)); if (navigator.vibrate) navigator.vibrate(8); e.preventDefault(); }); for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(ev, up); });
  document.addEventListener("contextmenu", (e) => e.preventDefault()); document.addEventListener("gesturestart", (e) => e.preventDefault());
}
/* draw every sheet a fighter uses once into a tiny canvas, so the browser decodes and uploads them before the fight instead of mid-combo */
const WARMED = new Set();
function warmSheets(ids) {
  let c; try { c = document.createElement("canvas").getContext("2d"); } catch (_) { return; } if (!c) return; c.canvas.width = c.canvas.height = 2;
  for (const id of ids) { if (!id || WARMED.has(id)) continue; WARMED.add(id);
    for (const im of [SPR.img[id], SPR.extra[id], SPR.motion[id], SPR.flow[id], SPR.sword[id], SPR.port[id]]) if (im && im.naturalWidth) { try { if (im.decode) im.decode().catch(() => {}); c.drawImage(im, 0, 0, 2, 2); } catch (_) {} } }
}
class KeyCtrl {
  constructor(map) { this.map = map; this.prev = {}; this.cur = {}; }
  read() { const c = {}; for (const k in this.map) c[k] = KEYS.has(this.map[k]); this.pressed = {}; for (const k in c) this.pressed[k] = c[k] && !this.prev[k]; this.prev = c; this.cur = c; return c; }
}
/* Single-player controls, early-arcade simple: arrows to move, two attack buttons, space for the Megaform.
   Both attack buttons together = special. Hold away from the opponent to block. */
class PlayerCtrl {
  constructor(src) { this.prev = {}; this.pend = { punch: 0, kick: 0 }; this.cur = {}; this.pressed = {}; this.src = src || null; } // src: another player's buttons (Versus Player 2's controller)
  read(game, me) {
    const K = (...c) => c.some((k) => KEYS.has(k)), h = this.src && this.src();
    const raw = this.src ? { left: !!(h && h.left), right: !!(h && h.right), up: !!(h && h.up), down: !!(h && h.down), punch: !!(h && h.punch), kick: !!(h && h.kick), ult: !!(h && h.ult), special: !!(h && h.special) }
      : { left: K("ArrowLeft"), right: K("ArrowRight"), up: K("ArrowUp"), down: K("ArrowDown"), punch: K("KeyZ", "KeyA", "PadPunch"), kick: K("KeyX", "KeyS", "PadKick"), ult: K("Space", "PadUlt"), special: K("PadSpecial") };
    const edge = {}; for (const k in raw) edge[k] = raw[k] && !this.prev[k]; this.prev = raw;
    const c = { left: raw.left, right: raw.right, up: raw.up, down: raw.down, ult: raw.ult }, pr = { up: edge.up, ult: edge.ult };
    if (edge.punch) this.pend.punch = 4; if (edge.kick) this.pend.kick = 4;
    if (edge.special || (this.pend.punch > 0 && this.pend.kick > 0) || (edge.punch && raw.kick) || (edge.kick && raw.punch)) { pr.special = c.special = true; this.pend.punch = this.pend.kick = 0; }
    else for (const b of ["punch", "kick"]) if (this.pend[b] > 0 && --this.pend[b] === 0) pr[b] = c[b] = true;
    if (me && game && game.proj) { const away = me.face > 0 ? "left" : "right"; if (raw[away]) { const o = me.opp;
        const threat = (o.state === "attack" && o.move && Math.abs(o.x - me.x) < (o.move.special ? 7 : 2.6)) || game.proj.some((p) => p.owner !== me.slot && Math.abs(p.x - me.x) < 4 && Math.sign(p.vx) === Math.sign(me.x - p.x));
        if (threat) { c.block = true; c[away] = false; } } }
    this.cur = c; this.pressed = pr; return c;
  }
}
class NullCtrl { read() { this.cur = {}; this.pressed = {}; return this.cur; } }

/* ---------- melee move table ---------- */
// reach = [near, far] in front of the body; ys = [low, high] relative to the attacker's feet; frames at 60 fps
const MELEE = {
  jab: { basic: true, hitstop: 3, clip: ["jab", 4, 12, 26], start: 5, act: 3, rec: 10, dmg: 5, reach: [0.15, 1.08], ys: [1.15, 1.75], hs: 14, bs: 8, push: 2.2, level: "high", sfx: "jab" },
  kick: { basic: true, hitstop: 3, clip: ["kick", 5, 19, 44], start: 8, act: 4, rec: 15, dmg: 7, reach: [0.2, 1.38], ys: [0.75, 1.55], hs: 17, bs: 10, push: 3.2, level: "mid", sfx: "kick" },
  upper: { basic: true, hitstop: 4, clip: ["upper", 0, 9, 34], start: 8, act: 5, rec: 22, dmg: 11, reach: [0.1, 1.0], ys: [0.6, 2.3], hs: 30, bs: 12, push: 1.5, level: "mid", launch: [2.2, 11.5], sfx: "heavy", crouchStart: true },
  sweep: { basic: true, hitstop: 4, clip: ["sweep", 4, 22, 50], start: 9, act: 4, rec: 22, dmg: 8, reach: [0.2, 1.48], ys: [0, 0.45], hs: 30, bs: 10, push: 1, level: "low", trip: true, sfx: "kick", crouchStart: true },
  jkick: { basic: true, hitstop: 3, clip: ["jkick", 8, 17, 17], start: 4, act: 99, rec: 0, dmg: 8, reach: [0, 1.15], ys: [-0.3, 1.0], hs: 16, bs: 10, push: 2.5, level: "overhead", air: true, sfx: "kick" },
  jpunch: { basic: true, hitstop: 3, clip: ["cross", 6, 16, 16], upperOnly: true, start: 3, act: 99, rec: 0, dmg: 7, reach: [0, 1.0], ys: [0.2, 1.4], hs: 15, bs: 9, push: 2, level: "overhead", air: true, sfx: "jab" },
};

/* ---------- animation helpers ---------- */
// map move frame f onto a mocap clip: wind-up a->pk over S frames, ease through the peak for A frames, recover pk->e over R frames
function strikeF(f, S, A, R, a, pk, e) { if (f < S) return a + (pk - a) * (f / Math.max(1, S)); if (f < S + A) return pk + Math.min(1.5, (f - S) * 0.25); return Math.min(e, pk + 1.5 + (e - pk - 1.5) * Math.min(1, (f - S - A) / Math.max(1, R))); }
// Basic attacks reach the contact pose on the first active frame, then
// follow through continuously into recovery.
function meleeFrame(frame, move) {
  const [, first, contact, last] = move.clip;
  if (frame <= move.start) return lerp(first, contact, frame / move.start);
  const activeEnd = move.start + move.act;
  const follow = Math.min(last, contact + move.act * 0.3);
  if (frame <= activeEnd) return lerp(contact, follow, (frame - move.start) / move.act);
  const recovery = clamp((frame - activeEnd) / move.rec);
  return lerp(follow, last, recovery * (2 - recovery));
}
const STANCE_YAW = 0.38; // turn the chest a little toward the camera, Injustice-style

/* ---------- fighter ---------- */
class Fighter {
  constructor(game, id, slot, ctrl) {
    this.game = game; this.id = id; this.slot = slot; this.ctrl = ctrl; this.info = BYID[id];
    this.kit = KITS[id]; this.reset(slot === 0 ? -2.6 : 2.6);
    this.meter = 0; this.bars = 2; this.hp = BAR_HP; this.dispHp = BAR_HP; this.ghostHp = BAR_HP;
  }
  reset(x) {
    this.x = x; this.y = 0; this.vx = 0; this.vy = 0; this.face = this.slot === 0 ? 1 : -1; this.state = "idle"; this.st = 0; this.move = null; this.hitDone = false;
    this.stun = 0; this.inv = 0; this.cool = {}; this.buff = {}; this.combo = 0; this.walkPh = 0; this.stunImmune = 0; this.armor = 0; this.chain = 1; this.lastHitBy = null;
  }
  get opp() { return this.game.f[1 - this.slot]; }
  get grounded() { return this.y <= 0.0001; }
  canAct() { return ["idle", "walk", "crouch", "block", "cblock"].includes(this.state); }
  set(state) { this.state = state; this.st = 0; }
  hurt() { // hurtbox [x0,x1,y0,y1]
    if (this.state === "down" || this.state === "getup" || this.inv > 0 || this.state === "ko") return null;
    const crouching = ["crouch", "cblock"].includes(this.state) || (this.state === "attack" && this.move && this.move.crouchStart && this.st < this.move.start);
    const h = crouching ? 1.15 : this.state === "air" ? 1.4 : 1.85;
    return [this.x - 0.34, this.x + 0.34, this.y + (this.state === "air" ? 0.2 : 0), this.y + h];
  }
  startMove(mv) { this.move = mv; this.hitDone = false; this.set("attack"); if (mv.special && !mv.ult && !mv.noCopy) this.lastSpecial = mv; if (mv.onStart) mv.onStart(this); }
  /* ------------- per-frame ------------- */
  step() {
    const g = this.game, c = this.ctrl.cur || {}, pr = this.ctrl.pressed || {};
    const fwd = this.face > 0 ? c.right : c.left, back = this.face > 0 ? c.left : c.right;
    this.st++; if (this.inv > 0) this.inv--; if (this.stunImmune > 0) this.stunImmune--;
    for (const k in this.cool) if (this.cool[k] > 0) this.cool[k]--;
    for (const k in this.buff) if (this.buff[k] > 0) this.buff[k]--;
    if (this.kit.tick) this.kit.tick(this);
    if (g.phase !== "fight") { this.physics(); return; }
    // face the opponent when free
    if (this.canAct() && this.grounded) this.face = this.opp.x >= this.x ? 1 : -1;
    switch (this.state) {
      case "idle": case "walk": case "crouch": case "block": case "cblock": {
        if (pr.ult && this.meter >= 100 && this.kit.ult && !g.noUlt) { this.startMove(this.kit.ult); break; }
        if (pr.special) { const dir = c.down ? "down" : fwd ? "fwd" : back ? "back" : ""; const mv = this.kit.special(dir, this); if (mv) { this.startMove(mv); break; } }
        if (c.down) {
          if (pr.punch) { this.startMove(MELEE.upper); break; }
          if (pr.kick) { this.startMove(MELEE.sweep); break; }
          this.state = c.block ? "cblock" : "crouch"; this.vx = 0; break;
        }
        if (pr.punch) { this.startMove(MELEE.jab); break; }
        if (pr.kick) { this.startMove(MELEE.kick); break; }
        if (c.block) { this.state = "block"; this.vx = 0; break; }
        if (c.up) { this.set("jump"); this.vy = 11.2; this.vx = (fwd ? 3.6 : back ? -3.6 : 0) * this.face; g.sfx("jump"); break; }
        if (fwd || back) { this.state = "walk"; this.vx = (fwd ? 3.4 : -2.7) * this.face; this.walkPh += (fwd ? 1 : -1) * 0.2; }
        else { this.state = "idle"; this.vx = 0; }
        break;
      }
      case "jump": {
        if (pr.kick && !this.move) this.startMove(MELEE.jkick); else if (pr.punch && !this.move) this.startMove(MELEE.jpunch);
        if (this.grounded && this.st > 3) { this.set("idle"); this.landT = g.time; this.vx = 0; g.parts.dust(V3(this.x, 0, 0), 4); }
        break;
      }
      case "attack": this.runMove(); break;
      case "hitstun": case "blockstun": if (this.st >= this.stun) this.set(this.grounded ? "idle" : "air"); break;
      case "air": if (this.grounded && this.st > 2) { this.set("down"); this.vx = 0; g.parts.dust(V3(this.x, 0, 0), 10); g.sfx("land"); g.view.shake = Math.max(g.view.shake, 0.12); } break;
      case "down": if (this.st > 38) { this.set("getup"); this.inv = 30; } break;
      case "getup": if (this.st > 28) { this.set("idle"); this.tripped = false; } break;
      case "stun": if (this.st >= this.stun) this.set("idle"); break;
      case "trip": if (this.grounded && this.st > 6) { this.set("down"); } break;
    }
    this.physics();
  }
  runMove() {
    const m = this.move, f = this.st;
    if (m.air) { // jump attacks stay active until landing
      if (f >= m.start && !this.hitDone) this.game.tryHit(this, m);
      if (this.grounded && f > 2) { this.move = null; this.set("idle"); this.vx = 0; }
      return;
    }
    if (m.update) { const done = m.update(this, f); if (done) { this.move = null; this.set("idle"); } return; }
    if (f >= m.start && f < m.start + m.act && !this.hitDone) this.game.tryHit(this, m);
    if (f >= m.start + m.act + m.rec) { this.move = null; this.set(this.ctrl.cur && this.ctrl.cur.down && m.crouchStart ? "crouch" : "idle"); }
  }
  physics() {
    const air = !this.grounded || this.vy > 0;
    if (air || ["jump", "air", "trip"].includes(this.state) || (this.state === "attack" && this.move && this.move.air)) { this.vy -= GRAV * DT * (this.state === "air" ? 0.9 : 1); }
    this.x += this.vx * DT; this.y += this.vy * DT;
    if (this.y <= 0) { this.y = 0; if (this.vy < 0) this.vy = 0; }
    if (["hitstun", "blockstun", "down", "getup"].includes(this.state) && this.grounded) this.vx *= 0.86;
    this.x = clamp(this.x, -HALF, HALF);
  }
  /* ------------- animation for the current frame ------------- */
  computeAnim(blend = 1) {
    const s = this.state, m = this.move, T = this.game.time * 30;
    const f = m?.basic && this.previousMove === m && this.previousStateFrame <= this.st
      ? lerp(this.previousStateFrame, this.st, blend) : this.st;
    if (s === "attack" && m) {
      if (m.anim) return m.anim(this, f);
      const [clip, a, pk, e] = m.clip;
      if (m.air) { const fr = f < m.start ? a + (pk - a) * f / m.start : pk; return m.upperOnly ? AN("jump", 30, { fixY: 0.95, upper: AN(clip, fr), fade: 0.06 }) : AN(clip, fr, { fixY: 0.95, fade: 0.06 }); }
      const frame = m.basic ? meleeFrame(f, m) : strikeF(f, m.start, m.act, m.rec, a, pk, e);
      return AN(clip, frame, { fade: 0.06 });
    }
    if (s === "walk") { const fwd = this.vx * this.face > 0; return AN(fwd ? "walkF" : "walkB", T * 1.25, { loop: true, fade: 0.12 }); }
    if (s === "crouch") return AN("crouch", T, { loop: true, fade: 0.08 });
    if (s === "block") return AN("block", T * 0.6, { loop: true, fade: 0.06 });
    if (s === "cblock") return AN("crouch", T, { loop: true, fade: 0.06, upper: AN("block", T * 0.6, { loop: true }) });
    if (s === "blockstun") return this.lowBlock ? AN("crouch", 10, { upper: AN("blockHit", 6 + f * 1.4), fade: 0.03, tag: f < 1 ? "r" : "" }) : AN("blockHit", 6 + f * 1.4, { fade: 0.03 });
    if (s === "jump") { const k = clamp(1 - this.vy / 11.2, 0, 2); return AN("jump", 24 + k * 9, { fixY: 0.98, fade: 0.08 }); }
    if (s === "hitstun") { const n = Math.max(8, this.stun); return AN(this.lowHit ? "hitLow" : this.hitAlt ? "hitHigh2" : "hitHigh", 2 + (f / n) * 28, { fade: 0.03, tag: this.hitTag }); }
    if (s === "air") { const k = this.vy > 0 ? 8 + (1 - this.vy / 12) * 16 : 24 + clamp(-this.vy / 12, 0, 1) * 10; return AN("knockback", k, { fixY: 0.9, fade: 0.05 }); }
    if (s === "trip") return AN("trip", Math.min(34, f * 1.6), { fade: 0.04 });
    if (s === "down") return this.tripped ? AN("trip", 50, { fade: 0.12 }) : AN("knockback", 36 + Math.min(10, f * 0.5), { fade: 0.1 });
    if (s === "getup") return AN("getupSlow", 112 + f * 2.2, { fade: 0.14 });
    if (s === "stun") return AN("dizzy", T, { loop: true, fade: 0.1 });
    if (s === "ko") return AN("ko", Math.min(70, f * 0.8 + 6), { fade: 0.06 });
    if (s === "win") return AN("win", Math.min(50, f * 0.5), { fade: 0.2 });
    if (s === "intro") return AN(this.slot === 0 ? "intro2" : "intro", Math.min(49, f * 0.55), { fade: 0.15 });
    if (s === "cine") return this.cineAnim || AN("idle", T, { loop: true });
    return AN(this.idleClip || "idle", T + this.slot * 17, {
      loop: true, fade: 0.14, ribosomeGuard: this.id === "ribosome" && s === "idle",
    });
  }
  render(dt, x = this.x, y = this.y, blend = 1) {
    this.anim = this.computeAnim(blend);
    if (this.flash > 0) this.flash -= dt;
  }
  draw(g) { drawFighter(g, this); if (this.kit.draw) this.kit.draw(this, g); if (this.buff.grna > 0 && typeof drawGrnaWrap === "function") drawGrnaWrap(g, this); }
}

class Game {
  constructor(view, opts) {
    this.view = view; this.opts = opts; this.parts = new Particles2D(); this.proj = []; this.time = 0; this.hitstop = 0; this.slow = 1;
    this.zones = []; this.stage = { id: opts.stage || "environment" }; view.setStage(this.stage.id);
    warmSheets([opts.p1, opts.p2]); // unpack both fighters' sprite sheets now, not on the first frame each one is drawn (that was a visible hitch)
    this.f = [new Fighter(this, opts.p1, 0, opts.c1), new Fighter(this, opts.p2, 1, opts.c2)];
    this.camX = 0; this.camD = 9; this.timer = 99; this.phase = "intro"; this.pt = 0; this.cine = null; this.result = null;
    this.f.forEach((f) => f.set("intro")); this.sfx = (n) => AUDIO.sfx(n);
  }
  dispose() { this.parts.clear(); this.proj = []; this.zones = []; if (this.cine && this.cine.dispose) this.cine.dispose(); }
  /* hit resolution */
  tryHit(att, mv, box) {
    const def = att.opp; const hb = def.hurt(); if (!hb) return false;
    const r = box || [att.x + att.face * mv.reach[0], att.x + att.face * mv.reach[1], att.y + mv.ys[0], att.y + mv.ys[1]];
    const x0 = Math.min(r[0], r[1]), x1 = Math.max(r[0], r[1]);
    if (x1 < hb[0] || x0 > hb[1] || r[3] < hb[2] || r[2] > hb[3]) return false;
    att.hitDone = true; this.resolve(att, def, mv, V3(clamp(att.x + att.face * mv.reach[1] * 0.8, hb[0], hb[1]), clamp(att.y + (mv.ys[0] + mv.ys[1]) / 2, hb[2] + 0.1, hb[3] - 0.1), 0.3));
    return true;
  }
  blocks(def, level) {
    if (!(def.state === "block" || def.state === "cblock" || def.state === "blockstun")) return false;
    const low = def.state === "cblock" || (def.state === "blockstun" && def.lowBlock);
    if (level === "low" && !low) return false; if (level === "overhead" && low) return false; if (level === "unblockable") return false; return true;
  }
  resolve(att, def, mv, at, proj) {
    const dir = proj ? Math.sign(proj.vx) || att.face : att.face;
    if (!proj && def.buff.parry > 0) { /* Selective Guard: stops every hit that is not a projectile */ this.parts.block(at); this.sfx("block"); HUD.toast(def.slot, def.parryName || "BLOCKED"); def.meter = Math.min(100, def.meter + 8); return "block"; }
    if (def.buff.shield > 0 && mv.level !== "unblockable" && this.phase === "fight") { def.buff.shield = 0; this.parts.block(at); this.sfx("break"); this.hitstop = 5; HUD.toast(def.slot, "BARRIER ABSORBED IT"); return "block"; }
    if (this.blocks(def, mv.level)) {
      const chip = mv.special ? Math.ceil(mv.dmg * 0.15) : 0; this.damage(def, chip, att, true);
      def.set("blockstun"); def.stun = mv.bs || 10; def.lowBlock = def.state === "cblock"; def.vx = dir * (mv.push || 2) * 0.8;
      this.parts.block(at); this.hitstop = 4; this.sfx("block"); att.meter = Math.min(100, att.meter + 1); def.meter = Math.min(100, def.meter + 2);
      if (mv.onBlock) mv.onBlock(att, def); return "block";
    }
    const scale = def.combo > 0 ? Math.max(0.5, 1 - def.combo * 0.08) : 1; // combo damage scaling
    const dmg = Math.round(mv.dmg * scale * (att.buff.sword > 0 && !mv.special ? 1.5 : 1) * ((this.dmgMul && this.dmgMul[att.slot]) || 1));
    def.combo++; this.comboShow(att, def.combo);
    this.damage(def, dmg, att);
    att.meter = Math.min(100, att.meter + dmg * 0.9); def.meter = Math.min(100, def.meter + dmg * 0.55);
    this.parts.hit(at, att.info.hex, mv.big || (dmg >= 10 ? 1.4 : 1)); this.hitstop = mv.hitstop ?? (dmg >= 10 ? 8 : 5); this.view.shake = Math.max(this.view.shake, dmg >= 10 ? 0.22 : 0.1);
    this.sfx(mv.sfx || "hit"); def.flash = 0.08; def.lowHit = mv.level === "low";
    if (typeof PAD !== "undefined") { const ms = dmg >= 10 ? 200 : 90, hard = dmg >= 10 ? 0.9 : 0.5, soft = dmg >= 10 ? 0.35 : 0.15;
      if (typeof APP !== "undefined" && APP.gameMode === "versus") { PAD.rumble(hard, ms, def.slot); PAD.rumble(soft, ms, 1 - def.slot); } // each controller buzzes for its own Ranger
      else if (typeof APP !== "undefined" && APP.gameMode === "link" && typeof NET !== "undefined") PAD.rumble(def.slot === NET.slot ? hard : soft, ms); // linked phones: your own Ranger
      else PAD.rumble(def.slot === 0 ? hard : soft, ms); }
    if (this.phase !== "fight") return "hit";
    if (mv.launch || !def.grounded) { def.tripped = false; def.set("air"); def.vx = dir * (mv.launch ? mv.launch[0] : 2.5); def.vy = mv.launch ? mv.launch[1] : 6.5; def.y = Math.max(def.y, 0.01); }
    else if (mv.trip) { def.tripped = true; def.set("trip"); def.vy = 4.5; def.y = 0.01; def.vx = dir * 1.2; }
    else if (mv.knock) { def.tripped = false; def.set("air"); def.vx = dir * mv.knock[0]; def.vy = mv.knock[1]; def.y = 0.01; }
    else { def.set("hitstun"); def.stun = mv.hs || 14; def.vx = dir * (mv.push || 2); def.hitAlt = !def.hitAlt; def.hitTag = (def.hitTag || 0) + 1; }
    if (mv.onHit) mv.onHit(att, def, at);
    return "hit";
  }
  damage(def, n, att, chip) {
    if (n <= 0) return; def.hp -= n; def.lastHitBy = att;
    if (def.hp <= 0) {
      if (def.bars > 1) { def.bars--; def.hp = BAR_HP + def.hp; def.ghostHp = BAR_HP; def.dispHp = BAR_HP; HUD.barBreak(def.slot); this.view.shake = 0.35; this.sfx("break"); if (this.onBarBreak) this.onBarBreak(def);
        if (!chip && this.phase === "fight") { def.set("air"); def.vx = att.face * 5; def.vy = 9; def.y = 0.01; } }
      else if (this.noKO && this.noKO(def)) def.hp = 1;
      else { def.hp = 0; if (this.phase === "fight" || this.phase === "cine") this.ko(def); }
    }
  }
  comboShow(att, n) { if (n >= 2) HUD.combo(att.slot, n); }
  spawn(p) { p.t = 0; p.dead = false; this.proj.push(p); return p; }
  zone(z) { z.op = z.op || 0.6; z.max = z.life; z.seed = Math.random() * 97; this.zones.push(z); return z; }
  ko(def) {
    this.koPending = def; if (this.phase === "cine") return;
    this.phase = "ko"; this.pt = 0; this.slow = 0.25; def.set("ko"); def.y = Math.max(def.y, 0.01); def.vy = 7; def.vx = -def.face * 4;
    HUD.announce("K.O.", "ko"); this.sfx("ko"); this.view.impact = 0.12; FX2D.cx = VIEW.sx(def.x) / VIEW_W; FX2D.cy = VIEW.sy(1.1) / VIEW_H;
  }
  /* ------------- main step (fixed 60 Hz) ------------- */
  step() {
    this.previousPhase = this.phase;
    for (const f of this.f) {
      f.previousX = f.x;
      f.previousY = f.y;
      f.previousMove = f.move;
      f.previousStateFrame = f.st;
    }
    for (const p of this.proj) {
      p.previousX = p.x;
      p.previousY = p.y;
    }
    this.time += DT; this.pt += DT;
    this.f.forEach((f) => f.ctrl.read && f.ctrl.read(this, f));
    if (this.phase === "intro") return this.introStep();
    if (this.phase === "cine") { if (this.cine.step(DT)) this.endCine(); return; }
    if (this.hitstop > 0) { this.hitstop--; return; }
    this.f.forEach((f) => f.step());
    this.pushApart();
    // projectiles
    for (const p of this.proj) {
      p.t++; p.x += p.vx * DT; if (p.grav) p.vy = (p.vy || 0) - p.grav * DT; p.y += (p.vy || 0) * DT; if (p.tick) p.tick(p); if (p.grav && p.y < 0.08) { p.dead = true; if (p.onGround) p.onGround(p); }
      const owner = this.f[p.owner], def = owner.opp;
      if (!p.dead && p.t > 2) { const hb = def.hurt(); if (hb && p.x + 0.25 > hb[0] && p.x - 0.25 < hb[1] && p.y > hb[2] && p.y < hb[3]) { p.dead = true; this.resolve(owner, def, p.mv, V3(p.x, p.y, 0.3), p); } }
      for (const q of this.proj) if (q !== p && q.owner !== p.owner && !q.dead && !p.dead && Math.abs(q.x - p.x) < 0.4 && Math.abs(q.y - p.y) < 0.6) { p.dead = q.dead = true; this.parts.hit(V3(p.x, p.y, 0.3), "#ffffff", 1.2); this.sfx("block"); }
      if (Math.abs(p.x) > HALF + 2 || p.t > (p.life || 240)) p.dead = true;
    }
    this.proj = this.proj.filter((p) => { if (p.dead) { if (p.onDie) p.onDie(p); return false; } return true; });
    // combo reset
    this.f.forEach((f) => { if (!["hitstun", "air", "trip", "stun"].includes(f.state)) f.combo = 0; });
    for (const z of this.zones) { z.life--; if (z.tick) z.tick(this, z); }
    this.zones = this.zones.filter((z) => z.life > 0);
    if (this.phase === "fight") { this.timer -= DT; if (this.timer <= 0) { this.timer = 0; const [a, b] = this.f; const ha = a.hp + (a.bars - 1) * BAR_HP, hb = b.hp + (b.bars - 1) * BAR_HP; this.ko(ha >= hb ? b : a); HUD.announce("TIME", "ko"); } }
    if (this.phase === "ko") { if (this.pt > 0.9) this.slow = 1; if (this.pt > 2.2 && !this.result) { const w = this.f[1 - this.koPending.slot]; w.set("win"); w.face = w.opp.x >= w.x ? 1 : -1; HUD.announce(w.info.name.toUpperCase() + " WINS", "win"); this.result = { winner: w.slot }; this.sfx("win"); } if (this.pt > 5.2) this.phase = "over"; }
  }
  introStep() {
    const t = this.pt, [a, b] = this.f;
    if (t > 0.3 && !this._i1) { this._i1 = 1; a.set("intro"); this.parts.boom(V3(a.x, 0, -1.4), a.info.hex, 1.0); this.sfx("boom"); FX2D.banner(a.info.name.toUpperCase(), a.info.hex, a.info.color + " Ranger", 1); }
    if (t > 1.7 && !this._i2) { this._i2 = 1; b.set("intro"); this.parts.boom(V3(b.x, 0, -1.4), b.info.hex, 1.0); this.sfx("boom"); FX2D.banner(b.info.name.toUpperCase(), b.info.hex, b.info.color + " Ranger", -1); }
    if (t > 3.1 && !this._i3) { this._i3 = 1; a.set("idle"); b.set("idle"); HUD.announce("FIGHT!", "fight"); this.sfx("fight"); }
    if (t > 3.6 || (this.skipIntro && t > 0.2)) { this.phase = "fight"; a.set("idle"); b.set("idle"); if (!this._i3) HUD.announce("FIGHT!", "fight"); }
    this.f.forEach((f) => f.physics());
  }
  pushApart() {
    const [a, b] = this.f; const dx = b.x - a.x;
    if (Math.abs(dx) < 0.74 && a.y < 1.2 && b.y < 1.2 && !["down", "ko"].includes(a.state) && !["down", "ko"].includes(b.state)) { const push = (0.74 - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1); a.x -= push; b.x += push; }
    if (Math.abs(b.x - a.x) > MAXSEP) { const mid = (a.x + b.x) / 2, s = Math.sign(b.x - a.x); a.x = mid - (s * MAXSEP) / 2; b.x = mid + (s * MAXSEP) / 2; }
    a.x = clamp(a.x, -HALF, HALF); b.x = clamp(b.x, -HALF, HALF);
  }
  startCine(att, def) {
    this.phase = "cine"; att.meter = 0; this.proj.forEach((p) => (p.dead = true));
    this.cine = (typeof domainCine === "function" && domainCine(this, att, def)) || megaCine(this, att, def); this.sfx("ultStart");
  }
  endCine() {
    const { att, def, dmg } = this.cine; const mv = Object.assign({ dmg, level: "unblockable", knock: [6, 10], big: 2, hitstop: 0, sfx: "heavy" }, this.cine.mv || {});
    if (this.cine.dispose) this.cine.dispose(); this.cine = null; this.phase = "fight"; att.cineAnim = def.cineAnim = null;
    att.set("idle"); def.set("idle"); def.combo = 0; this.resolve(att, def, mv, V3(def.x, 1.2, 0.3)); def.combo = 0;
    if (this.koPending && this.koPending.hp <= 0) { this.phase = "fight"; this.ko(this.koPending); }
  }
  /* ------------- per-render-frame visuals ------------- */
  render(dt, fraction = 1) {
    const blend = this.phase === "fight" && this.previousPhase === "fight" && this.hitstop === 0 ? fraction : 1;
    for (const f of this.f) { f.drawX = lerp(f.previousX ?? f.x, f.x, blend); f.drawY = lerp(f.previousY ?? f.y, f.y, blend); f.render(dt, f.drawX, f.drawY, blend); }
    this.parts.update(dt * (this.hitstop > 0 ? 0.3 : 1));
    for (const p of this.proj) { p.drawX = lerp(p.previousX ?? p.x, p.x, blend); p.drawY = lerp(p.previousY ?? p.y, p.y, blend); if (p.spin && p.mesh) p.mesh.rotation.z += p.spin * dt; if (p.render) p.render(p, dt); }
    // camera: follow the midpoint, zoom out as the fighters separate or fly
    const V = this.view, [a, b] = this.f;
    let tx, tS;
    if (this.phase === "cine" && this.cine) { tx = this.cine.camX ?? (a.x + b.x) / 2; tS = this.cine.camS ?? 112; }
    else {
      const mid = (a.drawX + b.drawX) / 2, sep = Math.abs(a.drawX - b.drawX), top = Math.max(a.drawY, b.drawY);
      tS = clamp(Math.min(VIEW_W / (sep + 3.0), (FLOOR_Y - 30) / (top + 2.4)), 90, 124);
      if (this.phase === "intro") { const who = this.pt < 1.7 ? a : b; if (this.pt < 3.1) { tS = 150; tx = who.x * 0.85; } }
      if ((this.phase === "ko" || this.phase === "over") && this.result) { const w = this.f[this.result.winner], k = smooth(clamp((this.pt - 2.2) / 1.2)); tS = lerp(tS, 150, k); tx = lerp(mid, w.x, k); }
      const lim = Math.max(0, HALF + 0.9 - VIEW_W / 2 / tS); tx = clamp(tx ?? mid, -lim, lim);
    }
    const k = this.phase === "cine" ? 1 : 1 - Math.pow(0.0005, dt);
    V.camX = lerp(V.camX, tx, k); V.S = lerp(V.S, tS, k);
  }
  draw(dt) {
    const g = this.view.x;
    for (const z of this.zones) { if (z.look) { drawPuddle(g, z, this.time, false); continue; } const a = z.op * Math.min(1, z.life / 30), x = VIEW.sx(z.x), w = z.w * VIEW.S, y = FLOOR_Y + 2;
      g.save(); g.globalAlpha = a; const gr = g.createRadialGradient(x, y, 2, x, y, w); gr.addColorStop(0, z.color); gr.addColorStop(1, rgba(z.color, 0)); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, w, w * 0.16, 0, 0, TAU); g.fill();
      g.globalAlpha = a * 0.8; g.strokeStyle = lighten(z.color, 0.4); g.lineWidth = 2; for (let i = 0; i < 3; i++) { const ph = ((this.time * 0.8 + i / 3) % 1); g.beginPath(); g.ellipse(x, y, w * ph, w * 0.16 * ph, 0, 0, TAU); g.stroke(); } g.restore(); }
    const order = [...this.f].sort((p, q) => (p.state === "attack") - (q.state === "attack"));
    for (const f of order) f.draw(g);
    for (const z of this.zones) if (z.look) drawPuddle(g, z, this.time, true); // the near edge of the liquid, over the fighters' feet
    for (const p of this.proj) if (p.mesh) p.mesh.draw(g, p.drawX ?? p.x, (p.drawY ?? p.y) + (p.dy || 0));
    this.parts.draw(g);
    if (this.phase === "cine" && this.cine && this.cine.draw) this.cine.draw(g, dt);
  }
}

/* ---------- liquid floor effects: cytoplasmic streaming, the lysosome's acid pit, the smooth ER's lipid slick, the CytoCurrents whirlpool.
   front = the pass drawn after the fighters, so feet standing in the liquid look submerged ---------- */
function hz(n) { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); }
function drawPuddle(g, z, t, front) {
  const age = (z.max - z.life) / 60, fade = Math.min(1, z.life / 30), grow = smooth(clamp(age / 0.35)), s = VIEW.S / 112, sd = z.seed || 0;
  const x = VIEW.sx(z.x), y = FLOOR_Y, d = z.dir || 1;
  g.save(); g.globalAlpha = fade;
  if (z.look === "stream") {
    const W = z.w * VIEW.S * (0.15 + 0.85 * grow), k = TAU / (118 * s), v = 170 * s, L = x - W, R = x + W, step = 4;
    const env = (xx) => { const u = (xx - x) / W; return Math.pow(Math.max(0, 1 - u * u * u * u), 0.6); };
    const wave = (xx, kk, off) => { const m = d * kk * (xx - d * v * t) / TAU + off, p = m - Math.floor(m); return p < 0.7 ? smooth(p / 0.7) : 1 - smooth((p - 0.7) / 0.3); }; // long back, steep front face
    const top = (xx, amp, kk, off) => y - (4 + amp * env(xx) * wave(xx, kk, off)) * s;
    const body = (amp, kk, off, depth) => { g.beginPath(); g.moveTo(L, y); for (let xx = L; xx <= R; xx += step) g.lineTo(xx, top(xx, amp, kk, off)); for (let xx = R; xx >= L; xx -= step) g.lineTo(xx, y + depth * s * env(xx)); g.closePath(); };
    if (!front) {
      // the far, slower swell
      body(15, k * 0.6, 0.45, 2); g.fillStyle = "rgba(40,110,215,.45)"; g.fill();
      // the main sheet of cytosol
      body(24, k, 0, 9); const gr = g.createLinearGradient(0, y - 28 * s, 0, y + 9 * s); gr.addColorStop(0, "rgba(140,205,255,.82)"); gr.addColorStop(0.5, "rgba(60,140,235,.7)"); gr.addColorStop(1, "rgba(25,70,170,.55)"); g.fillStyle = gr; g.fill();
      g.strokeStyle = "rgba(205,236,255,.9)"; g.lineWidth = 2 * s; g.beginPath(); for (let xx = L; xx <= R; xx += step) { const yy = top(xx, 24, k, 0); xx === L ? g.moveTo(xx, yy) : g.lineTo(xx, yy); } g.stroke();
      // flow lines inside the sheet, faster than the waves
      g.strokeStyle = "rgba(220,242,255,.55)"; g.lineWidth = 1.5 * s;
      for (let i = 0; i < 26; i++) { const span = 2 * W, px = L + ((hz(i + sd) * span + d * v * 1.5 * t) % span + span) % span, e = env(px); if (e < 0.2) continue; const py = y - 1 * s + hz(i * 7 + sd) * 7 * s; g.globalAlpha = fade * e; g.beginPath(); g.moveTo(px, py); g.lineTo(px - d * (8 + 10 * hz(i * 3)) * s, py); g.stroke(); }
      // cargo carried by the current: vesicles and ribosomes bobbing along
      for (let i = 0; i < 7; i++) { const span = 2 * W, px = L + ((hz(i * 11 + sd) * span + d * v * 0.9 * t) % span + span) % span, e = env(px); if (e < 0.25) continue; const py = top(px, 24, k, 0) + 5 * s, r = (i % 3 ? 2.6 : 4.2) * s;
        g.globalAlpha = fade * e; g.fillStyle = i % 3 ? "#ffb0d0" : "#ffe08a"; g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill(); g.strokeStyle = "rgba(20,40,90,.7)"; g.lineWidth = 1; g.stroke(); }
      g.globalAlpha = fade;
    } else {
      body(24, k, 0, 9); g.fillStyle = "rgba(90,165,245,.33)"; g.fill();
      // curling crests travelling with the flow
      const mA = d * k * (L - d * v * t) / TAU, mB = d * k * (R - d * v * t) / TAU;
      for (let n = Math.floor(Math.min(mA, mB)) - 1; n <= Math.ceil(Math.max(mA, mB)) + 1; n++) { const cx = d * (n + 0.7) * TAU / k + d * v * t; if (cx < L || cx > R) continue; const e = env(cx); if (e < 0.3) continue; const cy = top(cx, 24, k, 0), a = 7 * s * e;
        // a white lip curling over the steep front face, with foam trailing down the back
        g.strokeStyle = "rgba(245,252,255,.95)"; g.lineWidth = 2.6 * s; g.lineCap = "round"; g.beginPath(); g.moveTo(cx - d * 16 * s, cy + 5 * s); g.quadraticCurveTo(cx - d * 4 * s, cy - a, cx + d * 6 * s, cy - a * 0.6); g.quadraticCurveTo(cx + d * 12 * s, cy - a * 0.2, cx + d * 9 * s, cy + 5 * s); g.stroke();
        g.fillStyle = "rgba(245,252,255,.9)"; for (let j = 1; j <= 4; j++) { g.beginPath(); g.arc(cx - d * (10 + j * 8) * s, cy + (5 + j * 2.4 + (j % 2) * 1.5) * s, Math.max(0.7, (2 - j * 0.35)) * s, 0, TAU); g.fill(); }
        g.beginPath(); g.arc(cx + d * 13 * s, cy - a * 0.2, 1.4 * s, 0, TAU); g.fill(); }
    }
  } else if (z.look === "acid") {
    const R = z.w * VIEW.S * grow, ry = Math.max(2, R * 0.2), cy = y + 3 * s;
    const blob = (rx, ryy, cyy, wob) => { g.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, f = 1 + wob * (0.6 * Math.sin(a * 5 + sd) + 0.4 * Math.sin(a * 11 + sd * 2)); const px = x + Math.cos(a) * rx * f, py = cyy + Math.sin(a) * ryy * f; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); };
    if (!front) {
      // scorched, eaten-away rim and the pit's far inner wall
      blob(R + 9 * s, ry + 4 * s, cy, 0.05); g.fillStyle = "rgba(28,36,10,.92)"; g.fill();
      blob(R, ry, cy, 0.03); const wall = g.createLinearGradient(0, cy - ry, 0, cy + ry); wall.addColorStop(0, "#142006"); wall.addColorStop(0.45, "#2c4a0c"); wall.addColorStop(1, "#3d6a10"); g.fillStyle = wall; g.fill();
      // the acid surface, sitting a little below the rim
      const sy = cy + ry * 0.4, sr = R * 0.9, sry = ry * 0.6;
      // glow off the acid
      g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = fade * 0.18 * grow; const gl = g.createRadialGradient(x, sy, 0, x, sy - 10 * s, R * 1.1); gl.addColorStop(0, "rgba(170,255,60,.55)"); gl.addColorStop(1, "rgba(170,255,60,0)"); g.fillStyle = gl; g.beginPath(); g.ellipse(x, sy - 14 * s, R * 1.1, R * 0.45, 0, 0, TAU); g.fill(); g.restore();
      g.beginPath(); g.ellipse(x, sy, sr, sry, 0, 0, TAU); const lq = g.createRadialGradient(x - sr * 0.15, sy - sry * 0.2, 2, x, sy, sr); lq.addColorStop(0, "#d6ff4c"); lq.addColorStop(0.5, "#86cc1c"); lq.addColorStop(1, "#356f0b"); g.fillStyle = lq; g.fill();
      g.save(); g.clip();
      // sheen drifting over the surface, and ripple rings
      g.globalAlpha = fade * 0.35; g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(x + Math.sin(t * 0.9 + sd) * sr * 0.35, sy - sry * 0.35, sr * 0.28, sry * 0.18, 0, 0, TAU); g.fill();
      g.strokeStyle = "rgba(240,255,170,.7)"; g.lineWidth = 1.2 * s;
      for (let i = 0; i < 3; i++) { const pp = (t * 0.7 + i / 3 + sd) % 1, c = Math.floor(t * 0.7 + i / 3 + sd), u = hz(c * 13 + i) * 1.4 - 0.7, v = hz(c * 7 + i) * 1.2 - 0.6; g.globalAlpha = fade * (1 - pp) * 0.8; g.beginPath(); g.ellipse(x + u * sr, sy + v * sry, 4 * s + pp * 30 * s, (4 * s + pp * 30 * s) * 0.3, 0, 0, TAU); g.stroke(); }
      g.restore(); g.globalAlpha = fade;
      // bubbles: swell, then pop with a ring and flung droplets
      for (let i = 0; i < 17; i++) { const P = 0.55 + hz(i + sd) * 0.8, ph = age / P + hz(i * 3 + sd), c = Math.floor(ph), tt = ph - c;
        const u = hz(i * 5 + c * 17 + sd) * 2 - 1, v = hz(i * 9 + c * 23 + sd) * 1.6 - 0.8, bx = x + u * Math.abs(u) * sr * 0.8 * Math.sqrt(1 - v * v * 0.6), by = sy + v * sry * 0.75, rM = (5 + hz(i * 31 + c) * 9) * s * Math.min(1, R / (60 * s));
        if (tt < 0.8) { const r = rM * Math.pow(tt / 0.8, 0.7); if (r < 0.6) continue;
          g.fillStyle = "rgba(190,250,80,.82)"; g.beginPath(); g.arc(bx, by - r * 0.55, r, 0, TAU); g.fill(); g.strokeStyle = "#2c5c08"; g.lineWidth = 1.1 * s; g.stroke();
          g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.arc(bx - r * 0.35, by - r * 0.95, Math.max(0.8, r * 0.28), 0, TAU); g.fill(); }
        else { const pp = (tt - 0.8) / 0.2; g.globalAlpha = fade * (1 - pp); g.strokeStyle = "#eaff9a"; g.lineWidth = 1.4 * s; g.beginPath(); g.ellipse(bx, by, rM * (1 + pp * 1.8), rM * (1 + pp * 1.8) * 0.32, 0, 0, TAU); g.stroke();
          g.fillStyle = "#d8ff70"; for (let j = 0; j < 4; j++) { const a = (j + 0.5) / 4 * Math.PI + (hz(i + j) - 0.5) * 0.5, dx = Math.cos(a) * pp * 16 * s, dy = -(Math.sin(a) * 22 * s * pp - 26 * s * pp * pp); g.beginPath(); g.arc(bx + dx, by - rM * 0.4 + dy, 1.6 * s, 0, TAU); g.fill(); }
          g.globalAlpha = fade; } }
      // acrid fumes curling up off the pit
      for (let i = 0; i < 6; i++) { const P = 1.8, ph = age / P + i / 6, tt = ph - Math.floor(ph), c = Math.floor(ph), u = hz(i * 4 + c * 5 + sd) * 1.4 - 0.7;
        const fx = x + u * sr + Math.sin(tt * 6 + i) * 9 * s * tt, fy = sy - tt * 90 * s, r = (3 + tt * 7) * s; g.globalAlpha = fade * 0.7 * (1 - tt) * Math.min(1, tt * 5) * grow;
        g.strokeStyle = "rgba(185,245,95,1)"; g.lineWidth = 2.5 * s; g.beginPath(); for (let j = 0; j <= 8; j++) { const q = j / 8, px = fx + Math.sin(q * 5 + t * 3 + i) * r, py = fy + 24 * s - q * 26 * s; j ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }
    } else {
      // near half of the acid over the feet, and the pit's front lip
      const sy = cy + ry * 0.4, sr = R * 0.9, sry = ry * 0.6;
      g.save(); g.beginPath(); g.rect(x - R - 20, sy - sry * 0.15, 2 * R + 40, sry + 20 * s); g.clip();
      g.beginPath(); g.ellipse(x, sy, sr, sry, 0, 0, TAU); g.fillStyle = "rgba(150,220,50,.5)"; g.fill(); g.restore();
      g.strokeStyle = "rgba(20,30,8,.95)"; g.lineWidth = 4 * s; g.beginPath(); g.ellipse(x, cy, R + 3 * s, ry + 1.5 * s, 0, 0.05, Math.PI - 0.05); g.stroke();
      g.strokeStyle = "rgba(230,255,140,.55)"; g.lineWidth = 1.2 * s; g.beginPath(); g.ellipse(x, sy, sr, sry, 0, 0.15, Math.PI - 0.15); g.stroke();
    }
  } else if (z.look === "slick") {
    const R = z.w * VIEW.S * grow, ry = Math.max(2, R * 0.15), cy = y + 2 * s;
    if (!front) {
      g.beginPath(); g.ellipse(x, cy, R, ry, 0, 0, TAU); const lg = g.createRadialGradient(x, cy, 1, x, cy, R); lg.addColorStop(0, "rgba(246,226,140,.85)"); lg.addColorStop(0.75, "rgba(226,190,90,.7)"); lg.addColorStop(1, "rgba(200,160,60,.0)"); g.fillStyle = lg; g.fill();
      g.save(); g.clip(); g.lineWidth = 2.4 * s;
      // oily rainbow film swirling on the surface
      for (let i = 0; i < 4; i++) { const f = 0.25 + i * 0.2 + 0.05 * Math.sin(t * 1.3 + i * 2 + sd), hue = (t * 50 + i * 80 + sd * 10) % 360; g.strokeStyle = `hsla(${hue},95%,72%,.42)`; g.beginPath(); g.ellipse(x + Math.sin(t * 0.8 + i) * R * 0.12, cy, R * f, ry * f, 0, 0, TAU); g.stroke(); }
      g.restore();
      // lipid droplets beading on the slick
      for (let i = 0; i < 7; i++) { const u = hz(i * 3 + sd) * 1.5 - 0.75, v = hz(i * 5 + sd) * 1.2 - 0.6, bx = x + u * R + Math.sin(t * 1.5 + i) * 3 * s, by = cy + v * ry, r = (2 + hz(i * 7) * 2.5) * s * grow;
        g.fillStyle = "#ffe48a"; g.beginPath(); g.arc(bx, by - r * 0.4, r, 0, TAU); g.fill(); g.strokeStyle = "rgba(120,80,10,.7)"; g.lineWidth = 1; g.stroke(); g.fillStyle = "#fffbe6"; g.beginPath(); g.arc(bx - r * 0.35, by - r * 0.8, r * 0.3, 0, TAU); g.fill(); }
      g.strokeStyle = "rgba(255,250,210,.7)"; g.lineWidth = 1.5 * s; g.beginPath(); g.ellipse(x, cy, R * 0.98, ry * 0.98, 0, Math.PI + 0.3, TAU - 0.3); g.stroke();
    } else { g.save(); g.beginPath(); g.rect(x - R - 10, cy, 2 * R + 20, ry + 10); g.clip(); g.beginPath(); g.ellipse(x, cy, R, ry, 0, 0, TAU); g.fillStyle = "rgba(240,210,110,.35)"; g.fill(); g.restore(); }
  } else if (z.look === "whirl") {
    if (!front) { const R = z.w * VIEW.S * (0.4 + 0.6 * grow) * 1.3, cy = y + 2 * s, q = 0.3;
      g.beginPath(); g.ellipse(x, cy, R, R * q, 0, 0, TAU); const wg = g.createRadialGradient(x, cy, 0, x, cy, R); wg.addColorStop(0, "rgba(6,20,60,.95)"); wg.addColorStop(0.35, "rgba(25,80,190,.85)"); wg.addColorStop(1, "rgba(60,140,235,0)"); g.fillStyle = wg; g.fill();
      for (let j = 0; j < 4; j++) { g.strokeStyle = j % 2 ? "rgba(150,210,255,.85)" : "rgba(235,248,255,.9)"; g.lineWidth = 2 * s; g.beginPath();
        for (let i = 0; i <= 30; i++) { const f = i / 30, a = j * TAU / 4 + f * TAU * 1.1 - t * 9, r = R * (0.08 + 0.92 * f); const px = x + Math.cos(a) * r, py = cy + Math.sin(a) * r * q; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); } }
  }
  g.restore();
}

/* ---------- CPU opponent ---------- */
class AICtrl {
  constructor(level = 0.5) { this.level = level; this.cur = {}; this.pressed = {}; this.wait = 0; this.hold = {}; this.plan = null; }
  read(game, me) {
    const c = {}, pr = {}; this.cur = c; this.pressed = pr; if (!game || game.phase !== "fight") return c;
    const opp = me.opp, dx = opp.x - me.x, dist = Math.abs(dx), toward = dx > 0 ? "right" : "left", away = dx > 0 ? "left" : "right";
    const L = this.level; const R = Math.random;
    // keep holding a chosen action for a few frames
    for (const k in this.hold) { if (this.hold[k] > 0) { c[k] = true; this.hold[k]--; } }
    if (this.wait > 0) { this.wait--; return c; }
    if (L < 0.3 && R() < 0.5 - L) { this.wait = 14 + ((R() * 30) | 0); return c; } // low levels spend a lot of time just standing there
    const threat = opp.state === "attack" && opp.move && !opp.hitDone && dist < 2.2 + (opp.move.special ? 4 : 0);
    const projIncoming = game.proj.some((p) => p.owner !== me.slot && Math.sign(p.vx) === Math.sign(me.x - p.x) && Math.abs(p.x - me.x) < 3.2);
    if ((threat || projIncoming) && R() < 0.35 + L * 0.5 && me.canAct()) { const low = opp.move && opp.move.level === "low"; c.block = true; if (low) c.down = true; this.hold = { block: 10 + (R() * 10) | 0 }; if (low) this.hold.down = this.hold.block; this.wait = 4; return c; }
    if (!me.canAct()) return c;
    if (me.meter >= 100 && dist < (me.kit.ultRange || 2.6) && R() < 0.05 + L * 0.08) { pr.ult = c.ult = true; return c; }
    if (opp.state === "jump" && dist < 2.4 && R() < 0.2 + L * 0.4) { c.down = true; pr.punch = c.punch = true; this.wait = 20; return c; }
    if (dist > 3.6) {
      const roll = R();
      if (roll < 0.03 + L * 0.03) { pr.special = c.special = true; this.wait = 25; return c; }
      if (roll < 0.05 + L * 0.03) { c.up = true; c[toward] = true; this.wait = 30; return c; }
      c[toward] = true; this.hold = { [toward]: 8 }; this.wait = 6; return c;
    }
    if (dist > 1.5) {
      const roll = R();
      if (roll < 0.04 + L * 0.05) { c[toward] = true; pr.special = c.special = true; this.wait = 30; return c; }
      if (roll < 0.08) { pr.special = c.special = true; this.wait = 25; return c; }
      if (roll < 0.12) { c[away] = true; this.hold = { [away]: 12 }; this.wait = 14; return c; }
      c[toward] = true; this.hold = { [toward]: 6 }; this.wait = 4; return c;
    }
    const roll = R();
    if (roll < 0.25) { pr.punch = c.punch = true; this.wait = 8 + ((1 - L) * 14) | 0; }
    else if (roll < 0.45) { pr.kick = c.kick = true; this.wait = 12 + ((1 - L) * 14) | 0; }
    else if (roll < 0.55) { c.down = true; pr.kick = c.kick = true; this.wait = 24; }
    else if (roll < 0.62) { c.down = true; pr.punch = c.punch = true; this.wait = 24; }
    else if (roll < 0.70) { c.down = true; pr.special = c.special = true; this.wait = 30; }
    else if (roll < 0.80) { c.block = true; this.hold = { block: 14 }; this.wait = 12; }
    else { c[away] = true; this.hold = { [away]: 10 }; this.wait = 10; }
    return c;
  }
}
class DummyCtrl { constructor() { this.cur = {}; this.pressed = {}; this.mode = "stand"; } read() { this.cur = this.mode === "block" ? { block: true } : this.mode === "crouch" ? { down: true, block: true } : {}; this.pressed = {}; return this.cur; } }
