// Lecture seule : leads et visites /pac depuis le 1/12. Nombres seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const DEPUIS = Date.parse("2026-11-28T00:00:00Z");
const snap = await db.collection("crm_leads").get();
const j = {};
for (const d of snap.docs) { const x = d.data(); const t = ms(x.createdAt); if (t < DEPUIS || x.deletedAt) continue; const k = `${new Date(t + 3600000).toISOString().slice(0, 10)} ${d.id.startsWith("fb_") ? "FB" : String(x.source ?? "").slice(0, 25)}`; j[k] = (j[k] ?? 0) + 1; }
for (const [k, n] of Object.entries(j).sort()) console.log("LEAD", k, ":", n);
for (const day of ["2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"]) {
  const e = (await db.doc(`site_entonnoir/${day}`).get()).data() ?? {};
  const tot = {};
  for (const [src, c] of Object.entries(e)) { if (typeof c !== "object" || /reactivation|whatsapp|ab_/.test(src)) continue; for (const [k, n] of Object.entries(c)) tot[k] = (tot[k] ?? 0) + (Number(n) || 0); }
  console.log("ENT", day, Object.entries(tot).sort().map(([k, n]) => `${k}=${n}`).join(" "));
}
