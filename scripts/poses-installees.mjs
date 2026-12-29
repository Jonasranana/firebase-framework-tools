// Ponctuel : poses terminées chez Praimy → « Installé » dans Pac Pac. Nombres seulement dans le journal. ECRIRE = false : lecture seule.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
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
// Noms des champs de date seulement, et combien sont remplis
const dates = {};
for (const d of finis) {
  let x = d;
  try { const r = await fetch(`https://portail.praimy.fr/api/v1/dossiers/${d.id}`, H); if (r.ok) x = { ...d, ...(await r.json()) }; } catch { /* liste seulement */ }
  const voir = (o, c, p) => { for (const [k, v] of Object.entries(o ?? {})) { if (typeof v === "string" && /^20\d\d-\d\d-\d\d/.test(v)) dates[c + k] = [...(dates[c + k] ?? []), v.slice(0, 7)]; else if (v && typeof v === "object" && p < 2) voir(v, `${c}${/^\d+$/.test(k) ? "#" : k}.`, p + 1); } };
  voir(x, "", 0);
}
for (const [k, v] of Object.entries(dates)) console.log("DATE", k, v.join(" "));
const suivi = Object.values((await db.doc("crm_boards/suivi_pac").get()).data()?.dossiers ?? {}).flat().filter((d) => d && typeof d === "object");
const ref = (v) => String(v ?? "").replace(/[#\s]/g, "").toUpperCase();
const installes = suivi.filter((d) => d.etape === "installe");
console.log("SUIVI installes", installes.length, "| communs avec Praimy fini", installes.filter((d) => finis.some((f) => ref(f.reference) === ref(d.ref))).length);
const leads = (await db.collection("crm_leads").get()).docs.map((d) => ({ ...d.data(), id: d.id })).filter((l) => !l.deletedAt);
const mots = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && !["mme", "monsieur", "madame"].includes(w));
const refs = [...new Set([...finis.map((d) => ref(d.reference)), ...installes.map((d) => ref(d.ref))])];
let i = 0;
for (const r of refs) {
  i++;
  const p = finis.find((d) => ref(d.reference) === r), s = installes.find((d) => ref(d.ref) === r);
  const f = leads.filter((l) => ref(l.fields?.refPraimy) === r);
  const l = f[0];
  const note = l ? (l.notes ?? []).some((n) => /avis google/i.test(String(n.text ?? ""))) : false;
  const mail = l && /@/.test(String(l.email ?? ""));
  console.log(`#${i} praimy=${p ? `${p.statut}/${p.global_status}` : "-"} suivi=${s ? "installe" : suivi.find((d) => ref(d.ref) === r)?.etape ?? "-"} fiches=${f.length}`, l ? `tableau=${l.board || "leads"} etiquette=${l.status} groupe=${l.group} pipeline=${l.fields?.pipeline || "vide"} datePose=${l.fields?.datePose ? String(l.fields.datePose).slice(0, 10) : "vide"} suiviInstalle=${String(l.fields?.suiviPraimy ?? "").includes("installe")} mail=${!!mail} avisDeja=${note || (await db.doc(`avis_demande/${l.id}`).get()).exists} statutChange=${(l.statusChangedAt?.toDate?.()?.toISOString?.() ?? String(l.statusChangedAt ?? "vide")).slice(0, 10)} etape=${l.fields?.c_sxgefs || "vide"} nomPareil=${mots(l.name).some((w) => mots(p?.client_nom ?? s?.nom).includes(w))}` : "");
  if (!l) {
    const m = mots(p?.client_nom ?? s?.nom);
    const c = leads.filter((x) => m.filter((w) => mots(x.name).includes(w)).length >= Math.min(2, m.length));
    const un = leads.filter((x) => m.some((w) => w.length > 3 && mots(x.name).includes(w)));
    const d0 = (v) => String(v ?? "").replace(/[^A-Za-z0-9]/g, "").toLowerCase();
    console.log(`   sans fiche : mots=${m.length} fiches au meme nom=${c.length} a un mot pres=${un.length}`, [...new Set([...c, ...un])].slice(0, 6).map((x) => `[${x.board || "leads"} ${x.status} ${x.group} pipeline=${x.fields?.pipeline || "vide"} ref=${x.fields?.refPraimy ? "autre" : "vide"} memeVille=${!!(p?.client_ville ?? s?.ville) && d0(x.city) === d0(p?.client_ville ?? s?.ville)} memeCp=${!!s?.cp && String(x.postalCode ?? "") === String(s.cp)}]`).join(" "));
  }
}
console.log("AVIS auto actif:", (await db.doc("crm_automatismes/etat").get()).data()?.demandeAvisApresPose ?? "defaut (oui)");
process.exit(0);
