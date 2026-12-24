const test = require("node:test");
const assert = require("node:assert");
const { resumeFacebook, resumeSite, departement } = require("./metaLeadResume");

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

test("site : bon profil, locataire, électrique, rose, rappel sans réponses", () => {
  const bon = resumeSite({ housingType: "Maison", ownerStatus: "Propriétaire", currentHeating: "Fioul", department: "45", incomeBracket: "Bleu (très modestes)", projectTiming: "Dès que possible" });
  assert.equal(bon.avis.niveau, "bon");
  assert.deepEqual(bon.rows, [["Département", "45 · Loiret"]]);
  assert.equal(resumeSite({ housingType: "Maison", ownerStatus: "Locataire", currentHeating: "Gaz" }).avis.niveau, "non");
  assert.equal(resumeSite({ housingType: "Appartement", ownerStatus: "Propriétaire", currentHeating: "Gaz" }).avis.niveau, "non");
  const el = resumeSite({ housingType: "Maison", ownerStatus: "Propriétaire", currentHeating: "Electrique", postalCode: "34000", incomeBracket: "Rose (aisés)" });
  assert.equal(el.avis.niveau, "verifier");
  assert.match(el.avis.detail, /radiateurs/);
  assert.match(el.avis.detail, /H3/);
  assert.match(el.avis.detail, /rose/);
  assert.equal(resumeSite({ requestType: "Rappel" }).avis.detail, "réponses incomplètes : à demander au téléphone");
  assert.equal(resumeSite({ ownerStatus: "Bientôt propriétaire", housingType: "Maison", currentHeating: "Gaz" }).avis.niveau, "verifier");
});

test("demande du site : département choisi sans code postal (« 59 - Nord »)", () => {
  const base = { housingType: "Maison", ownerStatus: "Propriétaire", currentHeating: "Gaz", postalCode: "" };
  assert.deepEqual(resumeSite({ ...base, department: "59 - Nord" }).rows, [["Département", "59 · Nord"]]);
  assert.equal(resumeSite({ ...base, department: "59 - Nord" }).avis.niveau, "bon");
  assert.match(resumeSite({ ...base, department: "13 - Bouches-du-Rhône" }).avis.detail, /zone H3/);
  assert.match(resumeSite({ ...base, department: "2A - Corse-du-Sud" }).rows[0][1], /Corse-du-Sud.*zone H3/);
});
