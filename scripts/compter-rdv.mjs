// Ponctuel (22/12) : numéros des rendez-vous de Mebarek (lecture seule, chiffres seulement).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const r = (await db.doc("crm_rangement/2026-12-22-rdv-mebarek").get()).data();
const ok = (x) => String(x?.phone ?? "").replace(/\D/g, "").length >= 9;
const c = { groupe: 0, groupeAvecTel: 0, groupeSansTel: 0, enCours: 0, enCoursAvecTel: 0, enCoursSansTel: 0, autresGroupes: 0 };
const vus = new Set();
for (const x of r.res) { if (x.id && !vus.has(x.id)) vus.add(x.id); }
for (const d of r.creees ?? []) vus.add(d);
for (const id of vus) {
  const f = (await db.doc(`crm_leads/${id}`).get()).data(); if (!f || f.deletedAt) continue;
  if (f.group === "rdv_mebarek") { c.groupe++; ok(f) ? c.groupeAvecTel++ : c.groupeSansTel++; }
  else if ((r.deplacees ?? []).some((d) => d.id === id)) c.autresGroupes++;
  else { c.enCours++; ok(f) ? c.enCoursAvecTel++ : c.enCoursSansTel++; }
}
const g = (await db.collection("crm_leads").where("group", "==", "rdv_mebarek").get()).docs.map((d) => d.data()).filter((x) => !x.deletedAt);
console.log("COMPTE " + JSON.stringify({ ...c, totalGroupeMaintenant: g.length, groupeTelMaintenant: g.filter(ok).length }));
