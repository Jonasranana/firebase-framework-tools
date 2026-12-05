import { createRequire } from "node:module";
import crypto from "node:crypto";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { estFrais } = require("../functions/prioritesJour.js");
initializeApp();
const db = getFirestore();
const PUB = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAlCCZznWKZB1HuFuRLvTR
dGLFRxjm8qCxN5oFM4h77y69J2EPSK7SfFABwOt0e+ED5mO9kUM0rDnUztG0Ghbs
RUjSJ7rsPzgFwHZB+KNt1sG8DlZpCE0r44kL7bHyoBaDsp7y53kZB1q5TMTRHjvK
Qi2KNGre/Au0TZbagURNMi5NA3LRhI5T9D9h6Lm/EGDnJV78Sp28+K2DIzIE75GX
L2j3WICd7H0bKhfwmlf14mIH86pXxcdWMUslPP3MmXktUKsIF8S0xFdnXC4rFggF
FCq0ucN5JdMCV0nEYPXVq7tMzrEoZCWCXcfIhskjpB7HzussN4YVN2Q7ymu7ECqx
XwIDAQAB
-----END PUBLIC KEY-----`;
const now = Date.now();
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const cfg = (await db.doc("crm_boards/leads_columns").get()).data() ?? {};
const lab = {}; for (const o of cfg.config?.options?.status ?? []) lab[o.key] = o.label;
for (const o of cfg.config?.options?.attribue ?? []) lab[o.key] = o.label;
const snap = await db.collection("crm_leads").get();
const out = [];
for (const d of snap.docs) {
  const l = d.data();
  if (l.deletedAt || (l.board || "leads") !== "leads") continue;
  const att = String(lab[l.fields?.attribue] ?? l.fields?.attribue ?? "");
  if (!(l.group === "mebarek" || /meba/i.test(att))) continue;
  if (!estFrais(l, now)) continue;
  out.push({ nom: l.name ?? "", statut: lab[l.status] ?? l.status, groupe: l.group, attribue: att, arrivee: new Date(ms(l.createdAt)).toISOString().slice(0, 10), source: l.source ?? "", tel: l.phone ?? "", maj: new Date(ms(l.statusChangedAt) || ms(l.updatedAt)).toISOString().slice(0, 10) });
}
out.sort((a, b) => (a.arrivee < b.arrivee ? 1 : -1));
console.log("NOMBRE", out.length);
const k = crypto.randomBytes(32), iv = crypto.randomBytes(12);
const c = crypto.createCipheriv("aes-256-gcm", k, iv);
const enc = Buffer.concat([c.update(JSON.stringify(out)), c.final()]);
const ek = crypto.publicEncrypt({ key: PUB, oaepHash: "sha256" }, k);
console.log("CHIFFRE " + [ek, iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join("."));
