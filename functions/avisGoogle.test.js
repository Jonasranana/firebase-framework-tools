const test = require("node:test");
const assert = require("node:assert");
const { lireAvis, pourSite } = require("./avisGoogle");

const mail = (nom, note, texte) => `<https://business.google.com/x>\n\nBravo, vous avez reçu un nouvel avis avec ${note} étoile(s)\n\nLire l'avis\n<https://business.google.com/y>\n\n${nom}\n\n${texte}\n\nRépondre aux avis\n<https://business.google.com/z>\n`;

test("lit un avis Google avec texte", () => {
  const a = lireAvis("Marie Dupont a laissé un avis sur IP5 ÉNERGIE", mail("Marie Dupont", 5, "Très bonne installation,\néquipe sérieuse."));
  assert.deepStrictEqual(a, { nom: "Marie D.", note: 5, texte: "Très bonne installation, équipe sérieuse.", equipe: false });
});

test("note seule, équipe, mail inconnu", () => {
  const a = lireAvis("Jonas a laissé un avis sur IP5 ÉNERGIE", mail("Jonas Sitbon", 5, "Cet utilisateur n'a laissé qu'une note"));
  assert.strictEqual(a.texte, "");
  assert.strictEqual(a.equipe, true);
  assert.strictEqual(lireAvis("Rapport de performances", "rien"), null);
});

test("le site ne montre que les avis clients de 4 ou 5 étoiles avec texte", () => {
  const r = pourSite([
    { nom: "A B.", note: 5, texte: "Top", le: 1, equipe: false },
    { nom: "C D.", note: 3, texte: "Bof", le: 2, equipe: false },
    { nom: "E F.", note: 4, texte: "", le: 3, equipe: false },
    { nom: "Jonas S.", note: 5, texte: "Super", le: 4, equipe: true },
    { nom: "G H.", note: 4, texte: "Bien", le: 5, equipe: false },
  ]);
  assert.deepStrictEqual(r.map((x) => x.nom), ["G H.", "A B."]);
});
