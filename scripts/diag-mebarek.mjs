// Lecture seule, chiffres seulement (aucun nom ni numéro dans le journal).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const cfg = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
const opts = cfg.options?.status ?? [];
console.log("OPTIONS status:", opts.length, "contient o_rappel_nrp:", opts.some((o) => o.key === "o_rappel_nrp"));
console.log("CLES options:", opts.map((o) => o.key).join(","));
const snap = await db.collection("crm_leads").where("group", "==", "mebarek").get();
const keys = new Set(opts.map((o) => o.key));
const par = {}; let inconnus = 0, vides = 0; const parInconnu = {}; const derniersPar = {};
for (const d of snap.docs) {
  const l = d.data(); if (l.deletedAt) continue;
  const s = String(l.status ?? "");
  par[s] = (par[s] ?? 0) + 1;
  if (!s) vides++;
  else if (!keys.has(s)) { inconnus++; parInconnu[s] = (parInconnu[s] ?? 0) + 1; }
  const last = (l.notes ?? []).filter((n) => n?.kind === "statut").sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
  const k = `${s}|${String(last?.by ?? "").includes("@") ? "humain" : last?.by ?? "-"}|${String(last?.text ?? "").replace(/[^→:]+/g, (m) => m.length > 25 ? m.slice(0, 25) : m).slice(0, 60)}`;
  if (!s || !keys.has(s)) derniersPar[k] = (derniersPar[k] ?? 0) + 1;
}
console.log("MEBAREK total:", snap.size, "vides:", vides, "inconnus:", inconnus, JSON.stringify(parInconnu));
console.log("PAR STATUT:", JSON.stringify(par));
console.log("DERNIERE NOTE des vides/inconnus:", JSON.stringify(Object.entries(derniersPar).sort((a, b) => b[1] - a[1]).slice(0, 12)));
// Historique de la config si présent
console.log("CONFIG maj:", String(cfg.updatedAt ?? (await db.doc("crm_boards/leads_columns").get()).data()?.updatedAt?.toDate?.() ?? ""), "par:", (await db.doc("crm_boards/leads_columns").get()).data()?.updatedBy ?? "");
