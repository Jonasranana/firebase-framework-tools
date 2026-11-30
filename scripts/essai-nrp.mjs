// Essai à blanc : combien de NRP seraient remis à rappeler demain à 9 h (rien n'est écrit, aucun nom affiché).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { choisir } = require("../functions/recyclerNrp.js");
initializeApp();
const snap = await getFirestore().collection("crm_leads").get();
const demain9h = Date.parse(new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(Date.now() + 86400000) + "T08:00:00Z");
const r = choisir(snap.docs.map((d) => ({ ...d.data(), id: d.id })), demain9h);
const par = (k) => r.choisies.reduce((o, c) => ((o[c[k]] = (o[c[k]] ?? 0) + 1), o), {});
console.log(`ESSAI demain 9 h : ${r.choisies.length} remises (sur ${r.disponibles} possibles) · écartées ${JSON.stringify(r.ecartes)}`);
console.log(`par essai ${JSON.stringify(par("essais"))} · par groupe d'origine ${JSON.stringify(par("groupe"))} · notes ⭐ ${JSON.stringify(r.choisies.map((c) => c.score))}`);
