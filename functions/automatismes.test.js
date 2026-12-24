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
    collection: (c) => {
      const liste = () => Object.keys(docs).filter((k) => k.startsWith(c + "/")).map((k) => ({ id: k.slice(c.length + 1), get: (f) => docs[k][f] }));
      const q = { get: async () => ({ docs: liste().sort((a, b) => String(b.get("le")).localeCompare(String(a.get("le")))) }) };
      return {
        ...q,
        orderBy: () => ({ limit: () => q }),
        add: async (v) => { const id = "i" + Object.keys(docs).length; docs[`${c}/${id}`] = v; return { id }; },
      };
    },
  };
}
class HttpsError extends Error { constructor(c, m) { super(m); this.code = c; } }
const onCall = (_o, f) => f;
const FieldValue = { serverTimestamp: () => 0, delete: () => SUPPR };
const jonas = { auth: { token: { email: "jonassitbon8@gmail.com", email_verified: true } } };
const EQUIPE = ["carol.sitbon05@gmail.com", "contact@ip5energie.com", "alexis.sitbon@gmail.com"];
const isCrmMember = (r) => !!r.auth?.token?.email_verified && EQUIPE.includes(r.auth.token.email);
const appel = (db, data, req = jonas) => build({ db, onCall, HttpsError, FieldValue, isCrmMember }).automatismes({ ...req, data });
const membre = (email) => ({ auth: { token: { email, email_verified: true, name: "Carole S" } } });

test("estActif : choix enregistré, sinon valeur du code", async () => {
  const db = fauxDb({ "crm_automatismes/etat": { actif: { smsApresNrp: false, recyclerNrp: true } } });
  await appel(db, { action: "liste" }); // vide le cache
  assert.strictEqual(await estActif(db, "smsApresNrp", true), false);
  assert.strictEqual(await estActif(db, "recyclerNrp", false), true);
  assert.strictEqual(await estActif(db, "alarmeLeads", true), true);
  assert.strictEqual(await estActif(db, "rappelNrp"), true);
});

test("l'équipe voit, seul Jonas bascule ; inconnus refusés", async () => {
  const db = fauxDb({ "crm_automatismes/etat": { actif: {} } });
  for (const email of EQUIPE) {
    const r = await appel(db, { action: "liste" }, membre(email));
    assert.strictEqual(r.peutModifier, false);
    assert.strictEqual(r.taches.length, LISTE.length);
    for (const action of ["basculer", "basculerRegle", "ideeFaite", "ideeRetirer"]) {
      await assert.rejects(appel(db, { action, id: "smsApresNrp", actif: false }, membre(email)), /Seul Jonas/);
    }
  }
  assert.strictEqual(db.docs["crm_automatismes/etat"].actif.smsApresNrp, undefined);
  await assert.rejects(appel(db, { action: "liste" }, membre("inconnu@gmail.com")), /équipe/);
  await assert.rejects(appel(db, { action: "liste" }, { auth: { token: { email: "jonassitbon8@gmail.com", email_verified: false } } }), /équipe/);
  await assert.rejects(appel(db, { action: "liste" }, {}), /équipe/);
  assert.strictEqual((await appel(db, { action: "liste" })).peutModifier, true);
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

test("idées : tout le monde écrit et voit, Jonas marque faite ou retire", async () => {
  const db = fauxDb({});
  const r = await appel(db, { action: "idee", texte: "  SMS la veille du rendez-vous  " }, membre("carol.sitbon05@gmail.com"));
  assert.strictEqual(r.idees.length, 1);
  assert.deepStrictEqual([r.idees[0].texte, r.idees[0].nom, r.idees[0].fait], ["SMS la veille du rendez-vous", "Carole S", false]);
  const vu = await appel(db, { action: "liste" }, membre("alexis.sitbon@gmail.com"));
  assert.strictEqual(vu.idees[0].texte, "SMS la veille du rendez-vous");
  await assert.rejects(appel(db, { action: "idee", texte: " " }, membre("alexis.sitbon@gmail.com")), /idée/);
  await assert.rejects(appel(db, { action: "idee", texte: "x".repeat(1001) }, membre("alexis.sitbon@gmail.com")), /1000/);
  await assert.rejects(appel(db, { action: "idee", texte: "test" }, membre("inconnu@gmail.com")), /équipe/);
  const id = r.idees[0].id;
  assert.strictEqual((await appel(db, { action: "ideeFaite", id, actif: true })).idees[0].fait, true);
  assert.strictEqual((await appel(db, { action: "ideeRetirer", id })).idees.length, 0);
  await assert.rejects(appel(db, { action: "ideeFaite", id: "zz", actif: true }), /introuvable/);
});

test("dernier passage : noté quand la tâche tourne, pas quand elle est coupée, retard signalé", async () => {
  const vieux = new Date(Date.now() - 40 * 3600_000).toISOString();
  const db = fauxDb({ "crm_automatismes/etat": { actif: { rapportLundi: false } }, "crm_automatismes/passages": { sauvegardeCrm: vieux } });
  await appel(db, { action: "liste" }); // vide le cache
  assert.strictEqual(await estActif(db, "pushPlanningDemain"), true);
  assert.strictEqual(await estActif(db, "rapportLundi"), false);
  assert.strictEqual(await estActif(db, "journalAidesMail", true, false), true);
  const p = db.docs["crm_automatismes/passages"];
  assert.ok(Date.now() - Date.parse(p.pushPlanningDemain) < 5000);
  assert.strictEqual(p.rapportLundi, undefined);
  assert.strictEqual(p.journalAidesMail, undefined);
  const t = (await appel(db, { action: "liste" })).taches;
  assert.strictEqual(t.find((x) => x.id === "sauvegardeCrm").enRetard, true);
  assert.strictEqual(t.find((x) => x.id === "pushPlanningDemain").enRetard, false);
  assert.strictEqual(t.find((x) => x.id === "copieDrive").dernier, "");
  for (const id of Object.keys(build.ATTENDU_H)) assert.ok(LISTE.some((x) => x.id === id), id);
});
