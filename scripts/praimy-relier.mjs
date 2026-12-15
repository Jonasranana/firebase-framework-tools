// Ponctuel (15/12, « relie les dossiers PRAIMY et coche les étapes », Jonas). Essai à blanc tant que ecrire=false.
// Chiffres seulement dans les journaux (aucun nom). PRAIMY est seulement lu.
// 1. Relier : dossier PRAIMY sans fiche reliée → une seule fiche Pac Pac au même nom (ordre et accents ignorés),
//    ou à défaut une seule fiche avec prénom + nom en commun ; jamais si la ville contredit, ni si la fiche est
//    déjà reliée à un autre dossier. Écrit fields.refPraimy + une ligne d'historique.
// 2. Cocher : sur les fiches reliées, ajoute (sans jamais retirer) les étapes que PRAIMY confirme dans « Avancement »
//    (fields.suiviPraimy) : signature → Propal envoyée ; signé et après → Propal signée ; pose → Installation
//    programmée ; terminé → Installé ; date de pré-visite / de pose dans la fiche → Prévisite / Installation programmée.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const ECRIRE = JSON.parse(readFileSync(new URL("./praimy-relier.json", import.meta.url))).ecrire === true;
const KEY = String(process.env.PRAIMY_API_KEY ?? "").replace(/[\r\n\s]/g, "");
if (!KEY) throw new Error("PRAIMY_API_KEY manquante");
const out = (t, o) => console.log(t + " " + JSON.stringify(o));
const dossiers = [];
for (let page = 1; page < 30; page++) {
  const res = await fetch(`https://portail.praimy.fr/api/v1/dossiers/?size=100&page=${page}`, { headers: { "X-API-Key": KEY, Accept: "application/json" } });
  if (!res.ok) throw new Error(`Praimy HTTP ${res.status}`);
  const d = await res.json();
  dossiers.push(...(d.items ?? []));
  if (!d.has_next) break;
}
const sans = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ");
const normName = (s) => sans(s).split(/\s+/).filter(Boolean).sort().join(" ");
const mots = (s) => sans(s).split(/\s+/).filter((w) => w.length > 1 && !["mr", "mme", "m", "madame", "monsieur", "mlle"].includes(w));
const normRef = (v) => String(v ?? "").replace(/[#\s]/g, "").toUpperCase();
const ville = (s) => sans(s).replace(/\b(saint|st)\b/g, "st").replace(/\s+/g, "");
const snap = await db.collection("crm_leads").get();
const leads = [];
for (const d of snap.docs) { const x = d.data(); if ((x.board || "leads") !== "leads" || x.deletedAt) continue; leads.push({ id: d.id, x, f: x.fields || {} }); }
const byRef = new Map();
for (const l of leads) { const r = normRef(l.f.refPraimy); if (r) byRef.set(r, l); }
const SUIVI = ["propal_envoyee", "propal_signee", "mpr_a_demander", "mpr_completee", "previsite_a_programmer", "previsite_programmee", "installation_programmee", "installe"];
const etapesPraimy = (d, l) => {
  const s = String(d.statut ?? "").toLowerCase(), g = String(d.global_status ?? "").toLowerCase();
  if (s === "abandonne" || g === "abandonne") return [];
  const e = [];
  const signe = ["signe", "visite", "pose", "termine", "audit"].includes(s) || ["en_audit_pre_installation", "mandat_mpr_a_signer"].includes(g);
  if (signe || s === "signature" || g === "en_signature_commerciale") e.push("propal_envoyee");
  if (signe) e.push("propal_signee");
  if (s === "pose" || s === "termine") e.push("installation_programmee");
  if (s === "termine") e.push("installe");
  if (String(l.f.dateVt ?? "").trim()) e.push("previsite_programmee");
  if (String(l.f.datePose ?? "").trim()) e.push("installation_programmee");
  return [...new Set(e)];
};
const st = { dossiers: dossiers.length, dejaRelies: 0, aRelier: 0, douteux: 0, sansFiche: 0, abandonnes: 0, fichesCochees: 0, etapesAjoutees: {}, ecrire: ECRIRE };
const ops = new Map();
const prises = new Set();
for (const d of dossiers) {
  const ref = normRef(d.reference);
  let l = ref ? byRef.get(ref) : null;
  if (l) st.dejaRelies++;
  else {
    const n = normName(d.client_nom);
    let c = n ? leads.filter((x) => normName(x.x.name) === n) : [];
    if (c.length === 0) { const m = new Set(mots(d.client_nom)); if (m.size >= 2) c = leads.filter((x) => mots(x.x.name).filter((w) => m.has(w)).length >= 2); }
    const v = ville(d.client_ville || d.ville);
    c = c.filter((x) => !(v && ville(x.x.city) && ville(x.x.city) !== v));
    if (c.length === 1 && !normRef(c[0].f.refPraimy) && !prises.has(c[0].id)) {
      l = c[0]; prises.add(l.id); st.aRelier++;
      const o = ops.get(l.id) ?? { l, patch: {}, lignes: [] };
      o.patch["fields.refPraimy"] = String(d.reference || "");
      o.lignes.push(`🔗 Relié au dossier PRAIMY ${d.reference || ""} (même nom)`);
      ops.set(l.id, o);
    } else { c.length ? st.douteux++ : st.sansFiche++; continue; }
  }
  if (["abandonne"].includes(String(d.statut ?? "").toLowerCase())) { st.abandonnes++; continue; }
  const avant = String(l.f.suiviPraimy ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const neuf = etapesPraimy(d, l).filter((k) => !avant.includes(k));
  if (!neuf.length) continue;
  const tout = SUIVI.filter((k) => avant.includes(k) || neuf.includes(k));
  const o = ops.get(l.id) ?? { l, patch: {}, lignes: [] };
  o.patch["fields.suiviPraimy"] = tout.join(",");
  o.lignes.push(`✅ Avancement coché d'après PRAIMY : ${neuf.map((k) => ({ propal_envoyee: "Propal envoyée", propal_signee: "Propal signée", previsite_programmee: "Prévisite programmée", installation_programmee: "Installation programmée", installe: "Installé" })[k]).join(", ")}`);
  ops.set(l.id, o);
  st.fichesCochees++;
  for (const k of neuf) st.etapesAjoutees[k] = (st.etapesAjoutees[k] || 0) + 1;
}
out("PLAN", { ...st, fiches: ops.size });
out("CLES", Object.keys(dossiers[0] || {}).filter((k) => /tel|phone|mail|client|cp|postal|ville|adresse/i.test(k)));
{ const nr = dossiers.filter((d) => !byRef.get(normRef(d.reference))); const c = {}; for (const d of nr) { const k = String(d.statut || "?"); c[k] = (c[k] || 0) + 1; } out("NON_RELIES_PAR_STATUT", c); }
if (!ECRIRE) process.exit(0);
const sauve = db.collection("crm_rangement").doc("2026-12-15-praimy");
await sauve.set({ fait: new Date().toISOString(), n: ops.size });
const items = [...ops.values()].map((o) => ({ id: o.l.id, avant: { refPraimy: o.l.f.refPraimy ?? "", suiviPraimy: o.l.f.suiviPraimy ?? "" } }));
for (let i = 0; i < items.length; i += 400) await sauve.collection("fiches").doc(String(i / 400)).set({ items: items.slice(i, i + 400) });
const w = db.bulkWriter(), at = new Date().toISOString();
for (const o of ops.values())
  w.update(db.doc(`crm_leads/${o.l.id}`), { ...o.patch, notes: FieldValue.arrayUnion(...o.lignes.map((t) => ({ id: Math.random().toString(36).slice(2, 12), text: t, by: "automation", at, kind: "statut" }))), updatedBy: "automation" });
await w.close();
let ok = 0;
for (const o of ops.values()) { const f = (await db.doc(`crm_leads/${o.l.id}`).get()).data()?.fields ?? {}; if (Object.entries(o.patch).every(([k, v]) => f[k.slice(7)] === v)) ok++; }
out("RELU", { ecrites: ok, sur: ops.size });
