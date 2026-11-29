// Renders every story-question diagram to PNGs (one per question) for review. usage: node tools/dg-sheet.js OUTDIR
// Needs the game served over http (python3 -m http.server 8123 from the repo root) and a fresh `python3 build.py local`.
const { chromium } = require('playwright'); const fs = require('fs'); const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
(async () => { const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8123/test.html?nomovie'); await p.waitForFunction(() => typeof drawDiagram === 'function' && typeof STORY !== 'undefined', null, { timeout: 120000 }); await p.waitForTimeout(800);
  const imgs = await p.evaluate(() => { const r = []; STORY.forEach((ch, i) => [['check', ch.check], ...ch.quiz.map((q, k) => ['m' + (k + 1), q])].forEach(([kind, q]) => {
    const c = document.createElement('canvas'); c.width = 1280; c.height = 540; drawDiagram(c, q.d, q.o || {}); r.push([`ch${String(i + 1).padStart(2, '0')}-${kind}-${q.d}`, c.toDataURL('image/png'), q.q]); })); return r; });
  for (const [n, d] of imgs) fs.writeFileSync(`${out}/${n}.png`, Buffer.from(d.split(',')[1], 'base64'));
  fs.writeFileSync(`${out}/questions.json`, JSON.stringify(imgs.map(([n, , q]) => [n, q])));
  console.log(imgs.length, errs); await b.close(); })();
