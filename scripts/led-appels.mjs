// Ponctuel (23/12, Jonas) : dans « Anciens clients LED », qui a déjà été appelé ? Lecture seule, chiffres et étiquettes seulement, aucun nom.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp(); const db = getFirestore();
const tel9 = (s) => { const d = String(s ?? "").replace(/\D/g, ""); return d.length >= 9 ? d.slice(-9) : ""; };
const FORMES = /\b(sarl|sas|sasu|eurl|sci|sa|snc|ei|eirl|ste|societe|ets|etablissements|scp|selarl|earl|gaec|association|asso|cabinet|ent|entreprise)\b/g;
const nomN = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(FORMES, " ").replace(/\s+/g, " ").trim();
const [crm, mon, cfg] = await Promise.all([db.collection("crm_leads").get(), db.collection("monday_items").select("name", "keys", "boardName", "groupTitle", "cols", "updatesCount", "createdAt", "updatedAt").get(), db.doc("crm_boards/leads_columns").get()]);
const lab = Object.fromEntries((cfg.data()?.config?.options?.status ?? []).map((o) => [o.key, o.label]));
const L = crm.docs.map((d) => ({ id: d.id, ...d.data() }));
const led = L.filter((x) => !x.deletedAt && x.group === "led_anciens");
const inc = (o, k, n = 1) => (o[k] = (o[k] ?? 0) + n);
const top = (o, n = 60, min = 1) => JSON.stringify(Object.fromEntries(Object.entries(o).filter((e) => e[1] >= min).sort((a, b) => b[1] - a[1]).slice(0, n)));
const st = {}, humain = {}, dbl = {}; 
const parTel = new Map(), parNom = new Map();
const add = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
for (const d of mon.docs) { const x = d.data(); for (const k of x.keys ?? []) if (/^tel\d{9}$/.test(k)) add(parTel, k.slice(3), x); const n = nomN(x.name); if (n.length >= 6) add(parNom, n, x); }
const crmTel = new Map(); for (const x of L) { const t = tel9(x.phone); if (t) add(crmTel, t, x); }
const boards = {}, vals = {}, groupes = {}; const c = { total: led.length, sansTel: 0, creees: 0, avecMonday: 0, avecCommentaires: 0, creeesAvecMondayParTel: 0, creeesParNomSeul: 0 };
for (const x of led) {
  const t = tel9(x.phone); const cr = /^led_/.test(x.id); if (cr) c.creees++; if (!t) c.sansTel++;
  inc(st, `${cr ? "créée" : "déplacée"} | ${lab[x.status] ?? x.status}`);
  if ((x.notes ?? []).some((n) => n.by && n.by !== "automation")) inc(humain, `${cr ? "créée" : "déplacée"} | ${lab[x.status] ?? x.status}`);
  for (const y of (t && crmTel.get(t)) || []) if (y.id !== x.id) inc(dbl, `${y.deletedAt ? "corbeille" : y.board ?? "leads"} / ${y.group} / ${lab[y.status] ?? y.status}`);
  const T = (t && parTel.get(t)) || [], N = parNom.get(nomN(x.name)) ?? []; const M = [...new Set([...T, ...N])];
  if (M.length) c.avecMonday++; if (M.some((m) => m.updatesCount > 0)) c.avecCommentaires++;
  if (cr && T.length) c.creeesAvecMondayParTel++; else if (cr && N.length) c.creeesParNomSeul++;
  if (!cr) continue;
  const vu = new Set();
  for (const m of M) { vu.add("B|" + m.boardName); vu.add(`G|${m.boardName} > ${m.groupTitle}`); for (const [k, v] of Object.entries(m.cols ?? {})) if (v.type === "status" && v.t) vu.add(`V|${m.boardName} > ${k} = ${String(v.t).slice(0, 40)}`); }
  for (const s of vu) inc(s[0] === "B" ? boards : s[0] === "G" ? groupes : vals, s.slice(2));
}
console.log("OUT TOTAL " + JSON.stringify(c)); console.log("OUT ETIQ " + top(st)); console.log("OUT HUMAIN " + top(humain)); console.log("OUT DOUBLONS " + top(dbl));
console.log("OUT BOARDS " + top(boards, 80)); console.log("OUT GROUPES " + top(groupes, 80, 2)); console.log("OUT VALEURS " + top(vals, 220, 2));
