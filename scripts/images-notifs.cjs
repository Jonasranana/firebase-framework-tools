// Images des notifications de l'écran du téléphone (client/public/notifs/*.png), faites depuis
// celles de l'appli (client/src/assets/notifs/*.svg) : Android n'accepte pas le SVG ici.
// À relancer si un dessin change : NODE_PATH=$(npm root -g) node scripts/images-notifs.cjs
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const de = path.join(__dirname, "../client/src/assets/notifs");
const vers = path.join(__dirname, "../client/public/notifs");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 192, height: 192 } });
  for (const f of fs.readdirSync(de).filter((x) => x.endsWith(".svg"))) {
    const src = `data:image/svg+xml;base64,${fs.readFileSync(path.join(de, f)).toString("base64")}`;
    await p.setContent(`<style>*{margin:0}body{background:transparent}img{display:block;width:192px;height:192px}</style><img src="${src}">`);
    await p.evaluate(() => document.querySelector("img").decode());
    await p.screenshot({ path: path.join(vers, f.replace(".svg", ".png")), omitBackground: true });
  }
  await b.close();
})();
