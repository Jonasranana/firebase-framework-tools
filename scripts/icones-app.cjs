// Icônes des applications installées (Chrome, Android, iPhone) : fond blanc, logo bleu (site) ou orange (CRM).
// Usage : NODE_PATH=$(npm root -g) node scripts/icones-app.cjs
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const src = fs.readFileSync(path.join(__dirname, "../client/src/pages/ip5-logo.ts"), "utf8");
const D = src.match(/LOGO_SYMBOL_D =\s*"([^"]+)"/)[1];
const OUT = path.join(__dirname, "../client/public");
const LOGOS = { site: "#2a5f9e", crm: "#f97316" };
// part = largeur du logo dans l'icône ; coins = arrondi (0 : le téléphone découpe lui-même la forme)
const FORMATS = [
  ["app-192", 192, 0.66, 0.2], ["app-512", 512, 0.66, 0.2],
  ["app-maskable-512", 512, 0.52, 0], ["app-apple-180", 180, 0.62, 0], ["app-onglet-96", 96, 0.96, null],
];
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  for (const [nom, couleur] of Object.entries(LOGOS))
    for (const [f, t, part, coins] of FORMATS) {
      if (nom === "site" && coins === null) continue; // l'onglet du site garde son icône
      const h = t * part, w = (h * 345) / 369;
      await p.setViewportSize({ width: t, height: t });
      await p.setContent(`<style>*{margin:0}body{background:transparent}</style><svg style="display:block" width="${t}" height="${t}">
        ${coins === null ? "" : `<rect width="${t}" height="${t}" rx="${t * coins}" fill="#fff"/>`}
        <svg x="${(t - w) / 2}" y="${(t - h) / 2}" width="${w}" height="${h}" viewBox="0 0 345 369"><path fill="${couleur}" fill-rule="evenodd" d="${D}"/></svg></svg>`);
      await p.screenshot({ path: path.join(OUT, `${nom}-${f}.png`), omitBackground: true });
    }
  // Petit logo des notifications Android (barre du haut, à côté du nom) : Android n'en garde que la forme, en une couleur.
  await p.setViewportSize({ width: 96, height: 96 });
  await p.setContent(`<style>*{margin:0}body{background:transparent}</style><svg style="display:block" width="96" height="96"><svg x="4" y="1" width="88" height="94" viewBox="0 0 345 369"><path fill="#fff" fill-rule="evenodd" d="${D}"/></svg></svg>`);
  await p.screenshot({ path: path.join(OUT, "crm-notif-logo-96.png"), omitBackground: true });
  // Application Apple du CRM (ios-crm) : icône pleine sans transparence, et logo de l'écran d'ouverture.
  for (const [f, t, part, logo, fond] of [["AppIcon.appiconset/icone-1024.png", 1024, 0.62, "#f97316", "#fff"], ["Logo.imageset/logo.png", 360, 1, "#ffffff", ""]]) {
    const h = t * part, w = (h * 345) / 369;
    await p.setViewportSize({ width: t, height: t });
    await p.setContent(`<style>*{margin:0}body{background:${fond || "transparent"}}</style><svg style="display:block" width="${t}" height="${t}"><svg x="${(t - w) / 2}" y="${(t - h) / 2}" width="${w}" height="${h}" viewBox="0 0 345 369"><path fill="${logo}" fill-rule="evenodd" d="${D}"/></svg></svg>`);
    await p.screenshot({ path: path.join(__dirname, "../ios-crm/Assets.xcassets", f), omitBackground: !fond });
  }
  await b.close();
})();
