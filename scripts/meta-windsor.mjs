// Ponctuel : écrit dans crm_meta_jours les chiffres Meta lus avec Windsor.ai (scripts/meta-windsor.json),
// un document par jour et par campagne, comme l'import de l'export Excel (même identifiant : rien n'est compté deux fois).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const idMetaJour = (l) => `${l.jour}_${l.campagne.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80)}`;
const canal = (c) => (/formulaire/i.test(c) ? "formulaire" : /^pac/i.test(c.trim()) ? "site" : "autre");
const lignes = JSON.parse(readFileSync(new URL("./meta-windsor.json", import.meta.url), "utf8"));
let n = 0;
for (let i = 0; i < lignes.length; i += 400) {
  const b = db.batch();
  for (const l of lignes.slice(i, i + 400)) {
    const doc = { jour: l.jour, campagne: l.campagne, canal: canal(l.campagne), depense: Math.round(l.depense * 100) / 100, leads: l.leads, impressions: l.impressions, couverture: l.couverture, budget: l.budget, statut: l.statut, importePar: "windsor", importeLe: FieldValue.serverTimestamp() };
    b.set(db.doc(`crm_meta_jours/${idMetaJour(doc)}`), doc);
    n++;
  }
  await b.commit();
}
const relu = await db.collection("crm_meta_jours").where("importePar", "==", "windsor").get();
console.log("ECRIT", n, "RELU", relu.size, "TOTAL", (await db.collection("crm_meta_jours").get()).size);
process.exit(0);
