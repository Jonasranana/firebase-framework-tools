// Ponctuel, lecture seule : nombre de fiches par groupe et étiquette. Aucun nom de client.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const J = 86400000, now = Date.now();
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const g = (await db.doc("crm_boards/leads").get()).data() ?? {};
const groupes = g.groups ?? g.config?.groups ?? [];
console.log("CLES", Object.keys(g).join(","), "| config", Object.keys(g.config ?? {}).join(","));
const opts = (await db.doc("crm_boards/leads_columns").get()).data()?.config?.options?.status ?? [];
console.log("ETIQUETTES", JSON.stringify(opts.map((o) => [o.key, o.label, o.off ? "cachee" : ""])));
const l = (await db.collection("crm_leads").get()).docs.map((d) => d.data()).filter((x) => !x.deletedAt && (x.board || "leads") === "leads");
const nom = Object.fromEntries(opts.map((o) => [o.key, o.label]));
for (const gr of [...groupes, ...[...new Set(l.map((x) => x.group ?? ""))].filter((k) => !groupes.some((q) => q.id === k)).map((id) => ({ id, title: "INCONNU" }))]) {
  const f = l.filter((x) => (x.group ?? "") === gr.id), n = {};
  for (const x of f) { const k = nom[x.status] ?? x.status ?? "?"; n[k] = (n[k] ?? 0) + 1; }
  console.log("GROUPE", gr.id, "|", gr.title, "|", f.length, "|", Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(" ; "));
}
const nrp = l.filter((x) => ["nrp", "nrp2", "o_5pmg9", "o_rappel_nrp"].includes(x.status));
for (const id of ["nouveaux", "nrp"]) {
  const f = nrp.filter((x) => x.group === id), a = { "0-7": 0, "7-14": 0, "14-30": 0, "30+": 0 }, c = { ...a };
  const t = (o, v) => { const d = (now - v) / J; o[d < 7 ? "0-7" : d < 14 ? "7-14" : d < 30 ? "14-30" : "30+"]++; };
  for (const x of f) { t(a, ms(x.createdAt)); t(c, ms(x.statusChangedAt) || ms(x.updatedAt)); }
  console.log("NRP", id, f.length, "arrivee", JSON.stringify(a), "etiquette", JSON.stringify(c), "sans date etiquette", f.filter((x) => !ms(x.statusChangedAt)).length);
}
for (const d of (await db.collection("crm_automations").get()).docs) console.log("REGLE", d.id, d.get("enabled"), JSON.stringify(d.get("trigger")), JSON.stringify((d.get("actions") ?? []).map((a) => [a.type, a.groupId ?? ""])));
process.exit(0);
