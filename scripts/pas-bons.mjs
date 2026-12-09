// Demande de Jonas du 8/12 puis du 9/12/2026 : les prospects « pas bons » et « Déjà appelé » rangés ailleurs passent dans « Pas éligibles ».
// Étiquette, attribution et le reste inchangés. Sauvegarde dans crm_rangement/<date>-pas-bons/fiches. Nombres seulement.
// Essai à blanc tant que DRY_RUN != "false".
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");
const dry = process.env.DRY_RUN !== "false";
initializeApp();
const db = getFirestore();
const sans = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const groups = (await db.doc("crm_boards/leads").get()).get("groups") ?? [];
const gt = Object.fromEntries(groups.map((g) => [g.id, g.title]));
const opts = (await db.doc("crm_boards/leads_columns").get()).get("config.options.status") ?? [];
const lab = Object.fromEntries(opts.map((o) => [o.key, o.label]));
console.log("GROUPES :", groups.map((g) => `${g.id}=${g.title}`).join(" | "));
// Étiquettes « pas bon » : clés connues + toute étiquette dont le nom dit pas bon / pas éligible / pas intéressé / mauvais numéro / perdu.
const BASE = ["pas_bon", "pas_interesse", "pas_eligible_pac", "mauvais_numero", "o_ef1qw", "o_e4hsn", "o_vl3i2"];
const re = /pas bon|pas eligib|pas interess|mauvais num|perdu|faux num|deja appel/;
const PAS_BON = new Set([...BASE, ...opts.filter((o) => re.test(sans(o.label)) && o.key !== "pas_eligible_revenu").map((o) => o.key)]);
console.log("ETIQUETTES PAS BON :", [...PAS_BON].map((k) => `${k}=${lab[k] ?? "?"}`).join(" | "));

const snap = await db.collection("crm_leads").get();
const cible = [];
const tab = {};
for (const d of snap.docs) {
  const l = d.data();
  if ((l.board ?? "leads") !== "leads" || l.deletedAt) continue;
  if (!PAS_BON.has(l.status ?? "")) continue;
  if (l.group === "pas_eligible") continue;
  // Un rappel prévu plus tard : on ne touche pas.
  const r = Date.parse(l.rappelLe ?? "");
  if (r && r > Date.now()) { tab["(gardé : rappel prévu)"] = (tab["(gardé : rappel prévu)"] || 0) + 1; continue; }
  cible.push({ id: d.id, group: l.group ?? null });
  const k = `${gt[l.group] ?? l.group ?? "(aucun)"} / ${lab[l.status] ?? l.status}`;
  tab[k] = (tab[k] || 0) + 1;
}
for (const [k, n] of Object.entries(tab).sort((a, b) => b[1] - a[1])) console.log("  ", n, k);
console.log(`A ranger dans Pas eligibles : ${cible.length}. Mode : ${dry ? "ESSAI A BLANC" : "ECRITURE"}`);
if (!dry) {
  const jour = new Date().toISOString().slice(0, 10);
  const at = new Date().toISOString();
  const w = db.bulkWriter();
  for (const c of cible) {
    w.set(db.doc(`crm_rangement/${jour}-pas-bons/fiches/${c.id}`), { group: c.group, at });
    w.update(db.doc(`crm_leads/${c.id}`), {
      group: "pas_eligible",
      notes: FieldValue.arrayUnion({ id: Math.random().toString(36).slice(2, 12), text: `🧹 Rangement : groupe ${gt[c.group] ?? c.group ?? "?"} → Pas éligibles (pas bon ou déjà appelé)`, by: "automation", at, kind: "statut" }),
      updatedAt: Timestamp.now(),
      updatedBy: "automation",
    });
  }
  await w.close();
  let ok = 0;
  for (const c of cible) if ((await db.doc(`crm_leads/${c.id}`).get()).get("group") === "pas_eligible") ok++;
  console.log(`Relu : ${ok}/${cible.length}`);
}
