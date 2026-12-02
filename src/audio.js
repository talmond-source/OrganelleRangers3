/* ================= Audio: synthesized arcade SFX + driving music loop (no files needed) ================= */
const AUDIO = {
  ctx: null, on: true, music: null, vol: 0.55,
  init() { if (this.ctx) return; try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.master = this.ctx.createGain(); this.master.gain.value = this.vol; this.master.connect(this.ctx.destination); this.noiseBuf = this.makeNoise(); } catch (e) { this.ctx = null; } this.loadTrack(); this.keepAlive(); },
  // called from every tap/click handler that can start sound: lets iOS play the streamed version later without a tap
  prime() { if (this.ctx && typeof MUSIC_SRC !== "undefined") this.trackEl(); },
  /* ---- the game's music: one recorded track (Phage Fire) under menus, fights, the story and missions ----
     It plays its intro once, then loops 12.8-115.2 s (the file carries 3 s past the loop end, so the loop is seamless
     whatever padding the decoder adds). Changing screens only changes its volume; it never restarts. */
  LOOP: [12.8, 115.2], LEVEL: { menu: 0.6, fight: 0.42, mission: 0.36 }, trackBuf: null, trackState: "",
  /* Two ways to play it, so the song plays on every device: 1) load the whole file and decode it (exact, seamless loop);
     2) if a device won't decode it, stream it through an <audio> element routed into the same volume control.
     There is no other music to fall back on: if both fail, the game is silent and Settings shows why (musicStatus). */
  trackErr: "", trackHow: "",
  loadTrack() {
    if (!this.ctx || this.trackState || typeof MUSIC_SRC === "undefined") return; this.trackState = "loading";
    const note = (m) => { this.trackErr += (this.trackErr ? " / " : "") + m; }, msg = (e) => String((e && (e.message || e.name)) || e || "?");
    const viaFetch = () => fetch(MUSIC_SRC).then((r) => { if (!r.ok && r.status !== 0) throw new Error("fetch " + r.status); return r.arrayBuffer(); });
    const viaXHR = () => new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open("GET", MUSIC_SRC); x.responseType = "arraybuffer";
      x.onload = () => (x.response && x.response.byteLength ? ok(x.response) : no(new Error("xhr " + x.status))); x.onerror = () => no(new Error("xhr failed")); x.send(); });
    const decode = (a) => new Promise((ok, no) => { try { const p = this.ctx.decodeAudioData(a, ok, (e) => no(e || new Error("decode failed"))); if (p && p.catch) p.catch(no); } catch (e) { no(e); } });
    viaFetch().catch((e) => { note(msg(e)); return viaXHR(); })
      .then((a) => { if (!a || !a.byteLength) throw new Error("empty file"); return decode(a); })
      .then((b) => { this.trackBuf = b; this.trackState = "ready"; this.trackHow = "decoded"; this.trackGo(); })
      .catch((e) => { note(msg(e)); this.trackState = "element"; this.trackHow = "streamed"; this.trackGo(); });
  },
  trackGo() { const k = this.wantTrack; this.wantTrack = null; if (k && !this.music && this.on) this.startMusic(k); },
  // the <audio> element: made inside the first tap (iOS only lets a page start media after a tap), then reused
  trackEl() {
    if (this.el || typeof MUSIC_SRC === "undefined") return this.el; const a = new Audio(); a.src = MUSIC_SRC; a.preload = "auto"; a.setAttribute("playsinline", "");
    a.addEventListener("timeupdate", () => { const end = Math.min(this.LOOP[1], (a.duration || 1e9) - 0.4); if (a.currentTime >= end) a.currentTime = this.LOOP[0] + Math.max(0, a.currentTime - end); });
    a.addEventListener("ended", () => { a.currentTime = this.LOOP[0]; a.play().catch(() => {}); });
    a.addEventListener("error", () => { this.trackErr += (this.trackErr ? " / " : "") + "stream error " + (a.error ? a.error.code : "?"); if (this.trackState === "element") this.trackState = "failed"; });
    try { this.elNode = this.ctx.createMediaElementSource(a); } catch (e) { this.elNode = null; }
    a.muted = true; const p = a.play(); if (p && p.then) p.then(() => { if (!this.music || this.music.el !== a) a.pause(); a.muted = false; }).catch(() => { a.muted = false; }); else a.muted = false;
    return (this.el = a);
  },
  playTrack(kind, at) {
    const c = this.ctx, g = c.createGain(); g.gain.value = 0.0001; g.connect(this.master);
    if (this.trackState === "element") {
      const a = this.trackEl(); if (!a) return; if (this.elNode) { try { this.elNode.disconnect(); } catch (_) {} this.elNode.connect(g); }
      if (!a.dataset.started) { a.dataset.started = "1"; try { a.currentTime = kind === "fight" ? this.LOOP[0] : 0; } catch (_) {} }
      a.muted = false; const p = a.play(); if (p && p.catch) p.catch((e) => { this.trackErr += (this.trackErr ? " / " : "") + "play: " + (e.name || e); });
      this.music = { kind: "track", el: a, g, id: 0 }; this.trackLevel(kind, 0.25); return;
    }
    const s = c.createBufferSource(); s.buffer = this.trackBuf; s.loop = true; [s.loopStart, s.loopEnd] = this.LOOP;
    s.connect(g); s.start(c.currentTime + 0.05, at ?? (kind === "fight" ? this.LOOP[0] : 0));
    s.onended = () => { if (this.music && this.music.src === s) { this.music.dead = true; this.wake(); } }; // stopped by the phone, not by us
    this.music = { kind: "track", src: s, g, id: 0 }; this.trackLevel(kind, 0.25);
  },
  musicStatus() {
    if (!SET.sound) return "MUSIC: OFF"; if (!this.ctx) return "MUSIC: STARTS AFTER YOUR FIRST TAP";
    if (this.trackState === "ready") return "MUSIC: PHAGE FIRE ✓" + (this.music && this.music.kind === "track" ? " (PLAYING)" : "");
    if (this.trackState === "element") return "MUSIC: PHAGE FIRE ✓ STREAMED" + (this.music && this.music.kind === "track" ? " (PLAYING)" : "") + (this.trackErr ? " · " + this.trackErr : "");
    if (this.trackState === "loading" || this.trackState === "") return "MUSIC: LOADING…";
    return "MUSIC FAILED: " + (this.trackErr || "unknown");
  },
  trackLevel(kind, ramp = 0.8) { const m = this.music; if (!m || m.kind !== "track") return; m.mode = kind; m.g.gain.setTargetAtTime(this.LEVEL[kind] ?? this.LEVEL.menu, this.ctx.currentTime, ramp / 3); },
  /* ---- keeping the music alive on phones ----
     iOS pauses (or "interrupts") audio when the app goes to the background, the screen locks, or a call or alarm
     comes in, and it does not start it again by itself. So: pause cleanly when hidden, and whenever the game is
     visible again (and once a second as a safety net, and on every tap) put the music back where it should be. */
  keepAlive() {
    if (this.alive || !this.ctx) return; this.alive = true;
    const vis = () => (document.hidden ? this.sleep() : this.wake());
    document.addEventListener("visibilitychange", vis); addEventListener("pageshow", () => this.wake()); addEventListener("pagehide", () => this.sleep()); addEventListener("focus", () => this.wake());
    try { this.ctx.addEventListener("statechange", () => { if (!document.hidden && this.ctx.state !== "running") setTimeout(() => this.wake(), 300); }); } catch (_) {}
    setInterval(() => this.wake(), 1000);
  },
  sleep() { const c = this.ctx; if (!c) return; this.asleep = true; const m = this.music; if (m && m.el) m.el.pause(); if (c.state === "running") c.suspend().catch(() => {}); },
  wake() {
    const c = this.ctx; if (!c || document.hidden) return; this.asleep = false;
    if (c.state !== "running" && c.state !== "closed") c.resume().catch(() => {});
    const m = this.music; if (!this.on || !m || m.kind !== "track") return;
    if (m.el) { const a = m.el; if (a.ended || a.currentTime >= this.LOOP[1]) { try { a.currentTime = this.LOOP[0]; } catch (_) {} } if (a.paused) a.play().catch(() => {}); }
    else if (m.dead) { const mode = m.mode || "menu"; try { m.g.disconnect(); } catch (_) {} this.music = null; this.playTrack(mode, this.LOOP[0]); }
  },
  makeNoise() { const b = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.6, this.ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; },
  tone(f, d, type = "square", v = 0.2, when = 0, slide) { const c = this.ctx; if (!c || !this.on) return; const t = c.currentTime + when; const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(this.master); o.start(t); o.stop(t + d + 0.02); },
  noise(d, v = 0.3, f = 1200, q = 1, when = 0, type = "bandpass") { const c = this.ctx; if (!c || !this.on) return; const t = c.currentTime + when; const s = c.createBufferSource(); s.buffer = this.noiseBuf; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(fl).connect(g).connect(this.master); s.start(t); s.stop(t + d + 0.02); },
  sfx(n) {
    if (!this.ctx || !this.on) return;
    switch (n) {
      case "jab": this.noise(0.08, 0.35, 1800, 1.2); this.tone(180, 0.08, "square", 0.12, 0, 90); break;
      case "kick": this.noise(0.12, 0.4, 900, 1); this.tone(120, 0.12, "square", 0.16, 0, 60); break;
      case "hit": this.noise(0.1, 0.4, 1400, 1); this.tone(150, 0.1, "sawtooth", 0.14, 0, 70); break;
      case "heavy": this.noise(0.22, 0.55, 600, 0.8); this.tone(90, 0.25, "square", 0.25, 0, 40); this.tone(60, 0.3, "sine", 0.3, 0, 35); break;
      case "block": this.noise(0.06, 0.25, 4000, 3); this.tone(900, 0.05, "square", 0.06); break;
      case "whoosh": this.noise(0.22, 0.25, 700, 0.7, 0, "lowpass"); break;
      case "whip": this.noise(0.12, 0.3, 3000, 2); this.tone(1400, 0.1, "sawtooth", 0.06, 0, 300); break;
      case "jump": this.tone(300, 0.12, "square", 0.06, 0, 520); break;
      case "land": this.noise(0.15, 0.3, 300, 0.7, 0, "lowpass"); break;
      case "shoot": this.tone(880, 0.14, "sawtooth", 0.1, 0, 220); this.noise(0.08, 0.2, 2500, 2); break;
      case "charge": this.tone(220, 0.3, "sawtooth", 0.08, 0, 880); break;
      case "zap": this.tone(1200 + Math.random() * 600, 0.06, "sawtooth", 0.07, 0, 300); this.noise(0.05, 0.15, 5000, 4); break;
      case "ding": this.tone(1320, 0.18, "triangle", 0.12); this.tone(1980, 0.22, "triangle", 0.08, 0.06); break;
      case "boom": this.noise(0.7, 0.5, 200, 0.6, 0, "lowpass"); this.tone(70, 0.6, "sine", 0.35, 0, 35); break;
      case "fight": [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.18, "square", 0.1, i * 0.06)); break;
      case "break": this.noise(0.5, 0.5, 900, 0.5); this.tone(220, 0.5, "sawtooth", 0.15, 0, 55); break;
      case "ko": this.noise(1.0, 0.6, 250, 0.5, 0, "lowpass"); this.tone(110, 1.0, "sawtooth", 0.2, 0, 30); break;
      case "win": [392, 523, 659, 784, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, "square", 0.08, i * 0.12)); break;
      case "ultStart": this.tone(110, 0.6, "sawtooth", 0.15, 0, 880); this.noise(0.5, 0.3, 1200, 0.6); break;
      case "impact": this.noise(0.4, 0.7, 400, 0.4); this.tone(55, 0.5, "square", 0.35, 0, 30); break;
      case "domain": this.tone(55, 1.6, "sine", 0.4, 0, 48); this.tone(110, 1.3, "triangle", 0.18); this.tone(165, 1.1, "triangle", 0.1, 0.02); this.noise(1.2, 0.35, 300, 0.5, 0, "lowpass"); break;
      case "whistle": this.tone(2200, 0.85, "sine", 0.1, 0, 500); break;
      case "creak": this.tone(70, 0.32, "sawtooth", 0.12, 0, 130); this.noise(0.3, 0.12, 500, 6); break;
      case "shatter": this.noise(0.6, 0.5, 5000, 0.8, 0, "highpass"); [2400, 3100, 1900, 2700].forEach((f, i) => this.tone(f, 0.18, "triangle", 0.06, i * 0.05)); break;
      case "bonk": this.tone(520, 0.18, "square", 0.16, 0, 160); this.noise(0.12, 0.35, 900, 1); this.tone(1200, 0.08, "triangle", 0.08, 0.02); break;
      case "pop": this.tone(900, 0.07, "sine", 0.2, 0, 200); this.noise(0.08, 0.3, 2500, 1.5); break;
      case "boing": this.tone(180, 0.45, "sine", 0.2, 0, 420); this.tone(360, 0.35, "triangle", 0.06, 0.05, 700); break;
      case "crunch": this.noise(0.22, 0.6, 700, 1.2, 0, "lowpass"); this.tone(95, 0.2, "square", 0.18, 0, 55); this.noise(0.1, 0.3, 3000, 2, 0.03); break;
      case "cut": this.noise(0.18, 0.5, 6000, 3, 0, "highpass"); this.tone(2600, 0.12, "sawtooth", 0.08, 0, 900); this.tone(180, 0.2, "square", 0.12, 0.02, 60); break;
      case "poof": this.noise(0.35, 0.4, 700, 0.6, 0, "lowpass"); this.tone(140, 0.25, "sine", 0.08, 0, 70); break;
      case "fizzle": this.tone(420, 0.45, "square", 0.06, 0, 90); this.noise(0.4, 0.12, 3000, 2, 0.05); break;
      case "disc": this.tone(300, 0.35, "sawtooth", 0.07, 0, 1400); this.tone(600, 0.3, "triangle", 0.05, 0.03, 2200); break;
      case "roar": this.noise(0.5, 0.45, 400, 0.7, 0, "lowpass"); this.tone(110, 0.5, "sawtooth", 0.12, 0, 70); this.tone(165, 0.4, "sawtooth", 0.06, 0.02, 90); break;
      case "splash": this.noise(0.6, 0.45, 900, 0.5, 0, "lowpass"); this.tone(200, 0.4, "sine", 0.08, 0, 90); break;
      case "select": this.tone(660, 0.07, "square", 0.08); break;
      case "confirm": this.tone(523, 0.1, "square", 0.1); this.tone(784, 0.15, "square", 0.1, 0.07); break;
      case "move": this.tone(440, 0.04, "square", 0.05); break;
    }
  },
  /* 90s arcade loop: driving bass, square lead, noise drums */
  startMusic(kind = "fight") {
    if (!this.ctx) return; if (this.music && this.music.kind === "track") return this.trackLevel(kind); if (this.music) return;
    if (this.trackState === "ready" || this.trackState === "element") return this.playTrack(kind); if (this.trackState !== "failed" && typeof MUSIC_SRC !== "undefined") { this.wantTrack = kind; this.loadTrack(); return; }
    return; // no other music: the old chiptune title/fight loops are gone (the old fight loop below is kept only as dead code)
    if (kind === "menu") return this.playScore(TITLE_SCORE, 0, "menu"); const c = this.ctx; const bpm = kind === "menu" ? 112 : 148, beat = 60 / bpm; let next = c.currentTime + 0.1, step = 0;
    const bassA = [45, 45, 57, 45, 48, 48, 60, 48, 43, 43, 55, 43, 50, 50, 52, 55], lead = [69, 0, 72, 74, 0, 72, 69, 67, 69, 0, 64, 67, 0, 69, 72, 76];
    const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const g = c.createGain(); g.gain.value = 0.32; g.connect(this.master);
    const tick = () => {
      while (next < c.currentTime + 0.2) {
        const s = step % 16, bar = Math.floor(step / 16) % 4;
        if (this.on) {
          const b = bassA[s] + (bar === 2 ? 5 : bar === 3 ? -2 : 0); const o = c.createOscillator(), og = c.createGain(); o.type = "sawtooth"; o.frequency.value = midi(b - 12); og.gain.setValueAtTime(0.16, next); og.gain.exponentialRampToValueAtTime(0.001, next + beat * 0.45); const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 700; o.connect(lp).connect(og).connect(g); o.start(next); o.stop(next + beat * 0.5);
          if (kind === "fight" && lead[s] && bar % 2 === 1) { const l = c.createOscillator(), lg = c.createGain(); l.type = "square"; l.frequency.value = midi(lead[s] + (bar === 3 ? 3 : 0)); lg.gain.setValueAtTime(0.05, next); lg.gain.exponentialRampToValueAtTime(0.001, next + beat * 0.4); l.connect(lg).connect(g); l.start(next); l.stop(next + beat * 0.45); }
          if (s % 4 === 0) { const k = c.createOscillator(), kg = c.createGain(); k.frequency.setValueAtTime(140, next); k.frequency.exponentialRampToValueAtTime(40, next + 0.12); kg.gain.setValueAtTime(0.5, next); kg.gain.exponentialRampToValueAtTime(0.001, next + 0.15); k.connect(kg).connect(g); k.start(next); k.stop(next + 0.16); }
          if (s % 8 === 4) { const n = c.createBufferSource(); n.buffer = this.noiseBuf; const ng = c.createGain(), f = c.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 1500; ng.gain.setValueAtTime(0.25, next); ng.gain.exponentialRampToValueAtTime(0.001, next + 0.12); n.connect(f).connect(ng).connect(g); n.start(next); n.stop(next + 0.13); }
          if (s % 2 === 1) { const n = c.createBufferSource(); n.buffer = this.noiseBuf; const ng = c.createGain(), f = c.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 7000; ng.gain.setValueAtTime(0.06, next); ng.gain.exponentialRampToValueAtTime(0.001, next + 0.04); n.connect(f).connect(ng).connect(g); n.start(next); n.stop(next + 0.05); }
        }
        next += beat / 2; step++;
      }
    };
    this.music = { id: setInterval(tick, 50), g }; tick();
  },
  stopMusic() { if (this.music) { clearInterval(this.music.id); try { this.music.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03); } catch (_) {} const g = this.music.g, src = this.music.src, el = this.music.el; setTimeout(() => { if (src) try { src.stop(); } catch (_) {} if (el && (!this.music || this.music.el !== el)) el.pause(); g.disconnect(); }, 200); this.music = null; } this.wantTrack = null; },
  /* plays a step-sequenced score (see CHIP below) on the audio clock; offset = where in the score to start, in seconds.
     music.base is the audio time of the score's 0, so a cutscene can read its own time off the audio clock */
  playScore(score, offset = 0, kind = "score") {
    if (!this.ctx) return; this.stopMusic(); const c = this.ctx, g = c.createGain(); g.gain.value = kind === "intro" ? 0.5 : 0.36; g.connect(this.master);
    const bus = CHIP.bus(c, g), base = c.currentTime + 0.08 - offset; let done = offset;
    const tick = () => { const until = c.currentTime - base + 0.25; if (until > done) { if (this.on) score(c, bus, base, done, until); done = until; } };
    this.music = { id: setInterval(tick, 40), g, base, kind }; tick(); return this.music;
  },
  /* renders a score to a WAV (for the review recorder): same notes, no real-time clock */
  async renderScore(score, secs) {
    const rate = 44100, c = new OfflineAudioContext(2, Math.ceil(rate * secs), rate), g = c.createGain(); g.gain.value = 0.5 * this.vol; g.connect(c.destination);
    score(c, CHIP.bus(c, g), 0, 0, secs); const buf = await c.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length, out = new DataView(new ArrayBuffer(44 + n * 4));
    const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
    w(0, "RIFF"); out.setUint32(4, 36 + n * 4, true); w(8, "WAVEfmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true);
    out.setUint32(24, rate, true); out.setUint32(28, rate * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); w(36, "data"); out.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) { out.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); out.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
    let bin = ""; const u8 = new Uint8Array(out.buffer); for (let i = 0; i < u8.length; i += 32768) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(bin);
  },
};
