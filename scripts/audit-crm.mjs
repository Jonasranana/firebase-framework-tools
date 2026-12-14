// Lecture seule, ponctuel (14/12, audit demandé par Jonas) : usage du CRM, chiffres seulement, aucun nom de client.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const out = (t, o) => console.log(t + " " + JSON.stringify(o));
const ini = (e) => String(e || "?").slice(0, 4);
// B. Fiches
const cols = ((await db.doc("crm_boards/leads_columns").get()).data() || {}).config || {};
const colList = cols.custom || [];
const titre = Object.fromEntries((Array.isArray(colList) ? colList : []).map((c) => [c.key, c.title]));
out("COLONNES_CFG", { ajoutees: colList.length, ordre: (cols.order || []).length, supprimees: (cols.deleted || []).length, corbeille: (cols.colTrash || []).length, titres: cols.titles || {}, ajouteesTitres: colList.map((c) => [c.key, c.title, c.type]) });
const statusOpts = (cols.options || {}).status || [];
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
  const tv = (v) => (v?.toDate ? v.toDate().getTime() : Date.parse(v || "") || 0); const ch = tv(x.statusChangedAt) || tv(x.updatedAt);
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
out("ETIQUETTES_NB", statusOpts.length);
const rempl = Object.entries(remplis).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, Math.round((v / Math.max(1, n)) * 100) + "%"]);
out("COLONNES_REMPLIES", rempl);
// C. Automatisations, menu
const autos = await db.collection("crm_automations").get();
out("AUTOMATIONS", { total: autos.size, actives: autos.docs.filter((d) => d.data().enabled !== false).length });
const et = (await db.doc("crm_automatismes/etat").get()).data() || {};
out("AUTOMATISMES_ETAT", et.actifs || et);
const side = ((await db.doc("crm_boards/sidebar").get()).data() || {}).config || {};
out("MENU", { menu: (side.menu || []).map((g) => [g.titre || g.title || g.id, (g.items || g.ids || []).length]), cles: Object.keys(side), items: (side.items || []).filter((x) => !x.trashedAt).map((x) => [x.label || x.title || x.id, x.kind || "", x.hidden ? "cachée" : ""]) });
