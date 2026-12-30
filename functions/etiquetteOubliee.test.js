const test = require("node:test");
const assert = require("node:assert/strict");
const M = require("./etiquetteOubliee");
const now = Date.parse("2026-12-30T17:30:00Z");
const il = (h) => new Date(now - h * 3600000).toISOString();
const l = (id, h, x = {}) => ({ id, name: id, status: "nouveau_lead", group: "nouveaux", createdAt: il(h), ...x });
const deja = (...h) => ({ notes: h.map((x, i) => ({ id: `etq_${i}`, at: il(x) })) });
test("étiquette oubliée : le premier soir, puis tous les 3 jours, 3 fois au plus", () => {
  const L = [l("auj", 8), l("huit", 192), l("tropTot", 2), l("hier", 40, deja(24)), l("trois", 96, deja(72)), l("fini", 400, deja(300, 200, 100)),
    l("change", 8, { status: "nrp" }), l("robot", 8, { board: "appels_robot" }), l("test", 8, { group: "test" }), l("corbeille", 8, { deletedAt: "x" }),
    l("rappel", 8, { rappelLe: "2026-12-31" }), l("rappelAuj", 8, { rappelLe: "2026-12-30" }), l("rappelPasse", 90, { rappelLe: "2026-12-28" }), l("sansDate", 8, { createdAt: null })];
  assert.deepEqual(M.choisir(L, now).map((x) => x.id), ["auj", "rappelPasse", "trois", "huit"]);
  assert.match(M.texte(L[0], now), /« Nouveau lead » ce soir/);
  assert.match(M.texte(L[1], now), /depuis 8 jours/);
  // Ne doit pas être lu comme une consigne « ne plus appeler ».
  assert.doesNotMatch(M.texte(L[1], now), /ne (plus|pas)|stop/i);
});
const banc = (docs) => {
  const ecrit = [], envois = [];
  const db = { doc: (p) => ({ p }), collection: () => ({ where: () => ({ get: async () => ({ docs: docs.map((x) => ({ id: x.id, data: () => x })) }) }) }), batch: () => ({ update: (r, v) => ecrit.push([r.p, v]), commit: async () => {} }) };
  const f = M({ db, logger: { info() {} }, FieldValue: { arrayUnion: (x) => x, serverTimestamp: () => 0 }, onSchedule: (_, g) => g, sendPush: async (n) => void envois.push(n) });
  return { ecrit, envois, f };
};
test("étiquette oubliée : un commentaire, une notification, rien d'autre ne change", async () => {
  const b = banc([l("a", 8)]);
  await b.f._lancer(now);
  assert.deepEqual(Object.keys(b.ecrit[0][1]).sort(), ["notes", "updatedAt", "updatedBy"]);
  assert.equal(b.ecrit[0][1].updatedBy, "automation");
  assert.equal(b.envois.length, 1);
  assert.equal(b.envois[0].leadId, "a");
});
test("étiquette oubliée : beaucoup de clients, une seule notification ; aucun, rien", async () => {
  const b = banc(["a", "b", "c", "d", "e"].map((x) => l(x, 8)));
  await b.f._lancer(now);
  assert.equal(b.ecrit.length, 5);
  assert.equal(b.envois.length, 1);
  assert.match(b.envois[0].body, /et 2 autres/);
  const v = banc([]);
  await v.f._lancer(now);
  assert.equal(v.envois.length + v.ecrit.length, 0);
});
