// Lecture seule, ponctuel (15/12) : remplissage de chaque colonne de Pac Pac. Chiffres et titres de colonnes seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const cfg = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
console.log("CFG " + JSON.stringify({ order: cfg.order?.length, deleted: cfg.deleted, trash: (cfg.colTrash || []).map((e) => e.key + ":" + e.kind), custom: (cfg.custom || []).map((c) => c.key + "|" + c.title + "|" + c.type) }));
const snap = await db.collection("crm_leads").get();
const vivant = snap.docs.map((d) => d.data()).filter((x) => !x.deletedAt && (x.board || "leads") === "leads");
const plein = (v) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length) && !(typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length);
const n = {};
for (const x of vivant) for (const [k, v] of Object.entries(x.fields || {})) if (plein(v)) n[k] = (n[k] || 0) + 1;
console.log("TOTAL " + vivant.length);
console.log("REMPLIS " + JSON.stringify(Object.fromEntries(Object.entries(n).sort((a, b) => a[1] - b[1]))));
console.log("ORDRE " + JSON.stringify(cfg.order || []));
