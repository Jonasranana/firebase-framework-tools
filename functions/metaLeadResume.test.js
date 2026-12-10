const test = require("node:test");
const assert = require("node:assert");
const { resumeFacebook, departement } = require("./metaLeadResume");

const Q = {
  log: "quel_est_votre_logement_?", ch: "comment_chauffez-vous_votre_maison_aujourd'hui_?",
  sur: "quelle_est_la_surface_de_votre_maison_?", foy: "combien_de_personnes_vivent_dans_le_foyer_?",
  pro: "quand_souhaitez-vous_réaliser_votre_projet_?", rap: "quand_préférez-vous_être_rappelé_?",
};

test("lead propriétaire au fioul : bon profil, réponses en clair", () => {
  const r = resumeFacebook({ [Q.log]: "maison_dont_je_suis_propriétaire", [Q.ch]: "fioul", [Q.sur]: "80_à_120_m²", [Q.foy]: "2", [Q.pro]: "dès_que_possible", [Q.rap]: "matin", "Formulaire Meta": "x" }, "45000");
  assert.equal(r.avis.niveau, "bon");
  assert.match(r.avis.detail, /fioul/);
  assert.deepEqual(r.rows.map((x) => x[0]), ["Logement", "Chauffage actuel", "Surface", "Personnes au foyer", "Projet", "Rappel souhaité", "Département"]);
  assert.equal(r.rows[0][1], "Maison dont je suis propriétaire");
  assert.equal(r.rows[6][1], "45 · Loiret");
  assert.equal(r.rappel, "Matin");
});

test("locataire en électrique : pas éligible", () => {
  const r = resumeFacebook({ [Q.log]: "maison_en_location", [Q.ch]: "électrique" }, "24100");
  assert.equal(r.avis.niveau, "non");
  assert.match(r.avis.detail, /locataire/);
  assert.match(r.avis.detail, /radiateurs à eau/);
});

test("électrique, déjà une PAC, H3, se renseigne : à vérifier", () => {
  assert.equal(resumeFacebook({ [Q.log]: "maison_dont_je_suis_propriétaire", [Q.ch]: "électrique" }, "59000").avis.niveau, "verifier");
  assert.match(resumeFacebook({ [Q.log]: "maison_dont_je_suis_propriétaire", [Q.ch]: "j'ai_déjà_une_pompe_à_chaleur" }, "").avis.detail, /déjà une pompe/);
  const h3 = resumeFacebook({ [Q.log]: "maison_dont_je_suis_propriétaire", [Q.ch]: "gaz", [Q.pro]: "je_me_renseigne" }, "13001");
  assert.equal(h3.avis.niveau, "verifier");
  assert.match(h3.avis.detail, /H3/);
  assert.match(h3.avis.detail, /renseigne/);
});

test("sans réponses ou question inconnue : pas d'erreur", () => {
  assert.equal(resumeFacebook(undefined, undefined).avis.detail, "réponses incomplètes");
  const r = resumeFacebook({ "nouvelle_question_?": "oui" }, "2A000");
  assert.deepEqual(r.rows[0], ["Nouvelle question", "Oui"]);
  assert.equal(departement("20100").code, "2A");
  assert.equal(departement("abc"), null);
});
