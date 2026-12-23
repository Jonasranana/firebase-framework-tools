const test = require("node:test");
const assert = require("node:assert");
const build = require("./poseurApp");

function banc() {
  const docs = {
    "crm_boards/poseurs_planning": {
      poseurs: [{ id: "a", nom: "Poseur A", ville: "Ville", lat: 1, lng: 2, couleur: "#123456", prixPose: 999 }, { id: "b", nom: "Poseur B", ville: "Ville", lat: 1, lng: 2 }],
      dossiers: [{ ref: "x", marge: 5000 }],
      programme: { a: [{ ref: "pp_1", leadId: "1", client: "Client Test", ville: "Ville", cp: "13100", date: "2026-12-28", jours: 1, note: "Portail à gauche", marge: 5000 }, { ref: "pp_2", leadId: "2", date: "2026-12-29" }, { ref: "vieux", client: "Ancien", date: "2026-01-01" }], b: [{ ref: "autre", client: "Autre", date: "2026-12-30" }] },
    },
    "crm_leads/1": { name: "Client Test", phone: "06 00 00 00 01", fields: { datePose: "2026-12-30", heurePose: "09:00", margeNette: "4000" }, notes: [{ text: "secret interne" }] },
    "crm_leads/2": { name: "Supprimé", deletedAt: 1 },
  };
  const fusion = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = v && typeof v === "object" && !Array.isArray(v) ? fusion(o[k] ?? {}, v) : v; return o; };
  const maj = [];
  const doc = (p) => ({ path: p, get: async () => ({ data: () => docs[p], exists: !!docs[p] }), set: async (x, o) => { docs[p] = o?.merge ? fusion(docs[p] ?? {}, x) : x; }, update: async (x) => { maj.push([p, x]); } });
  const db = { doc, runTransaction: async (f) => f({ get: (r) => r.get(), set: (r, x, o) => { docs[r.path] = o?.merge ? fusion(docs[r.path] ?? {}, x) : x; } }),
    collection: () => ({ where: (_c, _o, v) => ({ get: async () => ({ docs: (v === "1" ? [{ formulaire: "previsite", url: "https://x/pdf", formulaireDate: "2026-12-01" }, { formulaire: "pv_pose", url: "https://x/non" }] : []).map((d) => ({ data: () => d })) }) }) }) };
  class HttpsError extends Error { constructor(c, m) { super(m); this.code = c; } }
  const f = build({ db, logger: { warn() {} }, FieldValue: { arrayUnion: (x) => x, increment: (n) => n }, onCall: (_o, g) => g, onRequest: (_o, g) => g, HttpsError, isCrmMember: (r) => !!r.auth, maintenant: () => Date.parse("2026-12-23T10:00:00Z") });
  const lien = (data, auth = { token: { email: "equipe@test" } }) => f.poseurLien({ data, auth });
  const plan = async (body) => { let s, j; await f.poseurPlan({ method: "POST", body }, { set() {}, status(x) { s = x; return this; }, json(x) { j = x; }, send() {} }); return { s, j }; };
  return { docs, maj, lien, plan };
}

test("le lien : équipe seulement, le même à chaque fois, coupé quand on le change", async () => {
  const b = banc();
  await assert.rejects(b.lien({ poseurId: "a" }, null), /équipe/);
  await assert.rejects(b.lien({ poseurId: "zzz" }), /introuvable/);
  const { jeton } = await b.lien({ poseurId: "a" });
  assert.match(jeton, /^[A-Za-z0-9]{24}$/);
  assert.equal((await b.lien({ poseurId: "a" })).jeton, jeton);
  const neuf = (await b.lien({ poseurId: "a", changer: true })).jeton;
  assert.notEqual(neuf, jeton);
  assert.equal((await b.plan({ jeton, action: "voir" })).s, 404);
  assert.equal((await b.plan({ jeton: neuf, action: "voir" })).s, 200);
  assert.equal((await b.plan({ jeton: "x", action: "voir" })).s, 404);
});
test("le poseur voit ses poses, sans marge, note interne ni autre poseur", async () => {
  const b = banc(); const { jeton } = await b.lien({ poseurId: "a" });
  const { j } = await b.plan({ jeton, action: "voir" });
  assert.equal(j.poses.length, 1);
  const p = j.poses[0];
  assert.deepEqual([p.date, p.confirmee, p.heure, p.telephone, p.previsite, p.note], ["2026-12-30", true, "09:00", "06 00 00 00 01", "https://x/pdf", "Portail à gauche"]);
  const brut = JSON.stringify(j);
  for (const non of ["5000", "4000", "999", "secret interne", "Autre", "Supprimé", "marge"]) assert.ok(!brut.includes(non), non);
});
test("statut : seulement ses poses, noté une fois dans la fiche", async () => {
  const b = banc(); const { jeton } = await b.lien({ poseurId: "a" });
  assert.equal((await b.plan({ jeton, action: "statut", ref: "autre", statut: "route" })).s, 400);
  assert.equal((await b.plan({ jeton, action: "statut", ref: "pp_1", statut: "nimporte" })).s, 400);
  const r = await b.plan({ jeton, action: "statut", ref: "pp_1", statut: "arrive" });
  assert.equal(r.j.poses[0].statut, "arrive");
  await b.plan({ jeton, action: "statut", ref: "pp_1", statut: "arrive" });
  assert.equal(b.maj.length, 1); assert.match(b.maj[0][1].notes.text, /Poseur A : arrivé/);
  assert.equal(b.docs["crm_boards/poseurs_planning"].suivi.pp_1.statut, "arrive");
  assert.equal(b.docs["crm_boards/poseurs_planning"].programme.a.length, 3);
});
