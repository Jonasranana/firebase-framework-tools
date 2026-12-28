const test = require("node:test");
const assert = require("node:assert");

const ID = "abcdefghij1234567890";
const secret = { value: () => "" };
function banc({ demande, fiche }) {
  const docs = { [`ip5_leads/${ID}`]: demande, [`crm_leads/${ID}`]: fiche };
  const snap = (k) => ({ exists: !!docs[k], get: (c) => docs[k]?.[c], data: () => ({ ...docs[k] }) });
  const doc = (k) => ({ k, get: async () => snap(k), update: async (x) => Object.assign(docs[k], x) });
  const vide = { where: () => vide, select: () => vide, limit: () => vide, orderBy: () => vide, get: async () => ({ docs: [], empty: true, size: 0 }) };
  const db = { doc, collection: () => vide, runTransaction: (f) => f({ get: async (r) => snap(r.k), update: (r, x) => Object.assign(docs[r.k], x) }) };
  const envois = [];
  const { choisirCreneau } = require("./creneauAppel")({
    db,
    logger: { warn() {}, info() {}, error() {} },
    FieldValue: { arrayUnion: (x) => [x], serverTimestamp: () => 0 },
    onRequest: (_o, f) => f,
    google: {},
    buildRawMessage: () => "",
    secrets: { GMAIL_CLIENT_ID: secret, GMAIL_CLIENT_SECRET: secret, GMAIL_REFRESH_TOKEN: secret, GMAIL_SENDER_EMAIL: secret },
    bienvenue: async (x) => envois.push(x),
  });
  const appel = async (email) => {
    const r = {};
    await choisirCreneau({ method: "POST", body: JSON.stringify({ action: "mail", leadId: ID, email }) }, { status: (s) => ((r.s = s), { json: (j) => (r.j = j), send() {} }) });
    return r;
  };
  return { demande: () => docs[`ip5_leads/${ID}`], fiche: () => docs[`crm_leads/${ID}`], envois, appel };
}
const recue = (minutes) => ({ createdAt: { toMillis: () => Date.now() - minutes * 60000 }, phone: "0600000000", creneau: "Demain à 10 h", creneauHeure: "10:00" });

test("mail laissé après la demande : demande, fiche, un seul mail de bienvenue", async () => {
  const b = banc({ demande: recue(1), fiche: { ville: "Dijon" } });
  assert.deepEqual((await b.appel(" Un@Exemple.fr ")).j, { ok: true });
  assert.equal(b.demande().email, "un@exemple.fr");
  assert.equal(b.fiche().email, "un@exemple.fr");
  assert.equal(b.envois.length, 1);
  assert.equal(b.envois[0].creneau.heure, "10:00");
  await b.appel("deux@exemple.fr");
  assert.equal(b.demande().email, "un@exemple.fr");
  assert.equal(b.envois.length, 1);
});

test("mail refusé si l'adresse est fausse ou la demande trop ancienne ; adresse déjà notée gardée", async () => {
  const b = banc({ demande: recue(1), fiche: { email: "deja@exemple.fr" } });
  assert.equal((await b.appel("pas une adresse")).s, 400);
  await b.appel("neuf@exemple.fr");
  assert.equal(b.fiche().email, "deja@exemple.fr");
  const v = banc({ demande: recue(180), fiche: {} });
  assert.deepEqual((await v.appel("neuf@exemple.fr")).j, {});
  assert.equal(v.fiche().email, undefined);
  assert.equal(v.envois.length, 0);
});
