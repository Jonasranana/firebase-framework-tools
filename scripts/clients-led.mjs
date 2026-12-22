// Ponctuel (22/12, Jonas : « compte les clients LED et fais-moi ça en groupe dans Pac Pac »). Chiffres seulement, aucun nom.
// Essai à blanc tant que scripts/clients-led.json a ecrire=false.
// Clients LED posés (archive Monday) → nouveau groupe « 💡 Anciens clients LED » de Pac Pac, À appeler, attribués à Carole.
// Jamais : doublon d'une fiche existante (même téléphone), client sans téléphone, envoi de mail ou SMS (écritures « automation »).
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const ECRIRE = JSON.parse(readFileSync(new URL("./clients-led.json", import.meta.url))).ecrire === true;
const GROUPE = { id: "led_anciens", title: "💡 Anciens clients LED", color: "#eab308" };

const tel9 = (s) => { let d = String(s ?? "").replace(/\D/g, ""); if (d.startsWith("33") && d.length === 11) d = "0" + d.slice(2); return d.length >= 9 ? d.slice(-9) : ""; };
const FORMES = /\b(sarl|sas|sasu|eurl|sci|sa|snc|ei|eirl|ste|societe|ets|etablissements|scp|selarl|earl|gaec|association|asso|cabinet|ent|entreprise)\b/g;
const nomN = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(FORMES, " ").replace(/\s+/g, " ").trim();
const DEPOT = new Set(["payé pour Depot", "Copie de Tableau pour Depot", "Tableau pour Depot", "Depot LSF", "OPERATION LED ADMIN"]);
const LEDS_INT = new Set(["Leds interieur au 23 Mars", "Leds interieur au 21 Avril"]);
const COMMERCIAUX = new Set(["HOUDA LED", "KATIA LED", "ABDOU LED", "Copie de LED PROSPECTION", "LEDS A RELANCER", "LEDS NEW RELANCE", "Copie de LEDS NEW RELANCE", "LEDS", "PAS BON de LEDS"]);
const SIGNE = /devis sign|bdc sign|a ?h re[cç]ue|ah r[ée]exp|bdc ok/i;

// 1) Toute l'archive Monday (nom + clés) : pour retrouver un téléphone par le nom.
const tous = await db.collection("monday_items").select("name", "keys", "boardName").get();
const telsParNom = new Map();
for (const d of tous.docs) {
  const x = d.data(); const n = nomN(x.name); if (n.length < 3) continue;
  for (const k of x.keys ?? []) if (/^tel\d{9}$/.test(k)) { if (!telsParNom.has(n)) telsParNom.set(n, new Set()); telsParNom.get(n).add(k.slice(3)); }
}
// 2) Pac Pac et autres tableaux du CRM : téléphones existants (doublons) et téléphone par nom.
const crm = await db.collection("crm_leads").get();
const telsCRM = new Set(); const telsCRMParNom = new Map(); const ficheParTel = new Map(); const existants = {};
const auj = new Date().toISOString().slice(0, 10);
const lab = {}; for (const o of (await db.doc("crm_boards/leads_columns").get()).data()?.config?.options?.status ?? []) lab[o.key] = o.label;
for (const d of crm.docs) {
  const x = d.data(); if (x.deletedAt) continue;
  const t = tel9(x.phone); if (!t) continue; telsCRM.add(t); if (!ficheParTel.has(t) || (x.board ?? "leads") === "leads") ficheParTel.set(t, { id: d.id, board: x.board ?? "leads", group: x.group, status: x.status, rappelLe: x.rappelLe, attribue: x.fields?.attribue ?? "" });
  const n = nomN(x.name); if (n.length >= 3) { if (!telsCRMParNom.has(n)) telsCRMParNom.set(n, new Set()); telsCRMParNom.get(n).add(t); }
}
const GENERIQUE = /^(pharmacie|boulangerie|garage|restaurant|tabac|coiffure|coiffeur|hotel|mairie|eglise|ecole|creche|boucherie|epicerie|fleuriste|opticien|pressing|bar|cafe|brasserie|pizzeria|auto ecole|superette|primeur|traiteur|patisserie|carrosserie|kebab|snack|laverie|salon|institut|cave|bijouterie|librairie|depot|entrepot|magasin|atelier|bureau|client)( \w{1,3})?$/;
const nomSur = (n) => n.length >= 6 && !GENERIQUE.test(n);
const unSeul = (m, n) => (nomSur(n) && m.get(n)?.size === 1 ? [...m.get(n)][0] : "");

