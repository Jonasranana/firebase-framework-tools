// Ponctuel (« Mets en ligne et range », Jonas, 29/12) : groupe « Intéressés », règle « Intéressé », premier rangement.
// Sauvegarde dans crm_rangement/2026-12-29-groupes. Nombres seulement dans le journal.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { choisir } = require("./nrpDescendre");
initializeApp();
const db = getFirestore();
const SAUF = ["interesses", "docs_demandes", "docs_recus", "previsite", "installation"];
const stop = (t) => { console.log("STOP", t); process.exit(1); };
const ref = db.doc("crm_boards/leads");
const avant = (await ref.get()).data()?.groups ?? [];
if (!avant.some((g) => g.id === "nouveaux") || !avant.some((g) => g.id === "nrp")) stop("groupes inattendus");
const leads = (await db.collection("crm_leads").get()).docs.map((d) => ({ ...d.data(), id: d.id })).filter((l) => !l.deletedAt && (l.board || "leads") === "leads");
const interesses = leads.filter((l) => l.status === "interesse" && !SAUF.includes(l.group ?? ""));
const ids = new Set(choisir(leads, Date.now()));
const nrp = leads.filter((l) => ids.has(l.id));
console.log("ESSAI groupes", avant.length, "cles", Object.keys(avant[1]).join(","), "interesses", interesses.length, "nrp", nrp.length);
if (interesses.length > 8 || nrp.length > 12) stop("plus de fiches que prévu");
const sauve = db.doc("crm_rangement/2026-12-29-groupes");
if (!(await sauve.get()).exists) await sauve.create({ groupes: avant, le: FieldValue.serverTimestamp() });
await db.runTransaction(async (tx) => {
  const g = (await tx.get(ref)).data().groups;
  if (g.some((x) => x.id === "interesses")) return;
  const i = g.findIndex((x) => x.id === "nouveaux");
  const neuf = { ...g[i], id: "interesses", title: "👍 Intéressés", ...("color" in g[i] ? { color: "#15883e" } : {}) };
  tx.update(ref, { groups: [...g.slice(0, i + 1), neuf, ...g.slice(i + 1)], updatedAt: FieldValue.serverTimestamp(), updatedBy: "automation" });
});
const regles = await db.collection("crm_automations").get();
if (!regles.docs.some((d) => (d.get("actions") ?? []).some((a) => a.groupId === "interesses")))
  await db.collection("crm_automations").add({ name: "Intéressé → groupe « Intéressés »", enabled: true, trigger: { type: "column_changes", col: "status", value: "interesse", sauf: SAUF }, actions: [{ type: "move_group", groupId: "interesses" }], runs: 0, createdBy: "Claude (demande de Jonas)", createdAt: FieldValue.serverTimestamp() });
const titre = (id) => (avant.find((g) => g.id === id) ?? avant[0]).title;
const b = db.batch(), at = new Date().toISOString();
const ranger = (l, group, texte) => {
  b.set(sauve.collection("fiches").doc(l.id), { group: l.group ?? "" });
  b.update(db.doc(`crm_leads/${l.id}`), { group, notes: FieldValue.arrayUnion({ id: Math.random().toString(36).slice(2, 12), text: `Groupe : ${titre(l.group)} → ${texte}`, by: "automation", at, kind: "statut" }), updatedAt: FieldValue.serverTimestamp(), updatedBy: "automation" });
};
interesses.forEach((l) => ranger(l, "interesses", "👍 Intéressés"));
nrp.forEach((l) => ranger(l, "nrp", `${titre("nrp")} (pas de réponse depuis 2 semaines)`));
if (interesses.length + nrp.length) await b.commit();
const relu = await Promise.all([...interesses.map((l) => [l.id, "interesses"]), ...nrp.map((l) => [l.id, "nrp"])].map(async ([id, g]) => (await db.doc(`crm_leads/${id}`).get()).get("group") === g));
const fin = (await ref.get()).data().groups;
console.log("RELU", relu.filter(Boolean).length, "/", relu.length, "| groupes", fin.length, fin.slice(0, 3).map((g) => g.title).join(" > "), "| regle", (await db.collection("crm_automations").get()).docs.filter((d) => d.get("enabled") && (d.get("actions") ?? []).some((a) => a.groupId === "interesses")).length);
process.exit(0);
