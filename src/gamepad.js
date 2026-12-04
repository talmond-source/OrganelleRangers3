/* ================= Game controllers (Xbox, PlayStation, Switch Pro, any "standard" pad) =================
   Browsers hide controllers until a button is pressed, then report them through the Gamepad API.
   We poll every frame. Nothing needs switching on: the keyboard and the controller work side by side,
   and the on-screen button hints follow whichever one was used last.

   Fight:  stick / d-pad move · A punch · B kick · X special (= punch+kick) · Y, RB or RT Megaform
           LB or LT also does a special · Start (Menu) pauses
   Menus:  stick / d-pad choose · A select · B back · Start select
   Versus (two controllers on one screen): the controller that has been driving the menus is Player 1, and the first
   other controller to press a button becomes Player 2. Player 2 picks its own Ranger and fights through PAD.held(1). */
const PAD = (() => {
  // Edge on Xbox: ask for raw controller input instead of the browsing cursor (ignored elsewhere)
  try { navigator.gamepadInputEmulation = "gamepad"; } catch (_) {}
  const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
  const DIRS = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" };
  const HOLD = { punch: "PadPunch", kick: "PadKick", special: "PadSpecial", ult: "PadUlt" };
  let prev = {}, dirPrev = {}, repeatAt = {}, active = false, index = -1, qWas = false;
  const S = { connected: false, active: false, name: "" };
  let p2 = -1, p2Prev = {}, p2DirPrev = {}, p2Rep = {}; const P2 = { left: false, right: false, up: false, down: false, punch: false, kick: false, special: false, ult: false };
  const versus = () => typeof APP !== "undefined" && APP.gameMode === "versus" && ["select", "fight", "paused", "results"].includes(APP.mode);

  const btn = (gp, i) => { const b = gp.buttons[i]; return !!b && (b.pressed || b.value > 0.5); };
  const send = (code) => { // a full key press, for menus, the intro movie and pausing
    const key = { Enter: "Enter", Escape: "Escape", ArrowUp: "ArrowUp", ArrowDown: "ArrowDown", ArrowLeft: "ArrowLeft", ArrowRight: "ArrowRight" }[code] || code;
    dispatchEvent(new KeyboardEvent("keydown", { code, key, bubbles: true, cancelable: true }));
    dispatchEvent(new KeyboardEvent("keyup", { code, key, bubbles: true, cancelable: true }));
  };
  function setUsing(on) {
    if (active === on) return; active = S.active = on;
    document.body.classList.toggle("pad", on);
    if (typeof refreshHints === "function") refreshHints();
  }
  addEventListener("gamepadconnected", (e) => { S.connected = true; S.name = e.gamepad.id; if (typeof HUD !== "undefined" && HUD.toast) try { HUD.toast(0, "CONTROLLER CONNECTED"); } catch (_) {} });
  addEventListener("gamepaddisconnected", (e) => { S.connected = !!pick(); for (const k of Object.values(DIRS).concat(Object.values(HOLD))) KEYS.delete(k);
    if (e.gamepad && e.gamepad.index === p2) { p2 = -1; for (const k in P2) P2[k] = false; if (typeof APP !== "undefined" && APP.p2Lost) APP.p2Lost(); } });
  // keyboard or mouse use hands the hints back to the keyboard
  addEventListener("keydown", (e) => { if (e.isTrusted) setUsing(false); }, true);
  addEventListener("pointerdown", (e) => { if (e.isTrusted && e.pointerType === "mouse") setUsing(false); }, true);

  function pick() {
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    if (index >= 0 && list[index] && list[index].connected) return list[index];
    for (const gp of list) if (gp && gp.connected && gp.index !== p2 && gp.buttons.some((b) => b.pressed)) { index = gp.index; return gp; }
    for (const gp of list) if (gp && gp.connected && gp.index !== p2) return gp;
    return null;
  }
  function readPad(gp) {
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, dz = 0.45, std = gp.mapping === "standard";
    const dir = { up: btn(gp, B.UP) || ay < -dz, down: btn(gp, B.DOWN) || ay > dz, left: btn(gp, B.LEFT) || ax < -dz, right: btn(gp, B.RIGHT) || ax > dz };
    // controllers the browser doesn't recognise often report the d-pad as one "hat" axis (axis 9: -1 = up, then clockwise in 2/7 steps)
    const hat = !std && gp.axes.length > 9 ? gp.axes[9] : 2;
    const hk = (hat + 1) * 3.5, h = Math.round(hk);
    if (h >= 0 && h <= 7 && Math.abs(hk - h) < 0.15) { if (h === 7 || h <= 1) dir.up = true; if (h >= 1 && h <= 3) dir.right = true; if (h >= 3 && h <= 5) dir.down = true; if (h >= 5 && h <= 7) dir.left = true; }
    const now = {}; for (const k in B) now[k] = btn(gp, B[k]); for (let i = 0; i < 10; i++) now["b" + i] = btn(gp, i);
    return { dir, now, std };
  }
  // Player 2's controller in Versus: its own held buttons for the fight, and its own presses for picking a Ranger
  function pollP2(p1) {
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    if (p2 >= 0 && (!list[p2] || !list[p2].connected || p2 === p1)) p2 = -1;
    if (p2 < 0) for (const gp of list) if (gp && gp.connected && gp.index !== p1 && gp.buttons.some((b) => b.pressed)) { p2 = gp.index; p2Prev = {}; p2DirPrev = {}; for (const k in readPad(gp).now) p2Prev[k] = true; if (APP.p2Joined) APP.p2Joined(); break; }
    const gp = p2 >= 0 ? list[p2] : null; if (!gp) { for (const k in P2) P2[k] = false; return; }
    const { dir, now, std } = readPad(gp), edge = (k) => now[k] && !p2Prev[k];
    Object.assign(P2, dir, { punch: now.A, kick: now.B, special: now.X || now.LB || now.LT, ult: now.Y || now.RB || now.RT });
    if (APP.mode === "select" && APP.p2Input) {
      const t = performance.now();
      for (const k in DIRS) { if (dir[k] && !p2DirPrev[k]) { APP.p2Input(k); p2Rep[k] = t + 380; } else if (dir[k] && t >= p2Rep[k]) { APP.p2Input(k); p2Rep[k] = t + 140; } }
      if (std ? edge("A") || edge("START") : [0, 1, 2, 3, 9].some((i) => now["b" + i] && !p2Prev["b" + i])) APP.p2Input("ok"); else if (edge("B")) APP.p2Input("back");
    } else if (APP.mode === "fight" && (edge("START") || edge("VIEW"))) send("Escape"); // either player can pause
    p2Prev = now; p2DirPrev = dir;
  }
  function poll() {
    const gp = pick();
    if (versus()) pollP2(gp ? gp.index : -1); else if (p2 >= 0) { p2 = -1; for (const k in P2) P2[k] = false; }
    if (!gp) return;
    const { dir, now, std } = readPad(gp);
    if (!S.seen) { S.seen = true; const tag = document.getElementById("buildTag"); if (tag) tag.textContent += " · pad " + (std ? "std" : "raw " + gp.buttons.length + "/" + gp.axes.length); }
    const anyNow = Object.values(now).some(Boolean) || Object.values(dir).some(Boolean);
    if (typeof APP !== "undefined" && APP.mode === "mission") { prev = now; dirPrev = dir; return; } // a Cell Rescue mission frame reads the controller itself
    if (anyNow) setUsing(true);
    if (!active) { prev = now; dirPrev = dir; return; }
    const edge = (k) => now[k] && !prev[k];
    const mode = typeof APP !== "undefined" ? APP.mode : "movie";
    const fighting = mode === "fight";

    // held directions drive the fighter
    for (const k in DIRS) { if (dir[k]) KEYS.add(DIRS[k]); else if (dirPrev[k]) KEYS.delete(DIRS[k]); }
    // held buttons for the fighter (read by PlayerCtrl)
    const hold = { punch: now.A, kick: now.B, special: now.X || now.LB || now.LT, ult: now.Y || now.RB || now.RT };
    for (const k in HOLD) { if (hold[k] && fighting) KEYS.add(HOLD[k]); else KEYS.delete(HOLD[k]); }

    // a story question on screen (also the ones that pop up mid-fight): drive it directly, not through key events
    if (typeof SM !== "undefined" && SM.qOpen && SM.qOpen()) {
      const t = performance.now();
      if (!qWas) for (const k in DIRS) repeatAt[k] = 0; // a direction still held from the fight does nothing until it is pressed again (no accidental answers)
      qWas = true;
      for (const k in DIRS) { const d = k === "down" || k === "right" ? 1 : -1;
        if (dir[k] && !dirPrev[k]) { SM.qInput(d); repeatAt[k] = t + 380; }
        else if (dir[k] && repeatAt[k] && t >= repeatAt[k]) { SM.qInput(d); repeatAt[k] = t + 160; } }
      const conf = std ? edge("A") || edge("START") || edge("X") : [0, 1, 2, 3, 9].some((i) => now["b" + i] && !prev["b" + i]);
      if (conf) SM.qInput(0);
      prev = now; dirPrev = dir; return;
    }
    qWas = false;
    if (fighting) { if (edge("START") || edge("VIEW")) send("Escape"); else if (edge("A") && typeof SM !== "undefined" && SM.narrNext) send("Enter"); } // A continues a story megaform's teaching caption
    else {
      // menus: one press per tap, auto-repeat when a direction is held
      const t = performance.now();
      for (const k in DIRS) {
        if (dir[k] && !dirPrev[k]) { send(DIRS[k]); repeatAt[k] = t + 380; }
        else if (dir[k] && t >= repeatAt[k]) { send(DIRS[k]); repeatAt[k] = t + 140; }
      }
      if (edge("A") || edge("START")) send("Enter");
      else if (edge("B") || edge("VIEW")) send("Escape");
      else if (mode === "intro" || mode === "movie") { if (edge("X") || edge("Y")) send("Enter"); }
    }
    prev = now; dirPrev = dir;
  }
  (function loop() { try { poll(); } catch (_) {} requestAnimationFrame(loop); })();
  // a short buzz when you land or take a hit (pads that support it)
  S.rumble = (strong, ms = 120, seat = 0) => { if (!active || strong <= 0) return; const gp = seat === 1 ? (p2 >= 0 && navigator.getGamepads()[p2]) : pick(); const v = gp && gp.vibrationActuator; if (!v || !v.playEffect) return;
    try { v.playEffect("dual-rumble", { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, strong * 0.7) }).catch(() => {}); } catch (_) {} };
  S.held = (seat) => (seat === 1 ? P2 : null); // Player 2's buttons, read by its PlayerCtrl
  S.p2 = () => p2 >= 0;
  return S;
})();
