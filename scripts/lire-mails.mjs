// Ponctuel : remet l'adresse mail des fiches qui n'en ont pas, retrouvée ailleurs avec le même numéro de téléphone
// (archive Monday, demande du site, autre fiche). Case vide seulement. ECRIRE=oui pour écrire. Nombres seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore(), ECRIRE = process.env.ECRIRE === "oui", LOT = "2026-12-27-mails";
const RE = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi;
const NOUS = /ip5|sitbon|mebar|noreply|no-reply|exemple|example|monday\.com|yousign|docusign/i;
const tel = (v) => String(v ?? "").replace(/\D/g, "").slice(-9);
const mails = (v) => [...new Set((String(v ?? "").match(RE) || []).map((x) => x.toLowerCase()).filter((x) => !NOUS.test(x)))];
const mots = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z]+/).filter((x) => x.length > 3);
const F = (await db.collection("crm_leads").get()).docs;
const vides = F.filter((d) => !d.get("deletedAt") && !String(d.get("email") ?? "").trim());
const voulu = new Set(vides.map((d) => tel(d.get("phone"))).filter((t) => t.length === 9));
const parTel = new Map(), parMail = new Map();
const noter = (t, e) => {
  if (!parMail.has(e)) parMail.set(e, new Set());
  parMail.get(e).add(t);
  if (voulu.has(t)) {
    if (!parTel.has(t)) parTel.set(t, new Set());
    parTel.get(t).add(e);
  }
};
const fiches = [...F, ...(await db.collection("ip5_leads").get()).docs];
for (const d of fiches) {
  const e = mails(d.get("email"))[0], t = tel(d.get("phone"));
  if (e && t.length === 9) noter(t, e);
}
let dernier = null;
for (;;) {
  let q = db.collection("monday_items").orderBy("__name__").limit(3000);
  if (dernier) q = q.startAfter(dernier);
  const s = await q.get();
  if (s.empty) break;
  dernier = s.docs[s.docs.length - 1];
  for (const d of s.docs) {
    const t = JSON.stringify(d.data()), m = mails(t);
    if (!m.length) continue;
    const tels = new Set((t.match(/(?:\+?33|0)[ .]?[1-9](?:[ .-]?\d{2}){4}/g) || []).map(tel));
    // Une ligne avec plusieurs personnes ne dit pas à qui est l'adresse.
    if (tels.size <= 2) for (const k of tels) for (const e of m) noter(k, e);
  }
}
const bilan = { seule: 0, nom: 0, douteux: 0, partagee: 0, rien: 0, pose: 0 }, choix = [];
for (const d of vides) {
  const c = parTel.get(tel(d.get("phone")));
  if (!c) { bilan.rien++; continue; }
  // Adresse vue avec plus de 2 numéros : un commercial ou une société, pas ce client.
  const l = [...c].filter((e) => parMail.get(e).size <= 2);
  if (!l.length) { bilan.partagee++; continue; }
  const n = mots(d.get("name")), avecNom = l.filter((e) => n.some((x) => e.split("@")[0].includes(x)));
  const e = l.length === 1 ? l[0] : avecNom.length === 1 ? avecNom[0] : "";
  if (!e) { bilan.douteux++; continue; }
  // Déjà posé : l'adresse ferait partir tout seul le mail d'avis Google.
  if (/install/i.test(String(d.get("fields.pipeline") ?? "")) || d.get("fields.datePose")) { bilan.pose++; continue; }
  bilan[l.length === 1 ? "seule" : "nom"]++;
  choix.push([d, e]);
}
console.log("BILAN sans adresse", vides.length, JSON.stringify(bilan), "a remettre", choix.length);
if (ECRIRE) {
  await db.doc(`crm_rangement/${LOT}`).set({ le: FieldValue.serverTimestamp(), quoi: "adresses mail remises (case vide avant)", n: choix.length }, { merge: true });
  for (let i = 0; i < choix.length; i += 200) {
    const b = db.batch();
    for (const [d, e] of choix.slice(i, i + 200)) {
      b.set(db.doc(`crm_rangement/${LOT}/fiches/${d.id}`), { avant: "", apres: e });
      const note = { id: `mail_${d.id}`, at: new Date().toISOString(), by: "automation", kind: "statut", text: "📧 Adresse mail retrouvée avec le même numéro de téléphone" };
      b.update(d.ref, { email: e, updatedBy: "automation", notes: FieldValue.arrayUnion(note) }, { lastUpdateTime: d.updateTime });
    }
    await b.commit();
  }
  let bon = 0;
  for (let i = 0; i < choix.length; i += 300) {
    const relu = await db.getAll(...choix.slice(i, i + 300).map(([d]) => d.ref));
    relu.forEach((s, k) => s.get("email") === choix[i + k][1] && bon++);
  }
  console.log("RELU", bon, "sur", choix.length);
}
process.exit(0);
