// Lecture seule : état des cases du Dossier RGE (ids, coché, nombre de fichiers, statut de vérification).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const d = (await getFirestore().doc("crm_boards/dossier_rge").get()).data() ?? {};
const ids = new Set([...Object.keys(d.etapes ?? {}), ...Object.keys(d.fichiers ?? {}), ...Object.keys(d.verifs ?? {})]);
for (const id of [...ids].sort()) {
  const e = d.etapes?.[id]; const f = d.fichiers?.[id] ?? []; const v = d.verifs?.[id];
  console.log("ETAT", id, "| fait=" + !!e?.fait, (e?.quand ?? "").slice(0, 10), "| fichiers=" + f.length, "| verif=" + (v?.statut ?? "-"), "| encours=" + (d.enCours?.[id] ? "oui" : "-"));
}
