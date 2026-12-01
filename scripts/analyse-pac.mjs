// Lecture seule : formulaire /pac — volume et qualité des leads par semaine, entonnoir des étapes. Nombres seulement.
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
const lundi = (t) => { const d = new Date(t); const j = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - j); return d.toISOString().slice(0, 10); };
const PAS_REPONDU = /^(nrp|nrp 2|lead nrp|a appeler|nouveau lead|mauvais numero|whattapp envoye|🔁 a rappeler \(nrp\)|vide|)$/;
const DEVIS = /propal|proposition|sign|devis|mandat|audit|pose/;
const snap = await db.collection("crm_leads").get();
const sem = {}; const jours = {}; let dernier = { site: 0, incomplet: 0, fb: 0 };
const rep = {}; const qual = {};
for (const d of snap.docs) {
  const x = d.data();
  if (x.deletedAt || (x.board ?? "leads") !== "leads") continue;
  const s = String(x.source ?? "");
  let c = null;
  if (/^(landing-pac-meta|simulateur-landing)/.test(s)) c = "complet";
  else if (/^site \(incomplet\)/i.test(s) && !/whatsapp|reactivation/i.test(s)) c = "incomplet";
  else if (/^formulaire-facebook/.test(s) || d.id.startsWith("fb_")) c = "fb";
  if (!c) continue;
  const t = ms(x.createdAt); if (!t) continue;
  if (c === "complet") dernier.site = Math.max(dernier.site, t); else if (c === "incomplet") dernier.incomplet = Math.max(dernier.incomplet, t); else dernier.fb = Math.max(dernier.fb, t);
  if (now - t < 16 * 86400000) { const j = new Date(t + 3600000).toISOString().slice(0, 10); (jours[j] ??= { complet: 0, incomplet: 0, fb: 0 })[c]++; }
  if (t < Date.parse("2026-09-28")) continue;
  const k = `${lundi(t)} ${c}`;
  const r = (sem[k] ??= { leads: 0, appeles: 0, repondu: 0, pasBons: 0, interesses: 0, devis: 0, signes: 0 });
  r.leads++;
  const hum = (x.notes ?? []).filter((n) => n?.kind === "statut" && /@/.test(String(n.by ?? "")) && /→/.test(String(n.text ?? "")) && !/^(Groupe|Attribué|Rangement|Importé|Restauration|🔔|🔕)/.test(String(n.text ?? "")));
  const actuel = sans(labels[x.status] ?? x.status).replace(/^🆕\s*/, "");
  const etat = [actuel, ...hum.map((n) => sans(String(n.text).split("→").pop()).trim().replace(/^🆕\s*/, ""))];
  if (!hum.length && /^(a appeler|nouveau lead|vide|)$/.test(actuel)) continue;
  r.appeles++;
  if (etat.some((e) => !PAS_REPONDU.test(e))) r.repondu++;
  if (etat.some((e) => /pas bon|pas eligible|pas interesse|pas adapte|ne donne pas suite/.test(e))) r.pasBons++;
  if (etat.some((e) => /interesse|qualifie|rdv|rappel demande|me rappel/.test(e) && !/pas interesse/.test(e))) r.interesses++;
  if (etat.some((e) => DEVIS.test(e)) || DEVIS.test(sans(labels[x.fields?.c_sxgefs] ?? x.fields?.c_sxgefs))) r.devis++;
  if (etat.some((e) => /sign/.test(e))) r.signes++;
  if ((c === "complet" || c === "incomplet") && t >= Date.parse("2026-10-01")) {
    const det = x.details ?? {};
    const bad = etat.some((e) => /pas bon|pas eligible|pas interesse|pas adapte|ne donne pas suite/.test(e));
    const good = etat.some((e) => DEVIS.test(e)) || DEVIS.test(sans(labels[x.fields?.c_sxgefs] ?? x.fields?.c_sxgefs));
    const nrp = !etat.some((e) => !PAS_REPONDU.test(e));
    const grp = good ? "BON" : bad ? "PASBON" : nrp ? "NRP" : "AUTRE";
    const res = String(det["Résultat simulation"] ?? "").split("—")[0].trim().slice(0, 14);
    for (const [q, v] of [["chauffage", det["Chauffage"]], ["echeance", det["Échéance"]], ["revenus", String(det["Revenus"] ?? "").split(" ")[0]], ["resultat", res], ["raison", x.fields?.raisonPerte], ["foyer", det["Foyer"]]]) {
      const kk = `${grp} ${q}=${v ?? "—"}`; qual[kk] = (qual[kk] ?? 0) + 1;
    }
    qual[`${grp} TOTAL`] = (qual[`${grp} TOTAL`] ?? 0) + 1;
  }
  // réponses du formulaire (site complet, 60 derniers jours) : répartition seulement
  if (c === "complet" && now - t < 60 * 86400000) {
    const det = x.details ?? {};
    for (const [q, v] of Object.entries(det)) {
      if (/nom|prenom|phone|tel|mail|adresse|address|ville|city|code|dpe|session|ip|message/i.test(sans(q))) continue;
      const kk = `${q} = ${String(v).slice(0, 30)}`; rep[kk] = (rep[kk] ?? 0) + 1;
    }
  }
}
const pc = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : "—");
console.log("DERNIER lead site complet il y a", Math.round((now - dernier.site) / 3600000), "h ; incomplet il y a", Math.round((now - dernier.incomplet) / 3600000), "h ; formulaire FB il y a", Math.round((now - dernier.fb) / 3600000), "h");
for (const [j, v] of Object.entries(jours).sort()) console.log(`JOUR ${j} complet ${v.complet} incomplet ${v.incomplet} fb ${v.fb}`);
for (const [k, r] of Object.entries(sem).sort()) console.log(`SEM ${k} : ${r.leads} leads · appelés ${r.appeles} · répondu ${r.repondu} (${pc(r.repondu, r.appeles)}) · pas bons ${r.pasBons} (${pc(r.pasBons, r.repondu)} des répondus) · intéressés ${r.interesses} · devis ${r.devis} · signés ${r.signes}`);
const ent = await db.collection("site_entonnoir").get();
for (const d of ent.docs.sort((a, b) => a.id.localeCompare(b.id))) {
  const tot = {};
  for (const [src, cnt] of Object.entries(d.data())) {
    if (!/pac|landing|simulateur|^site$/.test(src) || /reactivation|whatsapp/.test(src)) continue;
    if (typeof cnt !== "object") continue;
    for (const [k, n] of Object.entries(cnt ?? {})) tot[k] = (tot[k] ?? 0) + (Number(n) || 0);
  }
  const o = ["page", "arrivee", "q1", "q2", "q3", "coordonnees", "q4", "q5", "q6", "q7", "q8", "resultat", "creneau", "rappel", "appel"].filter((k) => tot[k] != null).map((k) => `${k}=${tot[k]}`).join(" ");
  const autres = Object.keys(tot).filter((k) => !/^(page|arrivee|q\d|coordonnees|resultat|creneau|rappel|appel)$/.test(k)).map((k) => `${k}=${tot[k]}`).join(" ");
  console.log(`ENT ${d.id} ${o} | ${autres}`);
  for (const [src, cnt] of Object.entries(d.data())) if (typeof cnt === "object") console.log(`ENTSRC ${d.id} ${src} ${Object.entries(cnt).map(([k, n]) => k + "=" + n).join(" ")}`); else console.log(`ENTSRC ${d.id} ${src}=${cnt}`);
}
for (const [k, n] of Object.entries(rep).sort((a, b) => b[1] - a[1]).slice(0, 60)) if (n >= 2) console.log(`REP ${k} : ${n}`);
for (const [k, n] of Object.entries(qual).sort()) console.log(`QUAL ${k} : ${n}`);
const ip5 = await db.collection("ip5_leads").where("createdAt", ">=", new Date("2026-11-20T00:00:00Z")).get();
const parJour = {};
for (const d of ip5.docs) { const x = d.data(); const j = new Date(ms(x.createdAt) + 3600000).toISOString().slice(0, 10); const k = `${j} ${String(x.source ?? "").slice(0, 22)} crm=${x.crmLeadId || x.crmId ? "oui" : "?"}`; parJour[k] = (parJour[k] ?? 0) + 1; }
for (const [k, n] of Object.entries(parJour).sort()) console.log(`IP5 ${k} : ${n}`);
const champs = new Set(); for (const d of ip5.docs.slice(0, 3)) for (const k of Object.keys(d.data())) if (!/name|phone|email|address|postal|city|nom/i.test(k)) champs.add(k);
console.log("IP5CHAMPS", [...champs].join(","));
