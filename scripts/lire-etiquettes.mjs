// Lecture seule, ponctuel (27/12) : noms des étiquettes et des groupes de Pac Pac, et nombres. Aucun client.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const [cols, board, robotCols, leads] = await Promise.all([
  db.doc("crm_boards/leads_columns").get(),
  db.doc("crm_boards/leads").get(),
  db.doc("crm_boards/appels_robot_columns").get(),
  db.collection("crm_leads").select("status", "group", "board", "deletedAt", "rappelLe", "createdAt", "statusChangedAt", "fields.attribue", "fields.rappelHeure").get(),
]);
const actifs = leads.docs.map((d) => d.data()).filter((d) => !d.deletedAt);
const pac = actifs.filter((d) => (d.board || "leads") === "leads");
const compte = (l, f) => l.reduce((m, x) => ((m[f(x)] = (m[f(x)] ?? 0) + 1), m), {});
const parStatut = compte(pac, (d) => d.status || "vide");
console.log("ETIQ total", pac.length);
for (const o of (cols.data()?.config ?? cols.data())?.options?.status ?? []) console.log("ETIQ", o.off ? "-" : "+", o.key, "|", o.label, "|", o.hex, "|", parStatut[o.key] ?? 0);
const connus = new Set(((cols.data()?.config ?? cols.data())?.options?.status ?? []).map((o) => o.key));
for (const [k, n] of Object.entries(parStatut)) if (!connus.has(k)) console.log("ETIQ ?", k, n);
console.log("ETIQ cles", Object.keys(cols.data() ?? {}).join(","));
const g = compte(pac, (d) => d.group || "");
for (const x of board.data()?.groups ?? []) {
  const l = pac.filter((d) => d.group === x.id);
  console.log("GROUPE", x.id, "|", x.title, "|", x.color, "|", g[x.id] ?? 0, "| attribue", JSON.stringify(compte(l, (d) => d.fields?.attribue || "personne")), "| etiquettes", JSON.stringify(Object.fromEntries(Object.entries(compte(l, (d) => d.status || "vide")).sort((a, b) => b[1] - a[1]).slice(0, 6))));
}
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date());
const r = pac.filter((d) => d.rappelLe);
const j = (d) => Math.round((Date.parse(String(d.rappelLe).slice(0, 10)) - Date.parse(today)) / 86400000);
console.log("RAPPELS", r.length, JSON.stringify(compte(r, (d) => (j(d) < -14 ? "retard>14j" : j(d) < 0 ? "retard" : j(d) === 0 ? "aujourd'hui" : j(d) < 8 ? "7 jours" : "plus tard"))), "sans heure", r.filter((d) => !d.fields?.rappelHeure).length, "attribue", JSON.stringify(compte(r, (d) => d.fields?.attribue || "personne")));
for (const o of (robotCols.data()?.config ?? robotCols.data())?.options?.status ?? []) console.log("ROBOT", o.off ? "-" : "+", o.key, "|", o.label, "|", o.hex);
