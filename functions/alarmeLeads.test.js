const test = require("node:test");
const assert = require("node:assert/strict");
const { decider } = require("./alarmeLeads");
const H = 3600000;
const now = Date.parse("2026-12-06T10:00:00Z");
const lead = (hAgo, source = "landing-pac-meta-dep-91") => ({ source, createdAt: new Date(now - hAgo * H).toISOString(), deletedAt: "" });

test("Alarme : leads récents → rien ; 24 h sans lead → alarme et mail une fois par jour", () => {
  let d = decider({ leads: [lead(3)], now });
  assert.equal(d.active, false);
  assert.equal(d.mailDu, false);
  d = decider({ leads: [lead(30)], now });
  assert.equal(d.active, true);
  assert.equal(d.raison, "zero_lead");
  assert.equal(d.mailDu, true);
  assert.equal(d.heures, 30);
  // Mail déjà envoyé il y a 4 h : pas de nouveau mail.
  d = decider({ leads: [lead(30)], etat: { active: true, raison: "zero_lead", mailEnvoyeLe: new Date(now - 4 * H).toISOString() }, now });
  assert.equal(d.active, true);
  assert.equal(d.mailDu, false);
  // 21 h après : nouveau rappel.
  d = decider({ leads: [lead(50)], etat: { active: true, raison: "zero_lead", mailEnvoyeLe: new Date(now - 21 * H).toISOString() }, now });
  assert.equal(d.mailDu, true);
  // Aucun lead dans les 3 jours.
  d = decider({ leads: [], now });
  assert.equal(d.active, true);
  assert.equal(d.heures, null);
});

test("Alarme : seuls les leads de la pub comptent ; corbeille ignorée", () => {
  assert.equal(decider({ leads: [lead(2, "import-monday"), lead(2, "parrainage")], now }).active, true);
  assert.equal(decider({ leads: [{ ...lead(2), deletedAt: "2026-12-06" }], now }).active, true);
  assert.equal(decider({ leads: [lead(2, "formulaire-facebook-91")], now }).active, false);
  assert.equal(decider({ leads: [lead(2, "Site (incomplet) simulateur")], now }).active, false);
  assert.equal(decider({ leads: [lead(2, "Site (incomplet) whatsapp")], now }).active, true);
});

test("Alarme : reprise, pause, paiement refusé", () => {
  // Les leads reviennent : alarme retirée et mail « c'est reparti ».
  let d = decider({ leads: [lead(1)], etat: { active: true, raison: "zero_lead" }, now });
  assert.equal(d.active, false);
  assert.equal(d.reprise, true);
  // Pub coupée exprès : pas d'alarme pendant la pause.
  d = decider({ leads: [], etat: { pauseJusqu: new Date(now + 48 * H).toISOString() }, now });
  assert.equal(d.active, false);
  assert.equal(d.mailDu, false);
  // Paiement refusé : alarme et mail tout de suite, même avec des leads ; une seule fois par mail.
  d = decider({ leads: [lead(1)], paiements: [{ id: "m1", sujet: "Paiement refusé" }], etat: { mailEnvoyeLe: new Date(now - H).toISOString() }, now });
  assert.equal(d.active, true);
  assert.equal(d.raison, "paiement");
  assert.equal(d.mailDu, true);
  d = decider({ leads: [lead(1)], paiements: [{ id: "m1", sujet: "Paiement refusé" }], etat: { active: true, raison: "paiement", depuis: new Date(now - 2 * H).toISOString(), mailEnvoyeLe: new Date(now - H).toISOString(), paiementsVus: ["m1"] }, now });
  assert.equal(d.active, true);
  assert.equal(d.mailDu, false);
  // 24 h après le paiement refusé, avec des leads : l'alarme s'efface, sans mail « c'est reparti ».
  d = decider({ leads: [lead(1)], paiements: [], etat: { active: true, raison: "paiement", depuis: new Date(now - 25 * H).toISOString(), paiementsVus: ["m1"] }, now });
  assert.equal(d.active, false);
  assert.equal(d.reprise, false);
});
