// Ponctuel (22/12, Jonas) : devis LED signés reçus dans contact@ (Yousign, Docusign, devis renvoyés par mail) comparés au groupe « Anciens clients LED ».
// Les noms ne passent jamais en clair sur GitHub (liste chiffrée avec une clé temporaire créée côté serveur).
// MODE=cle : affiche la clé publique. MODE=comparer : déchiffre, compare, range le résultat dans crm_rangement/2026-12-22-led-devis (serveur seulement), efface la clé, n'écrit aucune fiche.
// MODE=ecrire : colonne « ✅ Devis signé reçu » + valeurs ; fiches qui dorment ailleurs → groupe LED ; clients signés absents → ajoutés au groupe LED.
// Chiffres seulement dans le journal. Écritures signées « automation » (aucun mail, SMS ni notification).
import { createRequire } from "node:module";
import crypto from "node:crypto";
import fs from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
const MODE = fs.readFileSync(".github/led/mode.txt", "utf8").trim();
const cleRef = db.doc("led_import_cle/k");
const resRef = db.collection("crm_rangement").doc("2026-12-22-led-devis");
const GROUPE = "led_anciens";
const DORT = ["contacts_anciens", "nrp_anciens", "contacts"];
const COL = { key: "devisSigneLed", title: "✅ Devis signé reçu", type: "text", width: 190, custom: true };
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9@.]+/g, " ").trim();
const VIDES = new Set(["mr", "mme", "m", "madame", "monsieur", "de", "du", "la", "le", "les", "et", "des", "chez", "earl", "gaec", "scea", "sarl", "sas", "sasu", "sci", "eurl", "sa", "ets", "ferme", "domaine", "societe", "entreprise", "agricole", "exploitation", "documents", "document", "signer", "devis", "signe", "pour", "par", "eclairage", "eclairages", "interieur", "interieurs", "euro", "euros", "re", "tr", "fwd"]);
const mots = (s) => norm(s).replace(/[@.]/g, " ").split(" ").filter((w) => w.length >= 3 && !VIDES.has(w) && !/^\d+$/.test(w));
const tel9 = (s) => String(s ?? "").replace(/\D/g, "").slice(-9);
const fr = (d) => d.split("-").reverse().join("/");

