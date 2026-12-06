/* ================= Story mode controller ("Hijacked") =================
   Runs the chapters in story.js: title cards, illustrated panels with dialogue, check-in questions, the two
   story battles, the Battle 2 megaform question and the slowed, narrated megaform, then the report card.
   Progress is saved on the device (localStorage) after every step, so a class can pick up where it left off.
   Score = questions answered right on the FIRST try (one check-in and one megaform question per chapter). */
/* Speech text: *words in asterisks* show in italics (inner thoughts). A line too long for one speech box on a phone held
   upright continues in a second box (tap to go on), split at a sentence break. SM_MAX counts visible characters. */
const SM_MAX = 118;
function smRich(text) { const out = []; let it = false; for (const ch of text) { if (ch === "*") { it = !it; continue; } out.push([ch, it]); } return out; }
function smHtml(rich, n) { let h = "", open = false; for (let k = 0; k < n; k++) { const [ch, it] = rich[k]; if (it !== open) { h += it ? "<i>" : "</i>"; open = it; } h += ch === "<" ? "&lt;" : ch === ">" ? "&gt;" : ch === "&" ? "&amp;" : ch; } return open ? h + "</i>" : h; }
function smChunks(text) {
  const vis = (s) => s.replace(/\*/g, "").length; if (vis(text) <= SM_MAX) return [text];
  const sents = text.split(/(?<=[.!?\u2026]["\u201d\u2019)*]*)\s+(?=[A-Z\u00a1\u00bf"\u201c*(])/); const out = []; let cur = "";
  // a single sentence that is too long: break after a colon, semicolon or comma if there is one, otherwise between words
  const pushLong = (s) => { while (vis(s) > SM_MAX) { let cut = -1; for (const m of s.matchAll(/[:;,\u2014]\s/g)) if (vis(s.slice(0, m.index + 1)) <= SM_MAX && m.index > 25) cut = m.index + 1;
      if (cut < 0) { const sp = s.lastIndexOf(" ", s.length - (vis(s) - SM_MAX)); cut = sp > 0 ? sp : SM_MAX; }
      out.push(s.slice(0, cut).trim()); s = s.slice(cut).trim(); } return s; };
  for (const s of sents) { if (!cur) cur = vis(s) > SM_MAX ? pushLong(s) : s; else if (vis(cur + " " + s) <= SM_MAX) cur += " " + s; else { out.push(cur); cur = vis(s) > SM_MAX ? pushLong(s) : s; } }
  if (cur) out.push(cur);
  for (let k = 0; k < out.length - 1; k++) if ((out[k].match(/\*/g) || []).length % 2) { out[k] += "*"; out[k + 1] = "*" + out[k + 1]; }
  return out;
}
const SM_KEY = "or3story";
const SPK = { NUCLEUS: "nucleus", RNA: "rna", RIBOSOME: "ribosome", "ROUGH ER": "rougher", GOLGI: "golgi", MEMBRANE: "membrane", CYTOPLASM: "cytoplasm", MITO: "mito",
  ATP: "atp", SMOOTHER: "smoother", DNA: "dna", MITOSIS: "mitosis", CRISPR: "crispr", LYSOSOME: "lysosome", PHAGE: "phage" };
const SPK_NAME = { SMOOTHER: "SMOOTH ER", MITO: "MITOCHONDRIA", PHAGE: "THE PHAGE" };
const STORY_IMG = {};
// question pictures: each story question's key is <chapter number>-<chapter id>-<check|quiz0..2>; a question without a
// picture (or whose picture fails to load) keeps its canvas drawing from diagrams.js
STORY.forEach((ch, ci) => { const n = String(ci).padStart(2, "0") + "-" + ch.id + "-"; if (ch.check) ch.check.art = n + "check"; (ch.quiz || []).forEach((q, i) => (q.art = n + "quiz" + i)); });
const _quizLoad = {};
function quizImg(k) { if (typeof QUIZ_ART === "undefined" || !QUIZ_ART[k]) return Promise.resolve(null);
  return (_quizLoad[k] = _quizLoad[k] || new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => { delete _quizLoad[k]; res(null); }; im.src = QUIZ_ART[k]; })); }
