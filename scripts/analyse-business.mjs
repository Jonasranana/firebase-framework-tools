// Analyse du 6/12 (lecture seule, chiffres seulement, aucun nom).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { estFrais } = require("../functions/prioritesJour.js");
initializeApp();
const db = getFirestore();
const now = Date.now(), J = 864e5, H = 36e5;
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const sans = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const cfg = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
const lab = {}; for (const o of cfg.options?.status ?? []) lab[o.key] = o.label;
const labA = {}; for (const o of cfg.options?.attribue ?? []) labA[o.key] = o.label;
const labE = {}; for (const o of cfg.options?.c_sxgefs ?? []) labE[o.key] = o.label;
const grp = {}; for (const g of cfg.groups ?? []) grp[g.id ?? g.key] = g.title ?? g.label;
const canal = (s) => { s = String(s ?? ""); if (/^formulaire-facebook/.test(s)) return "fb"; if (/^site \(incomplet\)/i.test(s) && !/whatsapp|reactivation/i.test(s)) return "incomplet"; if (/^(landing-pac-meta|simulateur-landing)/.test(s)) return "landing"; if (/whatsapp|reactivation/i.test(s)) return "reactivation"; if (!s) return "vide"; if (/monday|import/i.test(s)) return "import"; return "autre:" + s.slice(0, 18); };
const hum = (n) => /@/.test(String(n?.by ?? "")) && !/^(automation|assistant|import)/i.test(String(n?.by ?? ""));
const AUTO = /^(Groupe|Attribué|Rangement|Importé|Restauration|🔔|🔕|Étape : vide)/;
const snap = await db.collection("crm_leads").get();
const L = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((l) => !l.deletedAt && (l.board || "leads") === "leads");
const R = {};
const inc = (o, k, n = 1) => (o[k] = (o[k] ?? 0) + n);
const med = (a) => { a = a.filter((x) => x >= 0).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };
// 1. Leads par canal et par semaine (10 semaines)
R.semaines = {};
for (const l of L) { const t = ms(l.createdAt); if (now - t > 70 * J) continue; const w = new Date(t - ((new Date(t).getUTCDay() + 6) % 7) * J).toISOString().slice(0, 10); R.semaines[w] ??= {}; inc(R.semaines[w], canal(l.source)); }
// 2. Rapidité du premier appel (leads pub, 60 j) + jamais appelés
const vit = {}; R.premierAppel = {}; R.jamaisTouchesFrais = 0; R.frais = 0;
for (const l of L) {
  const c = canal(l.source); const t = ms(l.createdAt);
  const notes = (l.notes ?? []).filter((n) => n && n.kind === "statut" && hum(n) && !AUTO.test(String(n.text ?? "")));
  if (estFrais(l, now)) { R.frais++; if (!notes.length) R.jamaisTouchesFrais++; }
  if (!["fb", "landing", "incomplet"].includes(c) || now - t > 60 * J) continue;
  const p = Math.min(...notes.map((n) => ms(n.at)).filter(Boolean));
  const o = (R.premierAppel[c] ??= { n: 0, jamais: 0, moins1h: 0, moins4h: 0, memeJour: 0, plus24h: 0 });
  o.n++;
  if (!isFinite(p)) { o.jamais++; continue; }
  const d = (p - t) / H; (vit[c] ??= []).push(d);
  if (d < 1) o.moins1h++; if (d < 4) o.moins4h++; if (d < 24) o.memeJour++; else o.plus24h++;
  const h = Number(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "numeric" }).format(t));
  inc((R.heureArrivee ??= {}), h < 9 ? "avant9h" : h < 12 ? "9-12" : h < 14 ? "12-14" : h < 18 ? "14-18" : h < 21 ? "18-21" : "apres21");
  const wd = new Date(t).getUTCDay(); if (wd === 0 || wd === 6) inc(R, "arriveesWeekend");
}
for (const c in vit) R.premierAppel[c].medianeHeures = Math.round(med(vit[c]) * 10) / 10;
// 3. Entonnoir par canal depuis le 1/10 (même logique que statsCanaux)
const PAS_REP = /^(nrp|nrp 2|lead nrp|a appeler|nouveau lead|mauvais numero|whattapp envoye|🔁 a rappeler \(nrp\)|vide|)$/;
const PROPAL = /propal|proposition|sign|devis en signature|mandat|audit|pose programmee/;
R.entonnoir = {};
for (const l of L) {
  const c = canal(l.source); if (!["fb", "landing", "incomplet"].includes(c)) continue;
  const t = ms(l.createdAt); if (t < Date.parse("2026-10-01")) continue;
  const mois = new Date(t).toISOString().slice(0, 7);
  const r = (R.entonnoir[c + " " + mois] ??= { leads: 0, jamais: 0, repondu: 0, nrpSeul: 0, pasBons: 0, interesses: 0, propals: 0, signes: 0 });
  r.leads++;
  const h = (l.notes ?? []).filter((n) => n?.kind === "statut" && hum(n) && /→/.test(String(n.text ?? "")) && !AUTO.test(String(n.text ?? "")));
  const actuel = sans(lab[l.status] ?? l.status).replace(/^🆕\s*/, "");
  const etats = [actuel, ...h.map((n) => sans(String(n.text).split("→").pop()).trim().replace(/^🆕\s*/, ""))];
  if (!h.length && /^(a appeler|nouveau lead|vide|)$/.test(actuel)) { r.jamais++; continue; }
  if (etats.some((e) => !PAS_REP.test(e))) r.repondu++; else r.nrpSeul++;
  if (etats.some((e) => /pas bon|pas eligible|pas interesse|pas adapte|ne donne pas suite/.test(e))) r.pasBons++;
  if (etats.some((e) => /interesse|qualifie|rdv|rappel demande|me rappel/.test(e) && !/pas interesse/.test(e))) r.interesses++;
  if (etats.some((e) => PROPAL.test(e)) || PROPAL.test(sans(labE[l.fields?.c_sxgefs] ?? ""))) r.propals++;
  if (etats.some((e) => /sign/.test(e))) r.signes++;
}
// 4. Raisons « pas bon » des leads pub (étiquette actuelle)
R.etiquettesPub = {};
for (const l of L) { const c = canal(l.source); if (!["fb", "landing", "incomplet"].includes(c) || ms(l.createdAt) < Date.parse("2026-10-01")) continue; inc(R.etiquettesPub, sans(lab[l.status] ?? l.status).slice(0, 30)); }
// 5. Tout le tableau : par groupe et par étiquette, rappels en retard, dossiers
R.groupes = {}; R.etiquettes = {}; R.attribues = {};
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(now);
R.rappelsRetard = { "1-14j": 0, "15j+": 0 }; R.signes = { total: 0, sansMarge: 0, margeSomme: 0, margeN: 0, installes: 0, sansAction14j: 0 };
for (const l of L) {
  inc(R.groupes, grp[l.group] ?? l.group ?? "?");
  const e = sans(lab[l.status] ?? l.status).slice(0, 30); inc(R.etiquettes, e);
  inc(R.attribues, String(labA[l.fields?.attribue] ?? l.fields?.attribue ?? "personne").slice(0, 12));
  const rp = String(l.rappelLe || "").slice(0, 10);
  if (rp && rp < today && !/sign|install|pas |perdu|mauvais/.test(e)) { const d = (Date.parse(today) - Date.parse(rp)) / J; inc(R.rappelsRetard, d <= 14 ? "1-14j" : "15j+"); }
  if (/sign|install/.test(e) || /sign/.test(sans(labE[l.fields?.c_sxgefs]))) {
    R.signes.total++; if (/install/.test(e)) R.signes.installes++;
    const m = Number(String(l.fields?.margeNette ?? "").replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3})/g, "").replace(",", "."));
    if (m > 0) { R.signes.margeSomme += m; R.signes.margeN++; } else R.signes.sansMarge++;
    if (now - Math.max(ms(l.statusChangedAt), ms(l.updatedAt)) > 14 * J && !/install/.test(e)) R.signes.sansAction14j++;
  }
}
// 6. Signés par mois et par canal (date de passage en signé)
R.signesParMois = {};
for (const l of L) for (const n of l.notes ?? []) if (n?.kind === "statut" && /→[^→]*sign/i.test(sans(n.text))) { inc(R.signesParMois, new Date(ms(n.at)).toISOString().slice(0, 7) + " " + canal(l.source)); break; }
// 7. Dépenses Meta
R.depenses = {};
for (const d of (await db.collection("crm_meta_depenses").get()).docs) { const x = d.data(); inc(R.depenses, String(x.du).slice(0, 7) + " " + x.canal, Number(x.montant) || 0); }
R.depensesDernier = (await db.collection("crm_meta_depenses").get()).docs.map((d) => d.data().au).sort().pop();
// 8. Entonnoir du site (30 j)
R.site = {};
for (const d of (await db.collection("site_entonnoir").where("__name__", ">=", new Date(now - 30 * J).toISOString().slice(0, 10)).get()).docs) {
  for (const [src, et] of Object.entries(d.data())) if (et && typeof et === "object") for (const [k, v] of Object.entries(et)) if (typeof v === "number") inc(R.site, k, v);
}
// 9. Alarme et brief
R.alarme = (await db.doc("crm_boards/alarme_leads").get()).data() ?? {};
delete R.alarme.paiementSujet; delete R.alarme.paiementsVus; delete R.alarme.pausePar;
R.total = L.length;
console.log("RESULTAT " + JSON.stringify(R));
