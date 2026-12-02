// Dépôt par Claude de fichiers dans le « Dossier RGE » (demande de Jonas, 1/12), sans secret GitHub :
// MODE=cle : le serveur crée une paire de clés temporaire (privée gardée dans Firestore, collection fermée aux navigateurs),
//            et affiche la clé publique. Claude chiffre les fichiers avec et pousse .github/rge/depot.chiffre.
// MODE=deposer : le serveur déchiffre, dépose chaque fichier dans Storage (crm/rge/<étape>/…), l'ajoute à
//            crm_boards/dossier_rge.fichiers.<étape>, puis efface la clé temporaire.
import { createRequire } from "node:module";
import crypto from "node:crypto";
import fs from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getStorage } = require("firebase-admin/storage");
const BUCKET = "kachoto-7554c.firebasestorage.app";
initializeApp({ storageBucket: BUCKET });
const db = getFirestore();
const cleRef = db.doc("rge_depot_cle/k");
if (process.env.MODE === "cle") {
  let s = await cleRef.get();
  if (!s.exists) {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 3072, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
    await cleRef.set({ publicKey, privateKey, cree: new Date().toISOString() });
    s = await cleRef.get();
  }
  console.log("PUBLIQUE:" + Buffer.from(s.data().publicKey).toString("base64"));
} else if (process.env.MODE === "deposer") {
  const k = (await cleRef.get()).data();
  if (!k) throw new Error("Pas de clé temporaire : relancer MODE=cle");
  const [env, iv, tag, corps] = fs.readFileSync(".github/rge/depot.chiffre", "utf8").trim().split(".").map((b) => Buffer.from(b, "base64"));
  const aes = crypto.privateDecrypt({ key: k.privateKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, env);
  const d = crypto.createDecipheriv("aes-256-gcm", aes, iv); d.setAuthTag(tag);
  const lot = JSON.parse(Buffer.concat([d.update(corps), d.final()]).toString("utf8"));
  const ref = db.doc("crm_boards/dossier_rge");
  const fichiers = (await ref.get()).data()?.fichiers ?? {};
  const quand = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris" }).format(new Date());
  let n = 0;
  for (const f of lot) {
    const liste = fichiers[f.id] ?? (fichiers[f.id] = []);
    if (liste.some((x) => x.name === f.name)) continue; // déjà déposé
    const nom = f.name.replace(/[^\w.\- ()]/g, "_");
    const path = `crm/rge/${f.id}/${Date.now()}_${nom}`;
    const jeton = crypto.randomUUID();
    const buf = Buffer.from(f.b64, "base64");
    const type = /\.pdf$/i.test(nom) ? "application/pdf" : /\.png$/i.test(nom) ? "image/png" : "application/octet-stream";
    await getStorage().bucket().file(path).save(buf, { contentType: type, metadata: { metadata: { firebaseStorageDownloadTokens: jeton } } });
    const url = `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/${encodeURIComponent(path)}?alt=media&token=${jeton}`;
    liste.push({ id: `f${Date.now().toString(36)}${n}`, name: f.name, url, path, size: buf.length, quand, par: "déposé par Claude" });
    n++;
  }
  // Avis de Claude joint au dépôt (facultatif) : { "<étape>": { statut, message } } ; « ok » coche l'étape.
  const verifs = {}, etapes = {};
  for (const f of lot) if (f.verif) {
    verifs[f.id] = { statut: f.verif.statut === "ok" ? "ok" : "probleme", message: String(f.verif.message ?? "").slice(0, 400), at: new Date().toISOString(), par: "Claude" };
    if (f.verif.statut === "ok") etapes[f.id] = { fait: true, quand, par: "vérifié par Claude" };
  }
  await ref.set({ fichiers, ...(Object.keys(verifs).length ? { verifs } : {}), ...(Object.keys(etapes).length ? { etapes } : {}) }, { merge: true });
  await cleRef.delete();
  console.log("DEPOSES", n, "fichier(s) ; clé temporaire effacée");
}
