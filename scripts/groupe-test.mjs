// Ponctuel, LECTURE SEULE : mails du lundi et de 10 h, avant et après la correction. Nombres et noms de groupes seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const F = (await db.collection("crm_leads").get()).docs.map((d) => ({ ...d.data(), id: d.id }));
const opt = new Set((await db.collection("email_optouts").select().get()).docs.map((d) => d.id));
const noms = {}, visite = (v) => {
  if (Array.isArray(v)) for (const o of v) { if (o && typeof o === "object" && o.key && o.label) noms[o.key] = o.label; visite(o); }
  else if (v && typeof v === "object") for (const x of Object.values(v)) visite(x);
};
visite((await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {});
const g = new Map(F.map((l) => [l.id, l.group || "?"])), compte = (l) => l.reduce((o, x) => ((o[g.get(x.id)] = (o[g.get(x.id)] ?? 0) + 1), o), {});
const dixH = Date.parse("2026-12-28T09:00:00Z");
const RANG = (r) => (r.k === "creneaux" ? 0 : r.k === "dossiers" && r.poids <= 1 ? 1 : r.k === "propals" ? 2 : r.k === "retard" ? 3 : r.k === "dossiers" ? 4 : r.k === "nouveaux" ? 5 : 6);
for (const [nom, ch] of [["AVANT", "../functions/avant_priorites.js"], ["APRES", "../functions/prioritesJour.js"]]) {
  const { sections } = require(new URL(ch, import.meta.url).pathname).priorites(F, noms, dixH, opt);
  console.log("BRIEF", nom, "leads", sections.nouveaux.length, JSON.stringify(compte(sections.nouveaux)));
  const tout = ["creneaux", "retard", "dossiers", "propals", "nouveaux", "nrp"].flatMap((k) => sections[k].map((r) => ({ ...r, k })));
  for (const q of ["Carole", "Alexis", "Mebarek"]) {
    const l = tout.filter((r) => r.qui.startsWith(q)).map((r, i) => [r, i]).sort((x, y) => RANG(x[0]) - RANG(y[0]) || x[1] - y[1]).map(([r]) => r);
    console.log("BRIEF", nom, q, l.length, "les 5 premiers", l.slice(0, 5).map((r) => `${r.k}/${g.get(r.id)}`).join(" "));
  }
}
const deps = { db, logger: console, onSchedule: () => 0, google: {}, buildRawMessage: () => "", secrets: {} };
for (const [nom, ch] of [["AVANT", "../functions/avant_lundi.js"], ["APRES", "../functions/rapportLundi.js"]]) {
  const r = require(new URL(ch, import.meta.url).pathname)(deps)._rapport, { de, a } = r.semainePassee(dixH);
  const c = r.calculer({ leads: F, jours: [], depenses: [], noms, de, a });
  console.log("LUNDI", nom, new Date(de).toISOString().slice(0, 13), "recus", c.recus, "meta", c.recusMeta, "signes", c.signes, "pas appeles", c.pasAppeles);
}
process.exit(0);
