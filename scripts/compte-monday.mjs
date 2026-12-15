// Lecture seule, ponctuel (15/12) : la copie de Monday dans le CRM est-elle complète ? Chiffres seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const st = (await db.doc("monday_archive_state/main").get()).data() || {};
const c = async (n) => (await db.collection(n).count().get()).data().count;
const items = await db.collection("monday_items").select("complete", "files").get();
let incomplets = 0, fichiers = 0, fichiersCopies = 0;
for (const d of items.docs) { if (d.get("complete") === false) incomplets++; for (const f of d.get("files") || []) { fichiers++; if (String(f.url || "").includes("firebasestorage")) fichiersCopies++; } }
const ups = await db.collection("monday_updates").select("files").get();
let fU = 0, fUc = 0; for (const d of ups.docs) for (const f of d.get("files") || []) { fU++; if (String(f.url || "").includes("firebasestorage")) fUc++; }
const plus = Object.fromEntries(Object.entries(st).filter(([k, v]) => typeof v !== "object" || v === null).slice(0, 12));
console.log("MONDAY " + JSON.stringify({ tableaux: await c("monday_boards"), lignes: items.size, lignesIncompletes: incomplets, commentaires: ups.size, fichiersLignes: fichiers, copies: fichiersCopies, fichiersCommentaires: fU, copiesCommentaires: fUc, etat: plus }));