function drawQuestion(cv, q) { const token = (cv._qtok = (cv._qtok || 0) + 1);
  if (!q.art || typeof QUIZ_ART === "undefined" || !QUIZ_ART[q.art]) { drawDiagram(cv, q.d, q.o || {}); return; }
  const g = cv.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#0a1426"; g.fillRect(0, 0, cv.width, cv.height);
  quizImg(q.art).then((im) => { if (cv._qtok !== token) return; if (!im) { drawDiagram(cv, q.d, q.o || {}); return; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(im, 0, 0, cv.width, cv.height); }); }
function storyArt() {} // story pictures load a chapter at a time (SM.chapterArt), not at start-up
const _storyLoad = {};
function storyImg(k) { if (typeof STORY_DATA === "undefined" || !STORY_DATA[k]) return Promise.resolve();
  return (_storyLoad[k] = _storyLoad[k] || new Promise((res) => { const im = new Image(); im.onload = () => { STORY_IMG[k] = im; res(); }; im.onerror = () => res(); im.src = STORY_DATA[k]; })); }
const smEsc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const smName = (id) => (id === "phage" ? "The Phage" : (BYID[id] ? BYID[id].name.replace(" Ranger", "") : id));

/* the Move List panel during a Cell Rescue mission: what USE, ATTACK and BLASTER are on the keyboard and on a controller */
function missionControls(M, info) {
  const K = (...k) => k.map((x) => `<kbd>${x}</kbd>`).join(""), P = (b) => `<b class="gpb">${b}</b>`;
  return `<div class="pcard" style="--c:${info ? info.hex : "#4fd1c5"}"><h3>Mission controls</h3><div class="who">${smEsc(M.name || "Cell Rescue").toUpperCase()}</div>
    <div class="mv"><span class="mvh">KEYBOARD</span>
      <span class="k">${K("←", "→")}</span><span>Move</span>
      <span class="k">${K("↑")} or ${K("SPACE")}</span><span>Jump</span>
      <span class="k">${K("Z")}</span><span>Attack · in the air with ${K("↓")}: dive kick</span>
      <span class="k">${K("X")}</span><span>Blaster</span>
      <span class="k">${K("E")}</span><span>Use (pick up, place, switch on)</span>
      <span class="k">${K("C")}</span><span>Dodge</span>
      <span class="k">${K("ESC")}</span><span>Pause</span>
      <span class="k"></span><span class="sub">Aiming missions: arrow keys or the mouse to aim, ${K("Z")}, ${K("SPACE")} or a click to fire, ${K("E")} to use.</span><hr>
      <span class="mvh">CONTROLLER</span>
      <span class="k">${P("STICK")}</span><span>Move</span>
      <span class="k">${P("A")}</span><span>Jump</span>
      <span class="k">${P("X")}</span><span>Attack</span>
      <span class="k">${P("Y")}</span><span>Blaster</span>
      <span class="k">${P("B")}</span><span>Use</span>
      <span class="k">${P("RB")}</span><span>Dodge</span>
      <span class="k">${P("☰")}</span><span>Pause</span>
      <span class="k"></span><span class="sub">Aiming missions: stick to aim, ${P("A")} to fire, ${P("B")} to use.</span>
    </div></div>`;
}
/* the missions already moved from Cell Rescue's frame into the page (crm/), in story order (every device: keyboard, controller, touch) */
const NATIVE_MISSIONS = ["nucleus", "rna", "ribosome", "rougher", "golgi", "membrane", "cytoplasm", "mito", "atp", "smoother", "dna", "mitosis", "crispr", "lysosome"];
const missionNative = (M) => typeof CRM_BOOT === "function" && !new URLSearchParams(location.search).has("frame") && NATIVE_MISSIONS.includes(M.cr);
const SM = {
  S: null, active: false, wait: null, busy: false, keyNav: null, gen: 0,
  load() { try { this.S = JSON.parse(localStorage.getItem(SM_KEY) || "null"); } catch (_) { this.S = null; } },
  store() { try { localStorage.setItem(SM_KEY, JSON.stringify(this.S)); } catch (_) {} },
  fresh(name, period) { this.S = { name, period, ch: 0, stage: "open", answers: [], losses: {}, done: false, started: new Date().toISOString() }; this.store(); },
  el(id) { return document.getElementById(id); },
  // phone held upright: the narrated-megaform caption moves down over the controls (CSS styles it there)
  narrHome() { const n = this.el("smNarr"), pad = document.getElementById("pad"), scr = document.getElementById("screen"); if (!n || !pad || !scr) return;
    const up = document.body.classList.contains("touch") && matchMedia("(orientation: portrait)").matches; const home = up ? pad : scr; if (n.parentElement !== home) home.appendChild(n); },
  show(pane) { const root = this.el("story"); if (pane && this.el(pane)) this.el(pane).scrollTop = 0; root.hidden = !pane; document.body.classList.toggle("smui", !!pane); this.el("smQuit").hidden = !pane || ["smName", "smMap", "smEnd", "smNext"].includes(pane) || APP.mode === "storyq"; root.querySelectorAll(".sp").forEach((p) => (p.hidden = p.id !== pane)); },

  /* ---------- entry from the main menu ---------- */
  enter() {
    this.load(); this.active = true; APP.endGame(); APP.story = true; APP.mode = "story"; APP.screens(null); HUD.show(false); SHOW.setVisible(false); INTRO.show(false);
    $id("sideMode").textContent = "STORY MODE"; $id("cards").innerHTML = "";
    if (!this.S || !this.S.name) return this.nameScreen();
    this.map();
  },
  leave() { this.active = false; APP.story = false; this.show(null); this.wait = null; APP.toTitle(); },
  nameScreen() {
    this.show("smName"); const n = this.el("smNameIn"), p = this.el("smPerIn"); n.value = ""; p.value = ""; setTimeout(() => n.focus(), 50);
    this.el("smNameGo").onclick = () => { const nm = n.value.trim(), pr = p.value.trim(); if (!nm) { n.focus(); n.classList.add("bad"); return; } AUDIO.sfx("confirm"); this.fresh(nm.slice(0, 40), pr.slice(0, 20)); this.map(); };
    this.el("smNameBack").onclick = () => this.leave();
  },
  /* ---------- chapter map ---------- */
  map() {
    APP.mode = "story"; this.show("smMap"); const S = this.S;
    this.el("smWho").innerHTML = `${smEsc(S.name)}${S.period ? " · " + smEsc(S.period) : ""} <span>SCORE ${this.score().right} / ${this.score().total}</span>`;
    this.el("smChaps").innerHTML = STORY.map((ch, i) => { const st = S.done || i < S.ch ? "done" : i === S.ch ? "now" : "lock";
      const pl = ch.player === "choose" ? "nucleus" : ch.player;
      return `<div class="smc ${st}" style="--c:${BYID[pl] ? BYID[pl].hex : "#fff"}"><i style="background-image:url(${PORTRAITS[pl]})"></i><b>${ch.finale ? "FINALE" : "CH " + (i + 1)}</b><span>${smEsc(ch.title)}</span>${st === "done" ? "<em>✔</em>" : ""}${S.stars && S.stars[i] ? `<small class="smstars" title="Mission rating">${"★".repeat(S.stars[i])}${"☆".repeat(3 - S.stars[i])}</small>` : ""}</div>`; }).join("");
    const go = this.el("smGo"); go.textContent = S.done ? "REPLAY (STARTS A NEW REPORT CARD)" : S.ch === 0 && S.stage === "open" ? "BEGIN THE STORY" : "CONTINUE: " + (STORY[S.ch].finale ? "FINALE" : "CHAPTER " + (S.ch + 1));
    go.onclick = () => { AUDIO.sfx("confirm"); if (S.done) { S.ch = 0; S.stage = "open"; S.done = false; S.answers = []; S.losses = {}; S.started = new Date().toISOString(); this.store(); } this.run(); };
    this.el("smCard").onclick = () => { AUDIO.sfx("confirm"); this.reportCard(); };
    this.el("smBack").onclick = () => this.leave(); this.el("smQuit").onclick = (e) => { e.stopPropagation(); if (this.abort && APP.mode === "story") { AUDIO.sfx("confirm"); this.abort(); } };
    this.el("smReset").onclick = () => { const b = this.el("smReset"); if (b.dataset.sure) { localStorage.removeItem(SM_KEY); this.S = null; b.dataset.sure = ""; b.textContent = "NEW STUDENT"; return this.nameScreen(); } b.dataset.sure = "1"; b.textContent = "TAP AGAIN TO ERASE THIS PROGRESS"; };
    this.el("smReset").textContent = "NEW STUDENT"; this.el("smReset").dataset.sure = "";
    const dz = this.el("smDiff"), showDiff = () => { dz.innerHTML = `DIFFICULTY: <b>${S.hard ? "HARD" : "NORMAL"}</b>`; dz.classList.toggle("hard", !!S.hard); };
    showDiff(); dz.onclick = () => { S.hard = !S.hard; this.store(); AUDIO.sfx("select"); showDiff(); };
    this.menuKeys(["smGo", "smDiff", "smCard", "smReset", "smBack"]);
    this.music();
  },
  menuKeys(ids) { this.keyNav = { ids, i: 0 }; this.markNav(); },
  markNav() { if (!this.keyNav) return; this.keyNav.ids.forEach((id, k) => this.el(id).classList.toggle("sel", k === this.keyNav.i)); },

  /* ---------- the chapter runner ---------- */
  async run() {
    if (this.busy) return; this.busy = true;
    this.abortP = new Promise((_, rej) => (this.abort = () => { this.abort = null; this.wait = null; this.gen++; rej("quit"); })); this.abortP.catch(() => {});
    const A = (p) => Promise.race([p, this.abortP]);
    try {
      while (!this.S.done) {
        const S = this.S, ch = STORY[S.ch], n = S.ch + 1;
        await A(this.chapterArt(S.ch));
        if (S.stage === "open") {
          if (ch.actTitle) await A(this.card(ch.actTitle.split(" · ")[0], ch.actTitle.split(" · ")[1] || "", "act"));
          await A(this.card(ch.finale ? "FINALE" : "CHAPTER " + n, ch.title, "chap"));
          for (const p of ch.open) await A(this.panel(p, ch));
          await A(this.ask(ch.check, "check", ch));
          S.stage = "b1"; this.store();
        }
        if (ch.player === "choose" && !S.pick) { S.pick = await A(this.choose()); this.store(); }
        if (S.stage === "b1") { await A(ch.mission ? this.mission(ch) : this.battle(ch, 1)); S.stage = "mid"; this.store(); }
        if (S.stage === "mid") { await A(this.panel(ch.mid, ch)); S.stage = "b2"; this.store(); }
        if (S.stage === "b2") { await A(this.battle(ch, 2)); S.stage = "end"; this.store(); }
        if (S.stage === "end") {
          await A(this.panel(ch.end, ch));
          if (S.ch >= STORY.length - 1) { S.done = true; S.finished = new Date().toISOString(); this.store(); break; }
          S.ch++; S.stage = "open"; delete S.pick; this.store();
          if (!(await A(this.between()))) { this.busy = false; this.abort = null; return this.map(); }
        }
      }
      this.busy = false; this.abort = null; await this.finale();
    } catch (e) { this.busy = false; this.abort = null; if (e !== "quit") console.error(e); if (APP.storyFight) this.quitFight(); this.map(); }
  },
  // after each chapter: keep going or save and stop
  between() { return new Promise((res) => { APP.mode = "story"; this.show("smNext"); const c = STORY[this.S.ch];
    this.el("smNextT").textContent = "CHAPTER COMPLETE"; this.el("smNextP").textContent = `Progress saved. Up next: ${c.finale ? "the finale" : "Chapter " + (this.S.ch + 1) + ", " + c.title}.`;
    this.el("smNextGo").onclick = () => { AUDIO.sfx("confirm"); res(true); }; this.el("smNextStop").onclick = () => { AUDIO.sfx("confirm"); res(false); };
    this.menuKeys(["smNextGo", "smNextStop"]); }); },

  music() { if (!AUDIO.music || AUDIO.music.kind !== "menu") APP.setMusic("menu"); },
  // this chapter's pictures (waited for, up to 10 s) and the next chapter's (in the background); older ones are let go to save memory
  chapterArt(i) { const keys = (c) => (c ? [...c.open, c.mid, c.end].map((p) => p.img).concat(c.mission ? [c.id + "-m"] : []) : []), now = new Set(keys(STORY[i])), next = keys(STORY[i + 1]);
    for (const k of Object.keys(STORY_IMG)) if (!now.has(k) && !next.includes(k)) { delete STORY_IMG[k]; delete _storyLoad[k]; }
    const qs = (c) => (c ? [c.check, ...(c.quiz || [])].filter(Boolean).map((q) => q.art) : []); qs(STORY[i]).concat(qs(STORY[i + 1])).forEach(quizImg);
    next.forEach(storyImg); return Promise.race([Promise.all([...now].map(storyImg)), new Promise((r) => setTimeout(r, 10000))]); },
  /* a full-screen title card */
  card(top, title, kind) { return new Promise((res) => { APP.mode = "story"; this.music(); this.show("smTitle"); const el = this.el("smTitle"); el.className = "sp " + kind;
    this.el("smTitleTop").textContent = top; this.el("smTitleMain").textContent = title; el.classList.remove("in"); void el.offsetWidth; el.classList.add("in"); AUDIO.sfx(kind === "act" ? "boom" : "confirm");
    this.keyNav = null; const t0 = performance.now(); this.wait = () => { if (performance.now() - t0 > 700) { this.wait = null; res(); } }; }); },

  /* one illustrated panel: the art (left or right half of a 2-panel picture), then each line typed out */
  async panel(p, ch) {
    const G = this.gen, dead = () => new Promise(() => {});
    APP.mode = "story"; this.music(); this.show("smScene"); this.keyNav = null;
    const art = this.el("smArt"), im = STORY_IMG[p.img];
    art.style.backgroundImage = im ? `url(${im.src})` : "none"; this.el("smBg").style.backgroundImage = im ? `url(${im.src})` : "none"; art.style.backgroundPosition = p.side ? "right center" : "left center"; art.classList.toggle("none", !im);
    art.classList.remove("kb0", "kb1"); void art.offsetWidth; art.classList.add(p.side ? "kb1" : "kb0");
    this.el("smArtMissing").hidden = !!im;
    const cap = this.el("smCap"); cap.hidden = !p.cap; cap.textContent = p.cap || "";
    const lines = p.lines || [];
    if (!lines.length) { this.el("smLine").hidden = true; await this.tap(); return; }
    for (const [who, text] of lines) {
      const id = SPK[who], col = BYID[id] ? BYID[id].hex : "#fff", box = this.el("smLine");
      box.hidden = false; box.style.setProperty("--c", col); this.el("smPort").style.backgroundImage = PORTRAITS[id] ? `url(${PORTRAITS[id]})` : "none";
      this.el("smWhoN").textContent = SPK_NAME[who] || who; const tx = this.el("smText"); tx.textContent = "";
      for (const part of smChunks(text)) { tx.textContent = ""; await this.type(tx, part); if (G !== this.gen) return dead(); await this.tap(); if (G !== this.gen) return dead(); }
    }
  },
  // types text out; a press finishes it at once
  type(el, text) { return new Promise((res) => { let i = 0, skip = false; const G = this.gen, rich = smRich(text); this.wait = () => { skip = true; };
    const step = () => { if (G !== this.gen) return; if (skip) i = rich.length; else i += 1; el.innerHTML = smHtml(rich, i); if (i >= rich.length) { this.wait = null; res(); return; } setTimeout(step, 22); }; step(); }); },
  tap() { return new Promise((res) => { this.el("smMore").hidden = false; const t0 = performance.now(); this.wait = () => { if (performance.now() - t0 < 250) return; this.wait = null; this.el("smMore").hidden = true; res(); }; }); },

  /* ---------- questions (the Cell Rescue bio-scan style) ---------- */
  ask(q, kind, ch, opts = {}) { return new Promise((res) => {
    APP.mode = opts.inFight ? "storyq" : "story"; this.show("smQ"); this.keyNav = null; this.wait = null;
    const order = q.c.map((_, i) => i); if (!q.c.every((c) => /^[A-D](\s—|$)/.test(c))) for (let i = order.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
    this.el("smQTag").textContent = kind === "check" ? "CHECK-IN" : "MEGAFORM LOCK · ANSWER TO FIRE " + ch.mega.name.toUpperCase();
    this.el("smQWho").textContent = smName(ch.player === "choose" ? this.S.pick || "nucleus" : ch.player).toUpperCase();
    drawQuestion(this.el("smQFig"), q); this.el("smQText").textContent = q.q;
    const list = this.el("smQAns"), fb = this.el("smQFb"); list.innerHTML = ""; fb.hidden = true; fb.className = "fb"; fb.innerHTML = ""; // (the last question's Continue button must not survive into this one)
    const rec = { ch: this.S.ch, kind, q: q.q, tries: 0, first: null, right: false, time: new Date().toISOString() }; let solved = false;
    const answer = (b, orig) => {
      if (solved || b.disabled) return; if (rec.first === null) rec.first = q.c[orig];
      const ok = orig === q.a; fb.hidden = false; fb.innerHTML = "";
      if (!ok) { rec.tries++; b.disabled = true; b.classList.add("bad"); AUDIO.sfx("block");
        if (kind === "mega") { // wrong megaform answer: explain, the fight goes on, a different question comes next time
          solved = true; mark(); this.qT = performance.now(); [...list.children].forEach((x) => (x.disabled = true)); fb.className = "fb miss";
          fb.innerHTML = `<p><b>Not quite.</b> ${smEsc(q.why)}</p><p class="small">The megaform fizzles. ${smEsc(smName(ch.foe))} recovers some health. Wear them down again for a new question.</p>`;
          const nx = document.createElement("button"); nx.className = "mbtn go"; nx.textContent = "BACK TO THE FIGHT"; nx.onclick = () => { this.record(rec, opts); res(false); }; fb.appendChild(nx); nx.focus(); return; }
        fb.className = "fb miss"; fb.innerHTML = "<p><b>Not quite.</b> Look at the diagram again and try another answer.</p>"; sel = -1; mark(); if (fb.offsetParent && fb.getBoundingClientRect().bottom > innerHeight) fb.scrollIntoView({ block: "nearest", behavior: "smooth" }); return; }
      solved = true; mark(); rec.solved = true; b.classList.add("good"); [...list.children].forEach((x) => (x.disabled = true)); rec.right = rec.tries === 0; AUDIO.sfx("confirm");
      fb.className = "fb hit"; fb.innerHTML = `<p><b>${rec.tries ? "That's it." : "Correct!"}</b> ${smEsc(q.why)}</p>`;
      this.qT = performance.now(); const nx = document.createElement("button"); nx.className = "mbtn go"; nx.textContent = kind === "mega" ? "FIRE THE MEGAFORM!" : "CONTINUE"; nx.onclick = () => { this.record(rec, opts); res(true); }; fb.appendChild(nx); nx.focus();
    };
    order.forEach((orig, n) => { const b = document.createElement("button"); b.className = "ans"; b.innerHTML = `<span class="k">${n + 1}</span><span>${smEsc(q.c[orig])}</span>`; b.onclick = () => answer(b, orig);
      b.onpointerenter = () => { if (!b.disabled) { sel = n; mark(); } }; list.appendChild(b); });
    // a highlighted answer that the arrows / d-pad move and Enter / A picks (controllers have no mouse)
    // nothing is highlighted until the player chooses, so buttons still being pressed from the fight can never pick an answer
    let sel = -1; const mark = () => [...list.children].forEach((b, i) => b.classList.toggle("sel", i === sel && !solved));
    this.qMove = (d) => { const n = list.children.length; if (sel < 0) sel = d > 0 ? -1 : 0; for (let k = 0; k < n; k++) { sel = (sel + d + n) % n; if (!list.children[sel].disabled) break; } mark(); this.el("smQHint").classList.remove("show"); };
    this.qPick = () => { const b = list.children[sel]; if (b && !b.disabled) b.click(); else { const h = this.el("smQHint"); h.classList.remove("show"); void h.offsetWidth; h.classList.add("show"); } };
    this.qAnswer = (n) => { const b = list.children[n]; if (b) { sel = n; b.click(); } };
    this.qT = performance.now(); this.el("smQHint").classList.remove("show"); mark();
  }); },
  // the first attempt at each question slot is what's scored; later megaform questions in the same fight are logged as retries
  record(rec, opts) { if (opts.retry || this.S.answers.some((x) => !x.retry && x.ch === rec.ch && x.kind === rec.kind)) rec.retry = true; this.S.answers.push(rec); this.store(); },
  score() { const a = this.S ? this.S.answers.filter((x) => !x.retry) : []; return { right: a.filter((x) => x.right).length, total: STORY.length * 2, asked: a.length }; },

  /* ---------- story battles ---------- */
  async battle(ch, n) {
    const S = this.S, key = ch.id + n;
    for (;;) {
      await this.prefight(ch, n);
      const won = await this.fight(ch, n);
      if (won === "quit") throw "quit";
      if (won) return;
      S.losses[key] = (S.losses[key] || 0) + 1; this.store();
      const G = this.gen; await this.card("DEFEATED", "Try again. " + smName(ch.foe) + " is a little weaker now.", "lose"); if (G !== this.gen) return new Promise(() => {});
    }
  },
  /* ---------- 1.1: the chapter's Cell Rescue mission, played in a frame (mission/index.html) ---------- */
  missionBrief(ch) { return new Promise((res) => { APP.mode = "story"; this.show("smPre"); const me = this.me(ch), fo = ch.foe, M = ch.mission;
    this.el("smPreN").textContent = "MISSION · " + M.type; this.el("smPreP").textContent = M.name.toUpperCase() + ". " + M.brief;
    this.el("smPreRule").textContent = "A Cell Rescue mission: the controls are shown when it starts. Rangers can't be hurt here; the mission is about doing the organelle's real job.";
    this.el("smPreL").style.cssText = `--c:${BYID[M.cr].hex};background-image:url(${PORTRAITS[M.cr]})`; this.el("smPreR").style.cssText = `--c:${BYID[fo] ? BYID[fo].hex : "#7c4"};background-image:url(${PORTRAITS[fo]})`;
    this.el("smPreR").classList.toggle("inf", fo !== "phage"); this.el("smPreGo").textContent = "START MISSION";
    this.el("smPreGo").onclick = () => { AUDIO.sfx("confirm"); res(); }; this.menuKeys(["smPreGo"]); }); },
  async mission(ch) {
    const M0 = ch.mission, key = (ch.id || M0.cr) + "-m", G0 = this.gen;
    await this.panel({ img: key, side: 0, lines: M0.pre, cap: M0.cap }, ch); if (G0 !== this.gen) return new Promise(() => {});
    await this.missionBrief(ch);
    const S = this.S, M = ch.mission, box = this.el("smMission");
    const r = await new Promise((res) => {
      this.show(null); this.keyNav = null; APP.mode = "mission"; APP.setMusic("mission");
      const cards = $id("cards"), was = cards.innerHTML; cards.innerHTML = missionControls(M, BYID[M.cr]); // the mission's buttons in the Move List panel while it plays
      const done = (d) => { if (d.stars) { S.stars = S.stars || {}; S.stars[S.ch] = Math.max(S.stars[S.ch] || 0, d.stars); } (d.answers || []).forEach((a) => this.record({ ch: S.ch, kind: "mission", q: a.question, right: !!a.correct, tries: a.correct ? 0 : 1, solved: true }, {})); };
      // missions moved into the page run here, drawn with OR3's sprites and rooms (crm/host.js); the rest still open Cell Rescue in a frame
      if (missionNative(M)) {
        const end = (v) => { this.missionEnd = null; box.hidden = true; cards.innerHTML = was; APP.mode = "story"; this.music(); res(v); };
        box.hidden = false; this.missionEnd = () => CRM && CRM.quit();
        if (!CRM) CRM = CRM_BOOT(SPRITE_META);
        CRM.start({ mission: M.cr, zone: M.zone, name: S.name || "Ranger", done: (d) => { if (d.type === "done") { done(d); end("done"); } else end("quit"); } });
        return;
      }
      const f = document.createElement("iframe"); f.title = "Cell Rescue mission"; f.setAttribute("allow", "gamepad; autoplay; fullscreen");
      f.src = "mission/index.html?" + new URLSearchParams({ mission: M.cr, zone: M.zone, name: S.name || "Ranger" });
      box.append(f); box.hidden = false;
      const end = (v) => { removeEventListener("message", on); this.missionEnd = null; box.hidden = true; f.remove(); cards.innerHTML = was; APP.mode = "story"; this.music(); res(v); };
      const on = (e) => { const d = e.data || {}; if (d.source !== "cell-rescue" || e.source !== f.contentWindow) return;
        if (d.type === "ready") { try { f.focus(); f.contentWindow.focus(); } catch (_) {} }
        else if (d.type === "done") { done(d); end("done"); }
        else if (d.type === "quit" || d.type === "error") end("quit"); };
      addEventListener("message", on); this.missionEnd = () => end("quit");
    });
    if (r === "quit") throw "quit";
    await this.panel({ img: key, side: 1, lines: M0.post }, ch);
  },
  prefight(ch, n) { return new Promise((res) => { APP.mode = "story"; this.show("smPre"); const me = this.me(ch), fo = ch.foe; this.el("smPreGo").textContent = "FIGHT!";
    this.el("smPreN").textContent = "BATTLE " + n + (n === 2 ? " · MEGAFORM ROUND" : "");
    this.el("smPreP").textContent = (n === 1 ? ch.b1 : ch.b2).intro;
    this.el("smPreRule").textContent = n === 1 ? "Win with punches, kicks and specials. Megaforms are locked this round." : `Break ${smName(fo)}'s first health bar, then answer a question about ${smName(me)} to fire ${ch.mega.name}.`;
    this.el("smPreL").style.cssText = `--c:${BYID[me].hex};background-image:url(${PORTRAITS[me]})`; this.el("smPreR").style.cssText = `--c:${BYID[fo].hex};background-image:url(${PORTRAITS[fo]})`;
    this.el("smPreR").classList.toggle("inf", fo !== "phage");
    this.el("smPreGo").onclick = () => { AUDIO.sfx("confirm"); res(); }; this.menuKeys(["smPreGo"]); }); },
  me(ch) { return ch.player === "choose" ? this.S.pick : ch.player; },
  fight(ch, n) { return domainArt(this.me(ch)).then(() => new Promise((res) => {
    this.show(null); this.keyNav = null; const S = this.S, losses = S.losses[ch.id + n] || 0, me = this.me(ch);
    APP.picks = [me, ch.foe]; APP.tower = null; APP.gameMode = "story"; APP.diff = 1;
    APP.storyFight = { ch, n, res, losses, asked: 0, pending: false, cine: false };
    APP.startFight(ch.stage);
    const g = APP.game, [a, b] = g.f, ph = ch.foe === "phage", H = !!S.hard;
    // every loss: the foe hits softer and fights a bit slower
    g.noUlt = true; g.story = true;
    if (H) { // HARD: the original story tuning, a little above the arcade's Medium
      const D = Math.pow(0.85, losses); g.dmgMul = [n === 1 ? 1.05 : 1.15, (ph ? 1.05 : 0.9) * D];
      if (b.ctrl && b.ctrl.level != null) b.ctrl.level = Math.max(0.2, (n === 1 ? 0.5 : 0.45) + (ph ? 0.1 : 0) + Math.min(0.15, S.ch * 0.012) - 0.08 * losses);
    } else { // NORMAL: students are here to learn, not to grind. Between the arcade's Easy and Medium, building gently toward the Phage
      const D = Math.pow(0.8, losses); g.dmgMul = [(n === 1 ? 1.5 : 1.6) * (ph ? 1.15 : 1), (ph ? 0.5 : 0.55) * D];
      if (b.ctrl && b.ctrl.level != null) b.ctrl.level = Math.max(0.05, (n === 1 ? 0.2 : 0.16) + Math.min(0.08, S.ch * 0.006) - 0.06 * losses);
    }
    if (ch.foe !== "phage") b.infected = true;
    if (n === 2) { b.hp = 60; b.dispHp = b.ghostHp = 60; g.onBarBreak = (def) => { if (def === b) this.megaAsk(); }; g.noKO = (def) => def === b && !APP.storyFight.cine; }
    $id("sideMode").textContent = `STORY · ${ch.finale ? "FINALE" : "CH " + (S.ch + 1)} · BATTLE ${n}`;
  })); },
  // called by the app each frame of a story fight
  tick(g) { const F = APP.storyFight; if (!F) return; g.timer = 99; g.f[0].meter = g.f[1].meter = 0;
    const b = g.f[1]; if (F.n === 2 && F.asked > 0 && !F.pending && !F.cine && g.phase === "fight" && b.bars === 1 && b.hp <= 45 && !["cine", "intro", "ko"].includes(b.state)) this.megaAsk(); },
  async megaAsk() {
    const F = APP.storyFight, g = APP.game; if (!F || F.pending || F.cine) return; F.pending = true;
    const ch = F.ch, q = ch.quiz[F.asked % ch.quiz.length], retry = F.asked > 0; F.asked++;
    await new Promise((r) => setTimeout(r, 450)); // let the bar-break land first
    const ok = await this.ask(q, "mega", ch, { inFight: true, retry });
    this.show(null); APP.mode = "fight"; F.pending = false;
    const [a, b] = g.f;
    if (!ok) { b.hp = Math.min(BAR_HP, b.hp + 30); b.dispHp = b.hp; HUD.update(g); return; }
    // the megaform ends the match: it fires from wherever they are, slowed, with narration
    F.cine = true; b.bars = 1; b.hp = 1; b.dispHp = 1; a.set("idle"); b.set("idle"); a.vx = b.vx = 0; a.y = b.y = 0; a.grounded = b.grounded = true;
    g.startCine(a, b); this.narrate(g, ch);
  },
  narrate(g, ch) {
    // the science comes first, as a pop-up over the frozen opening frame; once it's closed the slowed megaform plays straight through
    const c = g.cine; if (!c) return; const steps = ch.mega.steps, box = this.el("smNarr"), list = this.el("smNarrL");
    const step0 = c.step.bind(c); let hold = true;
    this.el("smNarrN").textContent = "MEGAFORM · " + ch.mega.name.toUpperCase(); this.el("smNarrT").textContent = "The science behind the move:";
    list.innerHTML = steps.map((x) => `<li>${smEsc(x)}</li>`).join(""); list.hidden = false;
    box.classList.add("pop"); box.hidden = false; this.el("smNarrMore").hidden = false; AUDIO.sfx("select");
    this.narrNext = () => { if (!hold) return; hold = false; box.hidden = true; box.classList.remove("pop"); list.hidden = true; this.el("smNarrMore").hidden = true; AUDIO.sfx("confirm"); };
    c.step = (dt) => { if (hold) return false; const done = step0(dt * 0.5); if (done) { box.hidden = true; this.narrNext = null; } return done; };
  },
  // the app hands every finished story fight here instead of the normal results screen
  fightOver(won) { const F = APP.storyFight; if (!F) return; APP.storyFight = null; APP.mode = "story"; HUD.show(false); this.el("smNarr").hidden = true; this.el("smNarr").classList.remove("pop"); this.narrNext = null;
    setTimeout(() => { APP.endGame(); F.res(won); }, 300); },
  quitFight() { const F = APP.storyFight; if (!F) return; APP.storyFight = null; APP.mode = "story"; HUD.show(false); this.el("smNarr").hidden = true; APP.endGame(); F.res("quit"); },

  /* ---------- the finale's Ranger pick ---------- */
  choose() { return new Promise((res) => { APP.mode = "story"; this.show("smPick"); this.keyNav = null;
    const g = this.el("smPickGrid"); g.innerHTML = ROSTER.map((r) => `<button class="pk" data-id="${r.id}" style="--c:${r.hex};background-image:url(${PORTRAITS[r.id]})"><b>${smEsc(r.name.replace(" Ranger", ""))}</b></button>`).join("");
    g.onclick = (e) => { const b = e.target.closest(".pk"); if (!b) return; AUDIO.sfx("confirm"); res(b.dataset.id); }; }); },

  /* ---------- the end ---------- */
  async finale() { APP.mode = "story"; this.show("smEnd"); const s = this.score();
    this.el("smEndScore").textContent = `${s.right} / ${s.total}`; this.el("smEndPct").textContent = Math.round((100 * s.right) / s.total) + "% right on the first try";
    this.el("smEndCard").onclick = () => this.reportCard(); this.el("smEndMap").onclick = () => this.map(); this.menuKeys(["smEndCard", "smEndMap"]); APP.setMusic("menu"); },

  /* ---------- report card: a one-page printable PDF, drawn on a canvas ---------- */
  reportCard() {
    const S = this.S, s = this.score(), W = 1700, H = 2200, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#3a1d6e"; g.fillRect(0, 0, W, 230); g.fillStyle = "#ffd21f"; g.fillRect(0, 230, W, 10);
    g.fillStyle = "#fff"; g.font = "bold 68px Arial"; g.fillText("ORGANELLE RANGERS", 80, 110); g.font = "bold 40px Arial"; g.fillStyle = "#ffd21f"; g.fillText("STORY MODE REPORT CARD: “HIJACKED”", 80, 180);
    g.fillStyle = "#1d1a24"; g.font = "bold 46px Arial"; g.fillText(S.name, 80, 330); g.font = "34px Arial"; g.fillStyle = "#555";
    g.fillText(`${S.period ? "Class period: " + S.period + "    " : ""}Printed ${new Date().toLocaleString()}`, 80, 385);
    const chDone = S.done ? STORY.length : S.ch; g.fillText(`Chapters completed: ${chDone} of ${STORY.length}${S.done ? "  (story finished!)" : ""}    Difficulty: ${S.hard ? "Hard" : "Normal"}`, 80, 435);
    g.fillStyle = "#f3f0f8"; g.fillRect(1180, 280, 440, 180); g.fillStyle = "#3a1d6e"; g.font = "bold 90px Arial"; g.textAlign = "center"; g.fillText(`${s.right}/${s.total}`, 1400, 390);
    g.font = "bold 26px Arial"; g.fillText("RIGHT ON THE FIRST TRY", 1400, 435); g.textAlign = "left";
    g.font = "24px Arial"; g.fillStyle = "#555"; g.fillText("Each chapter has a check-in question, a mission question and a megaform question. Only first tries count toward the score.", 80, 500);
    // table
    const cols = [80, 210, 380, 1290, 1480], rowH = 46; let y = 560;
    g.fillStyle = "#3a1d6e"; g.fillRect(70, y - 36, W - 140, 50); g.fillStyle = "#fff"; g.font = "bold 24px Arial";
    ["CH", "TYPE", "QUESTION", "FIRST TRY", "TRIES"].forEach((h, i) => g.fillText(h, cols[i], y)); y += rowH;
    const rows = S.answers.filter((x) => !x.retry); g.font = "22px Arial";
    rows.forEach((r, i) => { if (y > H - 120) return; if (i % 2) { g.fillStyle = "#f6f4fa"; g.fillRect(70, y - 32, W - 140, rowH); }
      g.fillStyle = "#1d1a24"; g.fillText(STORY[r.ch] && STORY[r.ch].finale ? "F" : String(r.ch + 1), cols[0], y); g.fillText(r.kind === "check" ? "Check-in" : r.kind === "mission" ? "Mission" : "Megaform", cols[1], y);
      let q = r.q; while (g.measureText(q).width > 880) q = q.slice(0, -4) + "…"; g.fillText(q, cols[2], y);
      g.fillStyle = r.right ? "#127a3c" : "#b3261e"; g.font = "bold 22px Arial"; g.fillText(r.right ? "✔ Correct" : "✘ Missed", cols[3], y); g.font = "22px Arial"; g.fillStyle = "#1d1a24"; g.fillText(String(r.tries + (r.solved ? 1 : 0)), cols[4], y); y += rowH; });
    if (!rows.length) { g.fillStyle = "#777"; g.fillText("No questions answered yet.", cols[2], y); }
    const retries = S.answers.filter((x) => x.retry); if (retries.length && y < H - 140) { g.fillStyle = "#555"; g.font = "22px Arial"; g.fillText(`Extra megaform questions after a miss: ${retries.filter((x) => x.right).length} of ${retries.length} answered right.`, 80, y + 20); }
    g.fillStyle = "#999"; g.font = "20px Arial"; g.fillText("Organelle Rangers · Zanmann Studios", 80, H - 50);
    const jpg = atob(c.toDataURL("image/jpeg", 0.9).split(",")[1]); const blob = smPdf(jpg, W, H);
    const file = `Organelle-Rangers-Report-${S.name.replace(/[^\w-]+/g, "_")}.pdf`;
    if (typeof NATIVE !== "undefined" && NATIVE) { nativeShareFile(blob, file, "Organelle Rangers report card").catch(() => {}); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `Organelle-Rangers-Report-${S.name.replace(/[^\w-]+/g, "_")}.pdf`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  },

  /* ---------- input ---------- */
  key(e) {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) { if (e.code === "Enter") this.el("smNameGo").click(); return; }
    const c = e.code, ok = c === "Enter" || c === "Space" || c === "KeyZ", back = c === "Escape";
    if (back && this.abort && APP.mode === "story" && this.el("smMap").hidden && this.el("smNext").hidden) { AUDIO.sfx("confirm"); this.abort(); e.preventDefault(); return; }
    if (/^Digit[1-4]$/.test(c) && !this.el("smQ").hidden) { this.qAnswer && this.qAnswer(+c.slice(5) - 1); e.preventDefault(); return; }
    if (!this.el("smQ").hidden) { e.preventDefault(); if (e.repeat) return;
      if (c === "ArrowDown" || c === "ArrowRight") this.qInput(1); else if (c === "ArrowUp" || c === "ArrowLeft") this.qInput(-1); else if (ok) this.qInput(0);
      return; }
    if (this.wait && ok && !e.repeat) { this.wait(); e.preventDefault(); return; }
    if (this.keyNav) { const N = this.keyNav;
      if (c === "ArrowDown" || c === "ArrowRight") { N.i = (N.i + 1) % N.ids.length; this.markNav(); AUDIO.sfx("move"); e.preventDefault(); }
      else if (c === "ArrowUp" || c === "ArrowLeft") { N.i = (N.i + N.ids.length - 1) % N.ids.length; this.markNav(); AUDIO.sfx("move"); e.preventDefault(); }
      else if (ok && !e.repeat) { this.el(N.ids[N.i]).click(); e.preventDefault(); }
      else if (back && !this.el("smMap").hidden) this.leave(); }
  },
  // the question screen's one way in, shared by the keyboard and the controller (gamepad.js calls it directly, so a
  // controller never depends on key events). d: +1 / -1 move the highlight, 0 = A / Enter
  qOpen() { return !!this.qMove && !this.el("story").hidden && !this.el("smQ").hidden; },
  qInput(d) {
    if (!this.qOpen()) return false;
    const t = performance.now(); if (this.qLast && this.qLast.d === d && t - this.qLast.t < 110) return true; this.qLast = { d, t }; // one press reported twice (browser + controller) counts once
    const fb = this.el("smQFb"), go = !fb.hidden && fb.querySelector("button");
    if (go) { if (d === 0 && t - this.qT > 600) go.click(); return true; } // answered: A continues, after a short pause so the explanation isn't skipped by accident
    if (d) { this.qMove(d); AUDIO.sfx("move"); } else this.qPick();
    return true;
  },
  click(e) { if (e.target.closest("button,input,.ans")) return; if (this.wait) this.wait(); },
};

/* a minimal one-page PDF holding a JPEG (Letter size), so the report card prints anywhere without a library */
function smPdf(jpg, w, h) {
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0; const add = (s) => { const b = typeof s === "string" ? enc.encode(s) : s; parts.push(b); len += b.length; };
  const bin = new Uint8Array(jpg.length); for (let i = 0; i < jpg.length; i++) bin[i] = jpg.charCodeAt(i);
  const PW = 612, PH = 792, content = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
  add("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  const obj = (n, body) => { offs[n] = len; add(`${n} 0 obj\n`); body(); add("\nendobj\n"); };
  obj(1, () => add("<< /Type /Catalog /Pages 2 0 R >>")); obj(2, () => add("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"));
  obj(3, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`));
  obj(4, () => { add(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bin.length} >>\nstream\n`); add(bin); add("\nendstream"); });
  obj(5, () => add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
  const xref = len; add(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((n) => String(offs[n]).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}
