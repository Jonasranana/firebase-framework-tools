const test = require("node:test");
const assert = require("node:assert");
const { nettoyer, cleDe, mailDu } = require("./pannes");

test("rien de personnel dans une panne gardée", () => {
  const s = nettoyer("Erreur pour marie@exemple.fr au 06 12 34 56 78 et +33612345678 https://ip5energie.fr/admin?lead=abc#x:12", 300);
  assert.doesNotMatch(s, /marie|56 78|12345678|lead=/);
  assert.equal(nettoyer("a".repeat(900), 300).length, 300);
});

test("même panne, même clé ; autre page, autre clé", () => {
  assert.equal(cleDe({ page: "Planning", message: "ligne 12 vide" }), cleDe({ page: "Planning", message: "ligne 480 vide" }));
  assert.notEqual(cleDe({ page: "Planning", message: "x" }), cleDe({ page: "Clients", message: "x" }));
});

test("un mail par jour pour la même panne, 5 par jour en tout", () => {
  const now = 1e12;
  assert.equal(mailDu(null, null, now), true);
  assert.equal(mailDu({ mailLe: now - 3600000 }, { n: 1 }, now), false);
  assert.equal(mailDu({ mailLe: now - 90000000 }, { n: 1 }, now), true);
  assert.equal(mailDu(null, { n: 5 }, now), false);
});

// La fonction entière, avec une fausse base et un faux Gmail.
function monter({ membre = true, gmailCasse = false } = {}) {
  const docs = {};
  const mails = [];
  const doc = (p) => ({ p, get: async () => ({ exists: p in docs, data: () => docs[p], get: (k) => docs[p]?.[k] }), set: async (v) => void (docs[p] = { ...docs[p], ...v }) });
  const db = { doc, collection: (c) => ({ doc: (i) => doc(`${c}/${i}`) }), runTransaction: (f) => f({ get: (r) => r.get(), set: (r, v) => r.set(v) }) };
  const s = { value: () => "x" };
  let heure = Date.parse("2026-12-29T09:00:00Z");
  const { signalerPanne } = require("./pannes")({
    db, logger: { warn() {}, error() {} }, FieldValue: { arrayUnion: (...x) => x, serverTimestamp: () => 0 }, onCall: (_, f) => f,
    HttpsError: class extends Error { constructor(code) { super(code); } }, isCrmMember: () => membre,
    google: { auth: { OAuth2: class { setCredentials() {} } }, gmail: () => ({ users: { messages: { send: async (m) => { if (gmailCasse) throw new Error("Gmail"); mails.push(m.requestBody.raw); } } } }) },
    buildRawMessage: (m) => m, maintenant: () => heure,
    secrets: { GMAIL_CLIENT_ID: s, GMAIL_CLIENT_SECRET: s, GMAIL_REFRESH_TOKEN: s, GMAIL_SENDER_EMAIL: s },
  });
  const appel = (data) => signalerPanne({ data, auth: { token: { email: "carole@exemple.fr", name: "Carole Test" } } });
  return { docs, mails, appel, avancer: (ms) => (heure += ms) };
}
const P = { message: "Cannot read properties of undefined", page: "Planning", appareil: "telephone" };
const pannes = (docs) => Object.entries(docs).filter(([k]) => /^crm_pannes\/[0-9a-f]/.test(k)).map(([, v]) => v);

test("deux fois la même panne : une fiche, un mail ; le lendemain, un nouveau mail", async () => {
  const x = monter();
  await x.appel(P); await x.appel(P);
  assert.equal(pannes(x.docs).length, 1);
  assert.equal(pannes(x.docs)[0].n, 2);
  assert.equal(x.mails.length, 1);
  assert.match(x.mails[0].subject, /Planning/);
  assert.match(x.mails[0].html, /Carole/);
  x.avancer(25 * 3600000);
  await x.appel(P);
  assert.equal(x.mails.length, 2);
});

test("refusé hors de l'équipe ; Gmail en panne : on réessaie", async () => {
  await assert.rejects(monter({ membre: false }).appel(P), /permission-denied/);
  const g = monter({ gmailCasse: true });
  await g.appel(P);
  assert.equal(pannes(g.docs)[0].mailLe, 0);
});
