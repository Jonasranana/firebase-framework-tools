const test = require("node:test");
const assert = require("node:assert");
const { texteBienvenue, lienBienvenue, numeroWhatsApp, BROCHURE } = require("./messageLead");
const M = require("./mailEquipe");
const avis = { niveau: "bon", titre: "Bon profil", detail: "propriétaire d'une maison" };

test("WhatsApp : portables seulement", () => {
  for (const t of ["06 00 00 00 00", "+33 6 00 00 00 00", "0033600000000", "+330600000000"]) assert.equal(numeroWhatsApp(t), "33600000000", t);
  for (const t of ["", undefined, "01 40 00 00 00", "+33140000000", "0600"]) assert.equal(numeroWhatsApp(t), "", String(t));
});

test("message : prénom, brochure, question ou heure choisie", () => {
  const matin = new Date("2026-12-28T09:00:00Z");
  const t = texteBienvenue({ nom: "Marie Test", now: matin });
  assert.match(t, /^Bonjour Marie 👋/);
  assert.ok(t.includes(BROCHURE) && t.includes("prime CEE") && !/MaPrime|20\d\d/.test(t) && t.includes("jusqu'à 100 %* grâce à la prime CEE, selon vos revenus") && t.includes("dans la journée") && t.includes("06 95 92 04 09"));
  // Le soir et le dimanche, on ne promet pas un appel dans la journée.
  for (const d of ["2026-12-28T17:30:00Z", "2026-12-27T09:00:00Z"]) assert.ok(texteBienvenue({ now: new Date(d) }).includes("très vite"));
  assert.match(texteBienvenue({ nom: "" }), /^Bonjour 👋/);
  const r = texteBienvenue({ nom: "Marie", creneau: { ymd: "2026-12-29", heure: "14:30", texte: "demain à 14 h 30" } });
  assert.ok(r.includes("mardi 29 décembre à 14 h 30"));
  assert.match(texteBienvenue({ creneau: { texte: "dès que possible" } }), /dans la journée|très vite/);
});

test("message : le moment demandé par le client", () => {
  const de = (souhait) => texteBienvenue({ souhait, now: new Date("2026-12-28T09:00:00Z") }).match(/vous appelle (.+?) pour/)[1];
  assert.equal(de("le_matin_(9h-12h)"), "*le matin*, comme demandé,");
  assert.equal(de("L'après-midi"), "*l'après-midi*, comme demandé,");
  assert.equal(de("Mardi matin"), "*mardi matin*, comme demandé,");
  assert.equal(de("mardi"), "*mardi*, comme demandé,");
  assert.equal(de("en soirée"), "*en fin de journée*, comme demandé,");
  for (const s of ["", "dès que possible", "matin ou soir"]) assert.equal(de(s), "*dans la journée*", s);
  assert.ok(texteBienvenue({ creneau: { ymd: "2026-12-29", heure: "09:00", texte: "mardi entre 9 h et 12 h" } }).includes("*mardi 29 décembre entre 9 h et 12 h*"));
});

test("mail nouveau lead : bouton WhatsApp, sauf numéro fixe ou client pas éligible", () => {
  const wa = (d) => /href="https:\/\/wa\.me\/33600000000\?text=Bonjour%20Marie/.test(M.htmlLead({ name: "Marie", phone: "0600000000", avis, ...d }));
  assert.ok(wa({}));
  assert.ok(!wa({ phone: "0140000000" }));
  assert.ok(!wa({ avis: { ...avis, niveau: "non" } }));
  assert.equal(decodeURIComponent(lienBienvenue({ nom: "Marie", tel: "0600000000" }).split("text=")[1]), texteBienvenue({ nom: "Marie" }));
});

test("signé par l'équipe, jamais par une seule personne", () => {
  assert.match(require("./messageLead").texteBienvenue({ nom: "Nadia" }), /À bientôt,\nL'équipe IP5 Énergie$/);
  const mail = require("./bienvenue").htmlBienvenue({ prenom: "Nadia" });
  assert.match(mail, /À très vite,<\/p>\s*<p[^>]*>L'équipe IP5 Énergie<\/p>/);
});
