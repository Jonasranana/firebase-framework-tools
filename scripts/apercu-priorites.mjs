// Aperçu du brief du jour avec les vraies fiches (lecture seule, aucun mail envoyé).
// Le résultat contient des noms : il est CHIFFRÉ (RSA-OAEP + AES-256-GCM) avec la clé publique APERCU_CLE ;
// seul le détenteur de la clé privée peut le lire. Rien n'apparaît en clair dans les journaux.
import { createRequire } from "node:module";
import crypto from "node:crypto";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { priorites, render } = require("../functions/prioritesJour.js");
initializeApp();
const db = getFirestore();
const labels = {};
const cfg = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
const visit = (v) => { if (Array.isArray(v)) for (const o of v) { if (o && typeof o === "object" && o.key && o.label) labels[o.key] = o.label; visit(o); } else if (v && typeof v === "object") for (const x of Object.values(v)) visit(x); };
visit(cfg);
const optouts = new Set((await db.collection("email_optouts").select().get()).docs.map((d) => d.id));
const snap = await db.collection("crm_leads").get();
const now = Date.now();
const res = priorites(snap.docs.map((d) => ({ ...d.data(), id: d.id })), labels, now, optouts);
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const html = render(res, esc, `IP5PRIO${res.today.replace(/-/g, "")}`);
console.log("Comptes (sans nom) :", JSON.stringify(Object.fromEntries(Object.entries(res.sections).map(([k, v]) => [k, v.length]))), JSON.stringify(res.ecartes));
const cle = crypto.randomBytes(32), iv = crypto.randomBytes(12);
const c = crypto.createCipheriv("aes-256-gcm", cle, iv);
const corps = Buffer.concat([c.update(JSON.stringify({ html, res, labels })), c.final()]);
const enveloppe = crypto.publicEncrypt({ key: process.env.APERCU_CLE.replace(/\\n/g, "\n"), padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, cle);
const out = [enveloppe, iv, c.getAuthTag(), corps].map((b) => b.toString("base64")).join(".");
for (let i = 0; i < out.length; i += 4000) console.log("CHIFFRE:" + out.slice(i, i + 4000));
