// Lecture seule, ponctuel (22/12, Jonas : « compte les clients LED ») : quels tableaux, combien de lignes. Aucun nom de client affiché.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const LED = /led|eclair|éclair|luminaire|depot|dépôt|cee|bat-eq|relamp/i;
// 1) Tableaux Monday archivés
const boards = await db.collection("monday_boards").get();
const cibles = [];
for (const b of boards.docs) {
  const x = b.data();
  const nom = String(x.name ?? x.nom ?? "");
  if (!LED.test(nom)) continue;
  cibles.push({ id: b.id, nom, items: x.itemsCount ?? x.items_count ?? null, groupes: (x.groups ?? []).map((g) => g.title ?? g.titre).slice(0, 20), cols: (x.columns ?? []).map((c) => `${c.title}:${c.type}`).slice(0, 40) });
}
console.log("MONDAY_BOARDS", boards.size, "LED", cibles.length);
for (const c of cibles) {
  const n = await db.collection("monday_items").where("boardId", "==", c.id).count().get().catch(() => null);
  console.log("MB", JSON.stringify({ ...c, lignes: n?.data().count ?? "?" }));
}
// 2) Tableaux du CRM (hors Pac Pac)
const leads = await db.collection("crm_leads").get();
const parBoard = {};
for (const d of leads.docs) {
  const x = d.data();
  if (x.deletedAt) continue;
  const k = x.board ?? "leads";
  parBoard[k] ??= { n: 0, tel: 0, groupes: {} };
  parBoard[k].n++;
  if (String(x.phone ?? "").replace(/\D/g, "").length >= 9) parBoard[k].tel++;
  const g = x.group ?? x.groupId ?? "?";
  parBoard[k].groupes[g] = (parBoard[k].groupes[g] ?? 0) + 1;
}
console.log("CRM_BOARDS", JSON.stringify(parBoard));
const crmB = await db.collection("crm_boards").get();
console.log("CRM_BOARD_DOCS", JSON.stringify(crmB.docs.map((d) => [d.id, d.data().title ?? d.data().name ?? ""])));
// 3) Pac Pac : fiches qui parlent de LED (projet / type / source)
let ledPac = 0;
for (const d of leads.docs) { const x = d.data(); if ((x.board ?? "leads") !== "leads" || x.deletedAt) continue; if (/led|éclairage|eclairage/i.test(`${x.type ?? ""} ${x.projet ?? ""} ${x.source ?? ""}`)) ledPac++; }
console.log("PACPAC_LED", ledPac);
