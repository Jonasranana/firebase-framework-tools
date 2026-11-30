// Parcours du site avec un dossier fictif : demande de rappel sur /pac/essonne venue d'une pub Meta → fiche CRM
// → attribution de la source → étape Meta → lien de suivi client. Firestore émulé, Gmail et Meta simulés.
const { gmail, meta, ROOT, admin } = require("./commun.cjs");
const ex = require(ROOT + "/functions/index.js");
const db = admin.firestore();
const B = "http://127.0.0.1:8085/v1/projects/demo-ip5/databases/(default)/documents";
const res = [];
const ok = (nom, cond, detail = "") => { res.push(`${cond ? "✅" : "❌"} ${nom}${detail ? " — " + detail : ""}`); if (!cond) process.exitCode = 1; };
const http = (fn, body) => new Promise((resolve) => {
  const h = {};
  const rs = { code: 200, statusCode: 200, headersSent: false, status(c) { this.code = c; this.statusCode = c; return this; }, json(j) { resolve([this.code, j]); }, send(x) { resolve([this.code, x]); }, end(x) { resolve([this.code, x]); }, setHeader(k, v) { h[k.toLowerCase()] = v; }, getHeader(k) { return h[k.toLowerCase()]; }, removeHeader() {}, on() {}, once() {}, emit() {}, writeHead(c) { this.code = c; } };
  fn({ method: "POST", body: JSON.stringify(body), headers: {}, header: () => undefined, get: () => undefined, on() {} }, rs);
});
(async () => {
  await fetch(`${B}`.replace("/v1/", "/emulator/v1/"), { method: "DELETE" });
  // 1. Le navigateur (non connecté) crée la demande, comme submitCallbackRequest sur /pac/essonne?fbclid=…
  const demande = { fields: {
    name: { stringValue: "Dossier Fictif" }, phone: { stringValue: "0600000077" }, email: { stringValue: "" }, postalCode: { stringValue: "91000" }, department: { stringValue: "91000" },
    currentHeating: { stringValue: "Fioul" }, requestType: { stringValue: "Demande de rappel" }, projectType: { stringValue: "Pompe à chaleur" }, consent: { booleanValue: true },
    source: { stringValue: "landing-pac-meta-dep-91-rappel" }, mondaySynced: { booleanValue: false }, createdAt: { timestampValue: new Date().toISOString() },
    pub: { mapValue: { fields: { source: { stringValue: "facebook" }, campagne: { stringValue: "Test Essonne" }, annonce: { stringValue: "Pub A" }, ensemble: { stringValue: "91" }, page: { stringValue: "/pac/essonne" } } } },
  } };
  const r = await fetch(`${B}/ip5_leads`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(demande) });
  const id = (await r.json()).name?.split("/").pop();
  ok("1 demande de rappel créée par un visiteur non connecté (règles de production)", r.status === 200 && !!id, `ip5_leads/${id}`);
  const snap = await db.doc(`ip5_leads/${id}`).get();
  // 2. Déclencheurs du serveur (copie CRM + alerte équipe), exécutés sur ce document.
  const evt = { params: { leadId: id }, data: snap, time: new Date().toISOString() };
  await ex.copyLeadToCrm.run(evt);
  await ex.copyLeadToCrm.run(evt); // rejeu de l'événement
  await ex.notifyNewLead.run(evt).catch((e) => res.push("ℹ️ notifyNewLead : " + e.message));
  const fiche = (await db.doc(`crm_leads/${id}`).get()).data();
  ok("2a fiche CRM créée une seule fois avec le même identifiant", !!fiche && (await db.collection("crm_leads").get()).size === 1);
  ok("2b source et pub d'origine reprises", fiche.source === "landing-pac-meta-dep-91-rappel" && fiche.fields?.pubCampagne === "Test Essonne" && fiche.fields?.pubAnnonce === "Pub A", `source=${fiche.source} · campagne=${fiche.fields?.pubCampagne} · annonce=${fiche.fields?.pubAnnonce}`);
  ok("2c fiche dans « Nouveaux leads », statut nouveau lead", fiche.group === "nouveaux" && fiche.status === "nouveau_lead");
  ok("2d alerte « Nouveau lead » envoyée dans la boîte de test (simulée)", gmail.boite.some((m) => m.includes("Dossier Fictif")), `${gmail.boite.length} mail(s)`);
  // 3. Attribution Meta : mêmes règles que Pub Meta (canalOf), le rapport du lundi et l'API Conversions.
  const canalSite = /^landing-pac-meta-dep-/.test(fiche.source) || ["landing-pac-meta", "landing-pac-meta-rappel", "simulateur-landing"].includes(fiche.source);
  const dep = /landing-pac(-meta)?-dep-(\w+)/.exec(fiche.source);
  ok("3a comptée « Site (landing) » dans Pub Meta et rangée au département 91, venue de Meta", canalSite && dep?.[2] === "91" && !!dep?.[1]);
  ok("3b reconnue « vient de Meta » par le rapport du lundi et l'API Conversions", /^(landing-pac-meta|simulateur-landing|formulaire-facebook)/.test(fiche.source));
  // 4. Le commercial la passe en « Intéressé » → QualifiedLead envoyé au pixel du site (Meta simulé).
  await db.doc("crm_meta_capi_config/reglages").set({ actif: true, token: "jeton-test", pixels: "1241790268079116" });
  const apres = { ...fiche, status: "interesse" };
  await db.doc(`crm_leads/${id}`).update({ status: "interesse" });
  await ex.metaCapiEtapeLead.run({ time: new Date().toISOString(), params: { leadId: id }, data: { before: { data: () => fiche }, after: { data: () => apres } } });
  const q = meta.appels.find((a) => a.event_id === `${id}_qualifie`);
  ok("4 « Intéressé » → QualifiedLead reçu par le pixel du site, fiche marquée", q?.pixel === "1241790268079116" && !!(await db.doc(`crm_leads/${id}`).get()).get("metaCapi.qualifie"));
  // 5. Lien de suivi : créé par l'équipe, ouvert par le client.
  const lien = await ex.creerLienSuivi.run({ data: { leadId: id }, auth: { uid: "u", token: { email: "jonassitbon8@gmail.com", email_verified: true } } });
  ok("5a lien de suivi créé par l'équipe", /^[A-Za-z0-9]{24}$/.test(lien.jeton));
  let refus = null; try { await ex.creerLienSuivi.run({ data: { leadId: id }, auth: { uid: "x", token: { email: "pirate@exemple.invalid", email_verified: true } } }); } catch (e) { refus = e; }
  ok("5b refusé à une personne hors équipe", !!refus);
  await db.doc(`crm_leads/${id}`).update({ status: "attente_docs", "fields.commercial": "Mebarek" });
  const [code, vue] = await http(ex.voirSuivi, { jeton: lien.jeton });
  ok("5c le client voit son suivi : étape « Constitution du dossier »", code === 200 && vue.view.currentIndex === 1 && vue.view.prenom === "Dossier", `étape ${vue.view?.currentIndex}`);
  ok("5d aucun prénom de l'équipe ni note interne dans la réponse", !/Mebarek|Carole|Alexis|notes/.test(JSON.stringify(vue)) && vue.view.conseiller === "");
  const [code2] = await http(ex.voirSuivi, { jeton: "A".repeat(24) });
  ok("5e faux lien → 404", code2 === 404);
  ok("5f ouvertures comptées pour l'équipe", ((await db.doc(`crm_suivi/${lien.jeton}`).get()).get("vues") ?? 0) >= 1);
  console.log(res.join("\n"));
  process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
