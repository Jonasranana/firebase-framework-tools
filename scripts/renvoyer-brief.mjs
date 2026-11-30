// Renvoi du brief du jour (demande de Jonas) : marque le jour « a_renvoyer », puis la tâche programmée est
// déclenchée par le workflow ; ensuite on lit l'état (sans donnée client).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(Date.now());
const ref = db.doc(`crm_priorites_jour/${date}`);
if (process.argv[2] === "marquer") {
  const s = (await ref.get()).data();
  if (s?.etat === "envoye" && !s.version) await ref.update({ etat: "a_renvoyer", premierEnvoi: s.envoyeLe ?? "" });
  console.log("MARQUÉ", date, JSON.stringify({ avant: s?.etat, version: s?.version ?? 1 }));
} else {
  for (let i = 0; i < 18; i++) {
    const s = (await ref.get()).data();
    if (s && !["envoi", "a_renvoyer"].includes(s.etat)) { console.log("ÉTAT", date, JSON.stringify({ etat: s.etat, version: s.version, clients: s.clients, envoyeLe: s.envoyeLe, messageId: s.messageId ? "oui" : "non", erreur: s.erreur })); process.exit(0); }
    await new Promise((r) => setTimeout(r, 10000));
  }
  console.log("ÉTAT", date, "pas de résultat après 3 min");
}
