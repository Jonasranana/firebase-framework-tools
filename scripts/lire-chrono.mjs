// Lecture seule, ponctuel (17/12) : chronomètre du CRM (crm_perf), avant (7–14/12 16 h) / après (depuis le 14/12 16 h Paris), par personne (4 lettres) et appareil.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const COUPURE = "2026-12-14T15:00:00.000Z";
const snap = await getFirestore().collection("crm_perf").where("at", ">=", "2026-12-07T00:00:00.000Z").get();
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return Math.round(s[Math.min(s.length - 1, Math.floor(s.length * p))]); };
const res = {};
for (const d of snap.docs) {
  const x = d.data();
  const per = String(x.at) < COUPURE ? "avant" : "apres";
  const k0 = (x.email || "?").split("@")[0].slice(0, 4) + "/" + (x.appareil?.mobile ? "tel" : "ordi") + "/" + per;
  const p = (res[k0] ??= { lots: 0, gelsNb: 0, gelsMs: 0, m: {} });
  p.lots++; p.gelsNb += x.gels?.nb || 0; p.gelsMs += x.gels?.ms || 0;
  for (const m of x.mesures || []) { const k = m.n + (m.x === "memoire" || m.x === "serveur" || m.x === "copie" ? "[" + m.x + "]" : ""); (p.m[k] ??= []).push(m.ms); }
}
console.log("CHRONO docs", snap.size);
for (const [k, p] of Object.entries(res).sort()) {
  console.log("CHRONO", k, `lots=${p.lots} gelsParLot=${(p.gelsNb / p.lots).toFixed(1)} gelsMsParLot=${Math.round(p.gelsMs / p.lots)}`);
  for (const [n, v] of Object.entries(p.m).sort()) console.log("CHRONO   ", k, n, `med=${q(v, 0.5)} p90=${q(v, 0.9)} n=${v.length}`);
}
