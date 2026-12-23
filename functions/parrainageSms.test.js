const test = require("node:test");
const assert = require("node:assert");
const build = require("./parrainageSms");
const { texteParrainage, nbSms, heureOk, refuse } = build;

test("texte court : 2 SMS au plus, lettres simples, lien et code", () => {
  const t = texteParrainage("jérôme-françois Test", "PABCDE");
  assert.ok(t.startsWith("Bonjour Jérome-francois, "));
  assert.ok(t.includes("utm_source=parrainage&utm_campaign=PABCDE ") && t.includes("100 €") && t.includes("STOP"));
  assert.ok(nbSms(t) <= 2, `${t.length} caractères`);
  assert.ok(texteParrainage("SARL Test", "P1").startsWith("Bonjour, "));
});
test("horaires : lundi au samedi, 8 h – 20 h (Paris)", () => {
  assert.equal(heureOk(Date.parse("2026-12-23T10:00:00Z")), true);
  assert.equal(heureOk(Date.parse("2026-12-23T06:30:00Z")), false);
  assert.equal(heureOk(Date.parse("2026-12-23T19:00:00Z")), false);
  assert.equal(heureOk(Date.parse("2026-12-27T10:00:00Z")), false);
});
test("consigne « ne plus appeler » reconnue", () => {
  assert.equal(refuse([{ kind: "note", text: "Ne plus l'appeler" }]), true);
  assert.equal(refuse([{ kind: "note", text: "Client très content" }]), false);
});

function banc({ lead, reponse = { ok: true, data: { sid: "SM1" } }, balance = "12.50", maintenant = Date.parse("2026-12-23T10:00:00Z") }) {
  const envois = []; const docs = { "crm_leads/a": lead }; const maj = [];
  const doc = (p) => ({ path: p, get: async () => ({ data: () => docs[p] }), update: async (x) => { maj.push(x); docs[p].notes = [...(docs[p].notes ?? []), x.notes]; }, set: async (x) => { docs[p] = { ...docs[p], ...x }; } });
  const db = { doc, runTransaction: async (f) => f({ get: (r) => r.get(), set: (r, x) => { docs[r.path] = { ...docs[r.path], ...x }; } }) };
  global.fetch = async (url, o) => {
    if (url.endsWith("Balance.json")) return { ok: true, status: 200, json: async () => ({ balance, currency: "USD" }) };
    if (o.method === "GET") return { ok: true, status: 200, json: async () => ({ messages: [{ price: null }, { price: "-0.16", num_segments: "2" }] }) };
    envois.push(Object.fromEntries(new URLSearchParams(o.body)));
    return { ok: reponse.ok, status: reponse.ok ? 201 : 400, json: async () => reponse.data };
  };
  class HttpsError extends Error { constructor(code, m) { super(m); this.code = code; } }
  const s = (v) => ({ value: () => v });
  const { parrainageSms } = build({ db, logger: { warn() {}, error() {} }, FieldValue: { serverTimestamp: () => 0, arrayUnion: (x) => x }, onCall: (_o, f) => f, HttpsError, isCrmMember: (r) => !!r.auth, toE164French: (p) => (p ? "+33" + String(p).replace(/\D/g, "").slice(1) : null), TWILIO_ACCOUNT_SID: s("AC"), TWILIO_AUTH_TOKEN: s("t"), TWILIO_FROM_NUMBER: "+33900000000", maintenant: () => maintenant });
  const appel = (data, auth = { token: { email: "equipe@test" } }) => parrainageSms({ data, auth });
  return { appel, envois, maj };
}
test("envoi : un seul SMS, code gardé, trace dans la fiche, solde renvoyé", async () => {
  const b = banc({ lead: { name: "Test Un", phone: "06 00 00 00 01", fields: {}, notes: [] } });
  const r = await b.appel({ action: "envoyer", leadId: "a" });
  assert.equal(b.envois.length, 1); assert.equal(b.envois[0].To, "+33600000001");
  assert.equal(b.maj[0]["fields.codeParrain"], "PA");
  assert.match(b.maj[0].notes.text, /Parrainage proposé/);
  assert.deepEqual(r.solde, { montant: 12.5, devise: "USD", prixSms: 0.08 });
  await assert.rejects(b.appel({ action: "envoyer", leadId: "a" }), /déjà envoyé/);
  await b.appel({ action: "envoyer", leadId: "a", renvoyer: true });
  assert.equal(b.envois.length, 2);
});
test("refus : pas membre, fixe, dimanche, plus de crédit (rien d'écrit)", async () => {
  const lead = () => ({ name: "Test", phone: "06 00 00 00 01", fields: {}, notes: [] });
  await assert.rejects(banc({ lead: lead() }).appel({ action: "solde" }, null), /équipe/);
  await assert.rejects(banc({ lead: { ...lead(), phone: "01 00 00 00 01" } }).appel({ action: "envoyer", leadId: "a" }), /portable/);
  const d = banc({ lead: lead(), maintenant: Date.parse("2026-12-27T10:00:00Z") });
  await assert.rejects(d.appel({ action: "envoyer", leadId: "a" }), /lundi au samedi/); assert.equal(d.envois.length, 0);
  const z = banc({ lead: lead(), balance: "0", reponse: { ok: false, data: { code: 1 } } });
  await assert.rejects(z.appel({ action: "envoyer", leadId: "a" }), /Plus de crédit/); assert.equal(z.maj.length, 0);
});
