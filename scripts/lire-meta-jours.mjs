// Lecture seule, ponctuel (15/12) : ce qui est déjà dans crm_meta_jours (chiffres seulement).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const snap = await getFirestore().collection("crm_meta_jours").get();
const m = {};
for (const d of snap.docs) { const x = d.data(); const k = x.campagne; m[k] ??= { n: 0, min: "9", max: "", dep: 0, leads: 0, canal: x.canal }; const e = m[k]; e.n++; e.dep += x.depense || 0; e.leads += x.leads || 0; if (x.jour < e.min) e.min = x.jour; if (x.jour > e.max) e.max = x.jour; }
console.log("DOCS", snap.size);
for (const [k, e] of Object.entries(m)) console.log("CAMP", JSON.stringify(k), JSON.stringify({ ...e, dep: Math.round(e.dep * 100) / 100 }));
const dep = await getFirestore().collection("crm_meta_depenses").get();
console.log("MANUEL", dep.size, JSON.stringify(dep.docs.map((d) => { const x = d.data(); return [x.du, x.au, x.canal, x.montant]; })));
process.exit(0);
