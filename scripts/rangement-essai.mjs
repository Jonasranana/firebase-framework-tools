// Lecture seule : tableau croisé de Pac Pac pour préparer le rangement (chiffres seulement).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const now = Date.now(), J = 864e5;
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const cfg = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
const lab = {}; for (const o of cfg.options?.status ?? []) lab[o.key] = o.label + (o.off ? " (cachée)" : "");
const labA = {}; for (const o of cfg.options?.attribue ?? []) labA[o.key] = o.label;
const R = { groupesConfig: (cfg.groups ?? []).map((g) => `${g.id}=${g.title}${g.archived ? " (archivé)" : ""}`), statutsConfig: Object.entries(lab).map(([k, v]) => `${k}=${v}`), attribueConfig: labA, croise: {}, videHisto: { restaurable: 0, sansHisto: 0, parDernier: {} }, ageNrp: {}, cles: {} };
const inc = (o, k, n = 1) => (o[k] = (o[k] ?? 0) + n);
const snap = await db.collection("crm_leads").get();
for (const d of snap.docs) {
  const l = d.data();
  if (l.deletedAt || (l.board || "leads") !== "leads") continue;
  const st = lab[l.status] ? l.status : `?${l.status ?? "vide"}`;
  const att = String(labA[l.fields?.attribue] ?? l.fields?.attribue ?? "-").slice(0, 10);
  inc(R.croise, `${l.group ?? "-"} | ${st} | ${att}`);
  if (!l.status || l.status === "vide" || !lab[l.status]) {
    const h = (l.notes ?? []).filter((n) => n?.kind === "statut" && /→/.test(String(n.text ?? "")) && !/^(Groupe|Attribué|Rangement|Importé|Restauration|Étape)/.test(String(n.text ?? ""))).sort((a, b) => ms(a.at) - ms(b.at));
    const dern = h.length ? String(h[h.length - 1].text).split("→").pop().trim().slice(0, 25) : "";
    if (dern && !/^vide$/i.test(dern)) { R.videHisto.restaurable++; inc(R.videHisto.parDernier, dern); } else R.videHisto.sansHisto++;
  }
  if (/nrp/.test(String(l.status))) {
    const der = Math.max(ms(l.statusChangedAt), ms(l.updatedAt)) || ms(l.createdAt);
    const a = (now - der) / J;
    inc(R.ageNrp, `${l.group} ${a < 30 ? "<30j" : a < 90 ? "30-90j" : a < 365 ? "90-365j" : ">1an"}`);
  }
  for (const k of ["status", "group"]) if (l[k] == null) inc(R.cles, "sans_" + k);
}
R.croise = Object.fromEntries(Object.entries(R.croise).sort((a, b) => b[1] - a[1]).slice(0, 90));
console.log("RESULTAT " + JSON.stringify(R));
