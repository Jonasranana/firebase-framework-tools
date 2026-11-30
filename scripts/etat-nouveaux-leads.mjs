// Lecture seule : groupes de Pac Pac et étiquettes (statuts) des fiches du groupe « Nouveaux leads ». Nombres seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const groups = (await db.doc("crm_boards/leads").get()).get("groups") ?? [];
const opts = (await db.doc("crm_boards/leads_columns").get()).get("config")?.options?.status ?? [];
const lib = (k) => opts.find((o) => o.key === k)?.label ?? k;
const snap = await db.collection("crm_leads").get();
const parGroupe = {};
const nouveaux = {};
for (const d of snap.docs) {
  const x = d.data();
  if (x.deletedAt || (x.board ?? "leads") !== "leads") continue;
  parGroupe[x.group || "(aucun)"] = (parGroupe[x.group || "(aucun)"] ?? 0) + 1;
  if ((x.group || "") === "nouveaux") {
    const k = `${lib(x.status || "")} [${x.status || ""}] · attribué ${x.fields?.attribue || "-"}`;
    nouveaux[k] = (nouveaux[k] ?? 0) + 1;
  }
}
console.log("GROUPES :");
for (const g of groups) console.log(`  ${g.archived ? "(archivé) " : ""}${g.title} [${g.id}] : ${parGroupe[g.id] ?? 0} fiches`);
console.log("ÉTIQUETTES DANS « Nouveaux leads » :");
for (const [k, n] of Object.entries(nouveaux).sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)}  ${k}`);
