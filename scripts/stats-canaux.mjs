// Lecture seule : joignabilité et devis par canal (landing du site vs formulaire Facebook). Nombres seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const labels = {};
const cfg = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
const visit = (v) => { if (Array.isArray(v)) for (const o of v) { if (o && typeof o === "object" && o.key && o.label) labels[o.key] = o.label; visit(o); } else if (v && typeof v === "object") for (const x of Object.values(v)) visit(x); };
visit(cfg);
const sans = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const now = Date.now();
const snap = await db.collection("crm_leads").get();
const canal = (x) => {
  const s = String(x.source ?? "");
  if (/^formulaire-facebook/.test(s)) return "Formulaire Facebook";
  if (/^site \(incomplet\)/i.test(s) && !/whatsapp|reactivation/i.test(s)) return "Site (demande pas finie)";
  if (/^(landing-pac-meta|simulateur-landing)/.test(s)) return "Site landing (demande complète)";
  return null;
};
const PAS_REPONDU = /^(nrp|nrp 2|lead nrp|a appeler|🆕 nouveau lead|nouveau lead|mauvais numero|whattapp envoye|vide|)$/;
const DEVIS = /propal envoy|proposition envoy|propal recu|propal reçu|sign|devis en signature|mandat|audit|pose programmee|^pose$/;
const res = {};
for (const d of snap.docs) {
  const x = d.data();
  if (x.deletedAt || (x.board ?? "leads") !== "leads") continue;
  const c = canal(x); if (!c) continue;
  const age = now - ms(x.createdAt);
  for (const [per, max] of [["14 derniers jours", 14], ["30 derniers jours", 30]]) {
    if (age > max * 86400000) continue;
    const k = `${per} | ${c}`;
    const r = (res[k] ??= { leads: 0, appeles: 0, repondu: 0, nrpSeulement: 0, mauvaisNumero: 0, jamaisAppeles: 0, pasBons: 0, interesses: 0, devis: 0, signes: 0 });
    r.leads++;
    const hum = (x.notes ?? []).filter((n) => n?.kind === "statut" && /@/.test(String(n.by ?? "")) && /→/.test(String(n.text ?? "")) && !/^(Groupe|Attribué|Rangement|Importé|Restauration|🔔|🔕)/.test(String(n.text ?? "")));
    const dest = hum.map((n) => sans(String(n.text).split("→").pop().trim()));
    const actuel = sans(labels[x.status] ?? x.status);
    const etat = [actuel, ...dest];
    if (!hum.length && /^(a appeler|🆕 nouveau lead|nouveau lead|vide|)$/.test(actuel)) { r.jamaisAppeles++; continue; }
    r.appeles++;
    const aRepondu = etat.some((e) => !PAS_REPONDU.test(e.replace(/^🆕\s*/, "")));
    if (aRepondu) r.repondu++;
    else if (etat.some((e) => /mauvais numero/.test(e))) r.mauvaisNumero++;
    else r.nrpSeulement++;
    if (etat.some((e) => /pas bon|pas eligible|pas interesse|pas adapte|ne donne pas suite/.test(e))) r.pasBons++;
    if (etat.some((e) => /interesse|qualifie|rdv|rappel demande|me rappel/.test(e) && !/pas interesse/.test(e))) r.interesses++;
    const et = sans(labels[x.fields?.c_sxgefs] ?? x.fields?.c_sxgefs);
    if (etat.some((e) => DEVIS.test(e)) || DEVIS.test(et)) { r.devis++; (r.devisPar ??= {})[[actuel, et].join(" / ")] = ((r.devisPar ?? {})[[actuel, et].join(" / ")] ?? 0) + 1; }
    if (etat.some((e) => /sign/.test(e))) r.signes++;
  }
}
const pc = (a, b) => (b ? `${Math.round((a / b) * 100)} %` : "—");
for (const [k, r] of Object.entries(res).sort()) console.log(`STAT ${k} : ${r.leads} leads · jamais appelés ${r.jamaisAppeles} · appelés ${r.appeles} · ONT RÉPONDU ${r.repondu} (${pc(r.repondu, r.appeles)} des appelés) · NRP seulement ${r.nrpSeulement} · mauvais n° ${r.mauvaisNumero} · pas bons/pas éligibles/pas intéressés ${r.pasBons} · intéressés ${r.interesses} · DEVIS ${r.devis} · signés ${r.signes} · devis = ${JSON.stringify(r.devisPar ?? {})}`);
