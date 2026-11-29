// Lecture seule : ordre des colonnes de Pac Pac et taux de remplissage de chacune (aucune donnée de client affichée).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const cfg = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
console.log("ORDRE:", JSON.stringify(cfg.order ?? []));
console.log("SUPPRIMEES:", JSON.stringify(cfg.deleted ?? []));
console.log("CORBEILLE:", JSON.stringify((cfg.colTrash ?? []).map((e) => `${e.key}|${e.kind}|${e.title}`)));
console.log("AJOUTEES:", JSON.stringify((cfg.custom ?? []).map((c) => `${c.key}|${c.type}|${c.title}`)));
console.log("RENOMMEES:", JSON.stringify(cfg.titles ?? cfg.renamed ?? {}));
console.log("AUTRES CLES CONFIG:", Object.keys(cfg).join(","));
const CORE = { name: "name", status: "status", rappel: "rappelLe", rappelRdv: "rappelLe", phone: "phone", email: "email", cp: "postalCode", projet: "projet", source: "source", type: "type" };
const snap = await db.collection("crm_leads").get();
const leads = snap.docs.map((d) => d.data()).filter((l) => !l.deletedAt && (!l.board || l.board === "leads"));
const RANK3 = /^(rdv_pris|attente_docs|docs_recu|en_cours_bets|vt_faite_bets|installer_bets|instal_prevu|vt_praimy|o_)/;
const recent = leads.filter((l) => String(l.createdAt?.toDate?.().toISOString?.() ?? l.createdAt ?? "") >= "2026-09-01");
const avance = leads.filter((l) => RANK3.test(String(l.status ?? "")) || l.fields?.pipeline);
console.log(`FICHES: ${leads.length} · depuis sept: ${recent.length} · avancées: ${avance.length}`);
const keys = new Set([...(cfg.order ?? []), ...leads.flatMap((l) => Object.keys(l.fields ?? {}))]);
const plein = (l, k) => {
  const v = CORE[k] ? l[CORE[k]] : k === "docs" ? (l.docCats?.length || l.docs?.length) : k === "appels" ? (l.calls?.length || l.appels?.length) : (l.fields?.[k] ?? l.fileCols?.[k]);
  return Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && String(v).trim() !== "";
};
const lignes = [...keys].map((k) => [k, leads.filter((l) => plein(l, k)).length, recent.filter((l) => plein(l, k)).length, avance.filter((l) => plein(l, k)).length]);
lignes.sort((a, b) => b[1] - a[1]);
for (const [k, a, r, v] of lignes) console.log(`${(cfg.order ?? []).includes(k) ? "  " : "* "}${k.padEnd(22)} tout=${a} recents=${r} avances=${v}`);
