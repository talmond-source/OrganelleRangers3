// App Store screenshots at Apple's exact pixel sizes, using the phone/tablet (touch) layout.
// usage: node tools/store-shots.js OUTDIR   (serve the repo root on :8123 first)
const { chromium } = require('playwright'); const fs = require('fs'); const out = process.argv[2] || '/tmp/shots';
const DEV = {
  iphone: { viewport: { width: 956, height: 440 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' },   // 2868 x 1320 (6.9")
  ipad: { viewport: { width: 1376, height: 1032 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' },     // 2752 x 2064 (13")
};
(async () => { const b = await chromium.launch();
  for (const [name, dev] of Object.entries(DEV)) {
    const dir = `${out}/${name}`; fs.mkdirSync(dir, { recursive: true });
    const ctx = await b.newContext(dev); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    const load = async () => { await p.goto('http://localhost:8123/index.html?nomovie'); await p.waitForFunction(() => typeof SPR !== 'undefined' && SPR.ready && APP.mode === 'press', null, { timeout: 120000 }); await p.waitForTimeout(900); };
    const shot = async (f, pad = true) => { await p.evaluate((pad) => { const t = document.getElementById('buildTag'); if (t) t.style.visibility = 'hidden'; const pd = document.getElementById('pad'); if (pd) pd.style.visibility = pad ? '' : 'hidden'; }, pad); await p.screenshot({ path: `${dir}/${f}.png` }); };
    await load(); await shot('1-title', false);
    // character select
    await p.evaluate(() => { APP.toTitle(); APP.toSelect(); }); await p.waitForTimeout(500);
    for (let i = 0; i < 3; i++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150); } await p.waitForTimeout(900); await shot('2-select', false);
    // a fight in full swing: two CPU fighters, a few moments to choose from
    for (const [a, o] of [['crispr', 'lysosome'], ['mitosis', 'cytoplasm'], ['atp', 'membrane']]) {
      await p.evaluate(([a, o]) => { window.__hold = true; APP.gameMode = 'training'; APP.picks = [a, o]; APP.tower = null; APP.startFight('training'); const g = APP.game; g.skipIntro = true;
        for (let i = 0; i < 30; i++) g.step(); g.phase = 'fight'; g.f[0].ctrl = new AICtrl(0.9); g.f[1].ctrl = new AICtrl(0.9); g.f[0].x = -1.2; g.f[1].x = 1.0; window.__g = g;
        for (let i = 0; i < 560; i++) { g.step(); g.render(1 / 60); } }, [a, o]);
      for (let k = 0; k < 8; k++) { await p.evaluate(() => { const g = window.__g; for (let i = 0; i < 25; i++) { g.step(); g.render(1 / 60); } APP.drawFight(1 / 60); HUD.update(g); document.getElementById('announce').innerHTML = ''; });
        await shot(`3-fight-${a}-${k}`); } }
    // a Megaform mid-cinematic
    for (const [att, opp, t] of [['mito', 'golgi', 150], ['dna', 'rna', 170], ['ribosome', 'mito', 160]]) {
      await p.evaluate(([att, opp, t]) => { window.__hold = true; APP.gameMode = 'training'; APP.picks = [att, opp]; APP.tower = null; APP.startFight('training'); const g = APP.game; g.skipIntro = true;
        for (let i = 0; i < 30; i++) g.step(); g.phase = 'fight'; const [a, o] = g.f; a.x = -2.2; o.x = 0.6; a.face = 1; o.face = -1; a.set('idle'); o.set('idle');
        let n = 0; a.ctrl = { read() { const c = {}, pr = {}; if (n === 0) { c.ult = pr.ult = true; a.meter = 100; } n++; this.cur = c; this.pressed = pr; return c; } };
        o.ctrl = { read() { this.cur = {}; this.pressed = {}; return {}; } }; document.getElementById('announce').innerHTML = '';
        for (let i = 0; i < t; i++) { if (g.phase === 'over') break; g.step(); g.render(1 / 60); } APP.drawFight(1 / 60); HUD.update(g); }, [att, opp, t]);
      await p.waitForTimeout(200); await shot(`4-mega-${att}`);
    }
    // story: an illustrated panel, then the megaform question
    await load();
    await p.evaluate(() => { localStorage.setItem('or3story', JSON.stringify({ name: 'Player', period: '', ch: 3, stage: 'open', answers: [], losses: {}, done: false })); APP.toTitle(); SM.enter(); SM.el('smGo').click(); });
    for (let i = 0; i < 12; i++) { await p.waitForTimeout(700); const pane = await p.evaluate(() => [...document.querySelectorAll('#story .sp')].filter((x) => !x.hidden).map((x) => x.id)[0]); if (pane === 'smScene' && i > 2) break; await p.keyboard.press('Enter'); }
    await p.waitForTimeout(1800); await shot('5-story');
    await load(); await p.evaluate(() => { localStorage.setItem('or3story', JSON.stringify({ name: 'Player', period: '', ch: 3, stage: 'b2', answers: [], losses: {}, done: false })); APP.toTitle(); SM.enter(); SM.el('smGo').click(); });
    for (let i = 0; i < 8 && !(await p.evaluate(() => APP.game && APP.game.phase === 'fight')); i++) { await p.waitForTimeout(900); console.log(' pane', await p.evaluate(() => [APP.mode, [...document.querySelectorAll('#story .sp')].filter((x) => !x.hidden).map((x) => x.id)[0]].join(' '))); await p.keyboard.press('Enter'); }
    await p.waitForFunction(() => APP.game && APP.game.phase === 'fight', null, { timeout: 15000 }); await p.waitForTimeout(1200);
    await p.evaluate(() => { const g = APP.game; g.damage(g.f[1], g.f[1].hp + 1, g.f[0]); }); await p.waitForFunction(() => APP.mode === 'storyq', null, { timeout: 8000 }); await p.waitForTimeout(700);
    await p.keyboard.press('ArrowDown'); await p.waitForTimeout(300); await shot('6-question');
    console.log(name, errs.slice(0, 3)); await ctx.close(); }
  await b.close(); })();
