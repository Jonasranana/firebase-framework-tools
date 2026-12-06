// Lecture seule : médianes du chronomètre (crm_perf) par période, par personne et par appareil. Chiffres seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const snap = await getFirestore().collection("crm_perf").where("at", ">=", "2026-11-21T00:00:00Z").get();
console.log(`Lots : ${snap.size}`);
const PER = [["P1 21/11-27/11", "2026-11-21", "2026-11-28"], ["P2 28/11-04/12", "2026-11-28", "2026-12-05"], ["P3 05/12-06/12 matin", "2026-12-05", "2026-12-06T12"], ["P4 06/12 apres-midi+", "2026-12-06T12", "2099"]];
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
const par = {};
for (const d of snap.docs) {
  const x = d.data(); const at = String(x.at); const per = PER.find(([, a, b]) => at >= a && at < b)?.[0]; if (!per) continue;
  const qui = (x.email || "?").split("@")[0].slice(0, 4); const app = x.appareil?.mobile ? "tel" : "ordi";
  for (const m of x.mesures || []) { if (m.n.startsWith("defilement")) continue; const k = `${m.n} · ${qui}/${app}`; ((par[k] ||= {})[per] ||= []).push(m.ms); }
  const k = `gels · ${qui}/${app}`; ((par[k] ||= {})[per] ||= []).push(x.gels?.ms || 0);
}
for (const [k, pp] of Object.entries(par).sort()) {
  console.log(`${k} : ` + PER.map(([p]) => pp[p] ? `${p.split(" ")[0]}=${q(pp[p], 0.5)}ms(n${pp[p].length},p90 ${q(pp[p], 0.9)})` : `${p.split(" ")[0]}=-`).join(" | "));
}
