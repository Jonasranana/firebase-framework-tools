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

// Seuls les tableaux de prospection pompe à chaleur comptent (un « devis LED envoyé » n'est pas un appel pour une PAC).
const PAC = /pac pac|^prospects|prospection rentr/i;
const nomSur = (n) => n.length >= 6 && n.includes(" ");
const bmeta = Object.fromEntries((await db.collection("monday_boards").get()).docs.filter((b) => PAC.test(b.data().name)).map((b) => [b.data().name, Object.fromEntries((b.data().columns ?? []).map((k) => [k.id, k.title]))]));
const liees = []; const cles = new Set();
const ids = new Map(mon.docs.map((d) => [d.data(), d.id])); void ids;
const parDoc = new Map(); for (const d of mon.docs) parDoc.set(`${d.data().boardName}|${d.data().name}|${d.data().createdAt}`, d.id);
const idDe = (m) => parDoc.get(`${m.boardName}|${m.name}|${m.createdAt}`);
for (const x of led) {
  const t = tel9(x.phone), n = nomN(x.name);
  const M = [...new Set([...((t && parTel.get(t)) || []), ...(nomSur(n) ? parNom.get(n) ?? [] : [])])].filter((m) => PAC.test(m.boardName));
  const k = M.filter((m) => m.updatesCount > 0).map(idDe).filter(Boolean); k.forEach((v) => cles.add(v));
  liees.push({ x, M, k });
}
const up = new Map(); const arr = [...cles];
await Promise.all(Array.from({ length: Math.ceil(arr.length / 30) }, (_, i) => db.collection("monday_updates").where("itemKey", "in", arr.slice(i * 30, i * 30 + 30)).get().then((s) => s.docs.forEach((d) => add(up, d.data().itemKey, d.data())))));
const sa = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const REGLES = [["mauvais_numero", /mauvais num|faux num|num\w* (non attribu|faux|incorrect|errone)|plus attribue|numero invalide/], ["pas_interesse", /pas (du tout )?interes|plus interes|ne veut pas|refus|stop\b|ne (plus|pas) (r?appeler|contacter)/], ["pas_eligible_pac", /pas eligible|non eligible|ineligible|appartement|locataire|deja (une |equipe\w* d.une )?(pac|pompe)/], ["me_rappelle", /rappel|me rappel/], ["nrp", /\bnrp\b|repond pas|repondeur|messagerie|injoignable|raccroche/], ["interesse", /interesse/]];
const cla = (t) => REGLES.find(([, r]) => r.test(sa(t)))?.[0] ?? "";
const vals = {}, cols = {}, txt = {}, dates = {}, crmTxt = {}, sit = {}; let comm = 0;
for (const { x, M, k } of liees) {
  const vu = new Set();
  for (const m of M) for (const [c, v] of Object.entries(m.cols ?? {})) if (v.type === "status" && v.t) vu.add(`${m.boardName} > ${bmeta[m.boardName]?.[c] ?? c} = ${String(v.t).slice(0, 40)}`);
  for (const v of vu) inc(vals, v);
  const U = k.flatMap((q) => up.get(q) ?? []); if (U.length) comm++;
  const cl = new Set(U.map((u) => cla(u.text)).map((q) => q || "autre")); for (const q of cl) inc(txt, q);
  const der = U.map((u) => u.at).sort().pop(); if (der) inc(dates, der.slice(0, 7));
  if (x.status === "a_appeler") { const h = (x.notes ?? []).filter((n) => n.by && n.by !== "automation"); if (h.length) { const l = h.sort((a, b) => String(a.at).localeCompare(String(b.at))).pop(); inc(crmTxt, `${/^led_/.test(x.id) ? "créée" : "déplacée"} | ${l.kind} | ${/@/.test(l.by) ? "personne" : "import/" + String(l.by).length} | ${cla(l.text) || "autre"}`); } }
  if (M.length) inc(sit, x.status);
}
console.log("OUT TOTAL " + JSON.stringify({ led: led.length, avecTableauPAC: liees.filter((l) => l.M.length).length, avecCommentairePAC: comm }));
console.log("OUT SIT " + top(sit)); console.log("OUT VALEURS " + top(vals, 200)); console.log("OUT TEXTES " + top(txt)); console.log("OUT DATES " + top(dates)); console.log("OUT CRMTXT " + top(crmTxt));
