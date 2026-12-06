// Rangement de Pac Pac (« gère tout ça, l'orga de Pac Pac est primordiale » — Jonas, 6/12).
// ECRIRE=oui pour écrire ; sinon essai à blanc. Sauvegarde de chaque champ changé dans
// crm_rangement/2026-12-06 (serveur seulement) pour pouvoir tout remettre. Aucun nom dans les journaux.
//  1. « 0/ Contacts » sans étiquette → « À appeler » (file des 30 contacts du matin de Mebarek).
//  2. NRP / NRP 2 / Lead NRP du groupe « NRP » sans nouvelle depuis plus de 30 jours → groupe « 🗄️ NRP de plus de 30 jours ».
//  3. Dossiers avancés encore attribués à Mebarek → Carole (règle de Jonas : Mebarek ne fait que les premiers appels).
//  4. Perdus / pas bons dans un groupe d'appel → « Pas éligibles ».
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const ECRIRE = process.env.ECRIRE === "oui";
const now = Date.now(), J = 864e5;
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const cfg = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
const lab = {}; for (const o of cfg.options?.status ?? []) lab[o.key] = o.label;
const labA = {}; for (const o of cfg.options?.attribue ?? []) labA[o.key] = o.label;
const nomAtt = (v) => String(labA[v] ?? v ?? "");
const NOUVEAU_GROUPE = { id: "nrp_anciens", title: "🗄️ NRP de plus de 30 jours", color: "#7f8794" };
const NRP = ["nrp", "nrp2", "o_5pmg9"];
const AVANCE = ["rdv_pris", "interesse", "attente_docs", "docs_recu", "o_pmbqz", "o_z95tk", "proposition_envoyee", "propal_recu", "o_yt99h", "installer_bets", "a_rap_carole", "en_cours_bets", "vt_faite_bets", "vt_praimy", "instal_prevu", "manque_revenu", "manque_info", "attente_revenus"];
const PERDU = ["o_ef1qw", "o_e4hsn", "pas_interesse", "pas_eligible_pac", "mauvais_numero"];
const APPEL = ["nrp", "mebarek", "contacts", "nouveaux"];
const groupeTitre = { nouveaux: "📥 Nouveaux leads", contacts: "0/ Contacts", mebarek: "1/ Leads Mebarek", nrp: "NRP", pas_eligible: "Pas éligibles", nrp_anciens: NOUVEAU_GROUPE.title };

const snap = await db.collection("crm_leads").get();
const ops = [];
const compte = { etiquette: 0, nrpAnciens: 0, versCarole: 0, versPasEligibles: 0 };
for (const d of snap.docs) {
  const l = d.data();
  if (l.deletedAt || (l.board || "leads") !== "leads") continue;
  const patch = {}, avant = {}, lignes = [];
  const st = l.status ?? "";
  if (l.group === "contacts" && (!st || st === "vide" || (!lab[st] && st !== "o_rappel_nrp"))) {
    patch.status = "a_appeler"; avant.status = st; lignes.push(`Statut : vide → À appeler`); compte.etiquette++;
  }
  const derniere = Math.max(ms(l.statusChangedAt), ms(l.updatedAt)) || ms(l.createdAt);
  if (l.group === "nrp" && NRP.includes(st) && now - derniere > 30 * J && !(String(l.rappelLe || "") >= new Date(now).toISOString().slice(0, 10))) {
    patch.group = "nrp_anciens"; avant.group = l.group; lignes.push(`Groupe : NRP → ${NOUVEAU_GROUPE.title}`); compte.nrpAnciens++;
  }
  if (AVANCE.includes(st) && /meba/i.test(nomAtt(l.fields?.attribue))) {
    patch["fields.attribue"] = "Carole"; avant["fields.attribue"] = l.fields?.attribue ?? ""; lignes.push("Attribué à : Mebarek → Carole (dossier avancé)"); compte.versCarole++;
  }
  if (PERDU.includes(st) && APPEL.includes(l.group ?? "")) {
    patch.group = "pas_eligible"; avant.group = l.group; lignes.push(`Groupe : ${groupeTitre[l.group] ?? l.group} → Pas éligibles`); compte.versPasEligibles++;
  }
  if (lignes.length) ops.push({ id: d.id, patch, avant, lignes });
}
console.log("ESSAI", ECRIRE ? "non" : "oui", "FICHES", ops.length, "DETAIL", JSON.stringify(compte));
if (!ECRIRE) process.exit(0);

// Groupe ajouté d'abord (sinon une fiche au groupe inconnu s'afficherait dans le premier groupe).
const gref = db.doc("crm_boards/leads");
const gdoc = (await gref.get()).data() ?? {};
const groups = Array.isArray(gdoc.groups) ? gdoc.groups : null;
console.log("GROUPES", groups ? groups.length : "absents");
if (!groups) { console.log("ARRET : liste des groupes introuvable, rien écrit"); process.exit(1); }
if (!groups.some((g) => g.id === NOUVEAU_GROUPE.id)) {
  const i = groups.findIndex((g) => g.id === "pas_eligible");
  const next = [...groups]; next.splice(i >= 0 ? i : next.length, 0, NOUVEAU_GROUPE);
  await gref.update({ groups: next });
}
// Sauvegarde, puis écritures signées « automation » (aucune autre automatisation déclenchée).
const sauve = db.collection("crm_rangement").doc("2026-12-06");
await sauve.set({ fait: new Date().toISOString(), regles: "contacts vides → À appeler ; NRP > 30 j → nrp_anciens ; avancés Mebarek → Carole ; perdus → Pas éligibles", n: ops.length });
for (let i = 0; i < ops.length; i += 400) await sauve.collection("fiches").doc(String(i / 400)).set({ items: ops.slice(i, i + 400).map((o) => ({ id: o.id, avant: o.avant })) });
const w = db.bulkWriter();
const at = new Date().toISOString();
for (const o of ops)
  w.update(db.doc(`crm_leads/${o.id}`), {
    ...o.patch,
    notes: FieldValue.arrayUnion(...o.lignes.map((t) => ({ id: Math.random().toString(36).slice(2, 12), text: `🧹 Rangement : ${t}`, by: "automation", at, kind: "statut" }))),
    updatedBy: "automation",
  });
await w.close();
let ok = 0;
for (const o of ops) { const x = (await db.doc(`crm_leads/${o.id}`).get()).data(); if (Object.entries(o.patch).every(([k, v]) => (k === "fields.attribue" ? x.fields?.attribue : x[k]) === v)) ok++; }
console.log("ECRITES", ok, "SUR", ops.length);
