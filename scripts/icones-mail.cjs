// Images rondes des mails de l'équipe (22/12), dans client/public/images/email/ : boutons, et une image par note de 1 à 99 (note/).
// Gmail n'affiche ni SVG ni dégradé circulaire : tout est préparé à l'avance. À relancer seulement pour changer un dessin.
// Usage : NODE_PATH=$(npm root -g) node scripts/icones-mail.cjs client/public/images/email [boutons]
const { chromium } = require("playwright");
const rond=(id,a,b,dedans)=>`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><circle cx="24" cy="24" r="24" fill="url(#${id})"/>${dedans}</svg>`;
const picto = (chemin, x = 12, e = 1) => `<g transform="translate(${x} ${x}) scale(${e})"><path fill="#fff" d="${chemin}"/></g>`; // icônes Material (licence Apache 2.0)
const icones = {
"bouton-appeler":rond("v","#2fc05f","#149544",`<g transform="translate(11.4 11.4) scale(1.05)"><path fill="#fff" d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/></g>`),
"bouton-agenda":rond("b","#4b93f7","#1a66d9",`<rect x="13" y="14" width="22" height="21" rx="3.5" fill="#fff"/><path d="M13 20.5v-3A3.5 3.5 0 0 1 16.500 14h15a3.5 3.5 0 0 1 3.500 3.500v3z" fill="#d3e4fd"/><path d="M18.500 11.500v5M29.500 11.500v5" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/><text x="24" y="31.800" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="10.500" font-weight="700" fill="#1a66d9">31</text>`),
"bouton-bulle":rond("c","#5a9ad6","#2f6db0",picto("M20 2H4c-1.100 0-2 .900-2 2v18l4-4h14c1.100 0 2-.900 2-2V4c0-1.100-.900-2-2-2zM7 9h10v1.700H7zm0 3.300h7V14H7z",12.500,.96)),
"bouton-whatsapp":rond("w","#3ddc70","#17a84a",`<g transform="translate(10.8 10.6) scale(1.1)"><path fill="#fff" fill-rule="evenodd" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2ZM8.6 7.3c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.4s1 2.8 1.200 3c.1.2 2 3.100 4.900 4.300 2.400.9 2.900.7 3.400.7.5 0 1.600-.7 1.900-1.300.2-.6.2-1.200.2-1.300-.1-.1-.3-.2-.6-.3l-1.900-.9c-.3-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.6.1-.3-.1-1.200-.5-2.300-1.400-.8-.8-1.400-1.700-1.500-2-.2-.3 0-.4.1-.6l.4-.5c.1-.1.2-.3.3-.5.1-.2 0-.4 0-.5l-.8-2Z"/></g>`),
"bouton-heure":rond("h","#f2584b","#c9241a",picto("M11.990 2C6.470 2 2 6.480 2 12s4.470 10 9.990 10C17.520 22 22 17.520 22 12S17.520 2 11.990 2zM12 20c-4.420 0-8-3.580-8-8s3.580-8 8-8 8 3.580 8 8-3.580 8-8 8zm.500-13H11v6l5.250 3.150.750-1.230-4.500-2.670z",11.400,1.05)),
"bouton-refait":rond("r","#7a8ca6","#4a5d79",picto("M12 4V1L8 5l4 4V6c3.310 0 6 2.690 6 6 0 1.010-.250 1.970-.700 2.800l1.460 1.460C19.540 15.030 20 13.570 20 12c0-4.420-3.580-8-8-8zm0 14c-3.310 0-6-2.690-6-6 0-1.010.250-1.970.700-2.800L5.240 7.740C4.460 8.970 4 10.430 4 12c0 4.420 3.580 8 8 8v3l4-4-4-4v3z",11.400,1.05)),
};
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
  for (const [nom, dessin] of Object.entries(icones)) {
    await p.setContent(`<body style="margin:0;background:transparent">${dessin.replace("<svg", '<svg style="display:block"')}</body>`);
    await p.screenshot({ path: `${process.argv[2]}/${nom}.png`, omitBackground: true });
  }
  if (process.argv[3] === "boutons") return b.close();
  for (let n = 1; n <= 99; n++) {
    await p.setContent(`<body style="margin:0;background:transparent">${svg(n)}</body>`);
    await p.screenshot({ path: `${process.argv[2]}/note/${n}.png`, omitBackground: true });
  }
  await b.close();
})();
