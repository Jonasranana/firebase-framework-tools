const test = require("node:test");
const assert = require("node:assert/strict");
const module_ = require("./nrpDescendre");
const now = Date.parse("2027-01-20T07:40:00Z");
const l = (id, jours, x = {}) => ({ id, group: "nouveaux", status: "nrp", createdAt: new Date(now - jours * 86400000).toISOString(), ...x });
test("NRP : 2 semaines dans « Nouveaux leads », puis groupe « NRP »", () => {
  const remis = { notes: [{ text: "Groupe : NRP → 📥 Nouveaux leads", at: new Date(now - 5 * 86400000).toISOString() }] };
  const L = [
    l("descend", 14), l("descend2", 40, { status: "nrp2" }), l("tropTot", 13), l("remisIlYA5j", 40, remis),
    l("interesse", 40, { status: "interesse" }), l("autreGroupe", 40, { group: "led_anciens" }), l("autreTableau", 40, { board: "appels_robot" }),
    l("corbeille", 40, { deletedAt: "x" }), l("rappelPrevu", 40, { rappelLe: "2027-01-22" }), l("rappelAujourdhui", 40, { rappelLe: "2027-01-20" }),
    l("rappelPasse", 40, { rappelLe: "2027-01-02" }), l("sansDate", 40, { createdAt: null }),
  ];
  assert.deepEqual(module_.choisir(L, now), ["descend", "descend2", "rappelPasse"]);
});
test("NRP : la fiche garde son étiquette, écriture signée « automation »", async () => {
  const ecrit = [];
  const db = {
    doc: (p) => ({ p, get: async () => ({ data: () => ({ groups: [{ id: "nouveaux", title: "📥 Nouveaux leads" }, { id: "nrp", title: "NRP" }] }) }) }),
    collection: () => ({ where: () => ({ get: async () => ({ docs: [l("a", 20), l("b", 2)].map((x) => ({ id: x.id, data: () => x })) }) }) }),
    batch: () => ({ update: (r, v) => ecrit.push([r.p, v]), commit: async () => {} }),
  };
  const f = module_({ db, logger: { info() {}, warn() {} }, FieldValue: { arrayUnion: (x) => x, serverTimestamp: () => 0 }, onSchedule: (_, g) => g });
  await f._lancer(now);
  assert.equal(ecrit.length, 1);
  assert.equal(ecrit[0][0], "crm_leads/a");
  assert.equal(ecrit[0][1].group, "nrp");
  assert.equal(ecrit[0][1].updatedBy, "automation");
  assert.ok(!("status" in ecrit[0][1]));
  assert.match(ecrit[0][1].notes.text, /Nouveaux leads → NRP/);
});
