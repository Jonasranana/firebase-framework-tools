const crypto = require("node:crypto");
const { req, gmail, meta, ROOT, admin } = require("./commun.cjs");
const ex = require(ROOT + "/functions/index.js");
const db = admin.firestore();
const res = [];
const ok = (nom, cond, detail = "") => { res.push(`${cond ? "✅" : "❌"} ${nom}${detail ? " — " + detail : ""}`); if (!cond) process.exitCode = 1; };
const webhook = (leadgenId) => new Promise((resolve) => {
  const body = { object: "page", entry: [{ changes: [{ field: "leadgen", value: { leadgen_id: leadgenId } }] }] };
  const raw = Buffer.from(JSON.stringify(body));
  const sig = "sha256=" + crypto.createHmac("sha256", "secret-test").update(raw).digest("hex");
  const rq = { method: "POST", body, rawBody: raw, headers: { "x-hub-signature-256": sig }, get: (h) => (h.toLowerCase() === "x-hub-signature-256" ? sig : undefined), query: {} };
  const rs = { statusCode: 0, status(c) { this.statusCode = c; return this; }, send() { resolve(this.statusCode); return this; }, json() { resolve(this.statusCode); return this; }, end() { resolve(this.statusCode); return this; }, sendStatus(c) { this.statusCode = c; resolve(c); return this; } };
  ex.metaLeadWebhook(rq, rs);
});
const leadMeta = (id, nom, tel) => (meta.leads[id] = { id, form_id: "999", field_data: [{ name: "full_name", values: [nom] }, { name: "phone_number", values: [tel] }, { name: "email", values: ["test@exemple.invalid"] }, { name: "post_code", values: ["91000"] }] });
const alerte = (id, time = new Date().toISOString()) => ex.notifyMetaFacebookLead.run({ time, params: { id }, data: { ref: db.doc(`crm_meta_alertes/${id}`), data: () => ({}) } });
const expirer = (id) => db.doc(`crm_meta_alertes/${id}`).update({ leaseUntil: 0 }); // équivaut à attendre la fin du verrou (2 min)
const tente = async (p) => { try { await p; return null; } catch (e) { return e; } };
const mails = (id) => gmail.boite.filter((m) => m.includes(`IP5ALERTEfb${id}`)).length;
(async () => {
  await fetch("http://127.0.0.1:8085/emulator/v1/projects/demo-ip5/databases/(default)/documents", { method: "DELETE" });
  // 1. Lead fictif reçu deux fois (Meta renvoie le webhook) → une seule fiche, une seule alerte.
  const A = "fb_7770000000000001".slice(3);
  leadMeta(A, "Testeur Fictif", "+33600000091");
  const c1 = await webhook(A), c2 = await webhook(A);
  const fiches = (await db.collection("crm_leads").where("phoneKey", ">=", "").get()).docs.filter((d) => d.id === `fb_${A}`);
  ok("1a webhook accepté deux fois (200)", c1 === 200 && c2 === 200, `${c1}/${c2}`);
  ok("1b une seule fiche fb_ créée", fiches.length === 1 && (await db.doc(`crm_leads/fb_${A}`).get()).get("source") === "formulaire-facebook");
  const al = await db.doc(`crm_meta_alertes/fb_${A}`).get();
  ok("1c demande d'alerte créée en même temps (pending)", al.exists && al.get("status") === "pending");
  // 2. Deux webhooks simultanés pour un nouveau lead → une seule fiche.
  const B = "7770000000000002"; leadMeta(B, "Simultané Fictif", "+33600000092");
  await Promise.all([webhook(B), webhook(B), webhook(B)]);
  ok("2 trois webhooks simultanés → une fiche, une demande d'alerte", (await db.doc(`crm_leads/fb_${B}`).get()).exists && (await db.collection("crm_meta_alertes").get()).docs.filter((d) => d.id === `fb_${B}`).length === 1);
  // 3. Panne Gmail puis reprise.
  gmail.pannes = 1;
  const e1 = await tente(alerte(`fb_${A}`));
  ok("3a panne Gmail → échec (relance Firebase)", !!e1 && /Gmail/.test(e1.message), e1?.message);
  const e2 = await tente(alerte(`fb_${A}`));
  ok("3b relance pendant le verrou → refusée, rien n'est envoyé", !!e2 && /en cours/.test(e2.message) && mails(A) === 0);
  await expirer(`fb_${A}`);
  const e3 = await tente(alerte(`fb_${A}`));
  const s3 = (await db.doc(`crm_meta_alertes/fb_${A}`).get()).data();
  ok("3c reprise après le verrou → 1 mail dans la boîte de test, statut sent", !e3 && mails(A) === 1 && s3.status === "sent", `tentatives=${s3.tentatives}`);
  await tente(alerte(`fb_${A}`));
  ok("3d nouveau passage → toujours 1 mail", mails(A) === 1);
  // 4. Deux traitements en même temps.
  gmail.delai = 800; // envoi lent : les deux traitements se chevauchent vraiment
  const r4 = await Promise.all([tente(alerte(`fb_${B}`)), tente(alerte(`fb_${B}`))]);
  gmail.delai = 0;
  const s4 = (await db.doc(`crm_meta_alertes/fb_${B}`).get()).data();
  ok("4a deux traitements simultanés (envoi lent) → un seul a pris le verrou, 1 seul mail", mails(B) === 1 && s4.tentatives === 1 && s4.status === "sent", `retours : ${r4.map((e) => e?.message || "ok").join(" | ")}`);
  await tente(alerte(`fb_${B}`));
  ok("4b la relance du second ne renvoie pas", mails(B) === 1);
  // 5. Gmail accepte, puis le serveur s'arrête avant la mise à jour Firestore.
  const C = "7770000000000003"; leadMeta(C, "Coupure Fictif", "+33600000093"); await webhook(C);
  gmail.crashApresEnvoi = 1;
  const e5 = await tente(alerte(`fb_${C}`));
  ok("5a coupure juste après l'acceptation par Gmail → 1 mail, statut non confirmé", !!e5 && mails(C) === 1 && (await db.doc(`crm_meta_alertes/fb_${C}`).get()).get("status") === "pending");
  await expirer(`fb_${C}`);
  const listes = gmail.listes;
  await tente(alerte(`fb_${C}`));
  const s5 = (await db.doc(`crm_meta_alertes/fb_${C}`).get()).data();
  ok("5b reprise : mail retrouvé dans Gmail, pas de doublon", mails(C) === 1 && s5.status === "sent" && s5.retrouveDansGmail === true && gmail.listes === listes + 1);
  if (require("node:fs").existsSync(__dirname + "/metaAlertDelivery.orig.js")) {
  // 5c. Même scénario avec la version d'origine de la PR : doublon.
  const deliverOrig = require("./metaAlertDelivery.orig.js");
  const D = "fb_7770000000000004"; await db.doc(`crm_meta_alertes/${D}`).set({ status: "pending", leadId: D });
  const envoiOrig = async () => { await fauxSend(D); return "sent"; };
  const fauxSend = async (id) => { gmail.boite.push(`IP5ALERTEfb${id.slice(3)}`); if (gmail.crashApresEnvoi-- > 0) throw new Error("coupure"); };
  gmail.crashApresEnvoi = 1;
  await tente(deliverOrig(db, db.doc(`crm_meta_alertes/${D}`), envoiOrig));
  await expirer(D);
  await tente(deliverOrig(db, db.doc(`crm_meta_alertes/${D}`), envoiOrig));
  ok("5c [version PR d'origine] même coupure → 2 mails (doublon)", mails(D.slice(3)) === 2, "constat avant correction");
  }
  // 6. Fiche supprimée avant l'envoi → alerte annulée.
  const E = "7770000000000005"; leadMeta(E, "Supprimé Fictif", "+33600000095"); await webhook(E);
  await db.doc(`crm_leads/fb_${E}`).update({ deletedAt: new Date().toISOString() });
  await tente(alerte(`fb_${E}`));
  ok("6 fiche mise à la corbeille → alerte annulée, pas de mail", mails(E) === 0 && (await db.doc(`crm_meta_alertes/fb_${E}`).get()).get("status") === "cancelled");
  // 7. Panne Gmail qui dure plus de 24 h → arrêt des relances (statut echec).
  const F = "7770000000000006"; leadMeta(F, "Panne Fictif", "+33600000096"); await webhook(F);
  gmail.pannes = 1;
  const e7 = await tente(alerte(`fb_${F}`, new Date(Date.now() - 25 * 3600000).toISOString()));
  ok("7 panne au-delà de 24 h → statut echec, plus de relance", !e7 && (await db.doc(`crm_meta_alertes/fb_${F}`).get()).get("status") === "echec");
  // 8. Le contenu de l'alerte.
  const m = gmail.boite.find((x) => x.includes(`IP5ALERTEfb${A}`)) || "";
  ok("8 mail de test : sujet, destinataire = boîte de test, nom du lead et référence", /Subject:/.test(m) && m.includes("To: boite-test@exemple.invalid") && m.includes("Testeur Fictif") && m.includes(`IP5ALERTEfb${A}`));
  console.log(res.join("\n"));
  process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
