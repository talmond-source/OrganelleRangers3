/* ================= Two phones, one fight (iPhone/iPad app only: not in the classroom build) =================
   Multiplayer → Nearby phone. One phone hosts a room, the other joins it over Apple's nearby link (the native "Nearby"
   plugin in mobile/ios/App/App/AppDelegate.swift: Bluetooth / peer-to-peer Wi-Fi, no internet, no accounts).
   Lockstep: every frame each phone sends its own buttons for the frame DELAY ahead, and a frame is only simulated once
   both players' buttons for it are in. Both phones therefore compute the very same fight (the fight step has no random
   rolls or clock reads that change what happens; sparks and shake may differ, harmlessly). Each input packet repeats the
   last HIST frames, so a lost packet costs nothing. A fingerprint of the fight is compared once a second; if the two
   ever disagree, the match stops rather than letting each phone show a different winner.
   Local tests: two tabs on localhost with ?nettest (&lag=ms &jitter=ms &loss=0..1) talk through a BroadcastChannel. */
const NET = (() => {
  const DELAY = 4, HIST = 12, SUM_EVERY = 60;
  const Q = new URLSearchParams(location.search), LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), TEST = LOCAL && Q.has("nettest");
  const S = { on: false, role: null, slot: 0, link: null, code: "", rooms: {}, status: "idle", err: "", them: "", match: 0, picks: null, stage: null,
    frame: 0, cur: 0, top: 0, acc: 0, inp: [new Map(), new Map()], sums: new Map(), theirSums: new Map(), stall: 0, tick: 0, again: [false, false], desyncs: 0, helloed: false };
  const ver = () => { const t = document.getElementById("buildTag"); return t ? t.textContent.trim() : "?"; };
  const available = () => TEST || (typeof NATIVE !== "undefined" && NATIVE && !!window.Capacitor);
  const send = (m, rel) => { if (S.link) S.link.send(m, rel); };

  /* ---------- the two transports: Apple's nearby link, and a stand-in for tests ---------- */
  function link() {
    if (S.link) return S.link;
    S.link = TEST ? loopback() : nativeLink();
    Object.assign(S.link.on, { found: onFound, lost: onLost, state: onState, msg: onMsg });
    return S.link;
  }
  function nativeLink() {
    const C = window.Capacitor, P = C.registerPlugin ? C.registerPlugin("Nearby") : C.Plugins.Nearby, L = { on: {} };
    P.addListener("peerFound", (e) => L.on.found(e.id, e.name)); P.addListener("peerLost", (e) => L.on.lost(e.id));
    P.addListener("state", (e) => L.on.state(e.state, e.name));
    P.addListener("data", (e) => { let m; try { m = JSON.parse(e.msg); } catch (_) { return; } L.on.msg(m); });
    const ok = (p) => (p && p.catch ? p.catch((err) => L.on.state("error", (err && err.message) || String(err))) : p);
    L.host = (name) => ok(P.host({ name })); L.browse = (name) => ok(P.browse({ name })); L.join = (id) => ok(P.join({ id }));
    L.send = (m, rel) => { try { P.send({ msg: JSON.stringify(m), reliable: !!rel }).catch(() => {}); } catch (_) {} };
    L.stop = () => ok(P.stop());
    return L;
  }
  function loopback() {
    const ch = new BroadcastChannel("or3-nettest"), me = Math.random().toString(36).slice(2, 8), L = { on: {} };
    const lag = +(Q.get("lag") || 15), jit = +(Q.get("jitter") || 10), loss = +(Q.get("loss") || 0);
    let name = "", mode = null, peer = null, adv = null, relQ = Promise.resolve();
    const post = (o) => ch.postMessage(Object.assign({ from: me }, o));
    ch.onmessage = ({ data: d }) => {
      if (d.from === me) return;
      if (d.k === "adv" && mode === "browse" && !peer) L.on.found(d.from, d.name);
      if (d.k === "gone" && mode === "browse") L.on.lost(d.from);
      if (d.k === "inv" && d.to === me && mode === "host" && !peer) { peer = d.from; clearInterval(adv); post({ k: "acc", to: peer, name }); L.on.state("connected", d.name); }
      if (d.k === "acc" && d.to === me && mode === "browse") { peer = d.from; L.on.state("connected", d.name); }
      if (d.k === "msg" && d.to === me && d.from === peer) L.on.msg(d.m);
      if (d.k === "bye" && d.to === me && d.from === peer) { peer = null; L.on.state("notConnected", ""); }
    };
    L.host = (n) => { L.stop(); name = n; mode = "host"; adv = setInterval(() => post({ k: "adv", name }), 300); post({ k: "adv", name }); };
    L.browse = (n) => { L.stop(); name = n; mode = "browse"; };
    L.join = (id) => post({ k: "inv", to: id, name });
    L.send = (m, rel) => { if (!peer) return; if (!rel && Math.random() < loss) return; const to = peer, d = lag + Math.random() * jit;
      if (rel) relQ = relQ.then(() => new Promise((r) => setTimeout(() => { post({ k: "msg", to, m }); r(); }, d / 3))); // reliable: in order, like Apple's
      else setTimeout(() => post({ k: "msg", to, m }), d); };
    L.stop = () => { clearInterval(adv); if (peer) post({ k: "bye", to: peer }); if (mode === "host") post({ k: "gone" }); peer = null; mode = null; };
    addEventListener("pagehide", () => L.stop());
    return L;
  }

  /* ---------- rooms ---------- */
  const code4 = () => Array.from({ length: 4 }, () => "123456789"[(Math.random() * 9) | 0]).join(""); // digits: random letters can spell words
  function host() { reset(); S.role = "host"; S.slot = 0; S.code = code4(); S.status = "hosting"; link().host("OR3 " + S.code); ui(); }
  function join() { reset(); S.role = "guest"; S.slot = 1; S.status = "browsing"; link().browse("OR3 guest"); ui(); }
  function joinRoom(id) { S.status = "connecting"; S.joining = S.rooms[id] || ""; link().join(id); ui(); }
  function reset() { pickN = 0; theirPickN = -1; S.on = false; S.helloed = false; S.rooms = {}; S.err = ""; S.match = 0; S.again = [false, false]; S.desyncs = 0; }
  function stop() { S.on = false; S.status = "idle"; if (S.link) S.link.stop(); }
  function onFound(id, name) { const m = /OR3 ([0-9]{4})/.exec(name || ""); if (!m) return; S.rooms[id] = m[1]; ui(); }
  function onLost(id) { delete S.rooms[id]; ui(); }
  function onState(st, name) {
    if (st === "connected") { S.on = true; S.status = "linked"; S.them = name || ""; send({ t: "hi", v: ver() }, true); ui(); return; }
    if (st === "connecting") { S.status = "connecting"; ui(); return; }
    if (st === "error") { S.status = "error"; S.err = name || ""; ui(); return; }
    if (st === "notConnected") { if (S.on) return lost("The other phone left the match."); if (S.status === "connecting") { S.status = S.role === "guest" ? "browsing" : "hosting"; ui(); } }
  }
  function lost(msg) { const was = S.on; stop(); S.status = "lost"; S.err = msg; if (was || (APP.gameMode === "link" && APP.mode !== "link")) APP.linkLost(msg); else ui(); }
  function leave() { if (S.on) send({ t: "by" }, true); setTimeout(stop, 200); S.on = false; S.status = "idle"; }

  /* ---------- messages ---------- */
  function onMsg(m) {
    if (m.t === "in") { if (m.g !== S.match) return; const q = S.inp[1 - S.slot], n = m.b.length; for (let k = 0; k < n; k++) { const f = m.f - n + 1 + k; if (f >= S.frame && !q.has(f)) q.set(f, m.b[k]); } return; }
    if (m.t === "sm") { if (m.g === S.match) checkSum(m.f, m.h); return; }
    if (m.t === "hi") { if (m.v !== ver()) return lost("The two phones have different versions of Organelle Rangers. Update both, then try again."); if (!S.helloed) { S.helloed = true; APP.linkSelect(); } return; }
    if (m.t === "pk") { if (m.n != null) { if (m.n <= theirPickN) return; theirPickN = m.n; } return APP.linkPick(m.i, m.l); }
    if (m.t === "go") return begin(m.id, m.p, m.st);
    if (m.t === "pa") return APP.linkPause(m.on);
    if (m.t === "ag") { S.again[1] = true; return maybeAgain(); }
    if (m.t === "rs") return APP.linkReselect();
    if (m.t === "by") return lost("The other phone left the match.");
  }
  let lastPick = "", pickN = 0, theirPickN = -1;
  function pick(i, l) { const k = i + ":" + l; if (k === lastPick || !S.on) return; lastPick = k; send({ t: "pk", i, l, n: ++pickN }, true); } // numbered: a late older pick never undoes a newer one
  // the host starts every match: both phones get the same Rangers (host = Player 1, on the left) and the same arena
  function start(mine, theirs, stage) { if (S.role !== "host") return; const p = [mine, theirs], st = stage || TOWER_STAGES[(Math.random() * TOWER_STAGES.length) | 0], id = S.match + 1;
    send({ t: "go", id, p, st }, true); begin(id, p, st); }
  function begin(id, p, st) {
    S.match = id; S.picks = p; S.stage = st; S.frame = 0; S.cur = 0; S.acc = 0; S.stall = 0; S.again = [false, false]; lastPick = "";
    S.inp = [new Map(), new Map()]; S.sums = new Map(); S.theirSums = new Map();
    for (let f = 0; f < DELAY; f++) { S.inp[0].set(f, 0); S.inp[1].set(f, 0); } S.top = DELAY - 1;
    APP.linkStart(p, st);
    if (TEST && Q.has("quick")) APP.game.f.forEach((f) => { f.hp = 14; f.bars = 1; }); // tests only: short matches, the same on both pages
    if (TEST && Q.has("mega")) APP.game.f.forEach((f) => { f.meter = 100; }); // tests only: Megaforms straight away
  }
  function again() { S.again[0] = true; send({ t: "ag" }, true); maybeAgain(); }
  function maybeAgain() { if (S.again[0] && S.again[1] && S.role === "host" && S.picks) start(S.picks[0], S.picks[1], S.stage); else if (APP.mode === "results") APP.linkWaitAgain(S.again[0], S.again[1]); }
  function reselect() { send({ t: "rs" }, true); APP.linkReselect(); }
  function pause(on) { if (S.on) send({ t: "pa", on: !!on }, true); }

  /* ---------- lockstep ---------- */
  function bits() { const K = (...c) => c.some((k) => KEYS.has(k)); let b = 0;
    if (K("ArrowLeft")) b |= 1; if (K("ArrowRight")) b |= 2; if (K("ArrowUp")) b |= 4; if (K("ArrowDown")) b |= 8;
    if (K("KeyZ", "KeyA", "PadPunch")) b |= 16; if (K("KeyX", "KeyS", "PadKick")) b |= 32; if (K("Space", "PadUlt")) b |= 64; if (K("PadSpecial")) b |= 128; return b; }
  function raw(slot) { const b = S.inp[slot].get(S.cur) || 0; return { left: !!(b & 1), right: !!(b & 2), up: !!(b & 4), down: !!(b & 8), punch: !!(b & 16), kick: !!(b & 32), ult: !!(b & 64), special: !!(b & 128) }; }
  function sendInputs() { const mine = S.inp[S.slot], b = []; for (let f = Math.max(0, S.top - HIST + 1); f <= S.top; f++) b.push(mine.get(f) || 0); send({ t: "in", g: S.match, f: S.top, b }); }
  function run(g, dt) {
    S.acc = Math.min(S.acc + dt * (g.slow || 1), DT * 8); let n = 0, sent = false;
    while (S.acc >= DT && n < 6) {
      const F = S.frame, mine = S.inp[S.slot], theirs = S.inp[1 - S.slot];
      if (!mine.has(F + DELAY)) { mine.set(F + DELAY, bits()); S.top = F + DELAY; sendInputs(); sent = true; }
      if (!theirs.has(F)) break; // their buttons for this frame haven't arrived: hold here
      S.cur = F; g.step(); S.frame = F + 1; S.acc -= DT; n++;
      mine.delete(F - HIST - 2); theirs.delete(F - 2);
      if (S.frame % SUM_EVERY === 0) { const h = sum(g); S.sums.set(S.frame, h); send({ t: "sm", g: S.match, f: S.frame, h }); checkSum(S.frame); }
    }
    if (!sent && ++S.tick % 2 === 0) sendInputs(); // keep repeating our latest buttons while we wait, in case some were lost
    S.stall = n ? 0 : S.stall + dt;
  }
  // a fingerprint of everything that decides the fight
  function sum(g) { let h = 2166136261; const mix = (v) => { const s = String(v); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); };
    mix(g.phase); mix(Math.round(g.timer * 100)); mix(g.proj.length); mix(g.zones.length);
    for (const f of g.f) { mix(f.state); mix(Math.round(f.hp * 1000)); mix(Math.round(f.x * 1e4)); mix(Math.round(f.y * 1e4)); mix(Math.round((f.meter || 0) * 100)); mix(f.bars); mix(f.stun | 0); mix(f.face); }
    return h >>> 0; }
  function checkSum(f, h) { if (h != null) S.theirSums.set(f, h); const a = S.sums.get(f), b = S.theirSums.get(f); if (a == null || b == null) return;
    S.sums.delete(f); S.theirSums.delete(f); if (a !== b) { S.desyncs++; console.warn("NET: fights differ at frame", f); if (!TEST || !Q.has("keepgoing")) lost("The two phones fell out of sync, so the match was stopped. Sorry! Start a new match to keep playing."); } }

  /* ---------- the Nearby phone screen ---------- */
  function ui() {
    if (typeof APP === "undefined" || APP.mode !== "link") return;
    const t = $id("linkT"), p = $id("linkP"), L = $id("linkList"), b = (k, label, sub) => `<button class="mbtn" data-l="${k}"><b>${label}</b>${sub ? `<small>${sub}</small>` : ""}</button>`;
    let h = "";
    if (S.status === "idle") { t.textContent = "NEARBY PHONE"; p.textContent = "Both phones need Organelle Rangers open, with Bluetooth and Wi-Fi turned on (no internet needed). One phone hosts a room; the other joins it."; h = b("host", "HOST A ROOM", "The other phone joins you") + b("join", "JOIN A ROOM", "Find a room on a phone nearby") + b("back", "BACK"); }
    else if (S.status === "hosting") { t.innerHTML = `ROOM <span class="roomcode">${S.code}</span>`; p.textContent = "Waiting for the other phone. On it: Multiplayer → Nearby phone → Join a room, then pick room " + S.code + "."; h = b("cancel", "CANCEL"); }
    else if (S.status === "browsing") { const ids = Object.keys(S.rooms); t.textContent = "JOIN A ROOM"; p.textContent = ids.length ? "Pick the room code shown on the other phone." : "Looking for rooms nearby… Make sure the other phone has chosen Host a room."; h = ids.map((id) => b("room:" + id, "ROOM " + S.rooms[id])).join("") + b("cancel", "CANCEL"); }
    else if (S.status === "connecting") { t.textContent = "LINKING…"; p.textContent = S.joining ? `Joining room ${S.joining}…` : "Linking the phones…"; h = b("cancel", "CANCEL"); }
    else if (S.status === "linked") { t.textContent = "LINKED!"; p.textContent = "Getting ready…"; h = b("cancel", "CANCEL"); }
    else { t.textContent = S.status === "lost" ? "MATCH OVER" : "COULDN'T LINK"; p.textContent = S.status === "lost" ? S.err : `The nearby link didn't start${S.err ? ` (${S.err})` : ""}. Check that Bluetooth and Wi-Fi are on, and that Organelle Rangers may use the local network (Settings → Privacy & Security → Local Network).`; h = b("host", "HOST A ROOM") + b("join", "JOIN A ROOM") + b("back", "BACK"); }
    if (L.innerHTML !== h) { const keep = APP.sel; L.innerHTML = h; APP.menuSel("linkList", Math.min(keep || 0, L.querySelectorAll(".mbtn").length - 1)); }
  }
  function go(k) {
    AUDIO.sfx("confirm");
    if (k === "host") return host(); if (k === "join") return join();
    if (k && k.startsWith("room:")) return joinRoom(k.slice(5));
    if (k === "cancel") { leave(); S.status = "idle"; return ui(); }
    if (k === "back") { leave(); return APP.toMulti(); }
  }
  function menu() { if (!S.on && S.status !== "lost" && S.status !== "error") S.status = "idle"; ui(); }

  return { available, go, menu, ui, pick, start, again, reselect, pause, leave, run, raw,
    get on() { return S.on; }, get slot() { return S.slot; }, get role() { return S.role; }, get stall() { return S.stall; }, get frac() { return Math.min(1, S.acc / DT); }, _s: S };
})();
