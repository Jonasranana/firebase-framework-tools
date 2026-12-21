// Lecture seule, ponctuel (21/12, analyse des leads de la pub) : leads de la pub depuis le 9/12 dans Pac Pac, chiffres seulement.
import { createRequire } from "node:module";
const admin = createRequire(new URL("../functions/package.json", import.meta.url))("firebase-admin");
admin.initializeApp();
const db = admin.firestore();
const debut = new Date("2026-12-08T23:00:00Z");
const cat = (s) => {
  s = String(s ?? "");
  if (/^formulaire-facebook/.test(s)) return "formulaire-facebook";
  if (/^landing-pac-meta/.test(s)) return "site-pub:" + (s.match(/rappel|simul/)?.[0] ?? "autre");
  if (/^simulateur-landing/.test(s)) return "site-simulateur-landing";
  if (/^site \(incomplet\)/i.test(s)) return /whatsapp|reactivation/i.test(s) ? "incomplet-autre" : "site-incomplet";
  if (/robot/.test(s)) return "robot";
  return "autre:" + s.replace(/[0-9]/g, "#").slice(0, 30);
};
const jour = (d) => new Date(d.getTime() + 3600e3).toISOString().slice(0, 10);
const snap = await db.collection("crm_leads").where("createdAt", ">=", admin.firestore.Timestamp.fromDate(debut)).select("source", "createdAt", "deletedAt", "board", "fields").get();
const t = {}, j = {}, st = {};
for (const d of snap.docs) {
  const x = d.data();
  if (x.board && x.board !== "leads") continue;
  const c = cat(x.source) + (x.deletedAt ? " (corbeille)" : "");
  t[c] = (t[c] ?? 0) + 1;
  const k = jour(x.createdAt.toDate()) + " " + cat(x.source);
  j[k] = (j[k] ?? 0) + 1;
  if (/facebook|site/.test(cat(x.source))) { const s = cat(x.source) + " -> " + String(x.fields?.status ?? x.status ?? "?"); st[s] = (st[s] ?? 0) + 1; }
}
console.log("TOTAL", JSON.stringify(t));
for (const k of Object.keys(j).sort()) console.log("JOUR", k, j[k]);
for (const k of Object.keys(st).sort()) console.log("STATUT", k, st[k]);
const ip5 = await db.collection("ip5_leads").where("createdAt", ">=", admin.firestore.Timestamp.fromDate(debut)).select("source", "createdAt").get().catch((e) => ({ docs: [], err: e.message }));
const t2 = {};
for (const d of ip5.docs) { const c = cat(d.data().source); t2[c] = (t2[c] ?? 0) + 1; }
console.log("IP5_LEADS", JSON.stringify(t2), ip5.err ?? "");
const ev = await db.collection("ip5_events").where("createdAt", ">=", admin.firestore.Timestamp.fromDate(debut)).select("type", "name").get().catch(() => null);
if (ev) { const t3 = {}; for (const d of ev.docs) { const k = d.data().type ?? d.data().name ?? "?"; t3[k] = (t3[k] ?? 0) + 1; } console.log("EVENTS", JSON.stringify(t3)); }
// Statut par source et par semaine (qualité des leads)
const sem = (d) => (jour(d) < "2026-12-16" ? "S1(9-15)" : "S2(16-21)");
const q = {};
for (const d of snap.docs) { const x = d.data(); if (x.board && x.board !== "leads") continue; const c = cat(x.source); if (!/facebook|site/.test(c)) continue; const k = sem(x.createdAt.toDate()) + " " + c + " -> " + String(x.fields?.status ?? x.status ?? "?") + (x.deletedAt ? " (corbeille)" : ""); q[k] = (q[k] ?? 0) + 1; }
for (const k of Object.keys(q).sort()) console.log("QUALITE", k, q[k]);
const ent = await db.collection("site_entonnoir").get();
const ej = {};
for (const d of ent.docs) { if (d.id < "2026-12-09") continue; const p = d.id < "2026-12-16" ? "AVANT" : "APRES"; for (const [src, v] of Object.entries(d.data())) { if (typeof v !== "object" || !v) continue; if (!/meta|landing/.test(src)) continue; for (const [et, n] of Object.entries(v)) { if (typeof n === "number") { const k = p + " " + et; ej[k] = (ej[k] ?? 0) + n; } } } }
console.log("ENTONNOIR_PERIODES", JSON.stringify(ej));
const e = {};
for (const d of ent.docs) { if (d.id < "2026-12-09") continue; for (const [src, v] of Object.entries(d.data())) { if (typeof v !== "object" || !v) continue; if (!/meta|landing/.test(src)) continue; for (const [et, n] of Object.entries(v)) { if (typeof n === "number") e[et] = (e[et] ?? 0) + n; } } }
console.log("ENTONNOIR", JSON.stringify(e));
process.exit(0);
