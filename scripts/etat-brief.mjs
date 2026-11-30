// Lecture seule : état de l'envoi du brief du jour (crm_priorites_jour/<date>), sans donnée client.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(Date.now());
for (let i = 0; i < 18; i++) {
  const s = (await getFirestore().doc(`crm_priorites_jour/${date}`).get()).data();
  if (s && s.etat !== "envoi") { console.log("ÉTAT", date, JSON.stringify({ etat: s.etat, clients: s.clients, envoyeLe: s.envoyeLe, tentatives: s.tentatives, messageId: s.messageId ? "oui" : "non", erreur: s.erreur })); process.exit(0); }
  await new Promise((r) => setTimeout(r, 10000));
}
console.log("ÉTAT", date, "pas encore de résultat après 3 min");
