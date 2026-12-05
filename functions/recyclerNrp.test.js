const test = require("node:test");
const assert = require("node:assert/strict");
const { choisir, choisirNouveaux } = require("./recyclerNrp");
const now = Date.parse("2026-11-30T08:00:00Z");
const nrp = (at, by = "mebarouk2012@gmail.com") => ({ text: "À appeler → NRP", by, at, kind: "statut" });
test("NRP remis à rappeler : délai de 2 jours, 3 essais au plus, exclusions", () => {
  const L = [
    { id: "ok", status: "nrp", group: "nrp", notes: [nrp("2026-11-27T10:00:00Z")] },
    { id: "hier", status: "nrp", group: "nrp", notes: [nrp("2026-11-29T10:00:00Z")] },
    { id: "troisEssais", status: "nrp", group: "nrp", notes: [nrp("2026-11-10T10:00:00Z"), nrp("2026-11-15T10:00:00Z"), nrp("2026-11-20T10:00:00Z")] },
    { id: "vieux", status: "nrp", group: "nrp", notes: [nrp("2026-09-01T10:00:00Z")] },
    { id: "stop", status: "nrp", group: "nrp", notes: [nrp("2026-11-25T10:00:00Z"), { text: "ne plus appeler", by: "carol@x.fr", at: "2026-11-25T11:00:00Z", kind: "note" }] },
    { id: "futur", status: "nrp", group: "nrp", rappelLe: "2026-12-05", notes: [nrp("2026-11-25T10:00:00Z")] },
    { id: "avance", status: "nrp", group: "nrp", fields: { c_sxgefs: "e_mandat" }, notes: [nrp("2026-11-25T10:00:00Z")] },
    { id: "corbeille", status: "nrp", group: "nrp", deletedAt: "2026-11-01", notes: [nrp("2026-11-25T10:00:00Z")] },
    { id: "pasNrp", status: "a_appeler", notes: [] },
    { id: "pasEligible", status: "nrp", group: "pas_eligible", notes: [nrp("2026-11-25T10:00:00Z")] },
    { id: "remis", status: "nrp", group: "nrp", notes: [nrp("2026-11-20T10:00:00Z"), { text: "🔁 Remis à rappeler : 2e essai", by: "automation", at: "2026-11-25T08:00:00Z", kind: "statut" }, nrp("2026-11-26T10:00:00Z")] },
  ];
  const r = choisir(L, now);
  assert.deepEqual(r.choisies.map((c) => c.id).sort(), ["ok", "remis"]);
  assert.equal(r.choisies.find((c) => c.id === "remis").essais, 2);
  assert.equal(r.ecartes.essaisMax, 1);
  assert.equal(r.ecartes.autreGroupe, 1);
  assert.equal(r.ecartes.tropRecent, 1);
  assert.equal(r.ecartes.tropVieux, 1);
  assert.equal(r.ecartes.consigne, 1);
  assert.equal(r.ecartes.rappelFutur, 1);
  assert.equal(r.ecartes.dossierAvance, 1);
});

test("30 contacts jamais appelés pour Mebarek : À appeler, 0/ Contacts, non attribués, avec téléphone, plus récents d'abord", () => {
  const L = [
    ...Array.from({ length: 35 }, (_, i) => ({ id: `c${i}`, status: "a_appeler", group: "contacts", phone: "0600000000", createdAt: `2026-09-${String((i % 28) + 1).padStart(2, "0")}T10:00:00Z` })),
    { id: "attribue", status: "a_appeler", group: "contacts", phone: "06", fields: { attribue: "Carole" } },
    { id: "sansTel", status: "a_appeler", group: "contacts", phone: "" },
    { id: "nrp", status: "nrp", group: "contacts", phone: "06" },
    { id: "autreGroupe", status: "a_appeler", group: "nouveaux", phone: "06" },
  ];
  const r = choisirNouveaux(L);
  assert.equal(r.choisies.length, 30);
  assert.equal(r.disponibles, 35);
  assert.ok(!r.choisies.some((id) => ["attribue", "sansTel", "nrp", "autreGroupe"].includes(id)));
});

test("Mebarek n'appelle pas les leads frais : un NRP de moins de 21 jours ou du groupe Nouveaux leads ne lui est jamais remis", () => {
  const L = [
    { id: "vieuxNrp", status: "nrp", group: "nrp", createdAt: "2026-10-01T10:00:00Z", notes: [nrp("2026-11-27T10:00:00Z")] },
    { id: "fraisNrp", status: "nrp", group: "nrp", createdAt: "2026-11-20T10:00:00Z", notes: [nrp("2026-11-27T10:00:00Z")] },
    { id: "fraisMeba", status: "nrp", group: "mebarek", createdAt: "2026-11-25T10:00:00Z", notes: [nrp("2026-11-27T10:00:00Z")] },
    { id: "nouveaux", status: "nrp", group: "nouveaux", createdAt: "2026-09-01T10:00:00Z", notes: [nrp("2026-11-27T10:00:00Z")] },
    { id: "contactRecent", status: "nrp", group: "contacts", createdAt: "2026-11-25T10:00:00Z", notes: [nrp("2026-11-27T10:00:00Z")] },
  ];
  const r = choisir(L, now);
  assert.deepEqual(r.choisies.map((c) => c.id).sort(), ["contactRecent", "vieuxNrp"]);
  assert.equal(r.ecartes.frais, 2);
  assert.equal(r.ecartes.autreGroupe, 1);
});
