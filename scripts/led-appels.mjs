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
  liees.push({ x, M });
}
const up = new Map(); const arr = [...cles];
await Promise.all(Array.from({ length: Math.ceil(arr.length / 30) }, (_, i) => db.collection("monday_updates").where("itemKey", "in", arr.slice(i * 30, i * 30 + 30)).get().then((s) => s.docs.forEach((d) => add(up, d.data().itemKey, d.data())))));
const sa = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

import { readFileSync } from "node:fs";
const ECRIRE = JSON.parse(readFileSync(new URL("./led-appels.json", import.meta.url))).ecrire === true;
const { FieldValue } = require("firebase-admin/firestore");
// Résultat d'appel d'un ancien tableau → étiquette de Pac Pac. Le plus « fort » l'emporte (un refus compte plus qu'un NRP).
const RES = [
  [/mauvais num/, "mauvais_numero", 9], [/pas (tres )?inter+es/, "pas_interesse", 8], [/pas el[ie]gible revenu/, "pas_eligible_pac", 7], [/pas el[ie]gible/, "pas_eligible_pac", 7],
  [/docs? recu/, "docs_recu", 6], [/attente docs/, "attente_docs", 6], [/propal/, "propal_praimy", 6], [/rdv pris/, "rdv_pris", 5], [/^interesse/, "interesse", 5], [/rappel demande/, "rappel_demande", 5],
  [/me rappel/, "me_rappelle", 4], [/nrp|injoignable/, "nrp", 3],
];
const res = (t) => RES.find(([r]) => r.test(sa(t).trim()));
const plan = [], par = {}, src = {}, how = {}, conf = {}, cre = {}; 
console.log("OUT ETIQUETTES " + JSON.stringify(lab)); console.log("OUT COLS " + JSON.stringify(Object.values(bmeta["Prospects🙂"] ?? {}).slice(0, 40)));
for (const { x, M } of liees) {
  if (x.status !== "a_appeler") continue;
  const t = tel9(x.phone); const tr = [];
  for (const m of M) for (const [c, v] of Object.entries(m.cols ?? {})) {
    const titre = bmeta[m.boardName]?.[c] ?? c;
    if (v.type !== "status" || !v.t || !/^(📞 Statut Appel|Statut|Statut Commercial)$/.test(titre)) continue;
    const r = res(v.t); if (r) tr.push({ cle: r[1], n: r[2], t: v.t, b: m.boardName, tel: !!t && (m.keys ?? []).includes("tel" + t), le: String(m.updatedAt || m.createdAt).slice(0, 10), cree: String(m.createdAt).slice(0, 7) });
  }
  if (!tr.length) continue;
  tr.sort((a, b) => b.n - a.n || b.le.localeCompare(a.le)); const g = tr[0];
  if (new Set(tr.map((q) => q.cle)).size > 1) inc(conf, [...new Set(tr.map((q) => q.cle))].join("+"));
  inc(par, lab[g.cle] ?? "?? " + g.cle); inc(src, `${g.b} = ${g.t}`); inc(how, g.tel ? "téléphone" : "nom"); inc(cre, `${g.cle} ${g.cree}`);
  plan.push({ x, g });
}
console.log("OUT PLAN " + JSON.stringify({ ecrire: ECRIRE, aAppeler: led.filter((q) => q.status === "a_appeler").length, aCorriger: plan.length }));
console.log("OUT PAR " + top(par)); console.log("OUT SRC " + top(src)); console.log("OUT HOW " + top(how)); console.log("OUT CONFLITS " + top(conf)); console.log("OUT CREE " + top(cre));
if (ECRIRE) {
  if (plan.some((q) => !lab[q.g.cle])) { console.log("OUT ARRET étiquette inconnue"); process.exit(1); }
  const at = new Date().toISOString(); const fr = (d) => d.split("-").reverse().join("/"); let n = 0;
  await db.collection("crm_rangement").doc("2026-12-23-led-etiquettes").set({ fait: at, items: plan.map((q) => ({ id: q.x.id, avant: q.x.status, statusChangedAt: q.x.statusChangedAt ?? null, apres: q.g.cle })) });
  for (const { x, g } of plan) {
    const ref = db.doc(`crm_leads/${x.id}`);
    await db.runTransaction(async (tx) => {
      const c = (await tx.get(ref)).data(); if (!c || c.status !== "a_appeler" || c.group !== "led_anciens") return;
      tx.update(ref, { status: g.cle, updatedBy: "automation", notes: FieldValue.arrayUnion({ id: Math.random().toString(36).slice(2, 12), text: `🧹 Rangement : étiquette « À appeler » → « ${lab[g.cle]} » : déjà appelé pour une pompe à chaleur, résultat « ${String(g.t).trim()} » dans l'ancien Monday (tableau ${g.b})${g.tel ? "" : ", retrouvé par le nom : à vérifier"}.`, by: "automation", at, kind: "statut" }) }); n++;
    });
  }
  let ok = 0; for (const { x, g } of plan) if ((await db.doc(`crm_leads/${x.id}`).get()).data()?.status === g.cle) ok++;
  console.log("OUT ECRIT " + JSON.stringify({ ecrites: n, relues: ok, sur: plan.length }));
}
