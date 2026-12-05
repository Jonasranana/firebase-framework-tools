// « go Carole » de Jonas (5/12) : les 7 fiches fraîches de « 1/ Leads Mebarek » passent à Carole, groupe « Nouveaux leads ».
// Étiquette inchangée. Arrêt si le nombre n'est pas exactement 7. Aucun nom dans les journaux.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { estFrais } = require("../functions/prioritesJour.js");
initializeApp();
const db = getFirestore();
const now = Date.now();
const cfg = (await db.doc("crm_boards/leads_columns").get()).data() ?? {};
const lab = {}; for (const o of cfg.config?.options?.attribue ?? []) lab[o.key] = o.label;
const snap = await db.collection("crm_leads").get();
const ids = [];
for (const d of snap.docs) {
  const l = d.data();
  if (l.deletedAt || (l.board || "leads") !== "leads") continue;
  const att = String(lab[l.fields?.attribue] ?? l.fields?.attribue ?? "");
  if (!(l.group === "mebarek" || /meba/i.test(att))) continue;
  if (estFrais(l, now)) ids.push(d.id);
}
console.log("TROUVEES", ids.length);
if (ids.length !== 7) { console.log("ARRET : nombre inattendu, rien écrit"); process.exit(1); }
const at = new Date(now).toISOString();
const w = db.bulkWriter();
for (const id of ids)
  w.update(db.doc(`crm_leads/${id}`), {
    group: "nouveaux",
    "fields.attribue": "Carole",
    notes: FieldValue.arrayUnion(
      { id: Math.random().toString(36).slice(2, 12), text: "Attribué à : Mebarek → Carole (lead frais : Mebarek n'appelle pas les leads frais)", by: "automation", at, kind: "statut" },
      { id: Math.random().toString(36).slice(2, 12), text: "Groupe : 1/ Leads Mebarek → Nouveaux leads", by: "automation", at, kind: "statut" },
    ),
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: "automation",
  });
await w.close();
let ok = 0;
for (const id of ids) { const l = (await db.doc(`crm_leads/${id}`).get()).data(); if (l.group === "nouveaux" && l.fields?.attribue === "Carole") ok++; }
console.log("ECRITES", ok);
