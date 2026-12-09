// Lecture seule, ponctuel (9/12) : l'import des appels du robot fonctionne-t-il ? Nombres seulement.
import admin from "../functions/node_modules/firebase-admin/lib/index.js";
admin.initializeApp();
const db = admin.firestore();
const imp = (await db.doc("crm_boards/appels_robot_import").get()).data();
console.log("IMPORT", imp ? JSON.stringify({ vus: imp.vus?.length ?? 0, derniereLecture: imp.derniereLecture, lignes: imp.lignes }) : "aucun");
const s = await db.collection("crm_leads").where("board", "==", "appels_robot").get();
const parGroupe = {};
for (const d of s.docs) { const g = d.data().group ?? "?"; parGroupe[g] = (parGroupe[g] ?? 0) + 1; }
console.log("FICHES", s.size, JSON.stringify(parGroupe));
const etat = (await db.doc("crm_automatismes/etat").get()).data();
console.log("INTERRUPTEUR", JSON.stringify(etat?.importerAppelsRobot ?? "non choisi"));
