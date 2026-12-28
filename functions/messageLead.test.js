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
  const t = texteBienvenue({ nom: "Marie Test" });
  assert.match(t, /^Bonjour Marie 👋/);
  assert.ok(t.includes(BROCHURE) && t.includes("RGE QualiPAC") && t.includes("meilleur moment"));
  assert.match(texteBienvenue({ nom: "" }), /^Bonjour 👋/);
  const r = texteBienvenue({ nom: "Marie", creneau: { ymd: "2026-12-29", heure: "14:30", texte: "demain à 14 h 30" } });
  assert.ok(r.includes("mardi 29 décembre à 14 h 30") && !r.includes("meilleur moment"));
  assert.ok(texteBienvenue({ creneau: { texte: "dès que possible" } }).includes("meilleur moment"));
});

test("mail nouveau lead : bouton WhatsApp, sauf numéro fixe ou client pas éligible", () => {
  const wa = (d) => /href="https:\/\/wa\.me\/33600000000\?text=Bonjour%20Marie/.test(M.htmlLead({ name: "Marie", phone: "0600000000", avis, ...d }));
  assert.ok(wa({}));
  assert.ok(!wa({ phone: "0140000000" }));
  assert.ok(!wa({ avis: { ...avis, niveau: "non" } }));
  assert.equal(decodeURIComponent(lienBienvenue({ nom: "Marie", tel: "0600000000" }).split("text=")[1]), texteBienvenue({ nom: "Marie" }));
});
