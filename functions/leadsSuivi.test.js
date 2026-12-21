const test = require("node:test");
const assert = require("node:assert");
const S = require("./leadsSuivi");

test("même client qui refait la simulation : rattaché à la 1re demande des 3 derniers jours", () => {
  const t = Date.parse("2026-12-20T08:54:00Z");
  const autres = [
    { id: "A1", data: { phone: "06 48 25 39 01", createdAt: new Date(t - 2 * 60000) } },
    { id: "A0", data: { phone: "+33648253901", createdAt: new Date(t - 26 * 3600000) } },
    { id: "VIEUX", data: { phone: "0648253901", createdAt: new Date(t - 5 * 86400000) } },
    { id: "AUTRE", data: { phone: "0700000000", createdAt: new Date(t - 60000) } },
  ];
  assert.equal(S.trouverDoublon("B", { phone: "0648253901", createdAt: new Date(t) }, autres), "A0");
  // La 1re demande elle-même n'est pas un doublon.
  assert.equal(S.trouverDoublon("A0", autres[1].data, autres), "");
  // Chaîne : un doublon pointe vers sa racine.
  assert.equal(S.trouverDoublon("C", { phone: "0611111111", createdAt: new Date(t) }, [{ id: "X2", data: { phone: "0611111111", createdAt: new Date(t - 1000), doublonDe: "X1" } }]), "X1");
  assert.equal(S.trouverDoublon("D", { phone: "", createdAt: new Date(t) }, autres), "");
  assert.equal(S.telNorm("+33 6 48 25 39 01"), "648253901");
});

test("encadré du créneau pour l'équipe : heure en gros, ne pas appeler avant, lien agenda", () => {
  const esc = (v) => String(v).replace(/</g, "&lt;");
  const h = S.blocCreneauEquipe({ creneau: { libelle: "Demain à 14 h 30", texte: "demain à 14 h 30", ymd: "2026-12-22", heure: "14:30" }, nom: "Marie", tel: "0600000000" }, esc);
  assert.match(h, /Demain à 14 h 30/);
  assert.match(h, /Ne pas appeler avant 14 h 30/);
  assert.match(h, /calendar\.google\.com/);
  assert.match(h, /20261222T143000%2F20261222T144500/);
  const asap = S.blocCreneauEquipe({ creneau: { libelle: "Dès que possible", texte: "dès que possible", ymd: "", heure: "" } }, esc);
  assert.doesNotMatch(asap, /Ne pas appeler avant|calendar/);
  assert.equal(S.blocCreneauEquipe({ creneau: null }, esc), "");
});

test("fichier de rendez-vous iPhone (.ics) : heure de Paris, rappel 10 min avant", () => {
  assert.equal(S.parisVersUtc("2026-12-22", "14:30").toISOString(), "2026-12-22T13:30:00.000Z");
  assert.equal(S.parisVersUtc("2027-07-01", "14:30").toISOString(), "2027-07-01T12:30:00.000Z");
  const ics = S.icsRdv({ ymd: "2026-12-22", heure: "14:30", nom: "Marie, X", tel: "0600000000", uid: "abc" });
  assert.match(ics, /DTSTART:20261222T133000Z/);
  assert.match(ics, /DTEND:20261222T134500Z/);
  assert.match(ics, /SUMMARY:Appeler Marie\\, X/);
  assert.match(ics, /TRIGGER:-PT10M/);
  assert.equal(S.icsRdv({ ymd: "", heure: "" }), "");
  const bloc = S.blocCreneauEquipe({ creneau: { libelle: "Demain à 14 h 30", texte: "demain à 14 h 30", ymd: "2026-12-22", heure: "14:30" }, icsUrl: "https://x/agendaRdv?lead=abc" }, (v) => String(v));
  assert.match(bloc, />iPhone</);
  assert.match(bloc, />Google Agenda</);
});
