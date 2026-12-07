// Vérification des fichiers du « Dossier RGE » par Claude (session Claude Code de Jonas, sans API payante).
// MODE=lire : lit crm_boards/dossier_rge, prend les étapes en « demande » et sort leurs fichiers CHIFFRÉS
//   (RSA-OAEP + AES-256-GCM, clé publique RGE_CLE) : rien de lisible dans les journaux GitHub.
// MODE=ecrire : applique .github/rge/resultats.json ({ "<étape>": { "statut": "ok"|"probleme", "message": "…" } })
//   → verifs.<étape> (et coche l'étape si « ok »).
import { createRequire } from "node:module";
import crypto from "node:crypto";
import fs from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getStorage } = require("firebase-admin/storage");
initializeApp({ storageBucket: "kachoto-7554c.firebasestorage.app" });
const ref = getFirestore().doc("crm_boards/dossier_rge");
const d = (await ref.get()).data() ?? {};
if (process.env.MODE === "lire") {
  const demandes = Object.entries(d.verifs ?? {}).filter(([, v]) => v?.statut === "demande").map(([id]) => id);
  console.log("DEMANDES", demandes.length, demandes.join(","));
  if (!demandes.length) process.exit(0);
  const lot = [];
  for (const id of demandes) {
    const fichiers = [];
    for (const f of d.fichiers?.[id] ?? []) {
      try {
        const [buf] = await getStorage().bucket().file(f.path).download();
        fichiers.push({ name: f.name, b64: buf.toString("base64") });
      } catch (e) {
        fichiers.push({ name: f.name, erreur: String(e.message).slice(0, 120) });
      }
    }
    lot.push({ id, fichiers });
  }
  const clair = Buffer.from(JSON.stringify(lot));
  const cle = crypto.randomBytes(32), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", cle, iv);
  const corps = Buffer.concat([c.update(clair), c.final()]);
  const env = crypto.publicEncrypt({ key: process.env.RGE_CLE.replace(/\\n/g, "\n"), padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, cle);
  const out = [env, iv, c.getAuthTag(), corps].map((b) => b.toString("base64")).join(".");
  for (let i = 0; i < out.length; i += 4000) console.log("CHIFFRE:" + out.slice(i, i + 4000));
} else if (process.env.MODE === "ecrire") {
  const res = JSON.parse(fs.readFileSync(".github/rge/resultats.json", "utf8"));
  const quand = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris" }).format(new Date());
  const maj = {};
  for (const [id, r] of Object.entries(res)) {
    if (d.verifs?.[id]?.statut !== "demande") continue; // déjà traité, ou demande retirée entre-temps
    maj[id] = r;
  }
  const verifs = {}, etapes = {};
  for (const [id, r] of Object.entries(maj)) {
    verifs[id] = { statut: r.statut === "ok" ? "ok" : "probleme", message: String(r.message ?? "").slice(0, 400), at: new Date().toISOString(), par: "Claude" };
    if (r.statut === "ok") etapes[id] = { fait: true, quand, par: "vérifié par Claude" };
  }
  if (Object.keys(verifs).length) await ref.set({ verifs, ...(Object.keys(etapes).length ? { etapes } : {}) }, { merge: true });
  console.log("ECRIT", Object.keys(verifs).length, "résultat(s) ;", Object.keys(etapes).length, "étape(s) cochée(s)");
}
