// Ponctuel (15/12, « trie les 39 doublons qui restent », Jonas). Essai à blanc tant que ecrire=false. Chiffres seulement.
// Fusion prudente : toutes les notes et tous les documents gardés ; fiche gardée = celle au dossier avancé, sinon la plus
// récemment traitée par une personne ; l'étiquette et le groupe des autres copies sont notés dans l'historique.
// Jamais fusionnés (laissés pour un tri à la main) : 2 copies ou plus avec un dossier avancé, ou noms différents
// (même téléphone pour deux personnes, ex. un couple).
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const ECRIRE = JSON.parse(readFileSync(new URL("./doublons-restants.json", import.meta.url))).ecrire === true;
const SAUVE = "crm_rangement/2026-12-15-doublons-2/fiches";
const out = (t, o) => console.log(t + " " + JSON.stringify(o));
const iso = (v) => (!v ? "" : typeof v === "string" ? v : v.toDate ? v.toDate().toISOString() : "");
const cfg = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
const lab = {}; for (const o of cfg.options?.status ?? []) lab[o.key] = o.label;
const gl = Object.fromEntries((((await db.doc("crm_boards/leads").get()).data() || {}).groups || []).map((g) => [g.id, g.title || g.id]));
const AVANCE = ["rdv_pris", "interesse", "attente_docs", "docs_recu", "o_pmbqz", "o_z95tk", "proposition_envoyee", "propal_recu", "o_yt99h", "installer_bets", "a_rap_carole", "en_cours_bets", "vt_faite_bets", "vt_praimy", "instal_prevu", "manque_revenu", "manque_info", "attente_revenus"];
const avance = (l) => AVANCE.includes(l.x.status) || /sign|install|pos[ée]/i.test(lab[l.x.status] || "");
const ign = (await db.doc("crm_boards/duplicates_ignored").get()).data()?.keys || [];
const snap = await db.collection("crm_leads").get();
const leads = [];
for (const d of snap.docs) { const x = d.data(); if ((x.board || "leads") !== "leads" || x.deletedAt) continue; leads.push({ id: d.id, x }); }
const pk = (p) => { const d = String(p || "").replace(/\D/g, ""); return d.length >= 9 ? d.slice(-9) : ""; };
const ek = (e) => (/.+@.+\..+/.test(String(e || "").trim()) ? String(e).trim().toLowerCase() : "");
const parent = new Map(leads.map((l) => [l.id, l.id]));
const find = (a) => { while (parent.get(a) !== a) { parent.set(a, parent.get(parent.get(a))); a = parent.get(a); } return a; };
const seen = new Map();
for (const l of leads) for (const k of [pk(l.x.phone) && "p" + pk(l.x.phone), ek(l.x.email) && "e" + ek(l.x.email)]) {
  if (!k) continue; const o = seen.get(k); if (o) parent.set(find(l.id), find(o)); else seen.set(k, l.id);
}
const gs = new Map();
for (const l of leads) { const r = find(l.id); gs.set(r, [...(gs.get(r) || []), l]); }
const key = (g) => g.map((l) => l.id).sort().join("|");
const groupes = [...gs.values()].filter((g) => g.length > 1 && !ign.includes(key(g)));
const sans = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const mots = (l) => new Set(sans(l.x.name).split(/[^a-z]+/).filter((w) => w.length >= 3 && !["mme", "mr", "monsieur", "madame"].includes(w)));
const memePersonne = (g) => {
  const ens = g.map(mots).filter((s) => s.size);
  for (let i = 0; i < ens.length; i++) for (let j = i + 1; j < ens.length; j++) if (![...ens[i]].some((w) => ens[j].has(w))) return false;
  return true;
};
const quand = (l) => { const t = Date.parse(iso(l.x.statusChangedAt)); if (Number.isFinite(t)) return t;
  const u = String(l.x.updatedBy || "").includes("@") ? Date.parse(iso(l.x.updatedAt)) : NaN; if (Number.isFinite(u)) return u;
  return Date.parse(iso(l.x.createdAt)) || 0; };
