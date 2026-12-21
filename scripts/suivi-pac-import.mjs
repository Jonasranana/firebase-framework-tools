// Import par Claude du fichier « Kanban PAC » dans le Suivi des poses (demande de Jonas du 21/12).
// Les noms des clients ne passent jamais en clair sur GitHub :
// MODE=cle : le serveur crée une clé temporaire (privée gardée dans Firestore, collection fermée aux navigateurs)
//            et affiche la clé publique. Claude chiffre les dossiers et pousse .github/suivi/import.chiffre.
// MODE=importer : le serveur déchiffre, fusionne avec crm_boards/suivi_pac (mêmes règles que le bouton
//            « Importer le fichier Kanban » du CRM), puis efface la clé temporaire. N'affiche que des nombres.
import { createRequire } from "node:module";
import crypto from "node:crypto";
import fs from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const cleRef = db.doc("suivi_import_cle/k");

function fusionner(avant, nouveaux) {
  const anciens = new Map(avant.map((d) => [d.ref, d]));
  return nouveaux.map((d) => {
    const a = anciens.get(d.ref);
    if (!a) return d;
    const action = [d.derniereAction, a.derniereAction ?? ""].sort().pop() ?? "";
    if (!a.modifie) return { ...d, derniereAction: action };
    const fichierInchange = a.etapeFichier === undefined || a.etapeFichier === d.etape;
    return { ...d, etape: d.etape !== "installe" && fichierInchange ? a.etape : d.etape, derniereAction: action, note: a.note, modifie: true, majLe: a.majLe, majPar: a.majPar };
  });
}

if (process.env.MODE === "cle") {
  let s = await cleRef.get();
  if (!s.exists) {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 3072, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
    await cleRef.set({ publicKey, privateKey, cree: new Date().toISOString() });
    s = await cleRef.get();
  }
  console.log("PUBLIQUE:" + Buffer.from(s.data().publicKey).toString("base64"));
} else if (process.env.MODE === "importer") {
  const k = (await cleRef.get()).data();
  if (!k) throw new Error("Pas de clé temporaire : relancer MODE=cle");
  const [env, iv, tag, corps] = fs.readFileSync(".github/suivi/import.chiffre", "utf8").trim().split(".").map((b) => Buffer.from(b, "base64"));
  const aes = crypto.privateDecrypt({ key: k.privateKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, env);
  const d = crypto.createDecipheriv("aes-256-gcm", aes, iv); d.setAuthTag(tag);
  const nouveaux = JSON.parse(Buffer.concat([d.update(corps), d.final()]).toString("utf8"));
  if (!Array.isArray(nouveaux) || !nouveaux.length || nouveaux.some((x) => !x.ref || !x.etape)) throw new Error("Lot invalide");
  const ref = db.doc("crm_boards/suivi_pac");
  const avant = (await ref.get()).data()?.dossiers ?? [];
  const liste = fusionner(avant, nouveaux);
  await ref.set({ dossiers: liste, importeLe: new Date().toISOString(), importePar: "Claude (fichier Kanban)", updatedAt: FieldValue.serverTimestamp(), updatedBy: "Claude" }, { merge: true });
  await cleRef.delete();
  const relu = (await ref.get()).data()?.dossiers ?? [];
  const parEtape = {};
  for (const x of relu) parEtape[x.etape] = (parEtape[x.etape] || 0) + 1;
  console.log("IMPORTES", relu.length, "avant", avant.length, JSON.stringify(parEtape), "; clé temporaire effacée");
}
