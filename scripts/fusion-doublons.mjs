// Ponctuel (15/12, « fait ce que t'as à faire » de Jonas) : fusion des doublons simples de Pac Pac.
// Essai à blanc tant que scripts/fusion-doublons.json a ecrire=false. Chiffres seulement, aucun nom ni numéro.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const ECRIRE = JSON.parse(readFileSync(new URL("./fusion-doublons.json", import.meta.url))).ecrire === true;
const SAUVE = "crm_rangement/2026-12-15-doublons/fiches";
const out = (t, o) => console.log(t + " " + JSON.stringify(o));
const iso = (v) => (!v ? "" : typeof v === "string" ? v : v.toDate ? v.toDate().toISOString() : "");
const cols = (await db.doc("crm_boards/leads_columns").get()).data() || {};
const lab = Object.fromEntries((((cols.columns || []).find((c) => c.key === "status") || {}).options || []).map((o) => [o.key, o.label]));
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
const AV = /sign|propal|proposition|dossier|document|qualifi|instal|pos|rdv|rendez|visite|devis|chantier/i;
const avance = (l) => AV.test(lab[l.x.status] || l.x.status || "");
const humNotes = (l) => (l.x.notes || []).filter((n) => n.by && n.by !== "automation" && n.kind !== "statut").length;
const quand = (l) => { const t = Date.parse(iso(l.x.statusChangedAt)); if (Number.isFinite(t)) return t;
  const u = String(l.x.updatedBy || "").includes("@") ? Date.parse(iso(l.x.updatedAt)) : NaN; if (Number.isFinite(u)) return u;
  return Date.parse(iso(l.x.createdAt)) || 0; };
const key = (g) => g.map((l) => l.id).sort().join("|");
const simples = [...gs.values()].filter((g) => g.length > 1 && !ign.includes(key(g)) &&
  g.filter(avance).length <= 1 && g.filter((l) => humNotes(l) > 0).length <= 1 && g.filter((l) => (l.x.docCount || 0) > 0).length <= 1);
const st = { groupes: simples.length, fichesEnTrop: 0, gardeeAvancee: 0, gardeeRecente: 0, champsCompletes: 0, notesRecopiees: 0, docsDeplaces: 0, ecrire: ECRIRE };
const plan = [];
for (const g of simples) {
  const ref = g.find(avance) || [...g].sort((a, b) => quand(b) - quand(a))[0];
  ref === g.find(avance) ? st.gardeeAvancee++ : st.gardeeRecente++;
  const autres = g.filter((l) => l.id !== ref.id);
  st.fichesEnTrop += autres.length;
  const patch = {};
  for (const k of ["name", "phone", "email", "postalCode", "city", "source", "projet", "rappelLe"]) {
    if (!ref.x[k]) { const v = autres.map((o) => o.x[k]).find(Boolean); if (v) { patch[k] = v; st.champsCompletes++; } }
  }
  const fields = { ...(ref.x.fields || {}) }, details = { ...(ref.x.details || {}) };
  for (const o of autres) {
    for (const [k, v] of Object.entries(o.x.fields || {})) if (v && !fields[k]) { fields[k] = v; st.champsCompletes++; }
    for (const [k, v] of Object.entries(o.x.details || {})) if (v && !details[k]) details[k] = v;
  }
  const notes = new Map((ref.x.notes || []).map((n) => [n.id, n]));
  for (const o of autres) for (const n of o.x.notes || []) if (!notes.has(n.id)) { notes.set(n.id, n); st.notesRecopiees++; }
  const trace = { id: Math.random().toString(36).slice(2, 10), by: "automation", at: new Date().toISOString(), kind: "statut",
    text: `🧹 Rangement : fusion de ${autres.length} doublon${autres.length > 1 ? "s" : ""} (même téléphone ou e-mail), restaurable${autres.length > 1 ? "s" : ""} 30 jours dans la corbeille` };
  const docs = [];
  for (const o of autres) { const s = await db.collection("crm_documents").where("ownerId", "==", o.id).get(); s.docs.forEach((d) => docs.push(d.ref)); }
  st.docsDeplaces += docs.length;
  const cats = new Set(ref.x.docCats || []); autres.forEach((o) => (o.x.docCats || []).forEach((c) => cats.add(c)));
  plan.push({ ref, autres, docs, upd: { ...patch, fields, details,
    notes: [...notes.values(), trace].sort((a, b) => String(a.at).localeCompare(String(b.at))),
    docCount: (ref.x.docCount || 0) + docs.length, docCats: [...cats], mailNonLu: g.some((l) => !!l.x.mailNonLu),
    updatedAt: FieldValue.serverTimestamp(), updatedBy: "automation" } });
}
out("PLAN", st);
if (ECRIRE) {
  let n = 0;
  for (const p of plan) {
    const b = db.batch();
    for (const l of [p.ref, ...p.autres]) b.set(db.doc(`${SAUVE}/${l.id}`), { avant: l.x, gardee: p.ref.id, documents: p.docs.map((r) => r.id), le: new Date() });
    b.update(db.doc(`crm_leads/${p.ref.id}`), p.upd);
    for (const o of p.autres) b.update(db.doc(`crm_leads/${o.id}`), { deletedAt: new Date(), deletedBy: "automation", mergedInto: p.ref.id, updatedAt: FieldValue.serverTimestamp() });
    for (const r of p.docs) b.update(r, { ownerId: p.ref.id, ownerName: p.upd.name || p.ref.x.name || "" });
    await b.commit(); n++;
  }
  // Relecture
  let okG = 0, okA = 0, okD = 0;
  for (const p of plan) {
    const r = (await db.doc(`crm_leads/${p.ref.id}`).get()).data();
    if (!r.deletedAt && (r.notes || []).some((x) => String(x.text).startsWith("🧹 Rangement : fusion"))) okG++;
    for (const o of p.autres) { const d = (await db.doc(`crm_leads/${o.id}`).get()).data(); if (d.deletedAt && d.mergedInto === p.ref.id) okA++; }
    for (const ref of p.docs) if ((await ref.get()).data()?.ownerId === p.ref.id) okD++;
  }
  out("RELU", { lots: n, gardees: okG, enCorbeille: okA, docs: okD, sauvegardes: (await db.collection(SAUVE).count().get()).data().count });
}
