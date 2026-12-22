// Ponctuel (22/12) : rendez-vous de Mebarek (fichier Excel, sans téléphone) retrouvés dans Pac Pac par le nom (et la ville).
// Les noms ne passent jamais en clair sur GitHub :
// MODE=cle : le serveur crée une clé temporaire (privée gardée dans Firestore, collection fermée aux navigateurs) et affiche la clé publique.
// MODE=comparer : le serveur déchiffre la liste, cherche chaque nom dans crm_leads, range le résultat dans
//   crm_rangement/2026-12-22-rdv-mebarek (serveur seulement), efface la clé. N'affiche que des nombres. N'écrit aucune fiche.
import { createRequire } from "node:module";
import crypto from "node:crypto";
import fs from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const cleRef = db.doc("rdv_import_cle/k");
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const VIDES = new Set(["mr", "mme", "m", "madame", "monsieur", "de", "du", "la", "le", "les", "et", "des", "chez"]);
const mots = (s) => norm(s).split(" ").filter((w) => w.length >= 2 && !VIDES.has(w) && !/^\d+$/.test(w));

if (process.env.MODE === "cle") {
  let s = await cleRef.get();
  if (!s.exists) {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 3072, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
    await cleRef.set({ publicKey, privateKey, cree: new Date().toISOString() });
    s = await cleRef.get();
  }
  console.log("PUBLIQUE:" + Buffer.from(s.data().publicKey).toString("base64"));
} else if (process.env.MODE === "comparer") {
  const k = (await cleRef.get()).data();
  if (!k) throw new Error("Pas de clé temporaire : relancer MODE=cle");
  const [env, iv, tag, corps] = fs.readFileSync(".github/rdv/liste.chiffre", "utf8").trim().split(".").map((b) => Buffer.from(b, "base64"));
  const aes = crypto.privateDecrypt({ key: k.privateKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, env);
  const d = crypto.createDecipheriv("aes-256-gcm", aes, iv); d.setAuthTag(tag);
  const liste = JSON.parse(Buffer.concat([d.update(corps), d.final()]).toString("utf8"));
  if (!Array.isArray(liste) || !liste.length) throw new Error("Liste invalide");
  const lab = {}; for (const o of (await db.doc("crm_boards/leads_columns").get()).data()?.config?.options?.status ?? []) lab[o.key] = o.label;
  const fiches = [];
  for (const doc of (await db.collection("crm_leads").get()).docs) {
    const x = doc.data(); if (x.deletedAt) continue;
    const nm = mots(x.name); if (nm.length < 2) continue;
    fiches.push({ id: doc.id, nm, ville: mots(`${x.city ?? ""} ${x.fields?.ville ?? ""}`), tel: String(x.phone ?? "").replace(/\D/g, "").length >= 9, board: x.board ?? "leads", group: x.group ?? "", status: x.status ?? "" });
  }
  const res = []; const c = { lignes: liste.length, sures: 0, douteuses: 0, introuvables: 0, suresAvecTel: 0 }; const ou = {}; const parPage = {};
  for (const [i, e] of liste.entries()) {
    const E = new Set(mots(e.nom));
    let cand = fiches.filter((f) => { const n = f.nm.filter((w) => E.has(w)).length; return n >= 2 || (n === f.nm.length && n >= 1 && f.nm.length >= 2); });
    if (cand.length > 1) { const avecVille = cand.filter((f) => f.ville.some((w) => E.has(w))); if (avecVille.length) cand = avecVille; }
    if (cand.length > 1) { const pacpac = cand.filter((f) => f.board === "leads"); if (pacpac.length) cand = pacpac; }
    if (cand.length > 1) { const best = Math.max(...cand.map((f) => f.nm.filter((w) => E.has(w)).length)); const top = cand.filter((f) => f.nm.filter((w) => E.has(w)).length === best); if (top.length === 1) cand = top; }
    const p = (parPage[e.page] ??= { lignes: 0, sures: 0 }); p.lignes++;
    if (cand.length === 1) {
      const f = cand[0]; c.sures++; p.sures++; if (f.tel) c.suresAvecTel++;
      const k2 = `${f.board}/${f.group}/${lab[f.status] ?? f.status}`; ou[k2] = (ou[k2] ?? 0) + 1;
      res.push({ i, id: f.id, statutFichier: e.statut ?? "" });
    } else if (cand.length > 1) { c.douteuses++; res.push({ i, douteux: cand.slice(0, 5).map((f) => f.id), statutFichier: e.statut ?? "" }); }
    else { c.introuvables++; res.push({ i, introuvable: true, statutFichier: e.statut ?? "" }); }
  }
  await db.collection("crm_rangement").doc("2026-12-22-rdv-mebarek").set({ fait: new Date().toISOString(), res, liste });
  await cleRef.delete();
  console.log("RESULTAT " + JSON.stringify({ ...c, parPage }));
  console.log("OU " + JSON.stringify(Object.fromEntries(Object.entries(ou).sort((a, b) => b[1] - a[1]))));
  console.log("cle temporaire effacee");
}
