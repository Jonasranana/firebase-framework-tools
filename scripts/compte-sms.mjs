// Lecture seule : combien de fiches pourraient recevoir un SMS de relance « avant le 31 décembre ». Nombres seulement.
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
const snap = await db.collection("crm_leads").get();
const now = Date.now(); const c = {}; const add = (k) => (c[k] = (c[k] ?? 0) + 1);
const vus = new Set();
for (const d of snap.docs) {
  const x = d.data(); add("total");
  if (x.deletedAt || (x.board ?? "leads") !== "leads") { add("exclu corbeille/autre tableau"); continue; }
  let tel = String(x.phone ?? "").replace(/[^\d+]/g, "").replace(/^\+33/, "0").replace(/^0033/, "0");
  if (!/^0[67]\d{8}$/.test(tel)) { add("exclu pas de mobile"); continue; }
  if (vus.has(tel)) { add("exclu doublon de numéro"); continue; }
  const l = sans(labels[x.status] ?? x.status);
  const notes = sans((x.notes ?? []).map((n) => n?.text).join(" "));
  if (/sign|install|pose|chantier|termine|mandat|audit|devis en signature|vt |visite/.test(l)) { add("exclu déjà client/dossier avancé"); continue; }
  if (/perdu|pas eligible|pas bon|mauvais numero|pas interesse|locataire|appartement/.test(l)) { add("exclu perdu/pas éligible/pas bon"); continue; }
  if (/ne plus (appeler|contacter)|stop|ne pas rappeler|desinscri/.test(notes)) { add("exclu a demandé l'arrêt"); continue; }
  if (/zone h3|nous n'intervenons/.test(sans(x.details?.["Résultat simulation"]))) { add("exclu zone non couverte"); continue; }
  const age = (now - ms(x.createdAt)) / 86400000;
  vus.add(tel);
  const k = age <= 90 ? "OK moins de 3 mois" : age <= 365 ? "OK 3 à 12 mois" : "OK plus d'un an";
  add(k);
  if (/propal|proposition|interesse|rappel/.test(l)) add("  dont propal/intéressé/rappel");
  else if (/nrp/.test(l)) add("  dont NRP");
}
for (const [k, n] of Object.entries(c)) console.log("SMS", k, ":", n);
