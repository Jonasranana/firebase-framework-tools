// Ponctuel (15/12, « fais la suite de l'audit, les fiches anciennes » de Jonas). Chiffres seulement, aucun nom.
// Essai à blanc tant que scripts/fiches-anciennes.json a ecrire=false.
//  1. « À appeler » de « 0/ Contacts » sans changement depuis plus de 60 jours → nouveau groupe « 🗄️ Anciens contacts ».
//  2. NRP / NRP 2 / Lead NRP des groupes NRP, 0/ Contacts, 1/ Leads Mebarek sans changement depuis plus de 60 jours → « 🗄️ NRP de plus de 30 jours ».
//  Jamais : rappel prévu aujourd'hui ou plus tard, fiche à la corbeille, autre tableau.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const ECRIRE = JSON.parse(readFileSync(new URL("./fiches-anciennes.json", import.meta.url))).ecrire === true;
const now = Date.now(), J = 864e5, auj = new Date().toISOString().slice(0, 10);
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const cfg = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
const lab = {}; for (const o of cfg.options?.status ?? []) lab[o.key] = o.label;
const NOUVEAU = { id: "contacts_anciens", title: "🗄️ Anciens contacts", color: "#7f8794" };
const NRP = ["nrp", "nrp2", "o_5pmg9"];
const AVANCE = ["rdv_pris", "interesse", "attente_docs", "docs_recu", "o_pmbqz", "o_z95tk", "proposition_envoyee", "propal_recu", "o_yt99h", "installer_bets", "a_rap_carole", "en_cours_bets", "vt_faite_bets", "vt_praimy", "instal_prevu", "manque_revenu", "manque_info", "attente_revenus"];

// Contrôle de la fusion des doublons du jour : une copie mise à la corbeille avait-elle un dossier avancé ?
const sv = await db.collection("crm_rangement/2026-12-15-doublons/fiches").get();
const jetees = sv.docs.filter((d) => d.data().gardee !== d.id);
const jeteesAvancees = jetees.filter((d) => AVANCE.includes(d.data().avant?.status) || /sign/i.test(lab[d.data().avant?.status] || ""));
console.log("CONTROLE_DOUBLONS " + JSON.stringify({ jetees: jetees.length, avecDossierAvance: jeteesAvancees.length, etiquettes: [...new Set(jeteesAvancees.map((d) => lab[d.data().avant.status] || d.data().avant.status))] }));

const snap = await db.collection("crm_leads").get();
const ops = [], c = { aAppelerVersAnciens: 0, nrpVersNrpAnciens: 0, gardesRappel: 0, parGroupe: {} };
for (const d of snap.docs) {
  const l = d.data();
  if (l.deletedAt || (l.board || "leads") !== "leads") continue;
  const st = l.status ?? "";
  const derniere = Math.max(ms(l.statusChangedAt), ms(l.updatedAt)) || ms(l.createdAt);
  if (!(derniere && now - derniere > 60 * J)) continue;
  let vers = null;
  if (l.group === "contacts" && st === "a_appeler") vers = NOUVEAU;
  else if (["nrp", "contacts", "mebarek"].includes(l.group) && NRP.includes(st)) vers = { id: "nrp_anciens", title: "🗄️ NRP de plus de 30 jours" };
  if (!vers) continue;
  if (String(l.rappelLe || "") >= auj) { c.gardesRappel++; continue; }
  vers.id === NOUVEAU.id ? c.aAppelerVersAnciens++ : c.nrpVersNrpAnciens++;
  c.parGroupe[l.group] = (c.parGroupe[l.group] || 0) + 1;
  ops.push({ id: d.id, avant: l.group, vers });
}
console.log("PLAN " + JSON.stringify({ ecrire: ECRIRE, fiches: ops.length, ...c }));
if (!ECRIRE) process.exit(0);

const gref = db.doc("crm_boards/leads");
const groups = (await gref.get()).data()?.groups;
if (!Array.isArray(groups) || !groups.some((g) => g.id === "nrp_anciens")) { console.log("ARRET : groupes introuvables, rien écrit"); process.exit(1); }
if (!groups.some((g) => g.id === NOUVEAU.id)) {
  const next = [...groups]; next.splice(next.findIndex((g) => g.id === "nrp_anciens") + 1, 0, NOUVEAU);
  await gref.update({ groups: next });
}
const sauve = db.collection("crm_rangement").doc("2026-12-15-anciennes");
await sauve.set({ fait: new Date().toISOString(), regles: "À appeler 0/ Contacts > 60 j → contacts_anciens ; NRP > 60 j → nrp_anciens", n: ops.length });
for (let i = 0; i < ops.length; i += 400) await sauve.collection("fiches").doc(String(i / 400)).set({ items: ops.slice(i, i + 400).map((o) => ({ id: o.id, avant: { group: o.avant } })) });
const nom = { contacts: "0/ Contacts", nrp: "NRP", mebarek: "1/ Leads Mebarek" };
const w = db.bulkWriter(), at = new Date().toISOString();
for (const o of ops)
  w.update(db.doc(`crm_leads/${o.id}`), {
    group: o.vers.id,
    notes: FieldValue.arrayUnion({ id: Math.random().toString(36).slice(2, 12), text: `🧹 Rangement : Groupe : ${nom[o.avant] ?? o.avant} → ${o.vers.title} (rien depuis plus de 60 jours)`, by: "automation", at, kind: "statut" }),
    updatedBy: "automation",
  });
await w.close();
let ok = 0;
for (const o of ops) if ((await db.doc(`crm_leads/${o.id}`).get()).data()?.group === o.vers.id) ok++;
console.log("RELU " + JSON.stringify({ ecrites: ok, sur: ops.length, groupe: (await gref.get()).data().groups.some((g) => g.id === NOUVEAU.id) }));
