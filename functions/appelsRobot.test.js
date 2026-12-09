const test = require("node:test");
const assert = require("node:assert");
const { classer, lireLignes, dateParis, ficheDe } = require("./appelsRobot.js");

const P = "Alors tout d'abord, êtes-vous bien propriétaire de votre maison ? → ";
const C = "\nAlors, dernière petite chose, concernant votre mode de chauffage actuel, vous êtes au gaz, au fioul ou à l'électricité ? → ";
const R = "\nJe lui demande de vous rappeler ? → Oui.\nAlors, vous préférez être rappelé plutôt le matin, le midi ou bien en soirée ? → Le soir.";
const v = (proprio, chauf) => classer(P + proprio + C + chauf + R).verdict;

test("appels robot : bons, pas bons, à vérifier", () => {
  assert.equal(v("Oui.", "Au gaz."), "bon");
  assert.equal(v("Oui, oui.", "Au fioul."), "bon");
  assert.equal(v("Je le suis.", "Gaz, électricité."), "bon");
  assert.equal(v("Oui.", "Le gaz ?"), "bon");
  assert.equal(v("Oui.", "Électricité."), "pas_bon");
  assert.equal(v("Oui.", "Au électricité, oui."), "pas_bon");
  assert.equal(v("Oui, je suis avec Cdc habitants.", "Et chauffage collectif gaz."), "pas_bon");
  assert.equal(v("Non, je suis locataire.", "Au gaz."), "pas_bon");
  assert.equal(v("Oui.", "Les 2."), "verifier");
  assert.equal(v("Oui.", "Avec Félicité."), "verifier");
  assert.equal(v("Oui.", "À l'électricité ou à vos glaçages ?"), "verifier");
  assert.equal(v("Oui.", "No electricity."), "verifier");
  assert.equal(classer("").verdict, "verifier");
});

test("appels robot : lecture du Google Sheets par en-têtes, lignes Lead seulement", () => {
  const lignes = lireLignes([
    ["Date", "Heure", "Résultat", "Numéro", "Département / code postal", "Créneau de rappel", "Réponses aux questions", "Conversation", "Durée", "Réf. lead", "Enregistrement"],
    ["2026-12-08", "10:58", "Lead", "06 00 00 00 00", "", "midi", P + "Oui." + C + "Gaz.", "…", "1:55", "abc-1", "https://app.calliaapp.com/rec/x"],
    ["2026-12-08", "11:00", "Pas intéressé", "", "", "", "", "", "0:20", "abc-2", ""],
  ]);
  assert.equal(lignes.length, 1);
  assert.equal(lignes[0].ref, "abc-1");
  const f = ficheDe(lignes[0], "2026-12-08T10:00:00.000Z");
  assert.equal(f.board, "appels_robot");
  assert.equal(f.group, "robot_bons");
  assert.equal(f.fields.r_verdict, "bon");
  assert.equal(f.fields.r_ecouter, "https://app.calliaapp.com/rec/x");
  assert.equal(f.updatedBy, "automation");
  assert.equal(f.createdAt, "2026-12-08T09:58:00.000Z");
});

test("appels robot : heure de Paris (hiver et été)", () => {
  assert.equal(dateParis("2026-12-08", "10:58"), "2026-12-08T09:58:00.000Z");
  assert.equal(dateParis("2026-07-08", "10:58"), "2026-07-08T08:58:00.000Z");
});
