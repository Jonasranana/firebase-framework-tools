// Ponctuel (22/12, Jonas) : groupe « 📅 RDV pris par Mebarek » à partir du fichier de Mebarek (correspondances dans crm_rangement/2026-12-22-rdv-mebarek).
// Fiches retrouvées → groupe + attribuées à Mebarek (sauf dossiers en cours : laissés dans leur groupe, juste une note).
// Numéro seulement dans l'archive Monday → nouvelle fiche avec ce numéro. Douteux / introuvables → nouvelle fiche sans numéro, étiquette « Manque les infos », note « numéro pas trouvé ».
// Chiffres seulement dans le journal. Essai à blanc tant que ecrire=false. Écritures signées « automation » (aucun mail, SMS ni notification).
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const ECRIRE = JSON.parse(readFileSync(new URL("./rdv-mebarek-groupe.json", import.meta.url))).ecrire === true;
const GROUPE = { id: "rdv_mebarek", title: "📅 RDV pris par Mebarek", color: "#0ea5e9" };
const EN_COURS = ["previsite", "docs_recus", "docs_demandes", "installation"];
const ref = db.collection("crm_rangement").doc("2026-12-22-rdv-mebarek");
const { liste, res } = (await ref.get()).data();
const cfg = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
const optA = (cfg.options?.attribue ?? []).find((o) => /meba/i.test(o.label ?? o.key));
const MEB = optA?.key ?? "Mebarek";
const statusKeys = new Set((cfg.options?.status ?? []).map((o) => o.key));
const MANQUE = statusKeys.has("manque_info") ? "manque_info" : "a_appeler";
const fmt = (t) => ("0" + t).replace(/(\d{2})(?=\d)/g, "$1 ");
const at = new Date().toISOString();
const note = (text, kind = "note") => ({ id: Math.random().toString(36).slice(2, 12), text, by: "automation", at, kind });
const ops = []; const c = { deplacees: 0, laisseesEnCours: 0, creeesAvecTel: 0, creeesSansTel: 0, dejaVues: 0, ficheIntrouvable: 0, attribueCle: optA ? "option" : "texte" };
const vus = new Set();
for (const r of res) {
  const e = liste[r.i]; const st = String(r.statutFichier || e.statut || "").slice(0, 80);
  const base = `📅 RDV pris par Mebarek (fichier de Mebarek, page ${e.page}${st ? `, statut noté : « ${st} »` : ""})`;
  if (r.id) {
    if (vus.has(r.id)) { c.dejaVues++; continue; } vus.add(r.id);
    const f = await db.doc(`crm_leads/${r.id}`).get(); const x = f.data();
    if (!f.exists || x.deletedAt) { c.ficheIntrouvable++; continue; }
    const prob = r.regle === "nom-rare" ? " — rapprochement par le nom de famille, à vérifier" : r.regle?.startsWith("monday") ? " — retrouvée par le numéro de l'archive Monday" : "";
    if (EN_COURS.includes(x.group)) { c.laisseesEnCours++; ops.push({ t: "note", id: r.id, n: note(base + prob + " · dossier en cours, laissé dans son groupe") }); continue; }
    c.deplacees++; ops.push({ t: "move", id: r.id, avant: { group: x.group ?? "", attribue: x.fields?.attribue ?? "" }, n: note(`🧹 Rangement : → ${GROUPE.title}. ${base}${prob}`, "statut") });
  } else if (r.telMonday) {
    c.creeesAvecTel++; ops.push({ t: "create", id: `rdvmeb_${r.i}`, nom: e.nom, tel: r.telMonday, status: "a_appeler", n: note(`${base} — numéro retrouvé dans l'archive Monday`) });
  } else {
    c.creeesSansTel++; ops.push({ t: "create", id: `rdvmeb_${r.i}`, nom: e.nom, tel: "", status: MANQUE, n: note(`${base} — 📞 Numéro pas trouvé${r.douteux ? " (plusieurs fiches possibles dans le CRM : à vérifier)" : ""}`) });
  }
}
console.log("PLAN " + JSON.stringify({ ecrire: ECRIRE, ...c, total: ops.length }));
if (!ECRIRE) process.exit(0);
const gref = db.doc("crm_boards/leads");
const groups = (await gref.get()).data()?.groups;
if (!Array.isArray(groups) || !groups.some((g) => g.id === "nouveaux")) { console.log("ARRET : groupes introuvables"); process.exit(1); }
if (!groups.some((g) => g.id === GROUPE.id)) { const next = [...groups]; const apres = next.findIndex((g) => g.id === "led_anciens"); next.splice((apres >= 0 ? apres : next.findIndex((g) => g.id === "nouveaux")) + 1, 0, GROUPE); await gref.update({ groups: next }); }
const w = db.bulkWriter();
for (const o of ops) {
  const d = db.doc(`crm_leads/${o.id}`);
  if (o.t === "note") w.update(d, { notes: FieldValue.arrayUnion(o.n), updatedBy: "automation" });
  else if (o.t === "move") w.update(d, { group: GROUPE.id, "fields.attribue": MEB, notes: FieldValue.arrayUnion(o.n), updatedBy: "automation" });
  else w.create(d, { name: String(o.nom).trim(), phone: o.tel ? fmt(o.tel) : "", phoneKey: o.tel ? "0" + o.tel : "", email: "", postalCode: "", city: "", type: "PAC", source: "rdv-mebarek", projet: "Pompe à chaleur", status: o.status, group: GROUPE.id, rappelLe: "", details: {}, fields: { attribue: MEB, typeDemande: "📅 RDV pris par Mebarek" }, notes: [o.n], createdAt: Timestamp.now(), updatedAt: FieldValue.serverTimestamp(), updatedBy: "automation" });
}
await w.close();
await ref.update({ groupeFait: at, deplacees: ops.filter((o) => o.t === "move").map((o) => ({ id: o.id, avant: o.avant })), creees: ops.filter((o) => o.t === "create").map((o) => o.id) });
let ok = 0, notes = 0;
for (const o of ops) { const x = (await db.doc(`crm_leads/${o.id}`).get()).data(); if (o.t === "note") { if ((x?.notes ?? []).some((n) => n.id === o.n.id)) notes++; } else if (x?.group === GROUPE.id) ok++; }
console.log("RELU " + JSON.stringify({ dansLeGroupe: ok, sur: ops.filter((o) => o.t !== "note").length, notesEnCours: notes, groupe: (await gref.get()).data().groups.some((g) => g.id === GROUPE.id) }));
