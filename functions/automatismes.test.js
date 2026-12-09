const test = require("node:test");
const assert = require("node:assert");
const build = require("./automatismes");
const { estActif, LISTE } = build;

const SUPPR = Symbol("delete");
function fauxDb(docsDepart) {
  const docs = { "crm_automations/r1": { name: "Règle", enabled: true, runs: 2 }, ...docsDepart };
  const fusion = (a = {}, b) => {
    const r = { ...a };
    for (const [k, v] of Object.entries(b)) {
      if (v === SUPPR) delete r[k];
      else if (v && typeof v === "object" && !Array.isArray(v) && typeof r[k] === "object") r[k] = fusion(r[k], v);
      else r[k] = v;
    }
    return r;
  };
  return {
    docs,
    doc: (p) => ({
      get: async () => ({ exists: docs[p] !== undefined, get: (k) => docs[p]?.[k], data: () => docs[p] }),
      set: async (v) => { docs[p] = fusion(docs[p], v); },
      update: async (v) => { docs[p] = { ...docs[p], ...v }; },
    }),
    collection: () => ({ get: async () => ({ docs: [{ id: "r1", get: (k) => docs["crm_automations/r1"][k] }] }) }),
  };
}
class HttpsError extends Error { constructor(c, m) { super(m); this.code = c; } }
const onCall = (_o, f) => f;
const FieldValue = { serverTimestamp: () => 0, delete: () => SUPPR };
const jonas = { auth: { token: { email: "jonassitbon8@gmail.com", email_verified: true } } };
const appel = (db, data, req = jonas) => build({ db, onCall, HttpsError, FieldValue }).automatismes({ ...req, data });

test("estActif : choix enregistré, sinon valeur du code", async () => {
  const db = fauxDb({ "crm_automatismes/etat": { actif: { smsApresNrp: false, recyclerNrp: true } } });
  await appel(db, { action: "liste" }); // vide le cache
  assert.strictEqual(await estActif(db, "smsApresNrp", true), false);
  assert.strictEqual(await estActif(db, "recyclerNrp", false), true);
  assert.strictEqual(await estActif(db, "alarmeLeads", true), true);
  assert.strictEqual(await estActif(db, "rappelNrp"), true);
});

test("seul Jonas peut voir et basculer", async () => {
  const db = fauxDb({ "crm_automatismes/etat": { actif: {} } });
  for (const email of ["carol.sitbon05@gmail.com", "contact@ip5energie.com", "alexis.sitbon@gmail.com"]) {
    await assert.rejects(appel(db, { action: "liste" }, { auth: { token: { email, email_verified: true } } }), /Jonas/);
  }
  await assert.rejects(appel(db, { action: "liste" }, { auth: { token: { email: "jonassitbon8@gmail.com", email_verified: false } } }), /Jonas/);
  await assert.rejects(appel(db, { action: "liste" }, {}), /Jonas/);
  const r = await appel(db, { action: "basculer", id: "smsApresNrp", actif: false });
  assert.strictEqual(r.taches.find((t) => t.id === "smsApresNrp").actif, false);
  assert.strictEqual(r.taches.find((t) => t.id === "recyclerNrp").actif, false);
  assert.strictEqual(r.taches.length, LISTE.length);
  const r2 = await appel(db, { action: "basculerRegle", id: "r1", actif: false });
  assert.strictEqual(r2.regles[0].actif, false);
  await assert.rejects(appel(db, { action: "basculer", id: "inconnu", actif: true }), /inconnu/);
});

test("chaque automatisme a un titre, un moment, une explication et un groupe", () => {
  const ids = new Set();
  for (const x of LISTE) {
    assert.ok(x.titre && x.quand && x.detail && x.groupe && x.detail.length > 40, x.id);
    assert.ok(!ids.has(x.id), `doublon ${x.id}`);
    ids.add(x.id);
  }
});

test("conversions Meta : même interrupteur que la page Rentabilité Meta", async () => {
  const db = fauxDb({ "crm_meta_capi_config/reglages": { actif: true, token: "x" } });
  let r = await appel(db, { action: "liste" });
  assert.strictEqual(r.taches.find((t) => t.id === "metaCapi").actif, true);
  r = await appel(db, { action: "basculer", id: "metaCapi", actif: false });
  assert.strictEqual(db.docs["crm_meta_capi_config/reglages"].actif, false);
  assert.strictEqual(db.docs["crm_meta_capi_config/reglages"].token, "x");
  assert.strictEqual(r.taches.find((t) => t.id === "metaCapi").actif, false);
});

test("alarme en pause : affichée désactivée, l'activer enlève la pause", async () => {
  const db = fauxDb({ "crm_boards/alarme_leads": { pauseJusqu: new Date(Date.now() + 3 * 86400000).toISOString(), active: false } });
  let r = await appel(db, { action: "liste" });
  const a = r.taches.find((t) => t.id === "alarmeLeads");
  assert.strictEqual(a.actif, false);
  assert.match(a.note, /pause/);
  r = await appel(db, { action: "basculer", id: "alarmeLeads", actif: true });
  assert.strictEqual(db.docs["crm_boards/alarme_leads"].pauseJusqu, undefined);
  assert.strictEqual(r.taches.find((t) => t.id === "alarmeLeads").actif, true);
  assert.strictEqual(await estActif(db, "alarmeLeads", true), true);
});
