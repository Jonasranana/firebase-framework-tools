// Ponctuel (22/12, oui de Jonas) : récupère le lead Facebook du 14/12 avec le vrai code du rattrapage (fenêtre élargie à 9 jours). Aucun nom affiché.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const d = new URL("../functions/", import.meta.url);
fs.writeFileSync(new URL("_index.tmp.js", d), fs.readFileSync(new URL("index.js", d), "utf8") + "\nexports.__creer = createCrmFacebookLead;\n");
const src = fs.readFileSync(new URL("metaLeads.js", d), "utf8").replace("RATTRAPAGE_MS = 3 * 86400000", "RATTRAPAGE_MS = 9 * 86400000");
if (!src.includes("9 * 86400000")) throw new Error("fenêtre non élargie");
fs.writeFileSync(new URL("_metaLeads.tmp.js", d), src);
const creer = require("./_index.tmp.js").__creer;
const db = require("firebase-admin/firestore").getFirestore();
const passe = async (c) => require("./_metaLeads.tmp.js")({ db, onDocumentCreated: () => null, createCrmFacebookLead: c }).rattraperLeadsFacebook.run({});
const vus = [];
await passe(async (x) => { vus.push([x.docId, x.createdAt.toDate().toISOString(), !!x.phone, !!x.email]); return true; });
console.log("MANQUANTS", vus.length, vus.map((v) => `${v[1]} tel:${v[2]} mail:${v[3]}`).join(" ; "));
if (vus.length !== 1 || !vus[0][1].startsWith("2026-12-14T05:47")) { console.log("ARRET : pas exactement le lead attendu"); process.exit(1); }
let ajoute = false;
await passe(async (x) => { if (x.docId !== vus[0][0]) throw new Error("inattendu"); ajoute = await creer(x); return ajoute; });
const id = vus[0][0]; let a, b;
for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 5000)); a = (await db.doc(`crm_meta_alertes/${id}`).get()).data()?.status; b = (await db.doc(`crm_bienvenue/${id}`).get()).exists; if (a === "sent" && (b || !vus[0][3])) break; }
const f = (await db.doc(`crm_leads/${id}`).get()).data();
console.log("RESULTAT", JSON.stringify({ ajoute, groupe: f?.group, etiquette: f?.status, notes: f?.notes?.length, alerteEquipe: a, bienvenueReperee: b }));
process.exit(0);