const auj = new Date().toISOString().slice(0, 10);
const st = { groupes: groupes.length, fusionnes: 0, fichesEnCorbeille: 0, laissesDeuxDossiers: 0, laissesNomsDifferents: 0, gardeeAvancee: 0, notesRecopiees: 0, docsDeplaces: 0, ecrire: ECRIRE };
const plan = [];
for (const g of groupes) {
  if (g.filter(avance).length > 1) { st.laissesDeuxDossiers++; continue; }
  if (!memePersonne(g)) { st.laissesNomsDifferents++; continue; }
  const ref = g.find(avance) || [...g].sort((a, b) => quand(b) - quand(a))[0];
  if (avance(ref)) st.gardeeAvancee++;
  const autres = g.filter((l) => l.id !== ref.id);
  const patch = {};
  for (const k of ["name", "phone", "email", "postalCode", "city", "source", "projet"]) if (!ref.x[k]) { const v = autres.map((o) => o.x[k]).find(Boolean); if (v) patch[k] = v; }
  const rappels = g.map((l) => String(l.x.rappelLe || "")).filter((r) => r >= auj).sort();
  if (rappels.length && !(String(ref.x.rappelLe || "") >= auj)) patch.rappelLe = rappels[0];
  const fields = { ...(ref.x.fields || {}) }, details = { ...(ref.x.details || {}) };
  for (const o of autres) {
    for (const [k, v] of Object.entries(o.x.fields || {})) if (v && !fields[k]) fields[k] = v;
    for (const [k, v] of Object.entries(o.x.details || {})) if (v && !details[k]) details[k] = v;
  }
  const notes = new Map((ref.x.notes || []).map((n) => [n.id, n]));
  for (const o of autres) for (const n of o.x.notes || []) if (!notes.has(n.id)) { notes.set(n.id, n); st.notesRecopiees++; }
  const autresInfos = autres.map((o) => `${lab[o.x.status] || o.x.status || "sans étiquette"} / ${gl[o.x.group] || o.x.group || "?"}`).join(" ; ");
  const trace = { id: Math.random().toString(36).slice(2, 10), by: "automation", at: new Date().toISOString(), kind: "statut",
    text: `🧹 Rangement : fusion de ${autres.length} doublon${autres.length > 1 ? "s" : ""} (même téléphone ou e-mail), restaurable${autres.length > 1 ? "s" : ""} 30 jours dans la corbeille. Autre${autres.length > 1 ? "s" : ""} fiche${autres.length > 1 ? "s" : ""} : ${autresInfos}` };
  const docs = [];
  for (const o of autres) { const s = await db.collection("crm_documents").where("ownerId", "==", o.id).get(); s.docs.forEach((d) => docs.push(d.ref)); }
  st.docsDeplaces += docs.length;
  const cats = new Set(ref.x.docCats || []); autres.forEach((o) => (o.x.docCats || []).forEach((c) => cats.add(c)));
  st.fusionnes++; st.fichesEnCorbeille += autres.length;
  plan.push({ ref, autres, docs, upd: { ...patch, fields, details,
    notes: [...notes.values(), trace].sort((a, b) => String(a.at).localeCompare(String(b.at))),
    docCount: (ref.x.docCount || 0) + docs.length, docCats: [...cats], mailNonLu: g.some((l) => !!l.x.mailNonLu),
    updatedAt: FieldValue.serverTimestamp(), updatedBy: "automation" } });
}
out("PLAN", st);
if (ECRIRE) {
  for (const p of plan) {
    const b = db.batch();
    for (const l of [p.ref, ...p.autres]) b.set(db.doc(`${SAUVE}/${l.id}`), { avant: l.x, gardee: p.ref.id, documents: p.docs.map((r) => r.id), le: new Date() });
    b.update(db.doc(`crm_leads/${p.ref.id}`), p.upd);
    for (const o of p.autres) b.update(db.doc(`crm_leads/${o.id}`), { deletedAt: new Date(), deletedBy: "automation", mergedInto: p.ref.id, updatedAt: FieldValue.serverTimestamp() });
    for (const r of p.docs) b.update(r, { ownerId: p.ref.id, ownerName: p.upd.name || p.ref.x.name || "" });
    await b.commit();
  }
  let okG = 0, okA = 0, okD = 0, notesOk = 0;
  for (const p of plan) {
    const r = (await db.doc(`crm_leads/${p.ref.id}`).get()).data();
    if (!r.deletedAt && (r.notes || []).some((x) => String(x.text).startsWith("🧹 Rangement : fusion"))) okG++;
    const ids = new Set((r.notes || []).map((n) => n.id));
    if ([p.ref, ...p.autres].every((l) => (l.x.notes || []).every((n) => ids.has(n.id)))) notesOk++;
    for (const o of p.autres) { const d = (await db.doc(`crm_leads/${o.id}`).get()).data(); if (d.deletedAt && d.mergedInto === p.ref.id) okA++; }
    for (const ref of p.docs) if ((await ref.get()).data()?.ownerId === p.ref.id) okD++;
  }
  out("RELU", { gardees: okG, toutesNotesGardees: notesOk, enCorbeille: okA, docs: okD });
}
