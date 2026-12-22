// Lecture seule, ponctuel (22/12) : arrivée des leads de la pub (chiffres seulement, aucun nom).
import { createRequire } from "node:module";
const admin = createRequire(new URL("../functions/package.json", import.meta.url))("firebase-admin");
admin.initializeApp();
const db = admin.firestore();
const debut = new Date("2026-12-13T23:00:00Z");
const cat = (s) => { s = String(s ?? ""); if (/^formulaire-facebook/.test(s)) return "fb"; if (/^landing-pac-meta/.test(s)) return "site-pub"; if (/^simulateur-landing/.test(s)) return "site-simu"; if (/^site \(incomplet\)/i.test(s)) return "incomplet"; if (/robot/.test(s)) return "robot"; if (/espace-client/.test(s)) return "espace"; return "autre"; };
const jour = (d) => new Date(d.getTime() + 3600e3).toISOString().slice(0, 10);
const heure = (d) => new Date(d.getTime() + 3600e3).toISOString().slice(0, 16).replace("T", " ");
const snap = await db.collection("crm_leads").where("createdAt", ">=", admin.firestore.Timestamp.fromDate(debut)).select("source", "createdAt", "deletedAt", "board").get();
const j = {}; const dernier = {};
for (const d of snap.docs) { const x = d.data(); if (x.board && x.board !== "leads") continue; const c = cat(x.source); if (["autre", "robot"].includes(c)) continue; const k = jour(x.createdAt.toDate()) + " " + c + (x.deletedAt ? "(corb)" : ""); j[k] = (j[k] ?? 0) + 1; const h = heure(x.createdAt.toDate()); if (!dernier[c] || h > dernier[c]) dernier[c] = h; }
for (const k of Object.keys(j).sort()) console.log("JOUR", k, j[k]);
console.log("DERNIER", JSON.stringify(dernier));
// dernier lead fb de tous les temps
const fb = await db.collection("crm_leads").where("source", "==", "formulaire-facebook").orderBy("createdAt", "desc").limit(1).get().catch((e) => ({ docs: [], e: e.message }));
console.log("DERNIER_FB", fb.docs[0] ? heure(fb.docs[0].data().createdAt.toDate()) : fb.e);
const ip5 = await db.collection("ip5_leads").orderBy("createdAt", "desc").limit(5).get().catch((e) => ({ docs: [], e: e.message }));
console.log("IP5_DERNIERS", JSON.stringify(ip5.docs.map((d) => [heure(d.data().createdAt.toDate()), cat(d.data().source)])), ip5.e ?? "");
const al = await db.collection("crm_meta_alertes").orderBy("createdAt", "desc").limit(5).get().catch((e) => ({ docs: [], e: e.message }));
console.log("ALERTES", JSON.stringify(al.docs.map((d) => [d.data().createdAt?.toDate ? heure(d.data().createdAt.toDate()) : "?", d.data().statut ?? d.data().status ?? d.data().etat])), al.e ?? "");
const a = (await db.doc("crm_boards/alarme_leads").get()).data() ?? {};
console.log("ALARME", JSON.stringify({ active: a.active, raison: a.raison, pauseJusqu: a.pauseJusqu, depuis: a.depuis ?? a.debut }));
const ent = await db.collection("site_entonnoir").get();
for (const d of ent.docs) { if (d.id < "2026-12-14") continue; const e = {}; for (const [src, v] of Object.entries(d.data())) { if (typeof v !== "object" || !v || !/meta|landing/.test(src)) continue; for (const [et, n] of Object.entries(v)) if (typeof n === "number") e[et] = (e[et] ?? 0) + n; } console.log("ENTONNOIR", d.id, JSON.stringify(e)); }
const cfg = (await db.doc("crm_automatismes/etat").get()).data() ?? {};
console.log("AUTOMATISMES_COUPES", JSON.stringify(Object.entries(cfg).filter(([, v]) => v === false || v?.actif === false).map(([k]) => k)));
process.exit(0);
