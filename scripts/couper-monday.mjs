// Ponctuel (15/12, « go » de Jonas) : coupe l'automatisme « Copie des leads du site dans Monday » (Jonas n'a plus accès à Monday).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const ref = db.doc("crm_automatismes/etat");
console.log("AVANT " + JSON.stringify((await ref.get()).data()?.actif?.syncLeadToMonday ?? "défaut"));
await ref.set({ actif: { syncLeadToMonday: false }, modifie: { syncLeadToMonday: { par: "Claude (go de Jonas du 15/12)", le: new Date().toISOString() } } }, { merge: true });
console.log("APRES " + JSON.stringify((await ref.get()).data()?.actif?.syncLeadToMonday));
