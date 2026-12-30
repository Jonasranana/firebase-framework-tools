const test = require("node:test");
const assert = require("node:assert");
const fabrique = require("./whatsappNotif");
const { nouveauxWhatsApp, ajouter, phrase } = fabrique;
const now = Date.parse("2026-12-30T12:00:00Z");
const note = (id, o = {}) => ({ id, by: "personne@equipe.test", kind: "message", at: new Date(now).toISOString(), text: "💬 WhatsApp : « Pas réussi à vous joindre »", ...o });

test("seulement un WhatsApp nouveau, noté par une personne", () => {
  const ids = (a, b) => nouveauxWhatsApp({ notes: a }, { notes: b }, now).map((n) => n.id);
  assert.deepEqual(ids([note("a")], [note("a"), note("b")]), ["b"]);
  assert.deepEqual(ids([], [note("a", { by: "automation" }), note("b", { kind: "note" }), note("c", { text: "💬 SMS envoyé" }), note("d", { at: "2026-12-29T12:00:00Z" })]), []);
  assert.deepEqual(ids(undefined, undefined), []);
  assert.deepEqual(ids([], [note("a", { text: "⭐ Demande d'avis Google envoyée par WhatsApp" })]), ["a"]);
});

test("des WhatsApp à la suite : une seule notification, mise à jour", () => {
  const s1 = ajouter(undefined, { note: note("1"), id: "l1", nom: "Martine Leroy", now });
  assert.deepEqual(phrase(s1, "Carole", note("1")), { title: "Carole a envoyé un WhatsApp", body: "Martine Leroy : « Pas réussi à vous joindre »" });
  assert.equal(phrase(s1, "Carole", note("1", { text: "💬 WhatsApp : conversation ouverte" })).body, "Martine Leroy");
  assert.equal(ajouter(s1, { note: note("1"), id: "l1", nom: "Martine Leroy", now }), null, "événement rejoué");
  let s = s1;
  for (let i = 2; i <= 5; i++) s = ajouter(s, { note: note(String(i)), id: `l${i}`, nom: `Client ${i}`, now: now + i * 60000 });
  assert.equal(s.debut, s1.debut);
  assert.deepEqual(phrase(s, "Carole", note("5")), { title: "Carole a envoyé 5 WhatsApp", body: "Client 5, Client 4, Client 3 et 2 autres" });
  assert.equal(ajouter(s, { note: note("9"), id: "l9", nom: "X", now: now + 60 * 60000 }).n, 1, "plus de 30 min après : nouvelle notification");
});

test("fonction complète : une notification, puis la même mise à jour sans sonner, jamais pour celui qui écrit", async () => {
  const base = {};
  const doc = (p) => ({ path: p, get: async () => ({ exists: p in base, data: () => base[p], get: (k) => base[p]?.[k] }), set: async (v) => void (base[p] = v) });
  const db = { doc, runTransaction: (f) => f({ get: (r) => r.get(), set: (r, v) => r.set(v) }) };
  base["crm_profiles/personne@equipe.test"] = { name: "Carole Test" };
  const partis = [];
  const { pushWhatsApp } = fabrique({ db, logger: { info() {}, warn() {}, error() {} }, onDocumentUpdated: (_, f) => f, sendPush: async (n) => partis.push(n) });
  const ouvrir = (leadId, id) => pushWhatsApp({ params: { leadId }, data: { before: { data: () => ({ notes: [] }) }, after: { data: () => ({ name: `Client ${leadId}`, notes: [note(id, { at: new Date().toISOString() })] }) } } });
  await ouvrir("a", "n1");
  await ouvrir("a", "n1");
  await ouvrir("b", "n2");
  assert.equal(partis.length, 2);
  assert.equal(partis[0].title, "Carole a envoyé un WhatsApp");
  assert.equal(partis[0].silencieux, false);
  assert.equal(partis[1].title, "Carole a envoyé 2 WhatsApp");
  assert.equal(partis[1].silencieux, true);
  assert.equal(partis[0].feedId, partis[1].feedId);
  assert.deepEqual(partis[0].exclude, ["personne@equipe.test"]);
});
