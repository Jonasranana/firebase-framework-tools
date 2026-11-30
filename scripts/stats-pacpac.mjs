// Lecture seule : comment les fiches de Pac Pac sont remplies (nombres et débuts de notes automatiques, aucune donnée client).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const snap = await db.collection("crm_leads").get();
const c = (o, k, n = 1) => (o[k] = (o[k] ?? 0) + n);
const kinds = {}, prefixes = {}, auteurs = {}, champs = {}, consignes = {}, statGroupe = {}, docs = {};
let actifs = 0, avecRappel = 0, rappelPasse = 0, creneau = 0, slots = 0, notesTot = 0, optoutsEmail = 0;
const auj = new Date().toISOString().slice(0, 10);
const CONS = { neplus: /ne (plus|pas) (l')?(appeler|rappeler|contacter|déranger)/i, rappelerApres: /rappeler? (apr[eè]s|en |le |à partir|la semaine|demain|lundi|mardi|mercredi|jeudi|vendredi|samedi|ce soir|cet apr)/i, vacances: /vacances|hospital|d[ée]c[ée]d|malade/i, stop: /\bstop\b|plus int[ée]ress|ne veut (plus|pas)/i, docs: /avis d'imposition|pi[eè]ce d'identit|facture|documents?/i, propal: /propal|proposition|devis/i, messagerie: /messagerie|r[ée]pondeur|pas de r[ée]ponse|nrp/i };
const optouts = new Set((await db.collection("email_optouts").select().get()).docs.map((d) => d.id));
for (const d of snap.docs) {
  const x = d.data();
  if (x.deletedAt || (x.board ?? "leads") !== "leads") continue;
  actifs++;
  c(statGroupe, `${x.group} | ${x.status}`);
  if (x.rappelLe) { avecRappel++; if (String(x.rappelLe) < auj) rappelPasse++; }
  if (x.fields?.creneauAppel) creneau++;
  if (x.fields?.premierAppel) slots++;
  for (const k of Object.keys(x.fields ?? {})) c(champs, k);
  for (const k of x.docCats ?? []) c(docs, k);
  if (x.email && optouts.has(String(x.email).trim().toLowerCase())) optoutsEmail++;
  for (const n of x.notes ?? []) {
    notesTot++;
    c(kinds, n.kind ?? "(aucun)");
    const by = String(n.by ?? "");
    c(auteurs, /@/.test(by) ? by.split("@")[0] : by || "(vide)");
    const t = String(n.text ?? "");
    const p = (t.match(/^(\S+\s?\S*\s?\S*)/)?.[1] ?? "").replace(/\d+/g, "#").slice(0, 28);
    if (n.kind !== "note" || /^[^\p{L}\d]/u.test(t)) c(prefixes, `${n.kind ?? "-"} : ${p}`);
    if (n.kind === "note" && /@/.test(by)) for (const [k, re] of Object.entries(CONS)) if (re.test(t)) c(consignes, k);
  }
}
const top = (o, n = 40) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `    ${String(v).padStart(5)}  ${k}`).join("\n");
console.log(`Fiches actives : ${actifs} · notes : ${notesTot} · rappel daté : ${avecRappel} (dont passé : ${rappelPasse}) · créneau choisi : ${creneau} · « 1er appel » rempli : ${slots} · e-mail désinscrit : ${optoutsEmail}`);
console.log("TYPES DE NOTES :\n" + top(kinds));
console.log("AUTEURS (identifiant avant @) :\n" + top(auteurs, 15));
console.log("DÉBUTS DE NOTES AUTOMATIQUES / À SYMBOLE :\n" + top(prefixes, 60));
console.log("NOTES MANUELLES CONTENANT :\n" + top(consignes));
console.log("CHAMPS REMPLIS :\n" + top(champs, 60));
console.log("DOCUMENTS RANGÉS :\n" + top(docs));
console.log("GROUPE | STATUT :\n" + top(statGroupe, 70));
