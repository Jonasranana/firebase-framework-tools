// Interrupteur « ⚡ Automatismes » du CRM pour les tâches lancées par GitHub (sauvegardes, Drive, corbeille, Praimy).
// Usage : node scripts/automatisme-actif.mjs <id> → écrit actif=true|false dans $GITHUB_OUTPUT.
// Seuls les lancements programmés (schedule) obéissent à l'interrupteur : un lancement à la main passe toujours.
// En cas d'erreur de lecture : actif=true (on ne coupe jamais une sauvegarde par accident).
import { createRequire } from "node:module";
import { appendFileSync } from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const id = process.argv[2];
let actif = true;
if (process.env.GITHUB_EVENT_NAME === "schedule") {
  try {
    const { initializeApp } = require("firebase-admin/app");
    const { getFirestore } = require("firebase-admin/firestore");
    initializeApp();
    const { estActif } = require("../functions/automatismes.js");
    actif = await estActif(getFirestore(), id, true);
  } catch (e) {
    console.log(`Interrupteur illisible (${e.message}) : la tâche tourne quand même.`);
  }
}
console.log(actif ? `« ${id} » activé : la tâche tourne.` : `« ${id} » désactivé dans ⚡ Automatismes du CRM : rien à faire.`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `actif=${actif}\n`);
