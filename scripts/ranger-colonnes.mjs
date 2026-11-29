// Range les colonnes de Pac Pac (accord de Jonas, 29/11/2026) : nouvel ordre + 11 colonnes archivées
// (masquées, valeurs gardées, remises en un clic depuis « Les archives de Pac Pac »).
// Copie de sauvegarde de l'ancienne configuration : crm_boards/leads_columns_sauvegarde_20261129.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const ref = db.doc("crm_boards/leads_columns");
const ORDRE = ["name", "noteLead", "status", "rappelRdv", "phone", "attribue", "appels", "c_sxgefs", "docs",
  "cp", "zoneCalc", "chauffageSite", "tranche", "foyerSite", "surface", "typeDemande",
  "email", "dernierMail", "mailAuto",
  "zoneProfil", "refPraimy", "primeCee", "mprPraimy", "margeNette", "dateDepotMpr", "mprRecue", "heureVt", "heurePose",
  "pctReussite", "montantAttendu", "montantPondere",
  "source", "type", "premierContact", "creation", "maj"];
const ARCHIVER = { chauffage: "🔥 Chauffage", foyerCalc: "👨‍👩‍👧 Foyer (Calcul)", revenuFiscal: "💰 Revenu fiscal (Calcul)", profilAides: "🎨 Profil aides (Calcul)", opportunite: "🎯 Opportunité", prenom: "🙋 Prénom (Auto)", region: "🗺️ Région", projet: "🔧 Projet", dateInstallPrevue: "🔧 Date prévue d'installation", datePaiementPrevue: "💰 Date prévue de paiement", c_x3pvf2: "Marge CEE" };
await db.runTransaction(async (tx) => {
  const snap = await tx.get(ref);
  const data = snap.data() ?? {};
  const cfg = data.config ?? {};
  const sauve = db.doc("crm_boards/leads_columns_sauvegarde_20261129");
  if (!(await tx.get(sauve)).exists) tx.set(sauve, { ...data, sauvegardeLe: new Date().toISOString() });
  const ancien = cfg.order ?? [];
  const now = new Date().toISOString();
  let custom = [...(cfg.custom ?? [])];
  const deleted = new Set(cfg.deleted ?? []);
  const trash = [...(cfg.colTrash ?? [])];
  for (const [key, title] of Object.entries(ARCHIVER)) {
    if (trash.some((e) => e.key === key)) continue;
    const c = custom.find((x) => x.key === key);
    trash.push({ key, title: cfg.titles?.[key] ?? title, kind: "archive", at: now, after: ancien[ancien.indexOf(key) - 1] ?? "name", ...(c ? { col: JSON.parse(JSON.stringify(c)) } : {}) });
    if (c) custom = custom.filter((x) => x.key !== key);
    else deleted.add(key);
  }
  const garde = new Set([...ORDRE, ...ancien]);
  // Colonnes encore présentes mais absentes de ORDRE (ajoutées entre-temps) : gardées à la fin.
  const reste = ancien.filter((k) => !ORDRE.includes(k) && !(k in ARCHIVER));
  const order = [...ORDRE, ...reste];
  tx.update(ref, { "config.order": order, "config.custom": custom, "config.deleted": [...deleted], "config.colTrash": trash });
  console.log(`Ordre : ${order.length} colonnes. Archivées : ${Object.keys(ARCHIVER).length}. Gardées en plus à la fin : ${reste.join(",") || "aucune"}. (${garde.size})`);
});
const apres = (await ref.get()).data().config;
console.log("ORDRE:", apres.order.join(","));
console.log("ARCHIVES:", apres.colTrash.filter((e) => e.kind === "archive").map((e) => e.key).join(","));
