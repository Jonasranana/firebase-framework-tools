// Ponctuel : poses terminées chez Praimy → « Installé » dans Pac Pac. Nombres seulement dans le journal.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const KEY = String(process.env.PRAIMY_API_KEY ?? "").replace(/\s/g, "");
const H = { headers: { "X-API-Key": KEY, Accept: "application/json" } };
const dossiers = [];
for (let page = 1; page < 30; page++) {
  const res = await fetch(`https://portail.praimy.fr/api/v1/dossiers/?size=100&page=${page}`, H);
  if (!res.ok) { console.log("STOP Praimy", res.status); process.exit(1); }
  const d = await res.json();
  dossiers.push(...(d.items ?? []));
  if (!d.has_next) break;
}
const compte = (xs) => JSON.stringify(xs.reduce((o, x) => ({ ...o, [x]: (o[x] ?? 0) + 1 }), {}));
console.log("STATUTS", compte(dossiers.map((d) => `${d.statut}/${d.global_status}`)));
const finis = dossiers.filter((d) => d.statut === "installe" && d.global_status === "pose_realisee");
const suivi = Object.values((await db.doc("crm_boards/suivi_pac").get()).data()?.dossiers ?? {}).flat().filter((d) => d && typeof d === "object");
const ref = (v) => String(v ?? "").replace(/[#\s]/g, "").toUpperCase();
const installes = suivi.filter((d) => d.etape === "installe");
console.log("SUIVI installes", installes.length, "| communs avec Praimy fini", installes.filter((d) => finis.some((f) => ref(f.reference) === ref(d.ref))).length);
const leads = (await db.collection("crm_leads").get()).docs.map((d) => ({ ...d.data(), id: d.id })).filter((l) => !l.deletedAt);
const mots = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && !["mme", "monsieur", "madame"].includes(w));
const refs = [...new Set([...finis.map((d) => ref(d.reference)), ...installes.map((d) => ref(d.ref))])];
if (finis.length !== 7 || installes.length !== 7 || refs.length !== 7) { console.log("STOP nombre inattendu"); process.exit(1); }
const auj = new Date().toISOString().slice(0, 10);
const plan = [];
for (const d of finis) {
  const f = leads.filter((l) => (l.board || "leads") === "leads" && ref(l.fields?.refPraimy) === ref(d.reference));
  const r = await fetch(`https://portail.praimy.fr/api/v1/dossiers/${d.id}`, H);
  const pose = String((r.ok ? (await r.json()).date_installation : d.date_installation) ?? "").slice(0, 10);
  if (f.length !== 1 || !mots(f[0].name).some((w) => mots(d.client_nom).includes(w))) continue;
  if (!/^2026-1[12]-\d\d$/.test(pose) || pose > auj) { console.log("STOP date de pose inattendue"); process.exit(1); }
  plan.push({ l: f[0], pose });
}
if (plan.length !== 6) { console.log("STOP fiches", plan.length); process.exit(1); }
const vise = plan.filter(({ l, pose }) => /@/.test(String(l.email ?? "")) && pose >= "2026-11-28");
const sauve = db.collection("crm_rangement").doc("2026-12-29-poses");
const batch = db.batch(), at = new Date().toISOString();
batch.set(sauve, { le: at, avisRetenus: vise.map(({ l }) => l.id) });
// Aucun mail au client sans accord : le repère de la demande d'avis est posé d'avance (l'effacer pour l'autoriser).
for (const { l } of vise) batch.create(db.doc(`avis_demande/${l.id}`), { at, retenu: true });
for (const { l, pose } of plan) {
  const v = l.fields ?? {};
  batch.set(sauve.collection("fiches").doc(l.id), { pipeline: v.pipeline ?? null, datePose: v.datePose ?? null, suiviPraimy: v.suiviPraimy ?? null });
  const suiviAvant = String(v.suiviPraimy ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  batch.update(db.doc(`crm_leads/${l.id}`), {
    "fields.pipeline": "Installé", "fields.datePose": pose, "fields.suiviPraimy": [...new Set([...suiviAvant, "installe"])].join(","),
    notes: FieldValue.arrayUnion({ id: Math.random().toString(36).slice(2, 12), text: `🧹 Rangement : pose du ${pose.split("-").reverse().join("/")} notée (« Installé »), d'après Praimy.`, by: "automation", at }),
    updatedAt: FieldValue.serverTimestamp(), updatedBy: "automation",
  });
}
await batch.commit();
const relu = await Promise.all(plan.map(async ({ l, pose }) => { const x = (await db.doc(`crm_leads/${l.id}`).get()).data(); return x.fields.pipeline === "Installé" && x.fields.datePose === pose && x.fields.suiviPraimy.includes("installe") && x.status === l.status && x.group === l.group; }));
console.log("ECRIT", plan.length, "RELU", relu.filter(Boolean).length, "| avec e-mail", plan.filter(({ l }) => /@/.test(String(l.email ?? ""))).length, "| avis Google retenus", vise.length, "| poses depuis le 28/11", plan.filter((x) => x.pose >= "2026-11-28").length);
process.exit(0);
