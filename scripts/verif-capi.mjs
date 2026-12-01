// Lecture seule : réglages et journal de l'API Conversions Meta. Aucun jeton, aucun nom affiché.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const cfgSnap = await db.doc("crm_meta_capi_config/reglages").get(); const cfg = cfgSnap.data(); console.log("CFG modifié le", cfgSnap.updateTime?.toDate?.().toISOString(), "créé le", cfgSnap.createTime?.toDate?.().toISOString());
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

// Étiquettes changées par l'équipe sur des fiches venues de Meta depuis l'activation (nombres seulement)
const depuis = ms(cfgSnap.updateTime?.toDate?.());
const vers = {};
const vdm = (x) => x.fields?.vientDeMeta === "oui" || (x.fields?.vientDeMeta !== "non" && (/^(landing-pac-meta|simulateur-landing|formulaire-facebook)/.test(String(x.source ?? "")) || (/^site \(incomplet\)/i.test(String(x.source ?? "")) && !/whatsapp|reactivation/i.test(String(x.source ?? "")))));
for (const d of snap.docs) { const x = d.data(); if (!vdm(x)) continue; for (const n of x.notes ?? []) { if (n?.kind !== "statut" || ms(n.at) < depuis) continue; const k = String(n.text ?? "").split("→").pop().trim().slice(0, 30); vers[k] = (vers[k] ?? 0) + 1; } }
for (const [k, n] of Object.entries(vers).sort((a, b) => b[1] - a[1])) console.log("ETIQ après activation (fiche Meta) →", k, ":", n);
console.log("VIENTDEMETA", snap.docs.filter((d) => d.data().fields?.vientDeMeta).length);
// Simulation de la décision de metaCapiEtapeLead sur les fiches Meta passées en propal / intéressé depuis l'activation.
const lab = {}; const cfgCols = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
const vis = (v) => { if (Array.isArray(v)) for (const o of v) { if (o && typeof o === "object" && o.key && o.label) lab[o.key] = o.label; vis(o); } else if (v && typeof v === "object") for (const x of Object.values(v)) vis(x); };
vis(cfgCols);
const QUALIFIE = /^(interesse|rdv_pris|proposition_envoyee|propal_praimy|propal_recu|instal_prevu|vt_praimy|vt_faite_bets|en_cours_bets|installer_bets|attente_docs|docs_recu)$/;
let i = 0;
for (const d of snap.docs) {
  const x = d.data(); if (!vdm(x)) continue;
  const n = (x.notes ?? []).filter((n) => n?.kind === "statut" && ms(n.at) >= depuis && /propal|int[ée]ress|devis|sign|rdv|visite|docs/i.test(String(n.text ?? "").split("→").pop()));
  if (!n.length) continue;
  const s = String(x.status ?? ""); const l = String(lab[s] ?? s);
  const et = s === "o_yt99h" || /^\s*sign/i.test(l) ? "signe" : (QUALIFIE.test(s) || /propal|int[ée]ress|rdv|devis|visite|vt\b|docs? re/i.test(l)) ? "qualifie" : null;
  const marq = (await db.doc(`crm_meta_capi_envoyes/${d.id}_qualifie`).get()).exists;
  const sub = (await db.collection(`crm_meta_capi_envoyes/${d.id}_qualifie/destinations`).get()).size;
  console.log(`SIM fiche#${++i} board=${x.board ?? "leads"} supprimee=${!!x.deletedAt} statut=${s} libelle="${l}" etape=${et} metaCapi=${JSON.stringify(x.metaCapi ?? null)} ancienMarqueur=${marq} recus=${sub} changePar=${/@/.test(String(n[n.length-1].by ?? "")) ? "personne" : String(n[n.length-1].by ?? "").slice(0, 12)} quand=${new Date(ms(n[n.length-1].at)).toISOString()}`);
}
