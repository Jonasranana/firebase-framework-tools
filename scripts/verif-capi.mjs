// Lecture seule : réglages et journal de l'API Conversions Meta. Aucun jeton, aucun nom affiché.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const cfg = (await db.doc("crm_meta_capi_config/reglages").get()).data();
console.log("CFG existe", !!cfg, "actif", cfg?.actif, "jeton", cfg?.token ? `présent (${String(cfg.token).length} car.)` : "ABSENT", "pixels", cfg?.pixels ?? "(défaut)", "ensembleFormulaire", cfg?.ensembleFormulaire ?? "(défaut)", "testCode", cfg?.testCode ? "PRÉSENT" : "non", "version", cfg?.version ?? "(défaut)");
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const log = await db.collection("crm_meta_capi_log").get();
const t = {}; const errs = {}; let dernier = 0;
for (const d of log.docs) {
  const x = d.data(); const at = ms(x.at); dernier = Math.max(dernier, at);
  const k = `${new Date(at).toISOString().slice(0, 10)} ${x.etape} ${x.evenement} pixel=${x.pixel} ok=${x.ok} test=${x.test} formulaire=${x.formulaire}`;
  t[k] = (t[k] ?? 0) + 1;
  if (!x.ok) { const r = String(x.reponse ?? "").replace(/[0-9a-f]{20,}/gi, "…").slice(0, 160); errs[r] = (errs[r] ?? 0) + 1; }
}
console.log("LOG total", log.size, "dernier", dernier ? new Date(dernier).toISOString() : "jamais");
for (const [k, n] of Object.entries(t).sort()) console.log("LOG", k, ":", n);
for (const [k, n] of Object.entries(errs)) console.log("ERR", n, k);
const snap = await db.collection("crm_leads").get();
let fb = 0, fbMarques = 0, meta = 0, qual = 0, sig = 0;
const now = Date.now();
for (const d of snap.docs) { const x = d.data(); if (now - ms(x.createdAt) > 30 * 86400000) continue; if (d.id.startsWith("fb_")) { fb++; if (x.metaCapi?.lead) fbMarques++; } if (x.fields?.vientDeMeta || /meta|facebook/i.test(String(x.source ?? ""))) meta++; if (x.metaCapi?.qualifie) qual++; if (x.metaCapi?.signe) sig++; }
console.log(`FICHES 30j : formulaire FB ${fb} (Lead envoyé ${fbMarques}) · venues de Meta ${meta} · QualifiedLead envoyés ${qual} · Purchase envoyés ${sig}`);
