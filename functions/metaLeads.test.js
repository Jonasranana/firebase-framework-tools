const test = require("node:test");
const assert = require("node:assert");
const { rattraper } = require("./metaLeads");
const now = Date.parse("2026-12-22T18:00:00Z");
const il = (min) => new Date(now - min * 60000).toISOString();
const log = { warn() {}, error() {} };

test("ajoute seulement les envois absents, ni trop récents ni trop anciens", async () => {
  const crees = [];
  const r = await rattraper({
    envois: [{ id: "present", created_time: il(60) }, { id: "manque", created_time: il(120) }, { id: "recent", created_time: il(5) }, { id: "vieux", created_time: il(4 * 1440) }, { id: "sansdate" }],
    existe: async (id) => id === "present", creer: async (e) => { crees.push(e.id); return true; }, now, log,
  });
  assert.deepStrictEqual(crees, ["manque"]);
  assert.deepStrictEqual(r, { lus: 2, ajoutes: 1, dejaClient: 0, erreurs: 0 });
});

test("une erreur n'empêche pas les autres, un numéro déjà connu n'est pas compté ajouté", async () => {
  const r = await rattraper({
    envois: ["a", "b", "c"].map((id) => ({ id, created_time: il(60) })), existe: async () => false,
    creer: async (e) => { if (e.id === "a") throw new Error("panne"); return e.id === "c"; }, now, log,
  });
  assert.deepStrictEqual(r, { lus: 3, ajoutes: 1, dejaClient: 1, erreurs: 1 });
});

// Fonction complète avec Meta et Firestore simulés : la fiche du 14/12 aurait été créée, une seule fois.
test("rattraperLeadsFacebook : lit les formulaires, crée la fiche avec la bonne date, puis plus rien", async () => {
  process.env.META_PAGE_TOKEN = "jeton";
  const envoi = { id: "42", form_id: "9", created_time: new Date(Date.now() - 3600e3).toISOString(), field_data: [{ name: "nom_complet", values: ["Client Test"] }, { name: "numéro_de_téléphone", values: ["+33600000000"] }, { name: "quel_est_votre_logement_?", values: ["maison"] }] };
  const vrai = global.fetch; const urls = [];
  global.fetch = async (u) => { urls.push(String(u)); const data = /me\/accounts/.test(u) ? [{ id: "1", name: "IP5 Énergie", access_token: "p" }] : /leadgen_forms/.test(u) ? [{ id: "9" }] : [envoi]; return { ok: true, status: 200, json: async () => ({ data }) }; };
  try {
    const docs = {}; const crees = [];
    const db = { doc: (p) => ({ get: async () => ({ exists: !!docs[p], get: () => undefined, data: () => docs[p] }) }) };
    const creer = async (x) => { crees.push(x); docs[`crm_leads/${x.docId}`] = x; return true; };
    const f = require("./metaLeads")({ db, onDocumentCreated: () => null, createCrmFacebookLead: creer }).rattraperLeadsFacebook;
    await f.run({}); await f.run({});
    assert.strictEqual(crees.length, 1);
    const [x] = crees;
    assert.strictEqual(x.docId, "fb_42"); assert.strictEqual(x.name, "Client Test"); assert.strictEqual(x.phone, "+33600000000"); assert.strictEqual(x.notifyMeta, true);
    assert.strictEqual(x.createdAt.toDate().toISOString(), envoi.created_time);
    assert.match(x.notes[0].text, /ajouté après coup/); assert.strictEqual(x.details["Formulaire Meta"], "9");
    assert.ok(urls.some((u) => /9\/leads/.test(u) && /time_created/.test(u)));
  } finally { global.fetch = vrai; }
});
