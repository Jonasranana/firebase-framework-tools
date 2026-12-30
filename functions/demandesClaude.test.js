const test = require("node:test");
const assert = require("node:assert");
const D = require("./demandesClaude");
// Le déclencheur est appelé directement : on prend sa fonction, sans Firebase.
const poser = (x, id, d) => x.claudeARepondu.run({ params: { id }, data: { get: (k) => d[k] } });

class Erreur extends Error { constructor(code, m) { super(m); this.code = code; } }
function banc(fiches) {
  const base = new Map(Object.entries(fiches));
  const doc = (p) => ({ p, get: async () => snap(p) });
  const snap = (p) => ({ exists: base.has(p), get: (k) => base.get(p)?.[k] });
  const db = { doc, runTransaction: (f) => f({ get: async (r) => snap(r.p), update: (r, x) => base.set(r.p, { ...base.get(r.p), ...x }), set: (r, x) => base.set(r.p, x) }) };
  const envois = [];
  const x = D({ db, logger: { warn() {} }, onCall: (_o, f) => f, HttpsError: Erreur, isCrmMember: (r) => !!r.auth, sendPush: async (n) => void envois.push(n) });
  return { base, envois, x };
}
const carole = { auth: { token: { email: "Carole@exemple.fr" } } };

test("une question est rangée dans la fiche, une seule fois, et prévient Jonas et lui seul", async () => {
  const { base, envois, x } = banc({ "crm_leads/a": { name: "Client Test", notes: [{ id: "1", kind: "note", text: "bonjour" }] } });
  const r = await x.demanderClaude({ ...carole, data: { leadId: "a", question: " Que lui proposer ? " } });
  assert.ok(r.id);
  assert.equal((await x.demanderClaude({ ...carole, data: { leadId: "a", question: "Que lui proposer ?" } })).deja, true);
  const n = base.get("crm_leads/a").notes;
  assert.equal(n.length, 2);
  assert.equal(n[1].kind, "claude");
  assert.equal(base.get(`crm_claude_demandes/${r.id}`).etat, "attente");
  assert.equal(envois.length, 1);
  assert.equal(envois[0].kind, "demande");
  assert.equal(envois[0].emails.length, 1);
  assert.match(envois[0].emails[0], /^jonas/);
});
test("refus : hors équipe, question vide, fiche absente ou à la corbeille", async () => {
  const { x, envois } = banc({ "crm_leads/b": { name: "B", deletedAt: "2026-12-30" } });
  await assert.rejects(x.demanderClaude({ data: { leadId: "b", question: "bonjour" } }), { code: "permission-denied" });
  await assert.rejects(x.demanderClaude({ ...carole, data: { leadId: "b", question: " " } }), { code: "invalid-argument" });
  await assert.rejects(x.demanderClaude({ ...carole, data: { leadId: "b", question: "bonjour" } }), { code: "not-found" });
  await assert.rejects(x.demanderClaude({ ...carole, data: { leadId: "../x", question: "bonjour" } }), { code: "invalid-argument" });
  assert.equal(envois.length, 0);
});
test("la réponse va dans la bonne question, les autres notes ne bougent pas", () => {
  const notes = [{ id: "1", kind: "note", text: "x" }, { id: "2", kind: "claude", text: "q" }];
  const r = D.avecReponse(notes, "2", "Voici.", "2026-12-30T10:00:00Z");
  assert.deepEqual(r[0], notes[0]);
  assert.equal(r[1].reponse, "Voici.");
  assert.equal(D.avecReponse(notes, "1", "x", "y"), null);
});
test("une réponse arrive dans la fiche avec une notification, une seule fois", async () => {
  const { base, envois, x } = banc({ "crm_leads/a": { name: "Client Test", notes: [] } });
  const { id } = await x.demanderClaude({ ...carole, data: { leadId: "a", question: "Que lui proposer ?" } });
  await poser(x, id, { reponse: "Rappeler demain." });
  await poser(x, id, { reponse: "Autre chose." });
  assert.equal(base.get("crm_leads/a").notes[0].reponse, "Rappeler demain.");
  assert.equal(envois.length, 2);
  assert.match(envois[1].title, /a répondu : Client Test/);
  assert.equal(envois[1].kind, "claude");
  assert.equal(envois[1].emails, undefined); // toute l'équipe
});
test("demandé directement dans la session : question et réponse ajoutées ensemble", async () => {
  const { base, envois, x } = banc({ "crm_leads/a": { name: "Client Test", notes: [{ id: "1", kind: "note", text: "x" }] } });
  await poser(x, "direct1", { leadId: "a", question: "Et lui ?", reponse: "Voici." });
  assert.equal(base.get("crm_leads/a").notes.length, 2);
  assert.equal(base.get("crm_leads/a").notes[1].reponse, "Voici.");
  assert.equal(envois.length, 1);
  await poser(x, "direct2", { leadId: "absent", question: "Et lui ?", reponse: "Voici." });
  assert.equal(envois.length, 1);
});