// 3) Les clients LED posés.
const boards = (await db.collection("monday_boards").get()).docs.filter((b) => DEPOT.has(b.data().name) || LEDS_INT.has(b.data().name) || COMMERCIAUX.has(b.data().name) || b.data().name === "LEDS MEBAREK");
const clients = new Map(); const c = { lignesPosees: 0, parTableau: {} };
for (const b of boards) {
  const bn = b.data().name;
  const s = await db.collection("monday_items").where("boardId", "==", b.id).get();
  for (const d of s.docs) {
    const it = d.data(); const cols = Object.entries(it.cols ?? {}); const g = it.groupTitle ?? "";
    const statuts = cols.filter(([, v]) => v.type === "status").map(([, v]) => v.t ?? "").join(" | ");
    let pose = false;
    if (DEPOT.has(bn)) pose = true;
    else if (LEDS_INT.has(bn)) pose = g === "Clients Leds interieurs";
    else if (bn === "LEDS MEBAREK") pose = cols.some(([k, v]) => v.type === "date" && /livr/i.test(k) && v.t);
    else pose = !/pas bon/i.test(g) && (SIGNE.test(statuts) || /^sign/i.test(g));
    if (!pose) continue;
    const n = nomN(it.name); if (n.length < 3) continue;
    c.lignesPosees++; c.parTableau[bn] = (c.parTableau[bn] ?? 0) + 1;
    const txt = (re) => cols.find(([k, v]) => re.test(k) && (v.t || v.d))?.[1];
    let tel = "", d1 = "";
    for (const [, v] of cols) if (v.type === "phone") { tel ||= tel9(v.t ?? v.v); }
    if (tel) d1 = "colonne";
    if (!tel) for (const [, v] of cols) { const m = String(v.t ?? "").match(/(?:\+33\s?|0)[1-9](?:[ .-]?\d{2}){4}/); if (v.type === "text" && m) { tel = tel9(m[0]); d1 = "texte"; break; } }
    const prev = clients.get(n) ?? { n, tel: "", d: "", email: "", ville: "", contact: "", tableaux: new Set(), date: "" };
    if (!prev.tel && tel) { prev.tel = tel; prev.d = d1; }
    prev.email ||= cols.find(([, v]) => v.type === "email")?.[1]?.t ?? "";
    prev.ville ||= (txt(/adresse|location/i)?.t ?? "").slice(0, 120);
    prev.contact ||= (txt(/^contact$/i)?.t ?? "").slice(0, 80);
    prev.nom ||= String(it.name).trim();
    prev.date ||= String(it.createdAt ?? "").slice(0, 10);
    prev.tableaux.add(bn);
    clients.set(n, prev);
  }
}
const stat = { clientsPoses: clients.size, telColonne: 0, telTexte: 0, telParNomMonday: 0, telParNomCRM: 0, sansTel: 0, dejaDansCRM: 0, aCreer: 0, parTableau: c.parTableau };
const aCreer = []; const deplacer = []; const vusD = new Set(); const DORMANTS = ["contacts_anciens", "nrp_anciens", "contacts"];
const vus = new Set();
for (const cl of clients.values()) {
  if (!cl.tel) { const t = unSeul(telsParNom, cl.n); if (t) { cl.tel = t; cl.d = "nomMonday"; } }
  if (!cl.tel) { const t = unSeul(telsCRMParNom, cl.n); if (t) { cl.tel = t; cl.d = "nomCRM"; } }
  if (!cl.tel) { stat.sansTel++; continue; }
  stat[{ colonne: "telColonne", texte: "telTexte", nomMonday: "telParNomMonday", nomCRM: "telParNomCRM" }[cl.d]]++;
  if (telsCRM.has(cl.tel)) { stat.dejaDansCRM++; const f = ficheParTel.get(cl.tel); const k = `${f?.board ?? "?"}/${f?.group ?? "?"}/${lab[f?.status] ?? f?.status ?? "?"}${String(f?.rappelLe ?? "") >= auj ? "/rappel" : ""}`; existants[k] = (existants[k] ?? 0) + 1; if (f?.board === "leads" && DORMANTS.includes(f.group) && !(String(f.rappelLe ?? "") >= auj) && !vusD.has(f.id)) { vusD.add(f.id); deplacer.push(f); } continue; }
  if (vus.has(cl.tel)) continue; vus.add(cl.tel);
  aCreer.push(cl);
}
stat.aCreer = aCreer.length; stat.aDeplacer = deplacer.length;
console.log("PLAN " + JSON.stringify({ ecrire: ECRIRE, ...stat }));
console.log("EXISTANTS " + JSON.stringify(Object.fromEntries(Object.entries(existants).sort((a, b) => b[1] - a[1]))));
if (!ECRIRE) process.exit(0);

