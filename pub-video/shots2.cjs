// Usage : node shots.cjs <v|s> <outdir> t1 t2 ...
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [f, out, ...ts] = process.argv.slice(2);
  const H = f === 'v' ? 1920 : 1080;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: H }, deviceScaleFactor: 1 });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + path.join(__dirname, (process.env.PAGE||'index2.html')) + '?f=' + f + '&ver=' + process.env.VER);
  await p.evaluate(() => window.ready);
  const fam = await p.evaluate(() => [...document.fonts].filter(x => x.status === 'loaded').map(x => x.weight).join(','));
  console.log('polices chargées :', fam);
  for (const t of ts) {
    await p.evaluate(t => window.seek(t), +t);
    await p.screenshot({ path: `${out}/${process.env.VER}_${f}_${t}.png` });
  }
  console.log('erreurs :', errs.length ? errs : 'aucune');
  await b.close();
})();
