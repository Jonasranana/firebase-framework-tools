// Lecture seule, ponctuel (14/12, audit demandé par Jonas) : usage du CRM, chiffres seulement, aucun nom de client.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const out = (t, o) => console.log(t + " " + JSON.stringify(o));
const ini = (e) => String(e || "?").slice(0, 4);
// A. Activité 30 jours
const depuis = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
const act = await db.collection("crm_activite").where("jour", ">=", depuis).get();
const pages = {}, pers = {};
for (const d of act.docs) {
  const x = d.data(); const p = (pers[ini(x.email)] ??= { jours: 0, min: 0, cnx: 0, ordi: 0, tel: 0 });
  p.jours++; p.min += x.minutes || 0; p.cnx += x.connexions || 0; p.ordi += x.ordi || 0; p.tel += x.tel || 0;
  for (const [k, v] of Object.entries(x.pages || {})) { const g = (pages[k] ??= { min: 0, gens: new Set() }); g.min += v; g.gens.add(ini(x.email)); }
}
out("PERSONNES", pers);
out("PAGES", Object.fromEntries(Object.entries(pages).sort((a, b) => b[1].min - a[1].min).map(([k, v]) => [k, `${v.min} min, ${v.gens.size} pers`])));
// B. Fiches
const cols = (await db.doc("crm_boards/leads_columns").get()).data() || {};
const colList = cols.columns || cols.cols || [];
const titre = Object.fromEntries((Array.isArray(colList) ? colList : []).map((c) => [c.key, c.title]));
out("COLONNES_NB", { total: Array.isArray(colList) ? colList.length : Object.keys(cols), cles: Object.keys(cols).slice(0, 10) });
const statusOpts = (Array.isArray(colList) ? colList : []).find((c) => c.key === "status")?.options || [];
const lab = Object.fromEntries(statusOpts.map((o) => [o.key, o.label]));
const groupesDoc = (await db.doc("crm_boards/leads").get()).data() || {};
const gl = Object.fromEntries((groupesDoc.groups || []).map((g) => [g.id, g.title || g.label || g.id]));
const leads = await db.collection("crm_leads").get();
const parBoard = {}, parGroupe = {}, parStatut = {}, remplis = {}, statutVieux = {};
let n = 0, corbeille = 0, sansTel = 0, sansNote = 0; const tels = new Map();
const now = Date.now();
for (const d of leads.docs) {
  const x = d.data(); const b = x.board || "leads"; parBoard[b] = (parBoard[b] || 0) + 1;
  if (b !== "leads") continue;
  if (x.deletedAt) { corbeille++; continue; }
  n++;
  const g = gl[x.group] || x.group || "?"; parGroupe[g] = (parGroupe[g] || 0) + 1;
  const s = lab[x.status] || x.status || "vide"; parStatut[s] = (parStatut[s] || 0) + 1;
  const ch = Date.parse(x.statusChangedAt || x.updatedAt || "") || 0;
  if (ch && now - ch > 60 * 86400000) statutVieux[s] = (statutVieux[s] || 0) + 1;
  for (const [k, v] of Object.entries(x.fields || {})) if (v !== "" && v != null && !(Array.isArray(v) && !v.length)) remplis[k] = (remplis[k] || 0) + 1;
  if (!x.phone) sansTel++; if (!(x.notes || []).length) sansNote++;
  const t = String(x.phone || "").replace(/\D/g, "").slice(-9); if (t.length === 9) tels.set(t, (tels.get(t) || 0) + 1);
}
out("BOARDS", parBoard);
out("PACPAC", { fiches: n, corbeille, sansTel, sansNote, telsEnDouble: [...tels.values()].filter((v) => v > 1).length });
out("GROUPES", parGroupe);
out("ETIQUETTES", Object.fromEntries(Object.entries(parStatut).sort((a, b) => b[1] - a[1])));
out("ETIQUETTES_SANS_CHANGEMENT_60J", statutVieux);
out("ETIQUETTES_JAMAIS_UTILISEES", statusOpts.filter((o) => !parStatut[o.label]).map((o) => o.label));
const rempl = (Array.isArray(colList) ? colList : []).map((c) => [c.title, Math.round(((remplis[c.key] || 0) / Math.max(1, n)) * 100) + "%", c.hidden ? "cachée" : ""]);
out("COLONNES_REMPLIES", rempl);
// C. Automatisations, menu
const autos = await db.collection("crm_automations").get();
out("AUTOMATIONS", { total: autos.size, actives: autos.docs.filter((d) => d.data().enabled !== false).length });
const et = (await db.doc("crm_automatismes/etat").get()).data() || {};
out("AUTOMATISMES_ETAT", et.actifs || et);
const side = (await db.doc("crm_boards/sidebar").get()).data() || {};
out("MENU", JSON.stringify(side.config?.menu || side.menu || {}).slice(0, 1500));
