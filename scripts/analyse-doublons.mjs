// Lecture seule, ponctuel (15/12, doublons demandés par Jonas) : chiffres seulement, aucun nom ni numéro.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const out = (t, o) => console.log(t + " " + JSON.stringify(o));
const cols = (await db.doc("crm_boards/leads_columns").get()).data() || {};
const colList = cols.columns || [];
const lab = Object.fromEntries(((colList.find((c) => c.key === "status") || {}).options || []).map((o) => [o.key, o.label]));
const gl = Object.fromEntries((((await db.doc("crm_boards/leads").get()).data() || {}).groups || []).map((g) => [g.id, g.title || g.id]));
const ign = (await db.doc("crm_boards/duplicates_ignored").get()).data()?.keys || [];
const snap = await db.collection("crm_leads").get();
const leads = [];
for (const d of snap.docs) { const x = d.data(); if ((x.board || "leads") !== "leads" || x.deletedAt) continue; leads.push({ id: d.id, ...x }); }
const digits = (p) => String(p || "").replace(/\D/g, "");
const pk = (p) => { const d = digits(p); return d.length >= 9 ? d.slice(-9) : ""; };
const ek = (e) => (/.+@.+\..+/.test(String(e || "").trim()) ? String(e).trim().toLowerCase() : "");
const parent = new Map(leads.map((l) => [l.id, l.id]));
const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
const seen = new Map();
for (const l of leads) for (const k of [pk(l.phone) && "p" + pk(l.phone), ek(l.email) && "e" + ek(l.email)]) {
  if (!k) continue; const o = seen.get(k); if (o) parent.set(find(l.id), find(o)); else seen.set(k, l.id);
}
const gs = new Map();
for (const l of leads) { const r = find(l.id); gs.set(r, [...(gs.get(r) || []), l]); }
const groups = [...gs.values()].filter((g) => g.length > 1);
const AV = /sign|propal|proposition|dossier|document|qualifi|instal|pos|rdv|rendez|visite|devis|chantier/i;
const MORT = /pas_eligible|nrp_anciens/i;
const humNotes = (l) => (l.notes || []).filter((n) => n.by && n.by !== "automation" && n.kind !== "statut").length;
const stats = { groupes: groups.length, fiches: groups.reduce((s, g) => s + g.length, 0), ignores: 0, taille: {}, memeGroupe: 0, groupesDiff: 0,
  avecDossierAvance: 0, deuxDossiersAvances: 0, avecPasElig: 0, attribDiff: 0, notesSurPlusieurs: 0, docsSurPlusieurs: 0, simples: 0, fichesEnTrop: 0, fichesEnTropSimples: 0 };
const combos = {};
const key = (g) => g.map((l) => l.id).sort().join("|");
for (const g of groups) {
  if (ign.includes(key(g))) { stats.ignores++; continue; }
  stats.taille[g.length] = (stats.taille[g.length] || 0) + 1;
  stats.fichesEnTrop += g.length - 1;
  const grp = new Set(g.map((l) => l.group)); grp.size === 1 ? stats.memeGroupe++ : stats.groupesDiff++;
  const av = g.filter((l) => AV.test(lab[l.status] || l.status || "")).length;
  if (av) stats.avecDossierAvance++; if (av > 1) stats.deuxDossiersAvances++;
  if (g.some((l) => MORT.test(l.group || ""))) stats.avecPasElig++;
  const at = new Set(g.map((l) => l.assignedTo || l.attribue || "").filter(Boolean)); if (at.size > 1) stats.attribDiff++;
  const notes = g.filter((l) => humNotes(l) > 0).length; if (notes > 1) stats.notesSurPlusieurs++;
  const docs = g.filter((l) => (l.docCount || 0) > 0).length; if (docs > 1) stats.docsSurPlusieurs++;
  if (av <= 1 && notes <= 1 && docs <= 1 && at.size <= 1) { stats.simples++; stats.fichesEnTropSimples += g.length - 1; }
  const c = [...grp].map((x) => gl[x] || x || "?").sort().join(" + "); combos[c] = (combos[c] || 0) + 1;
}
out("DOUBLONS", stats);
out("COMBOS", Object.fromEntries(Object.entries(combos).sort((a, b) => b[1] - a[1]).slice(0, 15)));
out("CHAMPS_ATTRIB", Object.keys(leads[0] || {}).filter((k) => /assign|attrib|owner|suivi/i.test(k)));
