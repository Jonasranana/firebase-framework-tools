// Ponctuel (15/12, « fais la suite de l'audit, les colonnes presque vides »). Essai à blanc tant que ecrire=false.
// 1. Archive (page « Les archives de Pac Pac », restaurable, valeurs gardées dans les fiches) les colonnes presque jamais remplies
//    et lues par aucun automatisme : prévisions commerciales et « Marge CEE ».
// 2. Range en fin de tableau les colonnes du suivi des poses encore vides (Heure VT, Heure Pose, Dépôt MPR, MPR reçue).
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const ECRIRE = JSON.parse(readFileSync(new URL("./colonnes-rangement.json", import.meta.url))).ecrire === true;
const ARCHIVER = { pctReussite: "🎲 % de réussite", montantAttendu: "💶 Montant attendu", montantPondere: "📊 Montant pondéré", dateInstallPrevue: "🔧 Date prévue d'installation", datePaiementPrevue: "💰 Date prévue de paiement", c_x3pvf2: "Marge CEE" };
const EN_FIN = ["heureVt", "heurePose", "dateDepotMpr", "mprRecue"];
const ref = db.doc("crm_boards/leads_columns");
const doc = (await ref.get()).data() ?? {};
const cfg = doc.config;
if (!cfg || !Array.isArray(cfg.order) || !cfg.order.includes("name")) { console.log("ARRET : configuration introuvable"); process.exit(1); }
let order = [...cfg.order], custom = [...(cfg.custom ?? [])], deleted = [...(cfg.deleted ?? [])], trash = [...(cfg.colTrash ?? [])];
const at = new Date().toISOString(), faits = [];
for (const [key, titre] of Object.entries(ARCHIVER)) {
  const i = order.indexOf(key);
  if (i < 0) continue;
  const c = custom.find((x) => x.key === key);
  const title = cfg.titles?.[key] ?? c?.title ?? titre;
  trash = [...trash.filter((e) => e.key !== key), { key, title, kind: "archive", at, after: order[i - 1], ...(c ? { col: c } : {}) }];
  if (c) custom = custom.filter((x) => x.key !== key);
  else deleted = [...deleted.filter((k) => k !== key), key];
  order = order.filter((k) => k !== key);
  faits.push(key);
}
const deplaces = EN_FIN.filter((k) => order.includes(k));
order = [...order.filter((k) => !deplaces.includes(k)), ...deplaces];
console.log("PLAN " + JSON.stringify({ ecrire: ECRIRE, archivees: faits, enFin: deplaces, colonnesAvant: cfg.order.length, colonnesApres: order.length }));
if (!ECRIRE) process.exit(0);
await db.doc("crm_rangement/2026-12-15-colonnes").set({ fait: at, avant: cfg });
await ref.update({ "config.order": order, "config.custom": custom, "config.deleted": deleted, "config.colTrash": trash });
const relu = (await ref.get()).data().config;
console.log("RELU " + JSON.stringify({ colonnes: relu.order.length, archivees: faits.filter((k) => (relu.colTrash || []).some((e) => e.key === k && e.kind === "archive") && !relu.order.includes(k)).length, fin: relu.order.slice(-4) }));