if (MODE === "cle") {
  let s = await cleRef.get();
  if (!s.exists) {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 3072, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
    await cleRef.set({ publicKey, privateKey, cree: new Date().toISOString() }); s = await cleRef.get();
  }
  console.log("PUBLIQUE:" + Buffer.from(s.data().publicKey).toString("base64"));
} else if (MODE === "comparer") {
  const k = (await cleRef.get()).data(); if (!k) throw new Error("Pas de clé");
  const [env, iv, tag, corps] = fs.readFileSync(".github/led/preuves.chiffre", "utf8").trim().split(".").map((b) => Buffer.from(b, "base64"));
  const aes = crypto.privateDecrypt({ key: k.privateKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, env);
  const d = crypto.createDecipheriv("aes-256-gcm", aes, iv); d.setAuthTag(tag);
  const preuves = JSON.parse(Buffer.concat([d.update(corps), d.final()]).toString("utf8"));
  const fiches = (await db.collection("crm_leads").get()).docs.map((doc) => ({ id: doc.id, x: doc.data() })).filter((f) => !f.x.deletedAt && (f.x.board ?? "leads") === "leads")
    .map((f) => ({ id: f.id, nm: mots(f.x.name), email: norm(f.x.email), tel: tel9(f.x.phone), group: f.x.group ?? "", led: f.x.group === GROUPE }));
  const mon = (await db.collection("monday_items").select("name", "keys").get()).docs.map((x) => ({ nm: mots(x.data().name), keys: x.data().keys ?? [] }));
  const nomMatch = (E, f) => { const n = f.nm.filter((w) => E.has(w)).length; return n >= 2 || (n >= 1 && n === f.nm.length && E.size === 1); };
  const res = []; const c = { preuves: preuves.length, sansNom: 0, dansGroupeLED: 0, ailleursDort: 0, ailleursActif: 0, nouvellesAvecTel: 0, nouvellesSansTel: 0, douteux: 0 };
  for (const [i, p] of preuves.entries()) {
    const E = new Set(p.noms.flatMap(mots)); const em = (p.emails ?? []).map(norm);
    if (!E.size && !em.length) { c.sansNom++; continue; }
    let cand = fiches.filter((f) => (f.email && em.includes(f.email)) || nomMatch(E, f));
    const led = cand.filter((f) => f.led);
    if (led.length) cand = led;
    if (cand.length === 1) { const f = cand[0]; const t = f.led ? "led" : DORT.includes(f.group) ? "dort" : "actif"; c[t === "led" ? "dansGroupeLED" : t === "dort" ? "ailleursDort" : "ailleursActif"]++; res.push({ i, id: f.id, t, date: p.date, src: p.src }); continue; }
    if (cand.length > 1) { c.douteux++; continue; }
    const m = mon.filter((x) => x.nm.filter((w) => E.has(w)).length >= Math.min(2, E.size) || em.some((e) => x.keys.includes(e)));
    const tels = new Set(m.flatMap((x) => x.keys.filter((k) => /^tel\d{9}$/.test(k)).map((k) => k.slice(3))));
    const nom = p.noms.find((n) => !/@/.test(n) && n.length < 60) ?? p.noms[0];
    if (tels.size === 1) { const t = [...tels][0]; const f = fiches.find((y) => y.tel === t); if (f) { const ty = f.led ? "led" : DORT.includes(f.group) ? "dort" : "actif"; c[ty === "led" ? "dansGroupeLED" : ty === "dort" ? "ailleursDort" : "ailleursActif"]++; res.push({ i, id: f.id, t: ty, date: p.date, src: p.src }); continue; } c.nouvellesAvecTel++; res.push({ i, t: "nouvelle", tel: t, nom, email: (p.emails ?? [])[0] ?? "", date: p.date, src: p.src }); continue; }
    if (p.src.includes("docusign")) { c.sansNom++; continue; }
    c.nouvellesSansTel++; res.push({ i, t: "nouvelle", tel: "", nom, email: (p.emails ?? [])[0] ?? "", date: p.date, src: p.src });
  }
  // une fiche touchée par plusieurs preuves : la plus ancienne
  const parId = {}; for (const r of res.filter((r) => r.id)) if (!parId[r.id] || r.date < parId[r.id].date) parId[r.id] = r;
  const fin = [...Object.values(parId), ...res.filter((r) => !r.id)];
  await resRef.set({ res: fin, cree: new Date().toISOString() });
  await cleRef.delete();
  console.log("COMPARE " + JSON.stringify({ ...c, fichesDistinctes: Object.keys(parId).length, ledTotal: fiches.filter((f) => f.led).length, ledAvecDevis: Object.values(parId).filter((r) => r.t === "led").length }));
} else if (MODE === "ecrire") {
  const { res } = (await resRef.get()).data();
  const cref = db.doc("crm_boards/leads_columns"); const cfg = (await cref.get()).data()?.config ?? {};
  if (!(cfg.custom ?? []).some((x) => x.key === COL.key)) {
    const order = [...(cfg.order ?? [])]; if (order.length) { const a = order.indexOf("status"); order.splice(a >= 0 ? a + 1 : order.length, 0, COL.key); }
    await cref.update({ "config.custom": FieldValue.arrayUnion(COL), ...(order.length ? { "config.order": order } : {}) });
  }
  const at = new Date().toISOString();
  const note = (text) => ({ id: Math.random().toString(36).slice(2, 12), text, by: "automation", at, kind: "note" });
  const val = (r) => `✅ Reçu le ${fr(r.date)} (${r.src.includes("yousign") ? "Yousign" : r.src.includes("docusign") ? "Docusign" : "renvoyé par mail"})`;
  const sauve = []; const w = db.bulkWriter(); const c = { colonne: 0, deplacees: 0, creees: 0 };
  for (const r of res) {
    if (r.id) {
      const ref = db.doc(`crm_leads/${r.id}`); const x = (await ref.get()).data(); if (!x) continue;
      const upd = { [`fields.${COL.key}`]: val(r), notes: FieldValue.arrayUnion(note(`📄 Devis LED signé retrouvé dans la boîte contact@ (${val(r).slice(2)})`)), updatedBy: "automation" };
      if (r.t === "dort") { upd.group = GROUPE; upd["fields.attribue"] = "Carole"; c.deplacees++; sauve.push({ id: r.id, group: x.group ?? "", attribue: x.fields?.attribue ?? "" }); }
      w.update(ref, upd); c.colonne++;
    } else {
      const id = r.tel ? `led_${r.tel}` : `led_mail_${r.i}`;
      w.set(db.doc(`crm_leads/${id}`), { name: String(r.nom).trim(), phone: r.tel ? ("0" + r.tel).replace(/(\d{2})(?=\d)/g, "$1 ") : "", phoneKey: r.tel ? "0" + r.tel : "", email: r.email ?? "", postalCode: "", city: "", type: "LED", source: "ancien-client-led", projet: "Pompe à chaleur", status: "a_appeler", group: GROUPE, rappelLe: "", details: {}, fields: { attribue: "Carole", typeDemande: "💡 Ancien client LED", [COL.key]: val(r) }, notes: [note(`💡 Ancien client LED : devis signé retrouvé dans la boîte contact@ (${val(r).slice(2)})${r.tel ? " — numéro retrouvé dans l'archive Monday" : " — 📞 Numéro pas trouvé"}`)], createdAt: Timestamp.now(), updatedAt: FieldValue.serverTimestamp(), updatedBy: "automation" }, { merge: true });
      c.creees++; sauve.push({ id, cree: true });
    }
  }
  await w.close();
  await resRef.update({ ecrit: at, sauve });
  let ok = 0; for (const r of res) { const id = r.id ?? (r.tel ? `led_${r.tel}` : `led_mail_${r.i}`); const x = (await db.doc(`crm_leads/${id}`).get()).data(); if (x?.fields?.[COL.key]) ok++; }
  console.log("ECRIT " + JSON.stringify({ ...c, relu: ok, sur: res.length, colonne: ((await cref.get()).data()?.config?.custom ?? []).some((x) => x.key === COL.key) }));
}
