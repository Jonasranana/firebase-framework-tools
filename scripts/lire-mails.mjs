// Ponctuel, lecture seule : combien de fiches ont une adresse mail, et où en retrouver. Nombres seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const NOUS = /ip5|sitbon|mebar|gmail\.com\.|exemple|example/i;
const tel = (v) => String(v ?? "").replace(/\D/g, "").slice(-9);
const trouve = (v) => (String(v ?? "").match(RE) || []).filter((x) => !NOUS.test(x));
const tab = (t, o) => console.log(t, Object.entries(o).sort((a, b) => b[1][0] - a[1][0]).slice(0, 25).map(([k, [n, a]]) => `${k} ${a}/${n}`).join(" ; "));
const cfg = async (id) => (await db.doc(`crm_boards/${id}`).get()).data()?.config ?? {};
for (const id of ["leads_columns", "appels_robot_columns"]) {
  const c = await cfg(id);
  const o = c.order ?? [];
  console.log("COLONNES", id, "cles", Object.keys(c).join(","), "ordre", o.length, "rang email", o.indexOf("email"), "email ailleurs", Object.entries(c).filter(([k, v]) => k !== "order" && JSON.stringify(v ?? null).includes('"email"')).map(([k]) => k).join(","));
}
const snap = await db.collection("crm_leads").get();
const F = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
const act = F.filter((x) => !x.deletedAt);
const pac = act.filter((x) => (x.board || "leads") === "leads");
const par = (l, f) => l.reduce((o, x) => { const k = f(x) || "(vide)"; (o[k] ??= [0, 0])[0]++; if (String(x.email ?? "").trim()) o[k][1]++; return o; }, {});
tab("TABLEAUX avec/total", par(act, (x) => x.board || "leads"));
tab("GROUPES", par(pac, (x) => x.group));
tab("SOURCES", par(pac, (x) => String(x.source ?? "").slice(0, 34)));
tab("MOIS", par(pac, (x) => (x.createdAt?.toDate?.()?.toISOString() ?? String(x.createdAt ?? "")).slice(0, 7)));
const sans = pac.filter((x) => !String(x.email ?? "").trim());
const idx = new Map();
for (const x of F) if (String(x.email ?? "").trim() && tel(x.phone).length === 9) idx.set(tel(x.phone), 1);
const site = await db.collection("ip5_leads").get();
const siteId = new Map(), siteTel = new Map();
for (const d of site.docs) { const e = d.get("email"); if (e) { siteId.set(d.id, 1); if (tel(d.get("phone")).length === 9) siteTel.set(tel(d.get("phone")), 1); } }
const monday = new Map(); let nm = 0;
const voulu = new Set(sans.map((x) => tel(x.phone)).filter((t) => t.length === 9));
let dernier = null;
for (;;) {
  let q = db.collection("monday_items").orderBy("__name__").limit(3000); if (dernier) q = q.startAfter(dernier);
  const s = await q.get(); if (s.empty) break; dernier = s.docs[s.docs.length - 1]; nm += s.size;
  for (const d of s.docs) { const t = JSON.stringify(d.data()); const m = trouve(t); if (!m.length) continue; for (const p of t.match(/(?:\+?33|0)[ .]?[1-9](?:[ .-]?\d{2}){4}/g) || []) { const k = tel(p); if (voulu.has(k)) { if (!monday.has(k)) monday.set(k, new Set()); m.forEach((e) => monday.get(k).add(e.toLowerCase())); } } }
}
const c = { champs: 0, notes: 0, autreFiche: 0, siteId: 0, siteTel: 0, mondayUn: 0, mondayPlus: 0, total: 0, efface: 0 };
for (const x of sans) {
  const t = tel(x.phone); let ok = 0;
  if (trouve(JSON.stringify(x.fields ?? {}) + JSON.stringify(x.details ?? {})).length) c.champs++, (ok = 1);
  if (trouve(JSON.stringify((x.notes ?? []).map((n) => n.text))).length) c.notes++, (ok = 1);
  if ((x.notes ?? []).some((n) => /^E-?mail : .+ → vide/i.test(n.text ?? ""))) c.efface++;
  if (idx.has(t)) c.autreFiche++, (ok = 1);
  if (siteId.has(x.id)) c.siteId++, (ok = 1);
  if (siteTel.has(t)) c.siteTel++, (ok = 1);
  const m = monday.get(t); if (m) (m.size === 1 ? c.mondayUn++ : c.mondayPlus++), (ok = 1);
  c.total += ok;
}
console.log("SANS ADRESSE", sans.length, "sur", pac.length, "lignes monday lues", nm, "RETROUVABLES", JSON.stringify(c));
const sauv = {};
for (const r of await db.collection("crm_rangement").listDocuments()) { const s = await r.collection("fiches").get(); let n = 0; const vides = new Set(sans.map((x) => x.id)); for (const d of s.docs) if (vides.has(d.id) && trouve(JSON.stringify(d.data())).length) n++; if (n) sauv[r.id] = n; }
console.log("PERDUES D'APRES LES SAUVEGARDES", JSON.stringify(sauv));
process.exit(0);
