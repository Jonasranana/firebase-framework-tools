// Ponctuel (14/12, « go pour les corrections sans risque » de Jonas) : noms d'étiquettes corrigés et étiquettes jamais
// utilisées cachées de la liste de choix (« off »). Les fiches gardent leur clé : rien n'est changé dans crm_leads.
// Sauvegarde de l'ancienne liste dans crm_rangement/2026-12-14-etiquettes. ECRIRE=1 pour écrire.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const ref = db.doc("crm_boards/leads_columns");
const avant = ((await ref.get()).data()?.config?.options?.status) || [];
if (!avant.length) throw new Error("liste vide");
const RENOMMER = { "4/Propal envoyer": "4/ Propal envoyée", "ME RAPELLE": "Me rappelle", "2/Client qualifé Nrp": "2/ Client qualifié NRP", "Signé en octobre": "Signé en octobre" };
const CACHER = new Set(["3 bis/ Client a rap Alex", "VT faite par bets", "Manque les Revenu", "Attente revenus", "VT PRAIMY", "Rdv pris depuis longtemps", "3/client a rappeler"]);
let ren = 0, cach = 0;
const apres = avant.map((o) => {
  const l = String(o.label ?? ""); const t = l.trim(); const x = { ...o };
  if (RENOMMER[t] && RENOMMER[t] !== l) { x.label = RENOMMER[t]; ren++; }
  if (CACHER.has(t) && !o.off) { x.off = true; cach++; }
  return x;
});
const dejaCachees = avant.filter((o) => o.off && CACHER.has(String(o.label ?? "").trim())).length;
console.log(`ETIQUETTES ${avant.length} · RENOMMEES ${ren} · CACHEES ${cach} · DEJA CACHEES ${dejaCachees}`);
if (ren !== 4 || cach + dejaCachees !== 7) throw new Error("nombres inattendus, rien écrit");
if (process.env.ECRIRE !== "1") { console.log("ESSAI A BLANC"); process.exit(0); }
await db.doc("crm_rangement/2026-12-14-etiquettes").set({ status: avant, le: new Date().toISOString() });
await ref.update({ "config.options.status": apres, updatedBy: "automation", updatedAt: FieldValue.serverTimestamp() });
const relu = ((await ref.get()).data()?.config?.options?.status) || [];
console.log(`RELU renommees ${relu.filter((o) => Object.values(RENOMMER).includes(o.label)).length} · cachees ${relu.filter((o) => o.off && CACHER.has(String(o.label).trim())).length} · total ${relu.length}`);
