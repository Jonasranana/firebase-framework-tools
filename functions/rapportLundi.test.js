const test = require("node:test");
const assert = require("node:assert/strict");
const { calculer, semainePassee } = require("./rapportLundi")({ db: {}, logger: console, onSchedule: () => 0, google: {}, buildRawMessage: () => "", secrets: {} })._rapport;

test("mail du lundi : seuls les vrais leads de la semaine sont comptés", () => {
  const { de, a } = semainePassee(Date.parse("2026-12-28T07:07:00Z"));
  assert.equal(new Date(de).toISOString(), "2026-12-20T23:00:00.000Z"); // lundi 21/12 à 0 h, heure de Paris
  const l = (id, source, group, plus = {}) => ({ id, source, group, status: "a_appeler", createdAt: "2026-12-22T10:00:00Z", notes: [], ...plus });
  const signe = { id: "n", kind: "statut", by: "equipe@x.fr", at: "2026-12-23T10:00:00Z", text: "Étiquette : À appeler → Signé" };
  const leads = [
    l("site", "landing-pac-meta", "nouveaux"),
    l("fb", "formulaire-facebook", "nouveaux", { notes: [signe] }),
    l("main", "saisie-manuelle", "nouveaux"),
    l("led", "ancien-client-led", "led_anciens"),
    l("rdv", "rdv-mebarek", "rdv_mebarek"),
    l("test", "test", "test", { notes: [signe] }),
    l("corbeille", "landing-pac-meta", "nouveaux", { deletedAt: "2026-12-23" }),
    l("avant", "landing-pac-meta", "nouveaux", { createdAt: "2026-12-20T10:00:00Z" }),
  ];
  const c = calculer({ leads, jours: [], depenses: [], noms: {}, de, a });
  assert.equal(c.recus, 3);
  assert.equal(c.recusMeta, 2);
  assert.equal(c.signes, 1);
});
