// Usage : node render.cjs <v|s> <dossier_images>  → 690 images (23 s à 30 i/s)
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
(async () => {
  const [f, out] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  const H = f === 'v' ? 1920 : 1080, FPS = 30, NF = Math.round((process.env.DUREE || 25) * FPS), WORKERS = 3;
  const b = await chromium.launch();
  let errs = 0;
  await Promise.all([...Array(WORKERS)].map(async (_, w) => {
    const p = await b.newPage({ viewport: { width: 1080, height: H }, deviceScaleFactor: 1 });
    p.on('pageerror', e => { errs++; console.error(e.message); });
    await p.goto('file://' + path.join(__dirname, (process.env.PAGE||'index2.html')) + '?f=' + f + '&ver=' + process.env.VER);
    await p.evaluate(() => window.ready);
    for (let i = w; i < NF; i += WORKERS) {
      if (i < (process.env.DE || 0) || i > (process.env.A || 1e9)) continue; // DE et A : refaire seulement ces images
      await p.evaluate(t => window.seek(t), i / FPS);
      await p.screenshot({ path: `${out}/${String(i).padStart(4, '0')}.png` });
    }
  }));
  await b.close();
  console.log(f, 'images :', NF, 'erreurs :', errs);
})();
