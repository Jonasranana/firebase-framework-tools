// Ponctuel : règles « Attente docs » et « Propal envoyée », premier rangement. Nombres seulement dans le journal.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const REGLES = [
  { status: "attente_docs", group: "docs_demandes", name: "Attente docs → groupe « Docs demandés »", sauf: ["docs_demandes", "docs_recus", "previsite", "installation"], laisser: ["pas_eligible", "test"] },
  { status: "proposition_envoyee", group: "previsite", name: "Propal envoyée → groupe « Propal Envoyé »", sauf: ["previsite", "installation"], laisser: ["pas_eligible", "test"] },
];
const groupes = (await db.doc("crm_boards/leads").get()).data()?.groups ?? [];
const titre = (id) => groupes.find((g) => g.id === id)?.title;
if (REGLES.some((r) => !titre(r.group))) { console.log("STOP groupes inattendus"); process.exit(1); }
const leads = (await db.collection("crm_leads").get()).docs.map((d) => ({ ...d.data(), id: d.id })).filter((l) => !l.deletedAt && (l.board || "leads") === "leads");
const plan = REGLES.map((r) => [r, leads.filter((l) => l.status === r.status && ![...r.sauf, ...r.laisser].includes(l.group ?? ""))]);
console.log("ESSAI", plan.map(([r, x]) => `${r.status} ${x.length}`).join(" ; "));
if (plan.some(([, x]) => x.length > 12)) { console.log("STOP plus que prevu"); process.exit(1); }
const regles = await db.collection("crm_automations").get();
for (const r of REGLES)
  if (!regles.docs.some((d) => d.get("trigger")?.value === r.status && (d.get("actions") ?? []).some((a) => a.type === "move_group")))
    await db.collection("crm_automations").add({ name: r.name, enabled: true, trigger: { type: "column_changes", col: "status", value: r.status, sauf: r.sauf }, actions: [{ type: "move_group", groupId: r.group }], createdAt: FieldValue.serverTimestamp(), createdBy: "automation", runs: 0 });
const sauve = db.collection("crm_rangement").doc("2026-12-29-dossiers");
const b = db.batch(), at = new Date().toISOString();
b.set(sauve, { le: FieldValue.serverTimestamp() }, { merge: true });
for (const [r, x] of plan) for (const l of x) {
  b.set(sauve.collection("fiches").doc(l.id), { group: l.group ?? "" });
  b.update(db.doc(`crm_leads/${l.id}`), { group: r.group, notes: FieldValue.arrayUnion({ id: Math.random().toString(36).slice(2, 12), text: `Groupe : ${titre(l.group) ?? "?"} → ${titre(r.group)}`, by: "automation", at, kind: "statut" }), updatedAt: FieldValue.serverTimestamp(), updatedBy: "automation" });
}
await b.commit();
const relu = await Promise.all(plan.flatMap(([r, x]) => x.map(async (l) => (await db.doc(`crm_leads/${l.id}`).get()).get("group") === r.group)));
console.log("RELU", relu.filter(Boolean).length, "/", relu.length, "| regles actives", (await db.collection("crm_automations").where("enabled", "==", true).get()).size);
process.exit(0);
