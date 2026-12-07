// Lecture seule : chronomètre (crm_perf) AVANT (28/11–5/12) / APRÈS (depuis 6/12 18 h UTC), par personne (4 lettres) et appareil.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const snap = await getFirestore().collection("crm_perf").get();
const P = { AVANT: ["2026-11-28T00:00:00Z", "2026-12-06T00:00:00Z"], APRES: ["2026-12-06T18:00:00Z", "2099"] };
const NOMS = ["tableau-affiche", "connexion", "fiches-premieres", "recherche"];
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
const res = {};
for (const d of snap.docs) {
  const x = d.data(); const at = String(x.at ?? "");
  const per = Object.keys(P).find((k) => at >= P[k][0] && at < P[k][1]); if (!per) continue;
  const k0 = (x.email || "?").split("@")[0].slice(0, 4) + "/" + (x.appareil?.mobile ? "tel" : "ordi");
  const r = (res[k0] ??= {}); const p = (r[per] ??= { lots: 0, gelsNb: 0, gelsMs: 0, m: {} });
  p.lots++; p.gelsNb += x.gels?.nb || 0; p.gelsMs += x.gels?.ms || 0;
  for (const m of x.mesures || []) if (NOMS.includes(m.n)) (p.m[m.n] ??= []).push(m.ms);
}
for (const [k, r] of Object.entries(res).sort()) for (const per of ["AVANT", "APRES"]) {
  const p = r[per]; if (!p) { console.log("CHRONO", k, per, "aucune mesure"); continue; }
  const s = NOMS.map((n) => { const v = p.m[n]; return v?.length ? `${n}=${q(v, 0.5)}ms/p90 ${q(v, 0.9)}(${v.length})` : `${n}=-`; }).join(" ");
  console.log("CHRONO", k, per, `lots=${p.lots}`, s, `gels=${p.gelsNb}/${Math.round(p.gelsMs / 1000)}s gelsParLot=${(p.gelsNb / p.lots).toFixed(1)}`);
}
