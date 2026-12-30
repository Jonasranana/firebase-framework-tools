// Images des notifications de l'écran du téléphone (client/public/notifs/*.png) : les mêmes dessins que dans le CRM
// (client/src/components/appli/Dessins.tsx, DESSIN_NOTIF), sur un petit fond clair.
// À relancer si un de ces dessins change : NODE_PATH=$(npm root -g) node scripts/images-notifs.cjs
const { chromium } = require("playwright");
const { buildSync } = require("esbuild");
const path = require("path");
const racine = path.join(__dirname, "..");
const code = buildSync({
  stdin: {
    contents: `import { renderToStaticMarkup as r } from "react-dom/server"; import * as D from "./client/src/components/appli/Dessins"; module.exports = { NOTIF: D.DESSIN_NOTIF, svg: (d) => r(<D.Dessin d={d} size={148} />) };`,
    resolveDir: racine, loader: "tsx",
  },
  bundle: true, write: false, platform: "node", jsx: "automatic", logLevel: "error",
}).outputFiles[0].text;
const m = { exports: {} };
new Function("module", "exports", "require", code)(m, m.exports, require);
const FONDS = { leads: "#e3e9fb", mails: "#ffffff", messages: "#e2effb", whatsapp: "#e2f6e6", tags: "#ece5fb", rappels: "#ffeedb", claude: "#ffe9da", demande: "#ffe9da", planning: "#fde6ec", info: "#fff3d3" };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 192, height: 192 } });
  for (const [k, d] of Object.entries(m.exports.NOTIF)) {
    if (k === "demande") continue; // même image que « claude »
    await p.setContent(`<style>*{margin:0}body{background:transparent}div{width:192px;height:192px;border-radius:46px;background:${FONDS[k]};display:grid;place-items:center}</style><div>${m.exports.svg(d)}</div>`);
    await p.screenshot({ path: path.join(racine, "client/public/notifs", `${k}.png`), omitBackground: true });
  }
  if (process.env.PLANCHE) {
    // Tous les dessins sur une feuille, pour les regarder.
    const noms = process.env.PLANCHE.split(",");
    await p.setViewportSize({ width: 1500, height: 900 });
    await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(10,150px);background:#fff;font:14px sans-serif;text-align:center">${noms.map((n) => `<div style="padding:12px 0">${m.exports.svg(n).replace('width="148" height="148"', 'width="96" height="96"')}<br>${n} ${m.exports.svg(n).replace('width="148" height="148"', 'width="20" height="20"')}</div>`).join("")}</body>`);
    await p.screenshot({ path: process.env.SORTIE });
  }
  await b.close();
})();
