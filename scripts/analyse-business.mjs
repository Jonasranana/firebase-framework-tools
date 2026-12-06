// Analyse du 6/12, 2e passage (lecture seule, chiffres seulement).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const out = { entonnoirJour: {}, crmJour: {}, ip5Jour: {}, abandons: 0 };
for (const d of (await db.collection("site_entonnoir").where("__name__", ">=", "2026-11-20").get()).docs) {
  const t = {};
  for (const [src, et] of Object.entries(d.data())) if (et && typeof et === "object") for (const [k, v] of Object.entries(et)) if (typeof v === "number") t[k] = (t[k] ?? 0) + v;
  out.entonnoirJour[d.id] = t;
}
for (const d of (await db.collection("crm_leads").where("createdAt", ">=", "2026-11-20").get()).docs) { const j = String(d.data().createdAt).slice(0, 10); out.crmJour[j] = (out.crmJour[j] ?? 0) + 1; }
try {
  const s = await db.collection("ip5_leads").orderBy("createdAt", "desc").limit(60).get();
  for (const d of s.docs) { const x = d.data(); const j = new Date(ms(x.createdAt)).toISOString().slice(0, 10); if (j >= "2026-11-20") out.ip5Jour[j] = (out.ip5Jour[j] ?? 0) + 1; }
} catch (e) { out.ip5Err = String(e.message).slice(0, 120); }
const cols = (await db.listCollections()).map((c) => c.id).filter((c) => /lead|incomplet|meta|site|entonnoir/i.test(c));
out.collections = cols;
for (const c of cols.filter((c) => /incomplet|meta_leads|fb/i.test(c))) {
  try { const s = await db.collection(c).orderBy("createdAt", "desc").limit(1).get(); out["dernier_" + c] = s.docs[0] ? new Date(ms(s.docs[0].data().createdAt)).toISOString() : null; } catch {}
}
const dep = (await db.collection("crm_meta_depenses").get()).docs.map((d) => d.data()).filter((x) => x.au >= "2026-11-01").map((x) => `${x.du}>${x.au} ${x.canal} ${x.montant}`);
out.depNov = dep.sort();
console.log("RESULTAT " + JSON.stringify(out));
