const test = require("node:test");
const assert = require("node:assert/strict");
const { priorites, render } = require("./prioritesJour");
const now = Date.parse("2026-11-30T09:30:00Z");
const labels = { o_yt99h: "Signé en novembre", nrp: "NRP", a_appeler: "À appeler", rappel_demande: "Rappel demandé", e_mandat: "Mandat MPR à signer", e_propal: "Proposition envoyée", o_ef1qw: "Prospe pas bon", interesse: "Intéressé" };
const st = (txt, by, at) => ({ text: txt, by, at, kind: "statut" });

test("classement du brief : sections, responsables, dernier appel, relances inutiles écartées", () => {
  const L = [
    { id: "nrp1", name: "N", status: "nrp", fields: { attribue: "Mebarek" }, notes: [st("À appeler → NRP", "meba@x.fr", "2026-11-28T10:00:00Z")], createdAt: "2026-11-20" },
    { id: "sig", name: "S", status: "o_yt99h", fields: { attribue: "Mebarek", c_sxgefs: "e_mandat" }, notes: [], createdAt: "2026-10-01" },
    { id: "prop", name: "P", status: "interesse", fields: { c_sxgefs: "e_propal" }, notes: [st("Intéressé → Proposition", "carol@x.fr", "2026-11-20T10:00:00Z")] },
    { id: "neuf", name: "D", status: "a_appeler", group: "nouveaux", createdAt: "2026-11-29T10:00:00Z", details: { Propriétaire: "Propriétaire", Logement: "Maison" }, notes: [] },
    { id: "stop", name: "E", status: "nrp", notes: [{ text: "Il ne veut plus qu'on l'appelle, ne plus appeler", by: "carol@x.fr", at: "2026-11-25T10:00:00Z", kind: "note" }] },
    { id: "jour", name: "F", status: "rappel_demande", rappelLe: "2026-11-30", fields: { rappelHeure: "14:00" }, notes: [] },
    { id: "futur", name: "G", status: "rappel_demande", rappelLe: "2026-12-03", notes: [] },
    { id: "perdu", name: "H", status: "o_ef1qw", notes: [] },
    { id: "recent", name: "I", status: "nrp", notes: [st("À appeler → NRP", "meba@x.fr", "2026-11-30T08:00:00Z")] },
    { id: "vieux", name: "J", status: "a_appeler", createdAt: "2025-01-01", notes: [] },
    { id: "corbeille", name: "K", status: "nrp", deletedAt: "2026-11-01", notes: [] },
  ];
  const r = priorites(L, labels, now);
  const ids = (k) => r.sections[k].map((x) => x.id);
  assert.deepEqual(ids("creneaux"), ["jour"]);
  assert.deepEqual(ids("dossiers"), ["sig"]);
  assert.deepEqual(ids("propals"), ["prop"]);
  assert.deepEqual(ids("nouveaux"), ["neuf"]);
  assert.deepEqual(ids("nrp"), ["nrp1"]);
  assert.equal(r.sections.dossiers[0].qui, "Carole"); // plus Mebarek une fois signé : Carole
  assert.equal(r.sections.dossiers[0].dernierAppel, "dernier appel non renseigné");
  assert.match(r.sections.nrp[0].dernierAppel, /il y a 2 j \(28\/11, Mebarek\)/);
  assert.match(r.sections.dossiers[0].quoi, /mandat MaPrimeRénov'/);
  assert.equal(r.ecartes.consigne, 1);
  assert.equal(r.ecartes.rappelFutur, 1);
  assert.ok(r.ecartes.recents >= 1);
  const html = render(r, "IP5PRIO20261130");
  assert.match(html, /Bonjour à tous/);
  assert.match(html, />Carole<\/td>/);
  assert.match(html, /mandat MaPrimeRénov&#39; n&#39;est pas encore signé.*Le lui faire signer/s);
  assert.doesNotMatch(html, /Mebarek \(pas encore attribué\)/);
  assert.match(html, /IP5PRIO20261130/);
});

test("Mebarek n'appelle pas les leads frais : dans le brief, un lead frais va à Carole (ou à la personne attribuée, sauf Mebarek)", () => {
  const L = [
    { id: "neuf", name: "A", status: "a_appeler", group: "nouveaux", createdAt: "2026-11-27T10:00:00Z", notes: [] },
    { id: "neufMeba", name: "B", status: "a_appeler", group: "mebarek", fields: { attribue: "Mebarek" }, createdAt: "2026-11-27T10:00:00Z", notes: [] },
    { id: "neufAlex", name: "C", status: "a_appeler", fields: { attribue: "Alexis" }, createdAt: "2026-11-27T10:00:00Z", notes: [] },
    { id: "nrpFrais", name: "D", status: "nrp", fields: { attribue: "Mebarek" }, createdAt: "2026-11-20", notes: [st("À appeler → NRP", "meba@x.fr", "2026-11-28T10:00:00Z")] },
    { id: "nrpVieux", name: "E", status: "nrp", fields: { attribue: "Mebarek" }, createdAt: "2026-10-01", notes: [st("À appeler → NRP", "meba@x.fr", "2026-11-28T10:00:00Z")] },
  ];
  const r = priorites(L, labels, now);
  const qui = Object.fromEntries(Object.values(r.sections).flat().map((x) => [x.id, x.qui]));
  assert.equal(qui.neuf, "Carole");
  assert.equal(qui.neufMeba, "Carole");
  assert.equal(qui.neufAlex, "Alexis");
  assert.equal(qui.nrpFrais, "Carole");
  assert.equal(qui.nrpVieux, "Mebarek");
});

test("note d'un lead Facebook : propriétaire, maison et délai comptent comme sur le site", () => {
  const { noteLead } = require("./prioritesJour");
  const fb = (logement, chauffage, projet) => noteLead({ source: "facebook", details: {
    "quel est votre logement ?": logement, "comment chauffez-vous votre maison aujourd'hui ?": chauffage,
    "est-ce votre résidence principale depuis plus de 2 ans ?": "oui",
    "quand souhaitez-vous réaliser votre projet ?": projet } });
  const site = (p, l, c, e) => noteLead({ details: { "Propriétaire": p, "Logement": l, "Chauffage": c, "Échéance": e } });
  assert.equal(fb("maison_dont_je_suis_propriétaire", "fioul", "dès_que_possible"), 90);
  assert.equal(fb("maison_dont_je_suis_propriétaire", "fioul", "dès_que_possible"), site("Propriétaire", "Maison", "Fioul", "Dès que possible"));
  assert.equal(fb("maison_en_location", "gaz", "je_me_renseigne"), 30);
  assert.equal(fb("appartement", "électrique", "dans_les_6_mois"), 23);
  assert.equal(noteLead({ details: { "Formulaire Meta": "1" } }), null);
});

test("listes ajoutées à la main et clients de test : jamais annoncés comme des nouveaux leads", () => {
  const L = [
    { id: "led", name: "A", status: "a_appeler", group: "led_anciens", source: "ancien-client-led", fields: { attribue: "Carole" }, createdAt: "2026-11-28T10:00:00Z", notes: [] },
    { id: "rdv", name: "B", status: "a_appeler", group: "rdv_mebarek", source: "rdv-mebarek", fields: { attribue: "Mebarek" }, createdAt: "2026-11-28T10:00:00Z", notes: [] },
    { id: "ledRappel", name: "C", status: "rappel_demande", group: "led_anciens", rappelLe: "2026-11-30", fields: { attribue: "Carole" }, createdAt: "2026-11-28T10:00:00Z", notes: [] },
    { id: "rdvNrp", name: "D", status: "nrp", group: "rdv_mebarek", fields: { attribue: "Mebarek" }, createdAt: "2026-11-28T10:00:00Z", notes: [st("À appeler → NRP", "meba@x.fr", "2026-11-29T08:00:00Z")] },
    { id: "test", name: "E (client test)", status: "rappel_demande", group: "test", rappelLe: "2026-11-30", createdAt: "2026-11-28T10:00:00Z", notes: [] },
    { id: "vrai", name: "F", status: "a_appeler", group: "nouveaux", createdAt: "2026-11-28T10:00:00Z", notes: [] },
  ];
  const r = priorites(L, labels, now);
  assert.deepEqual(r.sections.nouveaux.map((x) => x.id), ["vrai"]);
  // Un rappel promis reste dans le brief, et un rendez-vous de Mebarek reste à Mebarek.
  assert.deepEqual(r.sections.creneaux.map((x) => x.id), ["ledRappel"]);
  assert.deepEqual(r.sections.nrp.map((x) => [x.id, x.qui]), [["rdvNrp", "Mebarek"]]);
});