const gref = db.doc("crm_boards/leads");
const groups = (await gref.get()).data()?.groups;
if (!Array.isArray(groups) || !groups.some((g) => g.id === "nouveaux")) { console.log("ARRET : groupes introuvables, rien écrit"); process.exit(1); }
if (!groups.some((g) => g.id === GROUPE.id)) { const next = [...groups]; next.splice(next.findIndex((g) => g.id === "nouveaux") + 1, 0, GROUPE); await gref.update({ groups: next }); }
const fmt = (t) => ("0" + t).replace(/(\d{2})(?=\d)/g, "$1 ");
const at = new Date().toISOString();
const w = db.bulkWriter();
const ids = [];
for (const cl of aCreer) {
  const id = "led_" + cl.tel; ids.push(id);
  const tab = [...cl.tableaux].join(", ");
  w.create(db.doc(`crm_leads/${id}`), {
    name: cl.nom, phone: fmt(cl.tel), phoneKey: "0" + cl.tel, email: String(cl.email).trim().toLowerCase(), postalCode: "", city: cl.ville,
    type: "PAC", source: "ancien-client-led", projet: "Pompe à chaleur", status: "a_appeler", group: GROUPE.id, rappelLe: "", details: {},
    fields: { attribue: "Carole", typeDemande: "💡 Ancien client LED" },
    notes: [{ id: Math.random().toString(36).slice(2, 12), text: `💡 Ancien client LED (archive Monday : ${tab}${cl.date ? `, depuis le ${cl.date.split("-").reverse().join("/")}` : ""})${cl.contact ? ` · Contact : ${cl.contact}` : ""}. À appeler pour une pompe à chaleur.`, by: "automation", at, kind: "note" }],
    createdAt: Timestamp.now(), updatedAt: FieldValue.serverTimestamp(), updatedBy: "automation",
  });
}
const NOMS = { contacts_anciens: "🗄️ Anciens contacts", nrp_anciens: "🗄️ NRP de plus de 30 jours", contacts: "0/ Contacts" };
for (const f of deplacer)
  w.update(db.doc(`crm_leads/${f.id}`), {
    group: GROUPE.id, "fields.attribue": "Carole", updatedBy: "automation",
    notes: FieldValue.arrayUnion({ id: Math.random().toString(36).slice(2, 12), text: `🧹 Rangement : Groupe : ${NOMS[f.group] ?? f.group} → ${GROUPE.title} (ancien client LED, à appeler par Carole)`, by: "automation", at, kind: "statut" }),
  });
await w.close();
const sauve = db.collection("crm_rangement").doc("2026-12-22-led");
await sauve.set({ fait: at, regles: "clients LED posés (archive Monday) → led_anciens, Carole ; fiches dormantes existantes déplacées", ids, nDeplaces: deplacer.length });
for (let i = 0; i < deplacer.length; i += 400) await sauve.collection("fiches").doc(String(i / 400)).set({ items: deplacer.slice(i, i + 400).map((f) => ({ id: f.id, avant: { group: f.group, attribue: f.attribue } })) });
let ok = 0; for (const id of [...ids, ...deplacer.map((f) => f.id)]) if ((await db.doc(`crm_leads/${id}`).get()).data()?.group === GROUPE.id) ok++;
console.log("RELU " + JSON.stringify({ dansLeGroupe: ok, sur: ids.length + deplacer.length, creees: ids.length, deplacees: deplacer.length, groupe: (await gref.get()).data().groups.some((g) => g.id === GROUPE.id) }));
