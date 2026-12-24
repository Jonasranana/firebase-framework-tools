const test = require("node:test");
const assert = require("node:assert");
const M = require("./mailEquipe");
const { htmlBulle } = require("./bulleMail");
const avis = { niveau: "bon", titre: "Bon profil", detail: "propriétaire d'une maison" };
const creneau = { libelle: "Demain à 14 h 30", texte: "demain à 14 h 30", ymd: "2026-12-22", heure: "14:30" };
const fond = (h) => h.match(/<td bgcolor="(#\w+)"/)[1];

test("une couleur par type : commentaire bleu clair, lead bleu nuit, avec ou sans rendez-vous", () => {
  assert.equal(fond(htmlBulle({ auteur: "Carole", client: "X", texte: "ok", at: "2026-12-22T13:30:00Z", lien: "https://s.fr" })), "#3576b5");
  assert.equal(fond(M.htmlLead({ name: "X", avis })), "#122f4d");
  assert.equal(fond(M.htmlLead({ name: "X", avis, creneau })), "#122f4d");
  assert.match(M.htmlLead({ name: "X", avis, creneau }), /border:1px solid #d92d20/);
  assert.doesNotMatch(M.htmlLead({ name: "X", avis }), /#d92d20/);
});

test("lead : infos, origine, référence, valeurs échappées, champs vides absents", () => {
  const h = M.htmlLead({ name: "<b>Marie</b>", phone: "+33 6 00 00 00 00", surface: 120, email: "", currentHeating: "Fioul", note: 85, extraRows: [["Département", "91 · Essonne"]], avis, via: "facebook", ref: "IP5ALERTEx", ficheUrl: "https://s.fr/admin?lead=a" });
  assert.match(h, />formulaire Facebook</);
  assert.match(h, /&lt;b&gt;Marie/);
  assert.match(h, /href="tel:\+33600000000"/);
  assert.match(h, /06 00 00 00 00/);
  assert.match(h, /bgcolor="#1fa653"[^>]*><a href="tel:[^>]*><img [^>]*alt="Appeler"/);
  assert.match(h, />Bon profil<[\s\S]*email\/note\/85\.png"[^>]*alt="85 %"/);
  assert.match(h, /<a href="https:\/\/s\.fr\/admin\?lead=a"/);
  assert.doesNotMatch(M.htmlLead({ name: "X", avis }), /email\/note/); // pas de note : pas de cercle
  assert.match(h, /120 m²/);
  assert.match(h, /91 · Essonne/);
  assert.match(h, /Réf\. IP5ALERTEx/);
  assert.doesNotMatch(h, /<b>Marie|E-mail|undefined/);
  assert.match(M.htmlLead({ requestType: "Demande de rappel" }), /demande de rappel/);
});

test("revenus : étiquette à la couleur du profil, texte simple sinon", () => {
  for (const [v, c] of [["Très modeste (bleu)", "#2563eb"], ["Modeste (jaune)", "#fbbf24"], ["Intermédiaire (violet)", "#7c3aed"], ["Supérieur (rose)", "#ec4899"]])
    assert.ok(M.htmlLead({ incomeBracket: v }).includes(`background-color:${c}`), v);
  assert.match(M.htmlLead({ incomeBracket: "Je ne sais pas" }), /">Je ne sais pas<\/td>/);
});

test("simulateur : question passée → « Pas répondu » en rouge, jamais ailleurs", () => {
  const n = (d) => (M.htmlLead({ name: "X", avis, ...d }).match(/background-color:#d92d20[^>]*>Pas répondu</g) ?? []).length;
  const tout = { simulationResult: "Bleu H1", incomeBracket: "Très modeste (bleu)", surface: 100, householdSize: "2", projectTiming: "Dès que possible" };
  assert.equal(n(tout), 0);
  assert.equal(n({ ...tout, surface: undefined, projectTiming: "" }), 2);
  assert.equal(n({ simulationResult: "Zone H1" }), 4);
  assert.equal(n({ requestType: "Demande de rappel" }), 0);
  assert.equal(n({ via: "facebook", simulationResult: "x" }), 0);
});

test("rendez-vous : heure, pas avant, un seul bouton agenda", () => {
  const h = M.htmlLead({ name: "Marie", phone: "0600000000", avis, creneau, ficheUrl: "https://s.fr", icsUrl: "https://x/agendaRdv?lead=abc" });
  assert.match(h, />Demain</);
  assert.match(h, /Appeler à 14&nbsp;h&nbsp;30, pas avant/);
  assert.match(h, /bgcolor="#2f7ae5"[^>]*><a href="https:\/\/x\/agendaRdv\?lead=abc"[^>]*><img [^>]*alt="Agenda"/);
  assert.match(M.htmlCreneauApres({ creneau: { ...creneau, texte: "demain entre 9 h et 12 h" }, nom: "Marie", ficheUrl: "https://s.fr" }), /Appeler entre 9&nbsp;h et 12&nbsp;h, pas avant/);
  assert.doesNotMatch(M.htmlLead({ name: "M", avis, creneau: { libelle: "Dès que possible", texte: "dès que possible", ymd: "", heure: "" } }), /pas avant|Agenda/);
  assert.match(M.htmlDoublon({ nom: "Marie", avis, ficheUrl: "https://s.fr" }), /Pas de nouvelle fiche/);
});

test("rendez-vous tout en haut, avant le client", () => {
  const h = M.htmlLead({ name: "Marie", phone: "06", avis, creneau, icsUrl: "https://x" });
  assert.ok(h.indexOf("pas avant") < h.indexOf(">Marie<"));
});

test("à rappeler dans 20 min : heure en haut, rouge seulement si le client a choisi l'heure", () => {
  const base = { nom: "<i>Marie</i>", tel: "0600000000", ficheUrl: "https://s.fr", heure: "09:00", minutes: 18, origine: "site", qui: "Carole", dernier: "<script>" };
  const r = M.htmlRappel({ ...base, rdv: true });
  assert.match(r, /Dans 18 min[\s\S]*Appeler à 9&nbsp;h, pas avant[\s\S]*&lt;i&gt;Marie[\s\S]*Carole/);
  assert.doesNotMatch(r, /<script>|<i>Marie/);
  assert.doesNotMatch(M.htmlRappel({ ...base, heure: "14:30" }), /pas avant|border:1px solid #d92d20/);
  assert.match(M.htmlRappel({ ...base, heure: "14:30", qui: "" }), /14&nbsp;h&nbsp;30[\s\S]*personne n'est désigné/);
});

test("NRP du matin : un bloc par client", () => {
  const h = M.htmlNrp([{ nom: "A", tel: "0600000000", ficheUrl: "https://s.fr/1", qui: "Carole" }, { nom: "B", tel: "", ficheUrl: "https://s.fr/2" }]);
  assert.match(h, /2 NRP à rappeler/);
  assert.equal(h.match(/bouton-appeler/g).length, 1);
});

test("Journal des aides : important d'abord, texte échappé, lien http seulement, jour sans nouvelle", () => {
  const { htmlJournal } = require("./mailEquipe");
  const h = htmlJournal({ title: "Titre <b>", summary: "Résumé", items: [
    { title: "Autre", category: "CEE", summary: "s", url: "javascript:alert(1)" },
    { title: "Grosse", importance: "haute", category: "MPR", impact: "à faire", url: "https://exemple.fr/a?b=1&c=2", sourceName: "Source" }] }, "mercredi 23 décembre");
  assert.ok(h.indexOf("Grosse") < h.indexOf("Autre"));
  assert.ok(h.includes("Titre &lt;b&gt;") && !h.includes("javascript:"));
  assert.ok(h.includes("Pour IP5 :") && h.includes("b=1&amp;c=2") && h.includes("Important"));
  const vide = htmlJournal({ nothingNew: true }, "mercredi 23 décembre");
  assert.ok(vide.includes("Rien de nouveau aujourd&#39;hui") && !vide.includes("Pour IP5"));
});

test("Brief, semaine et alarme : bonne couleur, texte échappé, parties vides cachées", () => {
  const b = M.htmlBrief({ jour: "mercredi 23 décembre", ref: "IP5PRIO1", personnes: [{ qui: "Carole", ensuite: "Ensuite : 2 autres.", clients: [{ nom: "A <b>", tel: "0600000000", ficheUrl: "https://s.fr", constat: "il attend", action: "l'appeler" }, { nom: "B", tel: "", ficheUrl: "https://s.fr", constat: "x", action: "y" }] }] });
  assert.ok(b.includes("A &lt;b&gt;") && b.includes("tel:0600000000") && b.includes("IP5PRIO1") && b.includes("Il attend"));
  assert.equal(b.match(/bouton-appeler/g).length, 1); // pas de bouton sans numéro
  assert.ok(M.htmlBrief({ jour: "x", personnes: [] }).includes("Rien d'urgent"));
  const v = { periode: "p", tuiles: [["Leads", 3, ""], ["NRP", 1, ""]], pasAppeles: 0, creneaux: 0, raisons: [], personnes: [] };
  assert.ok(!/Pourquoi|Qui a fait|pas encore appelé/.test(M.htmlSemaine(v)));
  assert.ok(M.htmlSemaine({ ...v, pasAppeles: 2, raisons: [["Trop <cher>", 2]] }).includes("Trop &lt;cher&gt;"));
  assert.equal(fond(M.htmlAlarme({ raison: "zero_lead", heures: 26, dernier: "lundi" })), "#d92d20");
  assert.ok(M.htmlAlarme({ raison: "zero_lead", heures: null }).includes("plus de 3 jours"));
  assert.ok(M.htmlAlarme({ raison: "paiement", sujet: "Refus <x>" }).includes("Refus &lt;x&gt;"));
  assert.equal(fond(M.htmlReprise({ dernier: "lundi" })), "#122f4d");
});
