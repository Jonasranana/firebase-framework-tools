const test = require("node:test");
const assert = require("node:assert");
const build = require("./automatismes");
const { estActif, LISTE } = build;

function fauxDb(etat) {
  const docs = { "crm_automatismes/etat": etat, "crm_automations/r1": { name: "Règle", enabled: true, runs: 2 } };
  return {
    doc: (p) => ({
      get: async () => ({ exists: docs[p] !== undefined, get: (k) => docs[p]?.[k], data: () => docs[p] }),
      set: async (v) => { docs[p] = { ...(docs[p] ?? {}), actif: { ...(docs[p]?.actif ?? {}), ...v.actif } }; },
      update: async (v) => { docs[p] = { ...docs[p], ...v }; },
    }),
    collection: () => ({ get: async () => ({ docs: [{ id: "r1", get: (k) => docs["crm_automations/r1"][k] }] }) }),
  };
}
class HttpsError extends Error { constructor(c, m) { super(m); this.code = c; } }
const onCall = (_o, f) => f;
const jonas = { auth: { token: { email: "jonassitbon8@gmail.com", email_verified: true } } };

test("estActif : choix enregistré, sinon valeur du code", async () => {
  const { automatismes } = build({ db: fauxDb({ actif: { smsApresNrp: false } }), onCall, HttpsError, FieldValue: { serverTimestamp: () => 0 } });
  await automatismes({ ...jonas, data: { action: "liste" } }); // vide le cache
  const db = fauxDb({ actif: { smsApresNrp: false, recyclerNrp: true } });
  const { automatismes: a2 } = build({ db, onCall, HttpsError, FieldValue: {} });
  await a2({ ...jonas, data: { action: "liste" } });
  assert.strictEqual(await estActif(db, "smsApresNrp", true), false);
  assert.strictEqual(await estActif(db, "recyclerNrp", false), true);
  assert.strictEqual(await estActif(db, "alarmeLeads", true), true);
  assert.strictEqual(await estActif(db, "rappelNrp"), true);
});

test("seul Jonas peut voir et basculer", async () => {
  const db = fauxDb({ actif: {} });
  const { automatismes } = build({ db, onCall, HttpsError, FieldValue: { serverTimestamp: () => 0 } });
  for (const email of ["carol.sitbon05@gmail.com", "contact@ip5energie.com", "alexis.sitbon@gmail.com"]) {
    await assert.rejects(automatismes({ auth: { token: { email, email_verified: true } }, data: { action: "liste" } }), /Jonas/);
  }
  await assert.rejects(automatismes({ auth: { token: { email: "jonassitbon8@gmail.com", email_verified: false } }, data: { action: "liste" } }), /Jonas/);
  await assert.rejects(automatismes({ data: { action: "liste" } }), /Jonas/);
  const r = await automatismes({ ...jonas, data: { action: "basculer", id: "smsApresNrp", actif: false } });
  assert.strictEqual(r.taches.find((t) => t.id === "smsApresNrp").actif, false);
  assert.strictEqual(r.taches.find((t) => t.id === "recyclerNrp").actif, false);
  assert.strictEqual(r.taches.length, LISTE.length);
  const r2 = await automatismes({ ...jonas, data: { action: "basculerRegle", id: "r1", actif: false } });
  assert.strictEqual(r2.regles[0].actif, false);
  await assert.rejects(automatismes({ ...jonas, data: { action: "basculer", id: "inconnu", actif: true } }), /inconnu/);
});
