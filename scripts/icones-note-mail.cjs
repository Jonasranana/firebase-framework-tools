// Cercles de note des mails de lead (22/12) : une image par note, de 1 à 99, dans client/public/images/email/note/.
// Gmail n'affiche ni SVG ni dégradé circulaire : les images sont donc préparées à l'avance. À relancer seulement pour changer le dessin.
// Usage : NODE_PATH=$(npm root -g) node scripts/icones-note-mail.cjs <dossier>
const { chromium } = require("playwright");
const R = 20.5, TOUR = 2 * Math.PI * R;
// Mêmes seuils que la colonne « ⭐ Note » de Pac Pac : 70 et 45.
const teintes = (n) => (n >= 70 ? ["#3ddc84", "#128a43", "#0f6b35"] : n >= 45 ? ["#ffd057", "#ea9a12", "#8f5a00"] : ["#ff8a80", "#d92d20", "#a32018"]);
const svg = (n) => {
  const [a, b, texte] = teintes(n);
  return `<svg style="display:block" xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<circle cx="24" cy="24" r="24" fill="#fff"/><circle cx="24" cy="24" r="${R}" fill="none" stroke="#e4e9f1" stroke-width="5.5"/>
<circle cx="24" cy="24" r="${R}" fill="none" stroke="url(#g)" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${(TOUR * n) / 100} ${TOUR}" transform="rotate(-90 24 24)"/>
<text x="24" y="28.4" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-weight="700" font-size="12.5" fill="${texte}">${n}%</text></svg>`;
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 48, height: 48 }, deviceScaleFactor: 3 });
  for (let n = 1; n <= 99; n++) {
    await p.setContent(`<body style="margin:0;background:transparent">${svg(n)}</body>`);
    await p.screenshot({ path: `${process.argv[2]}/${n}.png`, omitBackground: true });
  }
  await b.close();
})();
