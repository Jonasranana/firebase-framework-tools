const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { profilDe } = require("./espaceClient");

test("plafonds : le site et le serveur ont exactement les mêmes chiffres", () => {
  const lire = (p) => JSON.parse(fs.readFileSync(path.join(__dirname, p), "utf8"));
  assert.deepEqual(lire("plafonds.json"), lire("../client/src/lib/plafonds.json"));
});

test("plafonds : 2026 jusqu'au 31 décembre, 2027 dès le 1er janvier à minuit, heure de Paris", () => {
  const p = (quand, rfr = 17800) => profilDe({ rfr, foyer: 1, departement: "33" }, new Date(quand)).cle;
  assert.equal(p("2026-12-31T22:59:00Z"), "jaune"); // 23 h 59 à Paris
  assert.equal(p("2026-12-31T23:01:00Z"), "bleu"); // 0 h 01 à Paris
  assert.equal(p("2027-06-01T10:00:00Z", 17898), "bleu");
  assert.equal(p("2027-06-01T10:00:00Z", 17899), "jaune");
  assert.equal(p("2027-06-01T10:00:00Z", 32147), "rose");
  assert.equal(p("2028-06-01T10:00:00Z", 17898), "bleu"); // pas encore de table 2028 : la dernière connue
});
