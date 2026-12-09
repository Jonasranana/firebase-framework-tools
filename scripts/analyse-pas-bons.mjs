// Lecture seule, ponctuel (demande de Jonas du 9/12) : nombre de fiches par groupe et par étiquette dans Pac Pac. Nombres seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const groups = (await db.doc("crm_boards/leads").get()).get("groups") ?? [];
const gt = Object.fromEntries(groups.map((g) => [g.id, g.title]));
const opts = (await db.doc("crm_boards/leads_columns").get()).get("config.options.status") ?? [];
const lab = Object.fromEntries(opts.map((o) => [o.key, o.label]));
console.log("GROUPES :", groups.map((g) => `${g.id}=${g.title}`).join(" | "));
console.log("ETIQUETTES :", opts.map((o) => `${o.key}=${o.label}`).join(" | "));
const snap = await db.collection("crm_leads").get();
const tab = {};
const now = Date.now();
for (const d of snap.docs) {
  const l = d.data();
  if ((l.board ?? "leads") !== "leads" || l.deletedAt) continue;
  const k = `${gt[l.group] ?? l.group ?? "(aucun)"} || ${lab[l.status] ?? l.status ?? "(vide)"}`;
  tab[k] = (tab[k] || 0) + 1;
}
for (const [k, n] of Object.entries(tab).sort((a, b) => a[0].localeCompare(b[0]))) console.log("  ", n, k);
