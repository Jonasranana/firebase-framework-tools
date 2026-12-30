const test = require("node:test");
const assert = require("node:assert");
const { notifMail } = require("./crmMail");

test("mail d'un client : une notification qui ouvre sa fiche, jamais pour un ancien mail ni un inconnu", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  const lead = { id: "abc", name: "Martine Leroy" };
  const n = notifMail({ lead, sujet: "Mon dossier", texte: "Bonjour,\n\nvoici   le papier.", at: "2026-12-30T11:50:00Z", id: "m1", now });
  assert.equal(n.kind, "mails");
  assert.match(n.title, /Martine Leroy/);
  assert.equal(n.body, "Mon dossier : Bonjour, voici le papier.");
  assert.equal(n.url, "/admin?lead=abc&bulle=1");
  assert.equal(n.leadId, "abc");
  assert.equal(notifMail({ lead, sujet: "x", texte: "", at: "2026-12-28T11:50:00Z", id: "m2", now }), null);
  assert.equal(notifMail({ lead: null, sujet: "x", texte: "", at: "2026-12-30T11:50:00Z", id: "m3", now }), null);
});
