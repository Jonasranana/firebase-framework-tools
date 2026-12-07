// Lecture seule : leads du 30/11 au 7/12 par canal et par pub (nombres seulement, aucun nom).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const BASE = {"a_appeler": "À appeler", "rappel_demande": "Rappel demandé", "interesse": "Intéressé", "rdv_pris": "RDV pris", "vt_faite_bets": "VT faite par bets", "en_cours_bets": "En cours chez BETS", "en_cours": "en cours", "attente_docs": "Attente docs", "docs_recu": "Docs recu", "a_relancer": "A Relancer", "manque_revenu": "Manque les Revenu", "manque_info": "Manque les info", "nrp": "NRP", "nrp2": "NRP 2", "mauvais_numero": "Mauvais numéro", "pas_interesse": "Pas intéressé", "pas_eligible_revenu": "Pas éligible revenu", "pas_eligible_pac": "Pas eligible a la Pac", "panneau_solaire": "Panneau solaire", "proposition_envoyee": "Proposition envoyer", "me_rappelle": "ME RAPELLE", "instal_prevu": "Instal Prevu", "propal_praimy": "PROPAL PRAIMY A  FAIRE", "nouveau_lead": "🆕 Nouveau lead", "complique": "Compliqué", "pas_adapte": "Pas adapté", "propal_recu": "PROPAL RECU", "installer_bets": "installer bets", "pas_bon": "PAS BON", "whatsapp_envoye": "whattapp envoyé", "attente_revenus": "Attente revenus", "vt_praimy": "VT PRAIMY", "a_rap_carole": "A RAP CAROLE", "vide": ""};
const lab = { ...BASE };
const cfg = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
const visit = (v) => { if (Array.isArray(v)) for (const o of v) { if (o && typeof o === "object" && o.key && typeof o.label === "string") lab[o.key] = o.label; visit(o); } else if (v && typeof v === "object") for (const x of Object.values(v)) visit(x); };
visit(cfg);
const sans = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const PAS_REPONDU = /^(nrp|nrp 2|lead nrp|a appeler|nouveau lead|mauvais numero|whattapp envoye|🔁 a rappeler \(nrp\)|vide|)$/;
const PROPAL = /propal|proposition|sign|devis en signature|mandat|audit|pose programmee/;
const canal = (s) => { s = String(s ?? ""); if (/^formulaire-facebook/.test(s)) return "Formulaire Facebook"; if (/^site \(incomplet\)/i.test(s) && !/whatsapp|reactivation/i.test(s)) return "Site (pas finie)"; if (/^(landing-pac-meta|simulateur-landing)/.test(s)) return "Landing du site"; return null; };
const FROM = Date.parse("2026-11-29T23:00:00Z"), TO = Date.parse("2026-12-07T23:00:00Z");
const snap = await db.collection("crm_leads").get();
let nbCanal = 0, typesDate = {};
const z = () => ({ leads: 0, jamais: 0, appeles: 0, repondu: 0, pasBons: 0, interesses: 0, propals: 0, signes: 0 });
const parCanal = {}, parPub = {}, dernier = {};
for (const d of snap.docs) {
  const l = d.data();
  if (l.deletedAt || (l.board || "leads") !== "leads") continue;
  const c = canal(l.source); if (!c) continue;
  nbCanal++; typesDate[typeof l.createdAt + (l.createdAt?.toMillis ? "-ts" : "")] = (typesDate[typeof l.createdAt + (l.createdAt?.toMillis ? "-ts" : "")] ?? 0) + 1;
  const ca = l.createdAt; const t = typeof ca === "string" ? Date.parse(ca) : ca?.toMillis ? ca.toMillis() : typeof ca === "number" ? ca : NaN;
  if (t > (dernier[c] ?? 0)) dernier[c] = t;
  if (!(t >= FROM && t < TO)) continue;
  const pub = String(l.fields?.pubAnnonce || l.fields?.utm_content || l.utm_content || l.fields?.adName || "(pub inconnue)").slice(0, 60);
  for (const r of [(parCanal[c] ??= z()), (parPub[c + " · " + pub] ??= z())]) {
    r.leads++;
    const hum = (l.notes ?? []).filter((n) => n?.kind === "statut" && /@/.test(String(n.by ?? "")) && /→/.test(String(n.text ?? "")) && !/^(Groupe|Attribué|Rangement|Importé|Restauration|🔔|🔕)/.test(String(n.text ?? "")));
    const actuel = sans(lab[l.status] ?? l.status).replace(/^🆕\s*/, "");
    const etats = [actuel, ...hum.map((n) => sans(String(n.text).split("→").pop()).trim().replace(/^🆕\s*/, ""))];
    if (!hum.length && /^(a appeler|nouveau lead|vide|)$/.test(actuel)) { r.jamais++; continue; }
    r.appeles++;
    if (etats.some((e) => !PAS_REPONDU.test(e))) r.repondu++;
    if (etats.some((e) => /pas bon|pas eligible|pas interesse|pas adapte|ne donne pas suite/.test(e))) r.pasBons++;
    if (etats.some((e) => /interesse|qualifie|rdv|rappel demande|me rappel/.test(e) && !/pas interesse/.test(e))) r.interesses++;
    if (etats.some((e) => PROPAL.test(e))) r.propals++;
    if (etats.some((e) => /sign/.test(e))) r.signes++;
  }
}
console.log("FICHES TOTAL", snap.size, "· DES 3 CANAUX", nbCanal, "· DATES", Object.entries(typesDate).map(([k,v])=>k+"="+v).join(" "));
console.log("PAR CANAL (30/11 → 7/12)", Object.entries(parCanal).map(([k,v])=>"\n  "+k+" : "+Object.entries(v).map(([a,b])=>a+"="+b).join(" ")).join("") || "aucun");
console.log("PAR PUB", Object.entries(parPub).map(([k,v])=>"\n  "+k+" : "+Object.entries(v).map(([a,b])=>a+"="+b).join(" ")).join("") || "aucun");
console.log("DERNIER LEAD PAR CANAL", Object.entries(dernier).map(([k, v]) => k + " = " + new Date(v).toISOString()).join(" | ") || "aucun");
const al = (await db.doc("crm_boards/alarme_leads").get()).data() ?? {};
console.log("ALARME", JSON.stringify({ etat: al.etat, dernierLead: al.dernierLead, pauseJusqu: al.pauseJusqu, dernierMail: al.dernierMail }));
