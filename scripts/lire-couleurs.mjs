// Lecture seule (8/12) : combien de fiches ont la couleur d'ancienneté (vert / orange / rouge) par groupe. Nombres seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const NO = new Set(["a_appeler","nouveau_lead","vide","","nrp","nrp2","mauvais_numero","pas_interesse","pas_eligible_revenu","pas_eligible_pac","pas_adapte","pas_bon","whatsapp_envoye","o_ef1qw","instal_prevu","installer_bets"]);
const iso = (v) => (v?.toDate ? v.toDate().toISOString() : typeof v === "string" ? v : v?._seconds ? new Date(v._seconds * 1000).toISOString() : "");
const now = Date.now();
const par = {};
const types = {};
for (const d of (await db.collection("crm_leads").get()).docs) {
  const l = d.data();
  if ((l.board ?? "leads") !== "leads" || l.deletedAt) continue;
  const g = l.group ?? "(aucun)";
  const p = (par[g] ??= { total: 0, couleur: 0, sansCouleurEtiquette: 0, sansDate: 0, termine: 0, vert: 0, orange: 0, rouge: 0 });
  p.total++;
  const ty = l.statusChangedAt == null ? "absent" : l.statusChangedAt.toDate ? "Timestamp" : typeof l.statusChangedAt;
  types[ty] = (types[ty] || 0) + 1;
  if (NO.has(l.status ?? "")) { p.sansCouleurEtiquette++; continue; }
  if (Object.entries(l.fields ?? {}).some(([k, v]) => k.startsWith("c_") && v === "termine")) { p.termine++; continue; }
  const t = Date.parse(iso(l.statusChangedAt) || iso(l.updatedAt) || "");
  if (!Number.isFinite(t)) { p.sansDate++; continue; }
  const j = Math.floor((now - t) / 86400000);
  p.couleur++; p[j >= 15 ? "rouge" : j >= 6 ? "orange" : "vert"]++;
}
console.log("TYPES statusChangedAt", Object.entries(types).map(([k, v]) => `${k}=${v}`).join(" "));
for (const [g, p] of Object.entries(par)) console.log("GROUPE", g, Object.entries(p).map(([k, v]) => `${k}=${v}`).join(" "));
