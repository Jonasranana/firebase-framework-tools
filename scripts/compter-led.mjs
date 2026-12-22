// Lecture seule, ponctuel (22/12) : clients LED installés, avec téléphone. Chiffres et libellés de statut seulement, aucun nom.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const BOARDS = ["18404989760","18407105228","18409573718","18414988790","18429823876","4294301238","5266669729","5266777107","5266840619","5432472490","5589875779","5615140187","5804824047","5881061420","5976144480","6842771017","8138273851"];
const tel9 = (s) => { const d = String(s ?? "").replace(/\D/g, ""); return d.length >= 9 ? d.slice(-9) : ""; };
const nomN = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const OUI = /install|livr|sign|pos[ée]|pay[ée]|valid|d[ée]pos|exp[ée]di|factur|termin|fait|ok\b|command/i;
const NON = /pas bon|refus|annul|perdu|nrp|recontact|rappel|plus tard|prosp|devis a faire|attente etude/i;
const items = [];
for (const b of BOARDS) {
  const s = await db.collection("monday_items").where("boardId", "==", b).get();
  for (const d of s.docs) items.push(d.data());
}
const parBoard = {};
const telParNom = {};
for (const it of items) {
  const cols = it.cols ?? {};
  let tel = "", statuts = [], dates = 0;
  for (const [k, c] of Object.entries(cols)) {
    if (c.type === "phone") tel ||= tel9(c.t ?? c.v);
    if (c.type === "status") statuts.push(c.t ?? "");
    if (c.type === "date" && /ah|exped|livr|factur/i.test(k)) dates++;
  }
  if (!tel) for (const c of Object.values(cols)) if (c.type === "text" && /\b0[1-9](?:[ .]?\d{2}){4}\b/.test(c.t ?? "")) { tel = tel9(c.t); break; }
  const n = nomN(it.name);
  if (tel && n) telParNom[n] = tel;
  const g = it.groupTitle ?? "";
  const txt = `${g} | ${statuts.join(" | ")}`;
  const installe = !NON.test(g) && (OUI.test(txt) || dates > 0 || /factur|pay|d[ée]pos|exped|install/i.test(it.boardName));
  const pb = (parBoard[it.boardName] ??= { n: 0, installe: 0, installeTel: 0, statuts: {}, groupes: {} });
  pb.n++; pb.groupes[g] = (pb.groupes[g] ?? 0) + 1;
  for (const st of statuts) if (st) pb.statuts[st] = (pb.statuts[st] ?? 0) + 1;
  if (installe) { pb.installe++; if (tel) pb.installeTel++; }
  it._k = { tel, n, installe };
}
for (const [k, v] of Object.entries(parBoard)) {
  v.statuts = Object.fromEntries(Object.entries(v.statuts).sort((a, b) => b[1] - a[1]).slice(0, 12));
  console.log("B", JSON.stringify({ tableau: k, ...v }));
}
// Uniques
const uniq = new Map();
let sansTel = 0, telRetrouve = 0;
for (const it of items) {
  if (!it._k.installe) continue;
  let tel = it._k.tel;
  if (!tel && telParNom[it._k.n]) { tel = telParNom[it._k.n]; telRetrouve++; }
  if (!tel) { sansTel++; continue; }
  uniq.set(tel, (uniq.get(tel) ?? 0) + 1);
}
const pac = await db.collection("crm_leads").get();
const telsPac = new Set(); for (const d of pac.docs) { const x = d.data(); if (!x.deletedAt) { const t = tel9(x.phone); if (t) telsPac.add(t); } }
let dansPac = 0; for (const t of uniq.keys()) if (telsPac.has(t)) dansPac++;
console.log("TOTAL", JSON.stringify({ lignes: items.length, installeesUniques: uniq.size, telRetrouveParNom: telRetrouve, installeesSansTel: sansTel, dejaDansCRM: dansPac }));
const autre = await db.doc("crm_boards/board_m18435041484").get();
console.log("CRMB", JSON.stringify({ titre: autre.data()?.title ?? autre.data()?.name ?? "", groupes: (autre.data()?.groups ?? []).map((g) => g.title) }));
