// Ponctuel, lecture seule : chantiers posés en 2026. Sortie chiffrée (rien de lisible dans les journaux).
import { createRequire } from "node:module";
import crypto from "node:crypto";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const PUB = `-----BEGIN PUBLIC KEY-----
MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEA46SKFhdCFwpEyP4DH5wZ
EYiEuDrLtqv5lGR4WtrX+jSo+LPIJArKQ+jJNAwFKItVmZym5Xll+FvsXXMkM80x
TDkGP9Xdg+2uNpBGGQN/t61qXw3LyNTZKpM/FiKgVcgqkc8UG2k+O9FM5z/kBnyL
n96Rm7Q05OjfsCTrqdSC7DXRX7NZlPBjtDTkfzm+AA60Ffr0H7T8X71C4oQkG3oD
CI5ydVdt+NPbvYcxL7leK2dvI47oIel8koDQOqOkNMIANDj7JKY55GgJS3EYQZDu
Ja+ItR6Z+uQzbRjyBsnZeO/iLURiUhYBP/KLKmwLSzZ1h4NhdfYWUkwiy4yVzueW
lD1Col2/8myesATtciEkMUFVw6O+svbI6Cpr8uFLerHzSfv/N29he7NNMmI+9FC/
pOFvDfyp7SU+sxH24TlHZ+zr6RzGn+xCentresp+Ac9gy9NdwxOO4Ky85/mGA/pA
AFkkOuD5NBOEMH5jnBF59lklZgs4ppeCZRwWQxUlWGN/AgMBAAE=
-----END PUBLIC KEY-----`;
const iso = (v) => (v?.toDate ? v.toDate().toISOString().slice(0, 10) : String(v ?? "").slice(0, 10));
const colonnes = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
const noms = {};
const visit = (v) => {
  if (Array.isArray(v)) for (const o of v) { if (o && typeof o === "object" && o.key && o.label) noms[o.key] = o.label; visit(o); }
  else if (v && typeof v === "object") for (const x of Object.values(v)) visit(x);
};
visit(colonnes);
const auj = new Date().toISOString().slice(0, 10);
const fiches = [];
for (const d of (await db.collection("crm_leads").get()).docs) {
  const x = d.data();
  if (x.deletedAt) continue;
  const f = x.fields ?? {};
  const etiquette = noms[x.status] ?? x.status ?? "";
  const raisons = [];
  if (/^(Installé|Terminé|Pose programmée)/i.test(String(f.pipeline ?? ""))) raisons.push("pipeline " + f.pipeline);
  if (/install|pos[ée]|termin/i.test(String(etiquette))) raisons.push("étiquette " + etiquette);
  if (/installe/.test(JSON.stringify(f.suiviPraimy ?? ""))) raisons.push("suivi Praimy installé");
  if (["e_pose", "termine"].includes(f.c_sxgefs)) raisons.push("étape " + (noms[f.c_sxgefs] ?? f.c_sxgefs));
  if (/^\d{4}/.test(String(f.datePose ?? ""))) raisons.push("date de pose");
  if (!raisons.length) continue;
  const docs = (await db.collection("crm_documents").where("ownerId", "==", d.id).get()).docs.map((q) => q.data()).filter((q) => !q.deletedAt).map((q) => [q.name, q.category ?? q.categorie].filter(Boolean).join(" | "));
  const champs = {};
  for (const [k, v] of Object.entries(f)) if (v !== "" && v != null) champs[noms[k] && noms[k] !== k ? noms[k] : k] = typeof v === "string" ? (noms[v] ?? v).slice(0, 200) : v;
  fiches.push({ id: d.id, nom: x.name, ville: x.city, cp: x.postalCode, board: x.board ?? "leads", groupe: x.group ?? x.groupId, etiquette, depuis: iso(x.statusChangedAt), raisons, champs, docs, notes: (x.notes ?? []).filter((n) => /pos[ée]|install|factur|chantier/i.test(String(n?.text ?? ""))).slice(-8).map((n) => iso(n.at ?? n.date) + " " + String(n.text).slice(0, 220)) });
}
const suivi = (await db.doc("crm_boards/suivi_pac").get()).data() ?? {};
let praimy = [];
try {
  const KEY = String(process.env.PRAIMY_API_KEY ?? "").replace(/\s/g, "");
  for (let p = 1; KEY && p < 30; p++) {
    const r = await fetch("https://portail.praimy.fr/api/v1/dossiers/?size=100&page=" + p, { headers: { "X-API-Key": KEY, Accept: "application/json" } });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    praimy.push(...(j.items ?? []));
    if (!j.has_next) break;
  }
} catch (e) { praimy = [{ erreur: e.message }]; }
console.log("LU", auj, "fiches", fiches.length, "praimy", praimy.length);
const cle = crypto.randomBytes(32), iv = crypto.randomBytes(12);
const c = crypto.createCipheriv("aes-256-gcm", cle, iv);
const corps = Buffer.concat([c.update(Buffer.from(JSON.stringify({ fiches, suivi, praimy }))), c.final()]);
const env = crypto.publicEncrypt({ key: PUB, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, cle);
const out = [env, iv, c.getAuthTag(), corps].map((b) => b.toString("base64")).join(".");
for (let i = 0; i < out.length; i += 4000) console.log("CHIFFRE:" + out.slice(i, i + 4000));
