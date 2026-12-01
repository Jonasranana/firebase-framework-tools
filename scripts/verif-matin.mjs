// Lecture seule : vérification des automatisations du matin (nombres et noms de pubs seulement, aucun client).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(Date.now());
const b = (await db.doc(`crm_priorites_jour/${date}`).get()).data();
console.log("BRIEF", date, JSON.stringify(b ? { etat: b.etat, tentatives: b.tentatives, version: b.version, clients: b.clients, envoyeLe: b.envoyeLe, erreur: b.erreur } : "absent"));
const opts = (await db.doc("crm_boards/leads_columns").get()).get("config")?.options?.status ?? [];
console.log("ÉTIQUETTE o_rappel_nrp présente :", opts.some((o) => o.key === "o_rappel_nrp"));
const snap = await db.collection("crm_leads").get();
const debutJour = Date.parse(`${date}T00:00:00+01:00`);
let rappelNrp = 0, remisCeMatin = 0, attribuesCeMatin = 0, groupeMeb = 0;
const essais = {};
let siteDepuis = 0, avecPub = 0; const pubs = {};
for (const d of snap.docs) {
  const x = d.data();
  if (x.deletedAt || (x.board ?? "leads") !== "leads") continue;
  if (x.status === "o_rappel_nrp") rappelNrp++;
  const notes = x.notes ?? [];
  const remis = notes.find((n) => /^🔁 Remis à rappeler/.test(n.text ?? "") && Date.parse(n.at) >= debutJour);
  if (remis) { remisCeMatin++; const e = (remis.text.match(/(\d)e essai/) ?? [])[1]; essais[e] = (essais[e] ?? 0) + 1; if (x.group === "mebarek") groupeMeb++; }
  if (notes.some((n) => n.by === "automation" && n.text === "Attribué à : → Mebarek" && Date.parse(n.at) >= debutJour)) attribuesCeMatin++;
  const cree = x.createdAt?.toMillis?.() ?? Date.parse(x.createdAt ?? "");
  if (/^landing-pac-meta|^simulateur-landing/.test(String(x.source ?? "")) && cree >= Date.parse("2026-11-30T11:00:00Z")) {
    siteDepuis++;
    if (x.fields?.pubAnnonce || x.fields?.pubCampagne) { avecPub++; const k = `${x.fields?.pubCampagne ?? "-"} / ${x.fields?.pubAnnonce ?? "-"}`; pubs[k] = (pubs[k] ?? 0) + 1; }
  }
}
console.log(`NRP en « À rappeler » : ${rappelNrp} · remis ce matin : ${remisCeMatin} (par essai ${JSON.stringify(essais)}, dont dans 1/ Leads Mebarek : ${groupeMeb}) · contacts attribués à Mebarek ce matin : ${attribuesCeMatin}`);
console.log(`LEADS SITE depuis le 30/11 12 h : ${siteDepuis} · avec nom de pub : ${avecPub} · pubs : ${JSON.stringify(pubs)}`);
