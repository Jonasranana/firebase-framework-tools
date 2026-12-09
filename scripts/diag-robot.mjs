// Lecture seule : le robot d'appel arrive-t-il à lire le Google Sheets ? (nombres seulement, aucun nom)
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const etat = (await db.doc("crm_boards/appels_robot_import").get()).data() ?? null;
console.log("Etat import :", etat ? JSON.stringify({ derniereLecture: etat.derniereLecture ?? null, lignes: etat.lignes ?? null, vus: (etat.vus ?? []).length }) : "aucun (jamais lu)");
const fiches = await db.collection("crm_leads").where("board", "==", "appels_robot").get();
console.log("Fiches du tableau Appels robot :", fiches.size);
