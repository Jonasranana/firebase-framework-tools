// Ponctuel, lecture seule : combien de fiches par étiquette et par groupe. Nombres seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const leads = (await db.collection("crm_leads").get()).docs.map((d) => d.data()).filter((l) => !l.deletedAt && (l.board || "leads") === "leads");
const cols = (await db.doc("crm_boards/leads_columns").get()).data() ?? {};
const trouve = [];
const voir = (x) => { if (Array.isArray(x)) x.forEach(voir); else if (x && typeof x === "object") { if (typeof x.label === "string" && typeof x.key === "string") trouve.push([x.key, x.label]); Object.values(x).forEach(voir); } };
voir(cols);
const noms = Object.fromEntries(trouve);
const t = {};
for (const l of leads) { const k = l.status || "-"; (t[k] ??= {})[l.group || "-"] = (t[k][l.group || "-"] ?? 0) + 1; }
for (const [k, g] of Object.entries(t)) if (/doc|propal|propos|attente|sign|qualif|rdv|instal|manque/i.test(k + " " + (noms[k] ?? ""))) console.log("ETIQ", k, "|", noms[k] ?? "?", "|", JSON.stringify(g));
console.log("GROUPES", ((await db.doc("crm_boards/leads").get()).data()?.groups ?? []).map((g) => g.id + "=" + g.title).join(" ; "));
console.log("REGLES", (await db.collection("crm_automations").get()).docs.map((d) => `${d.get("enabled")} ${d.get("trigger")?.value} > ${(d.get("actions") ?? []).map((a) => a.groupId ?? a.type)}`).join(" ; "));
process.exit(0);
