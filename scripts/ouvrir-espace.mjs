// Ponctuel (21/12, « ouvre l'espace client », Jonas) : crm_settings/client_space = { enabled: true }.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
initializeApp();
const ref = getFirestore().doc("crm_settings/client_space");
const avant = (await ref.get()).data()?.enabled === true;
await ref.set({ enabled: true, ouvertLe: FieldValue.serverTimestamp(), ouvertPar: "Claude (go de Jonas du 21/12)" }, { merge: true });
console.log("ESPACE avant", avant, "apres", (await ref.get()).data()?.enabled === true);
