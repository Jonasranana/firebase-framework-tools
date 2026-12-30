// Questions « Demander à l'assistant » (functions/demandesClaude.js) : la session Claude Code de Jonas les lit et y répond.
// Rien de lisible dans GitHub : tout est chiffré (RSA-OAEP + AES-256-GCM), les journaux n'écrivent que des nombres.
//  - toujours : les questions en attente, avec le résumé de la fiche, chiffrées pour la session (CLE_SESSION) ;
//  - .github/assistant/envoi.chiffre (facultatif), chiffré pour le serveur avec la clé « PUBLIQUE: » du passage précédent :
//    [{ "chercher": "nom" }] → fiches trouvées ; [{ "id", "leadId"?, "question"?, "reponse" }] → réponse posée dans la fiche.
import { createRequire } from "node:module";
import crypto from "node:crypto";
import fs from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const OAEP = { padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" };
const refCle = db.doc("crm_claude_cle/k");
let cles = (await refCle.get()).data();
if (!cles) {
  const k = crypto.generateKeyPairSync("rsa", { modulusLength: 3072, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
  cles = { pub: k.publicKey, prive: k.privateKey, le: new Date().toISOString() };
  await refCle.set(cles);
}
console.log("PUBLIQUE:" + Buffer.from(cles.pub).toString("base64"));
const sans = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// Jamais le téléphone, l'e-mail ni l'adresse : inutiles pour répondre.
const resume = (id, l) => ({
  leadId: id, nom: l.name ?? "", ville: [l.postalCode, l.city].filter(Boolean).join(" "), etiquette: l.status ?? "", groupe: l.group ?? "", recu: l.createdAt ?? "", rappel: [l.rappelLe, l.fields?.rappelHeure].filter(Boolean).join(" "),
  details: l.details ?? {}, champs: Object.fromEntries(Object.entries(l.fields ?? {}).filter(([k, v]) => v && !/mail|tel|phone|adresse|lien|url/i.test(k)).map(([k, v]) => [k, String(v).slice(0, 200)])), documents: l.docCats ?? [],
  notes: (Array.isArray(l.notes) ? l.notes : []).slice(-25).map((n) => ({ le: n.at, par: String(n.by ?? "").split("@")[0], type: n.kind ?? "note", texte: String(n.text ?? "").slice(0, 500), ...(n.reponse ? { reponse: String(n.reponse).slice(0, 500) } : {}) })),
});
const sortie = { questions: [], trouves: [] };
const envoi = ".github/assistant/envoi.chiffre";
if (fs.existsSync(envoi)) {
  const [env, iv, tag, corps] = fs.readFileSync(envoi, "utf8").trim().split(".").map((x) => Buffer.from(x, "base64"));
  const d = crypto.createDecipheriv("aes-256-gcm", crypto.privateDecrypt({ key: cles.prive, ...OAEP }, env), iv);
  d.setAuthTag(tag);
  const lignes = JSON.parse(Buffer.concat([d.update(corps), d.final()]).toString("utf8"));
  let posees = 0;
  const cherche = lignes.filter((x) => x.chercher).map((x) => sans(x.chercher).split(/\s+/).filter(Boolean));
  if (cherche.length) (await db.collection("crm_leads").get()).forEach((s) => {
    const l = s.data();
    if (!l.deletedAt && cherche.some((mots) => mots.every((m) => sans(l.name).includes(m))) && sortie.trouves.length < 12) sortie.trouves.push(resume(s.id, l));
  });
  for (const x of lignes.filter((x) => x.reponse && /^[\w-]{6,80}$/.test(x.id ?? "")))
    await db.doc(`crm_claude_reponses/${x.id}`).create({ reponse: String(x.reponse), leadId: x.leadId ?? "", question: x.question ?? "", le: new Date().toISOString() }).then(() => posees++, () => {});
  console.log("TROUVES", sortie.trouves.length, "REPONSES", posees);
}
const att = await db.collection("crm_claude_demandes").where("etat", "==", "attente").get();
for (const s of att.docs) {
  const l = (await db.doc(`crm_leads/${s.get("leadId")}`).get()).data();
  if (l && !l.deletedAt) sortie.questions.push({ id: s.id, question: s.get("question"), par: String(s.get("par")).split("@")[0], le: s.get("le"), fiche: resume(s.get("leadId"), l) });
}
console.log("QUESTIONS", sortie.questions.length);
if (sortie.questions.length || sortie.trouves.length) {
  const cle = crypto.randomBytes(32), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", cle, iv);
  const corps = Buffer.concat([c.update(JSON.stringify(sortie)), c.final()]);
  const out = [crypto.publicEncrypt({ key: process.env.CLE_SESSION.replace(/\\n/g, "\n"), ...OAEP }, cle), iv, c.getAuthTag(), corps].map((b) => b.toString("base64")).join(".");
  for (let i = 0; i < out.length; i += 4000) console.log("CHIFFRE:" + out.slice(i, i + 4000));
}
