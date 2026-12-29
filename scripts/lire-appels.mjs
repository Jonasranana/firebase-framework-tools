// Ponctuel, lecture seule : réponses d'appel notées sur 30 jours. Nombres et étiquettes seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const sans = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** La réponse écrite dans une ligne de l'historique ; vide si la ligne ne parle pas d'un appel. */
function reponseDe(text) {
  const t = sans(text);
  if (/^\S*\s*appel : /.test(t)) return /pas de reponse/.test(t) ? "pasrep" : /a rappeler/.test(t) ? "rappeler" : /client joint/.test(t) ? "oui" : /client rappele/.test(t) ? "autre" : "";
  if (/rappel fait/.test(t)) return "autre";
  // « Groupe : … → … », « Ville : … → … », et les changements en masse (« Groupe → … », « Statut → … ») : pas un appel.
  const i = t.indexOf(" → ");
  if (i < 0 || t.slice(0, i).includes(" : ") || /^(groupe|statut)$/.test(t.slice(0, i).trim())) return "";
  const e = t.slice(i + 3);
  // Remis dans la file sans appel.
  if (/a rappeler \(nrp\)|^a appeler/.test(e)) return "";
  if (/pas interess|mauvais numero|pas eligible|pas bon|perdu|plus interesse/.test(e)) return "non";
  if (/\bnrp\b|pas de reponse|sans reponse/.test(e)) return "pasrep";
  if (/rapp?el/.test(e)) return "rappeler";
  return /interess|client qualifi/.test(e) ? "oui" : "";
}


const cols = (await db.doc("crm_boards/leads_columns").get()).data() ?? {};
const noms = new Set(["NRP", "NRP 2"]);
const voir = (x) => { if (Array.isArray(x)) x.forEach(voir); else if (x && typeof x === "object") { if (typeof x.label === "string" && typeof x.key === "string") noms.add(x.label.trim()); Object.values(x).forEach(voir); } };
voir(cols);
const depuis = Date.now() - 30 * 86400000, oui = {}, non = {}, qui = {}, jours = {};
let autres = 0;
for (const d of (await db.collection("crm_leads").get()).docs) {
  const l = d.data();
  if (l.deletedAt) continue;
  for (const n of l.notes ?? []) {
    if (n.kind !== "statut" || !String(n.by ?? "").includes("@") || !(Date.parse(n.at) >= depuis)) continue;
    const r = reponseDe(String(n.text)), e = String(n.text).split(" → ")[1]?.trim() ?? "";
    if (r) { const k = r + " < " + (noms.has(e) ? e : /Appel : /.test(n.text) ? "ligne Appel" : "autre texte"); oui[k] = (oui[k] ?? 0) + 1; const p = String(n.by).slice(0, 4); qui[p] = (qui[p] ?? 0) + 1; const j = n.at.slice(5, 10); jours[j] = (jours[j] ?? 0) + 1; }
    else if (noms.has(e) && !String(n.text).split(" → ")[0].includes(" : ")) non[e] = (non[e] ?? 0) + 1;
    else autres++;
  }
}
console.log("COMPTE", JSON.stringify(oui)); console.log("IGNORE", JSON.stringify(non), "autres lignes", autres); console.log("QUI", JSON.stringify(qui)); console.log("JOURS", JSON.stringify(jours));
process.exit(0);
