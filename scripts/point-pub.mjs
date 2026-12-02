// Lecture seule : leads depuis le 1/12 midi (Paris), entonnoir /pac, journal API Conversions. Nombres seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const DEPUIS = Date.parse("2026-12-01T11:00:00Z");
const snap = await db.collection("crm_leads").get();
const par = {};
for (const d of snap.docs) {
  const x = d.data(); const t = ms(x.createdAt); if (t < DEPUIS || x.deletedAt) continue;
  const k = `${d.id.startsWith("fb_") ? "FB" : "SITE"} source=${String(x.source ?? "").slice(0, 30)} pub=${String(x.fields?.pubAnnonce ?? "—").slice(0, 45)} capiLead=${!!x.metaCapi?.lead}`;
  par[k] = (par[k] ?? 0) + 1;
}
console.log("LEADS depuis 1/12 midi :", Object.values(par).reduce((a, b) => a + b, 0));
for (const [k, n] of Object.entries(par).sort()) console.log("LEAD", k, ":", n);
const ip5 = await db.collection("ip5_leads").where("createdAt", ">=", new Date(DEPUIS)).get();
console.log("IP5_LEADS (demandes brutes du site) :", ip5.size);
for (const j of ["2026-12-01", "2026-12-02"]) {
  const e = (await db.doc(`site_entonnoir/${j}`).get()).data() ?? {};
  const tot = {};
  for (const [src, c] of Object.entries(e)) { if (typeof c !== "object" || /reactivation|whatsapp|ab_/.test(src)) continue; for (const [k, n] of Object.entries(c)) tot[k] = (tot[k] ?? 0) + (Number(n) || 0); }
  console.log("ENT", j, Object.entries(tot).sort().map(([k, n]) => `${k}=${n}`).join(" "));
}
const log = await db.collection("crm_meta_capi_log").get();
const l = {};
for (const d of log.docs) { const x = d.data(); const k = `${new Date(ms(x.at)).toISOString().slice(0, 10)} ${x.evenement} ok=${x.ok} formulaire=${x.formulaire}`; l[k] = (l[k] ?? 0) + 1; if (!x.ok) console.log("CAPI_ERR", String(x.reponse ?? "").replace(/[0-9a-f]{20,}/gi, "…").slice(0, 200)); }
console.log("CAPI total", log.size); for (const [k, n] of Object.entries(l).sort()) console.log("CAPI", k, ":", n);
