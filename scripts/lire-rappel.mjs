// Lecture seule, ponctuel (14/12) : où est le rappel de 18 h 30 que Jonas ne voit plus ? Aucun nom affiché.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const snap = await getFirestore().collection("crm_leads").get();
let n = 0;
for (const d of snap.docs) {
  const x = d.data();
  const nom = String(x.name ?? "") + " " + String(x.fields?.name ?? "");
  const heure = String(x.fields?.rappelHeure ?? "");
  const cible = /macron/i.test(nom);
  const h1830 = /18\s*[h:]\s*30/i.test(heure) && String(x.rappelLe ?? "").startsWith("2026-12-1");
  if (!cible && !h1830) continue;
  n++;
  console.log("FICHE", JSON.stringify({ id4: d.id.slice(0, 4), nomCorrespond: cible, board: x.board, group: x.group ?? x.groupId, supprime: !!(x.deleted || x.deletedAt || x.trashedAt), status: x.status, rappelLe: x.rappelLe ?? null, rappelHeure: heure || null, attribue: x.fields?.attribue ?? null, majPar: String(x.updatedBy ?? "").split("@")[0].slice(0, 4), majLe: x.updatedAt?.toDate?.().toISOString?.() ?? x.updatedAt ?? null, champsRappel: Object.keys(x.fields ?? {}).filter((k) => /rappel/i.test(k)) }));
}
console.log("TOTAL", snap.size, "TROUVEES", n);
