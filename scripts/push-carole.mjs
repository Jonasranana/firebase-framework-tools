// Lecture seule : appareils inscrits aux notifications, par personne (nombres seulement).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const NOM = { "carol.sitbon05@gmail.com": "Carole", "jonassitbon8@gmail.com": "Jonas", "alexis.sitbon@gmail.com": "Alexis", "mebarouk2012@gmail.com": "Mebarek", "contact@ip5energie.com": "IP5" };
const r = {};
for (const d of (await db.collection("crm_push_tokens").get()).docs) {
  const x = d.data(); const n = NOM[String(x.email).toLowerCase()] ?? "autre";
  const o = (r[n] ??= { appareils: 0, leadsOui: 0, derniere: "" });
  o.appareils++; if (x.prefs?.leads !== false) o.leadsOui++; if (String(x.updatedAt) > o.derniere) o.derniere = String(x.updatedAt).slice(0, 10);
  o.types = [...new Set([...(o.types ?? []), /iphone|ipad/i.test(x.device) ? "iPhone" : /android/i.test(x.device) ? "Android" : "ordi"])];
}
console.log("RESULTAT " + JSON.stringify(r));
