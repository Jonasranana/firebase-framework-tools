// Lecture seule : chantiers posés / signés et leur origine (pub Meta), pour croiser avec l'export Meta.
// Aucun nom, téléphone ni e-mail : seulement dates, sources, noms de pubs, étapes et montants.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const opts = (await db.doc("crm_boards/leads_columns").get()).get("config")?.options?.status ?? [];
const lib = (k) => String(opts.find((o) => o.key === k)?.label ?? k ?? "");
const auj = new Date().toISOString().slice(0, 10);
const iso = (v) => (v?.toDate ? v.toDate().toISOString() : typeof v === "string" ? v : "").slice(0, 10);
const snap = await db.collection("crm_leads").get();
const META_SRC = /^(landing-pac-meta|simulateur-landing|formulaire-facebook)/;
const canal = (x) => {
  if (String(x.fields?.pubSource ?? "").toLowerCase() === "parrainage") return "parrainage";
  if (x.fields?.vientDeMeta === "oui") return "meta (choisi à la main)";
  if (x.fields?.vientDeMeta === "non") return "pas meta (choisi à la main)";
  const s = String(x.source ?? "");
  if (/^formulaire-facebook/.test(s)) return "meta formulaire FB";
  if (META_SRC.test(s) || (/^site \(incomplet\)/i.test(s) && !/whatsapp|reactivation/i.test(s))) return "meta site /pac";
  return "autre : " + s.replace(/\d{3,}/g, "#").slice(0, 40);
};
const parMois = {};
const lignes = [];
for (const d of snap.docs) {
  const x = d.data();
  if (x.deletedAt || (x.board ?? "leads") !== "leads") continue;
  const cree = iso(x.createdAt);
  const c = canal(x);
  const k = `${cree.slice(0, 7)} | ${c}`;
  parMois[k] = (parMois[k] ?? 0) + 1;
  const f = x.fields ?? {};
  const suivi = String(f.suiviPraimy ?? "").split(",").map((s) => s.trim());
  const label = lib(x.status);
  const installe = suivi.includes("installe") || f.pipeline === "Installé" || (/install[ée]/i.test(label) && !/pr[ée]vu|installer|à install|a install/i.test(label));
  const posePassee = f.datePose && String(f.datePose).slice(0, 10) <= auj;
  const signe = x.status === "o_yt99h" || /^sign/i.test(label.trim()) || suivi.includes("propal_signee") || installe || !!posePassee || /install|pose|vt|docs|bets|praimy/i.test(label);
  if (!signe) continue;
  lignes.push({
    etat: installe ? "POSÉ" : posePassee ? "POSE DATÉE PASSÉE" : "AVANCÉ/SIGNÉ",
    cree, canal: c, statut: label, groupe: x.group ?? "", suivi: suivi.filter(Boolean).join("+"),
    pose: String(f.datePose ?? "").slice(0, 10), pipeline: f.pipeline ?? "",
    pub: [f.pubCampagne, f.pubEnsemble, f.pubAnnonce].filter(Boolean).join(" / ") || (x.details?.["Pub d'origine"] ?? ""),
    form: x.details?.["Formulaire Meta"] ?? "", fb: d.id.startsWith("fb_") ? "fiche fb_" : "",
    marge: f.margeNette ? "marge saisie" : "", poseur: f.poseur ?? "",
  });
}
console.log("LEADS PAR MOIS ET CANAL");
for (const [k, n] of Object.entries(parMois).sort()) if (k >= "2026-08") console.log(`  ${k} : ${n}`);
lignes.sort((a, b) => (a.etat + a.cree).localeCompare(b.etat + b.cree));
console.log(`\nDOSSIERS AVANCÉS / SIGNÉS / POSÉS : ${lignes.length}`);
for (const l of lignes) console.log(`  ${l.etat} | créé ${l.cree} | ${l.canal} | statut « ${l.statut} » | groupe ${l.groupe} | suivi ${l.suivi || "-"} | pipeline ${l.pipeline || "-"} | pose ${l.pose || "-"} | pub ${l.pub || "-"} | form ${l.form || "-"} ${l.fb} | ${l.marge} | poseur ${l.poseur || "-"}`);
