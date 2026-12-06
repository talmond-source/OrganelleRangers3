// App Store screenshots at Apple's exact pixel sizes, using the phone/tablet (touch) layout.
// usage: node tools/store-shots.js OUTDIR   (serve the repo root on :8123 first; uses test.html, the local build)
// Writes several candidates per screen (fights, Megaforms, story, a mission, the question, select) for frame.py.
const { chromium } = require('playwright'); const fs = require('fs'); const out = process.argv[2] || '/tmp/shots';
const DEV = {
  iphone: { viewport: { width: 956, height: 440 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' },   // 2868 x 1320 (6.9")
  ipad: { viewport: { width: 1376, height: 1032 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' },     // 2752 x 2064 (13")
};
const only = process.argv[3];
(async () => { const b = await chromium.launch();
  for (const [name, dev] of Object.entries(DEV)) {
    const dir = `${out}/${name}`; fs.mkdirSync(dir, { recursive: true });
    const ctx = await b.newContext(dev); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    const load = async () => { await p.goto('http://localhost:8123/test.html?nomovie'); await p.waitForFunction(() => typeof SPR !== 'undefined' && SPR.ready && ['press', 'title'].includes(APP.mode), null, { timeout: 120000 }); await p.waitForTimeout(900); };
    const shot = async (f, pad = true) => { await p.evaluate((pad) => { const t = document.getElementById('buildTag'); if (t) t.style.visibility = 'hidden'; const pd = document.getElementById('pad'); if (pd) pd.style.visibility = pad ? '' : 'hidden'; }, pad); await p.screenshot({ path: `${dir}/${f}.png` }); };
    const want = (k) => !only || only.split(',').includes(k);
    await load();
    if (want('select')) { await p.evaluate(() => { APP.toTitle(); APP.toSelect(); }); await p.waitForTimeout(500);
      for (let i = 0; i < 3; i++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150); } await p.waitForTimeout(900); await shot('select', false); }
    // fights: two CPU fighters; RNA and CRISPR with their weapons out
    if (want('fight')) for (const [a, o, sw] of [['rna', 'crispr', true], ['crispr', 'rna', true], ['dna', 'mitosis', false]]) {
      await p.evaluate(([a, o, sw]) => { window.__hold = true; APP.gameMode = 'training'; APP.picks = [a, o]; APP.tower = null; APP.startFight('training'); const g = APP.game; g.skipIntro = true;
        for (let i = 0; i < 30; i++) g.step(); g.phase = 'fight'; g.f[0].ctrl = new AICtrl(0.9); g.f[1].ctrl = new AICtrl(0.9); g.f[0].x = -1.2; g.f[1].x = 1.0; window.__g = g; window.__sw = sw;
        for (let i = 0; i < 300; i++) { if (sw) g.f.forEach((f) => { f.buff.sword = 420; }); g.step(); g.render(1 / 60); } }, [a, o, sw]);
      for (let k = 0; k < 10; k++) { await p.evaluate(() => { const g = window.__g; for (let i = 0; i < 17; i++) { if (window.__sw) g.f.forEach((f) => { f.buff.sword = 420; }); g.step(); g.render(1 / 60); } APP.drawFight(1 / 60); HUD.update(g); document.getElementById('announce').innerHTML = ''; });
        await shot(`fight-${a}-${k}`); } }
    // DNA's Helix Drill landing on Mitosis (scripted: special + down, captured through the hit)
    if (want('drill')) { await p.evaluate(() => { window.__hold = true; APP.gameMode = 'training'; APP.picks = ['dna', 'mitosis']; APP.tower = null; APP.startFight('training'); const g = APP.game; g.skipIntro = true;
        for (let i = 0; i < 30; i++) g.step(); g.phase = 'fight'; const [a, o] = g.f; a.x = -0.9; o.x = 0.5; a.face = 1; o.face = -1; a.set('idle'); o.set('idle'); a.hp -= 18; o.hp -= 30; a.meter = 70; o.meter = 45;
        let n = 0; a.ctrl = { read() { const c = n === 0 ? { special: true, down: true } : {}; this.cur = c; this.pressed = n === 0 ? { special: true } : {}; n++; return c; } };
        o.ctrl = { read() { this.cur = {}; this.pressed = {}; return {}; } }; window.__g = g; });
      for (let k = 0; k < 22; k++) { await p.evaluate(() => { const g = window.__g; g.step(); g.render(1 / 60); APP.drawFight(1 / 60); HUD.update(g); document.getElementById('announce').innerHTML = ''; });
        if (k >= 9 && k % 2) await shot(`drill-${k}`); } }
    // Megaforms (Domain Expansions) mid-scene: frame counts picked from a contact sheet
    if (want('mega')) for (const [att, opp, ts] of (process.env.MEGA ? JSON.parse(process.env.MEGA) : [['mito', 'golgi', [320]], ['ribosome', 'mito', [150, 200]], ['rna', 'ribosome', [330]]])) {
      await p.evaluate(([att, opp]) => { window.__hold = true; APP.gameMode = 'training'; APP.picks = [att, opp]; APP.tower = null; APP.startFight('training'); const g = APP.game; g.skipIntro = true;
        for (let i = 0; i < 30; i++) g.step(); g.phase = 'fight'; const [a, o] = g.f; a.x = -2.2; o.x = 0.6; a.face = 1; o.face = -1; a.set('idle'); o.set('idle');
        let n = 0; a.ctrl = { read() { const c = {}, pr = {}; if (n === 0) { c.ult = pr.ult = true; a.meter = 100; } n++; this.cur = c; this.pressed = pr; return c; } };
        o.ctrl = { read() { this.cur = {}; this.pressed = {}; return {}; } }; document.getElementById('announce').innerHTML = ''; window.__g = g; window.__t = 0; }, [att, opp]);
      // in real time (the Domain cutscenes run on the clock), two game steps per 33 ms
      for (const t of ts) { while (await p.evaluate((t) => { const g = window.__g; if (window.__t >= t || g.phase === 'over') return false; for (let k = 0; k < 2; k++) { g.step(); window.__t++; } g.render(1 / 30); APP.drawFight(1 / 30); return true; }, t)) await p.waitForTimeout(25);
        await p.evaluate(() => { const g = window.__g; g.render(1 / 60); APP.drawFight(1 / 60); HUD.update(g); });
        await p.waitForTimeout(150); await shot(`mega-${att}-${t}`); } }
    // story: illustrated panels from a few chapters
    if (want('story')) for (const ch of [1, 4, 12]) { await load();
      await p.evaluate((ch) => { localStorage.setItem('or3story', JSON.stringify({ name: 'Player', period: '', ch, stage: 'open', answers: [], losses: {}, done: false, pick: 'crispr' })); APP.toTitle(); SM.enter(); SM.el('smGo').click(); }, ch);
      for (let i = 0; i < 12; i++) { await p.waitForTimeout(700); const pane = await p.evaluate(() => [...document.querySelectorAll('#story .sp')].filter((x) => !x.hidden).map((x) => x.id)[0]); if (pane === 'smScene' && i > 2) break; await p.keyboard.press('Enter'); }
      await p.waitForTimeout(1800); await shot(`story-${ch}-a`); await p.keyboard.press('Enter'); await p.waitForTimeout(1600); await shot(`story-${ch}-b`); }
    // a story mission: Pore Patrol (chapter 1) and the CRISPR exosuit (chapter 13)
    if (want('mission')) for (const [ch, setup] of [[0, 'pore'], [12, 'mech']]) { await load();
      await p.evaluate((ch) => { localStorage.setItem('or3story', JSON.stringify({ name: 'Player', period: '', ch, stage: 'b1', answers: [], losses: {}, done: false, pick: 'crispr' })); APP.toTitle(); SM.enter(); SM.el('smGo').click(); }, ch);
      await p.waitForTimeout(1200); for (let i = 0; i < 10 && await p.evaluate(() => SM.el('smPre').hidden); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(700); }
      await p.evaluate(() => SM.el('smPreGo').click());
      // the mission runs inside the game now (no frame): its code is reached through CRM._probe
      const M = (c) => p.evaluate((c) => CRM._probe(c), c);
      for (let i = 0; i < 60; i++) { if (await p.evaluate(() => { try { return typeof CRM !== 'undefined' && !!CRM && !!CRM._probe("typeof world !== 'undefined' && !!world && mode !== 'idle'"); } catch (e) { return false; } })) break; await p.waitForTimeout(400); }
      await p.waitForTimeout(1200); await M(`(() => { let n = 0; while (mode === 'dialog' && n++ < 60) { typing = null; nextLine(); } })()`);
      if (setup === 'pore') { await M(`(() => { const s = world.shooter; if (s.phase === 'card') s.def.begin(s); s.done = 7; s.toldMix = true; s.told2 = true; })()`); await p.waitForTimeout(9000); for (let k = 0; k < 3; k++) { await shot(`mission-pore-${k}`); await p.waitForTimeout(1300); } }
      else { await M(`(BOSSES.crispr.go('battle'), world.fin.d.ally = true)`); await p.waitForTimeout(1500);
        for (let k = 0; k < 3; k++) { await M(`(keys.add('ArrowRight'), setTimeout(() => keys.delete('ArrowRight'), 300), ${k} && taps.add(${k} === 1 ? 'KeyZ' : 'KeyX'))`); await p.waitForTimeout(450); await shot(`mission-mech-${k}`); } } }
    // the Megaform question
    if (want('question')) { await load(); await p.evaluate(() => { localStorage.setItem('or3story', JSON.stringify({ name: 'Player', period: '', ch: 3, stage: 'b2', answers: [], losses: {}, done: false })); APP.toTitle(); SM.enter(); SM.el('smGo').click(); });
      for (let i = 0; i < 8 && !(await p.evaluate(() => APP.game && APP.game.phase === 'fight')); i++) { await p.waitForTimeout(900); await p.keyboard.press('Enter'); }
      await p.waitForFunction(() => APP.game && APP.game.phase === 'fight', null, { timeout: 15000 }); await p.waitForTimeout(1200);
      await p.evaluate(() => { const g = APP.game; g.damage(g.f[1], g.f[1].hp + 1, g.f[0]); }); await p.waitForFunction(() => APP.mode === 'storyq', null, { timeout: 8000 }); await p.waitForTimeout(700);
      await p.keyboard.press('ArrowDown'); await p.waitForTimeout(300); await shot('question'); }
    console.log(name, errs.slice(0, 3)); await ctx.close(); }
  await b.close(); })();
