const test = require("node:test");
const assert = require("node:assert");
const B = require("./bienvenue");
const E = require("./espaceClient");

test("prénom propre et sujet du mail de bienvenue", () => {
  assert.equal(B.prenomDe("jean-pierre DUPONT"), "Jean-Pierre");
  assert.equal(B.prenomDe("MARIE"), "Marie");
  assert.equal(B.prenomDe("06 12 34 56 78"), "");
  assert.equal(B.prenomDe(""), "");
  assert.match(B.sujetBienvenue("Marie"), /^Marie, votre projet/);
  assert.match(B.sujetBienvenue(""), /^Votre projet/);
});

test("mail : Carole, appel de 5 minutes, lien espace seulement s'il est fourni, bloc MaPrimeRénov' avant 2027", () => {
  const avec = B.htmlBienvenue({ prenom: "Marie", lienEspace: "https://ip5energie.fr/mon-espace?d=abc", maintenant: Date.parse("2026-12-21T10:00:00Z") });
  assert.match(avec, /Carole, votre conseillère, va vous appeler/);
  assert.match(avec, /06&nbsp;95&nbsp;92&nbsp;04&nbsp;09/);
  assert.doesNotMatch(avec, /Choisir l'heure/);
  const rdv = B.htmlBienvenue({ prenom: "Marie", creneau: { libelle: "Demain à 14 h 30", texte: "demain à 14 h 30" }, maintenant: Date.parse("2026-12-21T10:00:00Z") });
  assert.match(rdv, /Votre rendez-vous avec Carole/);
  const rdv2 = B.htmlBienvenue({ creneau: { libelle: "Mardi 22/12, 14 h 30", texte: "mardi 22 décembre à 14 h 30", ymd: "2026-12-22", heure: "14:30" } });
  assert.match(rdv2, /Mardi 22 décembre/);
  assert.match(rdv2, /à 14 h 30/);
  assert.match(rdv2, />DÉC</);
  assert.match(rdv, /Demain à 14 h 30/);
  assert.match(avec, /appel de 5 minutes/);
  assert.match(avec, /Les prochaines étapes/);
  assert.doesNotMatch(avec, /pac-chappee|pac-daikin|pac-hiver/);
  assert.match(avec, /de A à Z/);
  assert.match(avec, /mon-espace\?d=abc/);
  assert.match(avec, /MaPrimeRénov' ne financera plus/);
  assert.doesNotMatch(avec, /pac-atlantic-isilia/);
  const sans = B.htmlBienvenue({ prenom: "<b>x</b>", maintenant: Date.parse("2027-01-02T10:00:00Z") });
  assert.doesNotMatch(sans, /mon-espace/);
  assert.doesNotMatch(sans, /MaPrimeRénov' ne financera plus/);
  assert.match(sans, /avis d'imposition/);
  assert.match(sans, /&lt;b&gt;x&lt;\/b&gt;/);
});

test("profil d'aides selon le revenu fiscal, le foyer et le département", () => {
  assert.equal(E.profilDe({ rfr: 17000, foyer: 1, departement: "33" }).cle, "bleu");
  assert.equal(E.profilDe({ rfr: 20000, foyer: 1, departement: "33" }).cle, "jaune");
  assert.equal(E.profilDe({ rfr: 20000, foyer: 1, departement: "75" }).cle, "bleu");
  assert.equal(E.profilDe({ rfr: 50000, foyer: 2, departement: "69" }).cle, "rose");
  assert.equal(E.profilDe({ rfr: 45000, foyer: 6, departement: "69" }).cle, "bleu"); // 40 835 + 5 151
  assert.equal(E.profilDe({ rfr: 1000, foyer: 0, departement: "69" }), null);
  assert.equal(E.departementDe("2A004"), "2A");
  assert.equal(E.departementDe("91120"), "91");
});

test("étapes du client : avis d'imposition puis appel de Carole", () => {
  const lead = { name: "Marie", status: "nouveau_lead", fields: {} };
  const a = E.etapesDe(lead, false);
  assert.deepEqual(a.map((x) => x.etat), ["fait", "en_cours", "a_venir", "a_venir", "a_venir"]);
  const b = E.etapesDe(lead, true);
  assert.equal(b[2].etat, "en_cours");
  const c = E.etapesDe({ name: "M", fields: { pipeline: "Installé" } }, true);
  assert.ok(c.every((x) => x.etat === "fait"));
  // Créneau choisi : affiché dans l'étape « appel ».
  const d = E.etapesDe({ name: "M", fields: { creneauAppel: "Lundi à 10 h" } }, true);
  assert.match(d[2].texte, /lundi à 10 h/);
  assert.equal(d[4].cle, "suivi");
});

test("mail : plus de bouton « choisir l'heure » (le créneau se choisit sur le site)", () => {
  const B = require("./bienvenue");
  assert.doesNotMatch(B.htmlBienvenue({ prenom: "Marie", lienCreneau: "https://ip5energie.fr/creneau/abc" }), /Choisir l'heure de l'appel/);
});
