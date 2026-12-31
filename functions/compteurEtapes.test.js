const test = require("node:test");
const assert = require("node:assert");
const { lireEtape } = require("./compteurEtapes");

test("les anciennes étapes sont comptées comme avant", () => {
  for (const e of ["page", "chauffage", "choix_rappel", "choix_simulation", "rappel_envoye", "appel", "arrivee", "q1", "q9", "q12", "coordonnees", "resultat", "lead", "radiateurs_oui", "radiateurs_non", "radiateurs_nsp"])
    assert.deepEqual(lireEtape(JSON.stringify({ src: "landing-pac-meta", etape: e })), { src: "landing-pac-meta", etapes: [e], titre: null });
  assert.deepEqual(lireEtape({ src: "landing-pac-meta", etape: "page", t: "A" }).titre, { t: "A", etape: "page" });
  assert.equal(lireEtape({ src: "x", etape: "chauffage", t: "A" }).titre, null);
});

test("nouvelles étapes : page regardée, téléphone commencé", () => {
  assert.deepEqual(lireEtape(Buffer.from('{"src":"landing-pac-meta","etape":"page_vue"}')).etapes, ["page_vue"]);
  assert.deepEqual(lireEtape({ src: "landing-pac-meta", etape: "tel_commence", fb: 1 }).etapes, ["tel_commence", "fb_tel_commence"]);
  assert.deepEqual(lireEtape({ src: "landing-pac-meta", etape: "q3", fb: 1 }).etapes, ["q3"]);
  assert.deepEqual(lireEtape({ src: "landing-pac-meta", etape: "page", fb: "1" }).etapes, ["page"]);
});

test("étape inconnue refusée, source nettoyée", () => {
  for (const e of ["", "fb_page", "q0", "q13", "page.x", "__proto__"]) assert.equal(lireEtape({ src: "a", etape: e }), null);
  assert.equal(lireEtape(""), null);
  assert.equal(lireEtape({ src: "a.b/c d", etape: "page" }).src, "abcd");
  assert.equal(lireEtape({ src: "ab_titre", etape: "page" }).src, "site");
  assert.equal(lireEtape({ etape: "page" }).src, "site");
});
