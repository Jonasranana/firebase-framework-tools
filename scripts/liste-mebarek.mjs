// Demande de Jonas du 8/12/2026 : la liste de Mebarek (« 1/ Leads Mebarek ») ne garde que 50 contacts « À appeler ».
// Les autres fiches d'appel du groupe (NRP, À rappeler NRP, À appeler en trop…) : plus attribuées, rangées dans « 0/ Contacts »,
// étiquette inchangée. Dossiers avancés, fiches d'une autre personne, leads frais et rappels prévus : pas touchés.
// Sauvegarde des valeurs changées dans crm_rangement/<date>-mebarek/fiches. N'affiche que des nombres.
// Essai à blanc tant que DRY_RUN != "false".
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");
const { estFrais, noteLead } = require("../functions/prioritesJour.js");

const GARDER = 50;
const BY = "automation";
const dry = process.env.DRY_RUN !== "false";
initializeApp();
const db = getFirestore();
const now = Date.now();
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const APPEL = new Set(["a_appeler", "o_rappel_nrp", "nrp", "nrp2", "lead_nrp", "vide", ""]);

const snap = await db.collection("crm_leads").get();
const all = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
const groupe = all.filter((l) => (l.board ?? "leads") === "leads" && !l.deletedAt && l.group === "mebarek");
const parStatut = {};
for (const l of groupe) parStatut[l.status || "(vide)"] = (parStatut[l.status || "(vide)"] || 0) + 1;
console.log("Groupe 1/ Leads Mebarek :", groupe.length, "fiches. Par etiquette :", JSON.stringify(parStatut).replace(/[{}"]/g, " "));

const f = { autrePersonne: 0, dossier: 0, frais: 0, rappelPrevu: 0 };
const appel = [];
for (const l of groupe) {
  const a = String(l.fields?.attribue ?? "");
  if (a && !/mebarek/i.test(a)) { f.autrePersonne++; continue; }
  if (!APPEL.has(l.status ?? "")) { f.dossier++; continue; }
  if (estFrais(l, now)) { f.frais++; continue; }
  const r = String(l.rappelLe || "").slice(0, 10);
  if (r && r > new Date(now).toISOString().slice(0, 10)) { f.rappelPrevu++; continue; }
  appel.push(l);
}
const aAppeler = appel.filter((l) => l.status === "a_appeler").sort((x, y) => (noteLead(y) ?? 0) - (noteLead(x) ?? 0) || ms(y.createdAt) - ms(x.createdAt));
const garder = aAppeler.slice(0, GARDER);
const gardeIds = new Set(garder.map((l) => l.id));
const sortir = appel.filter((l) => !gardeIds.has(l.id));
// Complément si moins de 50 « À appeler » : contacts jamais appelés de « 0/ Contacts », non attribués, avec téléphone.
const manque = Math.max(0, GARDER - garder.length);
const complement = manque ? all.filter((l) => (l.board ?? "leads") === "leads" && !l.deletedAt && l.status === "a_appeler" && l.group === "contacts" && !l.fields?.attribue && String(l.phone ?? "").replace(/\D/g, "")).sort((x, y) => ms(y.createdAt) - ms(x.createdAt)).slice(0, manque) : [];
const so = {};
for (const l of sortir) so[l.status || "(vide)"] = (so[l.status || "(vide)"] || 0) + 1;
console.log("Pas touches :", JSON.stringify(f).replace(/[{}"]/g, " "));
console.log(`Fiches d'appel a Mebarek : ${appel.length}. A appeler disponibles : ${aAppeler.length}. Gardees : ${garder.length}. Complement depuis 0/ Contacts : ${complement.length}.`);
console.log(`Remises dans 0/ Contacts sans attribution : ${sortir.length}. Par etiquette :`, JSON.stringify(so).replace(/[{}"]/g, " "));
console.log(`Mode : ${dry ? "ESSAI A BLANC" : "ECRITURE"}`);

if (!dry) {
  const jour = new Date(now).toISOString().slice(0, 10);
  const at = new Date(now).toISOString();
  const nid = () => Math.random().toString(36).slice(2, 12);
  const w = db.bulkWriter();
  for (const l of sortir) {
    w.set(db.doc(`crm_rangement/${jour}-mebarek/fiches/${l.id}`), { group: l.group ?? null, attribue: l.fields?.attribue ?? null, at });
    w.update(db.doc(`crm_leads/${l.id}`), {
      group: "contacts",
      "fields.attribue": FieldValue.delete(),
      notes: FieldValue.arrayUnion({ id: nid(), text: "🧹 Rangement : plus attribué à Mebarek, groupe 1/ Leads Mebarek → 0/ Contacts (étiquette inchangée)", by: BY, at, kind: "statut" }),
      updatedAt: Timestamp.now(),
      updatedBy: BY,
    });
  }
  for (const l of complement) {
    w.set(db.doc(`crm_rangement/${jour}-mebarek/fiches/${l.id}`), { group: l.group ?? null, attribue: null, at });
    w.update(db.doc(`crm_leads/${l.id}`), {
      group: "mebarek",
      "fields.attribue": "Mebarek",
      notes: FieldValue.arrayUnion(
        { id: nid(), text: "Attribué à : → Mebarek", by: BY, at, kind: "statut" },
        { id: nid(), text: "Groupe : 0/ Contacts → 1/ Leads Mebarek", by: BY, at, kind: "statut" },
      ),
      updatedAt: Timestamp.now(),
      updatedBy: BY,
    });
  }
  await w.close();
  // Relecture
  const ids = [...sortir.map((l) => [l.id, "contacts"]), ...complement.map((l) => [l.id, "mebarek"])];
  let ok = 0;
  for (const [id, g] of ids) { const x = (await db.doc(`crm_leads/${id}`).get()).data(); if (x?.group === g) ok++; }
  const reste = (await db.collection("crm_leads").where("group", "==", "mebarek").get()).docs.filter((d) => !d.data().deletedAt && d.data().status === "a_appeler").length;
  console.log(`Relu : ${ok}/${ids.length} fiches au bon endroit. A appeler restant dans 1/ Leads Mebarek : ${reste}.`);
}
