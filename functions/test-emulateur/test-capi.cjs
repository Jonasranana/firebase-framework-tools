const assert = require("node:assert/strict");
const { req, meta, ROOT, admin } = require("./commun.cjs");
admin.initializeApp({ projectId: "demo-ip5" });
const db = admin.firestore(); db.settings({ ignoreUndefinedProperties: true });
const { FieldValue } = req("firebase-admin/firestore");
const trig = (_, h) => h;
const logs = [];
const logger = { warn: (m, d) => logs.push(["warn", m, d]), error: (m, d) => logs.push(["error", m, d]), info() {} };
const usine = (fichier) => require(fichier)({ db, logger, FieldValue, onDocumentUpdated: trig, onDocumentCreated: trig });
const nouveau = usine(ROOT + "/functions/metaCapi.js");
const fs = require("node:fs");
const ancien = fs.existsSync(__dirname + "/metaCapi.orig.js") ? usine(__dirname + "/metaCapi.orig.js") : null; // ancienne version (comparaison facultative)
const maintenant = () => new Date().toISOString();
const evtMaj = (id, avant, apres, time = maintenant()) => ({ time, params: { leadId: id }, data: { before: { data: () => avant }, after: { data: () => apres } } });
const evtCree = (id, x, time = maintenant()) => ({ time, params: { leadId: id }, data: { data: () => x } });
const lire = async (p) => (await db.doc(p).get());
const res = [];
const ok = (nom, cond, detail = "") => { res.push(`${cond ? "✅" : "❌"} ${nom}${detail ? " — " + detail : ""}`); if (!cond) process.exitCode = 1; };
(async () => {
  await fetch("http://127.0.0.1:8085/emulator/v1/projects/demo-ip5/databases/(default)/documents", { method: "DELETE" }).catch(() => {});
  await db.doc("crm_meta_capi_config/reglages").set({ actif: true, token: "jeton-test", pixels: "333333,444444", ensembleFormulaire: "111111 222222" });

  // A. Formulaire Facebook : 111111 accepte, 222222 erreur 500 puis accepte.
  const fb = { name: "Test Fictif", phone: "0600000001", source: "formulaire-facebook", board: "leads", createdAt: maintenant() };
  await db.doc("crm_leads/fb_1234567890123456").set(fb);
  meta.reponses = { "222222": [{ status: 500, body: { error: { message: "Service indisponible", code: 2, is_transient: true } } }] };
  const e1 = evtCree("fb_1234567890123456", fb);
  let jete = null;
  try { await nouveau.metaCapiLeadFormulaire(e1); } catch (e) { jete = e; }
  ok("A1 échec passager sur une destination → la fonction échoue (relance Firebase)", !!jete, jete?.message);
  ok("A2 reçu écrit seulement pour la destination acceptée", (await lire("crm_meta_capi_envoyes/fb_1234567890123456_lead/destinations/111111")).exists && !(await lire("crm_meta_capi_envoyes/fb_1234567890123456_lead/destinations/222222")).exists);
  ok("A3 fiche pas encore marquée envoyée", !(await lire("crm_leads/fb_1234567890123456")).get("metaCapi.lead"));
  const avant = meta.appels.length;
  await nouveau.metaCapiLeadFormulaire(e1); // reprise par Firebase (même événement)
  const repris = meta.appels.slice(avant);
  ok("A4 la reprise n'appelle que la destination en échec", repris.length === 1 && repris[0].pixel === "222222", JSON.stringify(repris.map((x) => x.pixel)));
  const ids = meta.appels.filter((a) => a.event_id.startsWith("fb_1234567890123456")).map((a) => a.event_id + "@" + a.event_time);
  ok("A5 même event_id et même event_time à chaque essai", new Set(ids).size === 1, ids[0]);
  ok("A6 fiche marquée envoyée après la reprise", !!(await lire("crm_leads/fb_1234567890123456")).get("metaCapi.lead"));
  const n6 = meta.appels.length; await nouveau.metaCapiLeadFormulaire(e1);
  ok("A7 un 3e passage n'envoie plus rien", meta.appels.length === n6);

  // B. Lead du site : 333333 accepte, 444444 refus définitif (paramètre invalide).
  const site = { name: "Client Fictif", phone: "0600000002", source: "landing-pac-meta", board: "leads", status: "interesse", fields: {} };
  await db.doc("crm_leads/site9002").set(site);
  meta.reponses = { "444444": [{ status: 400, body: { error: { message: "Invalid parameter", code: 100, error_subcode: 2804003 } } }] };
  const e2 = evtMaj("site9002", { ...site, status: "nrp" }, site);
  jete = null; try { await nouveau.metaCapiEtapeLead(e2); } catch (e) { jete = e; }
  ok("B1 refus définitif → pas d'échec de la fonction (pas de relance en boucle)", !jete, jete?.message);
  ok("B2 reçu pour 333333, aucun pour 444444, fiche non marquée", (await lire("crm_meta_capi_envoyes/site9002_qualifie/destinations/333333")).exists && !(await lire("crm_meta_capi_envoyes/site9002_qualifie/destinations/444444")).exists && !(await lire("crm_leads/site9002")).get("metaCapi.qualifie"));
  ok("B3 refus journalisé", logs.some((l) => /refus définitif/.test(l[1])));
  const nb = meta.appels.length; await nouveau.metaCapiEtapeLead(e2);
  const b4 = meta.appels.slice(nb);
  ok("B4 au prochain changement de statut, seule 444444 est retentée (même event_id)", b4.length === 1 && b4[0].pixel === "444444" && b4[0].event_id === "site9002_qualifie");
  ok("B5 acceptée cette fois → fiche marquée", !!(await lire("crm_leads/site9002")).get("metaCapi.qualifie"));

  // C. Jeton invalide (code 190) et 429 (limite de débit).
  const s3 = { ...site, name: "Autre Fictif" }; await db.doc("crm_leads/site9003").set(s3);
  meta.reponses = { "333333": [{ status: 400, body: { error: { message: "Invalid OAuth access token", type: "OAuthException", code: 190 } } }], "444444": [{ status: 400, body: { error: { code: 190 } } }] };
  jete = null; try { await nouveau.metaCapiEtapeLead(evtMaj("site9003", { ...s3, status: "nrp" }, s3)); } catch (e) { jete = e; }
  ok("C1 jeton invalide → refus définitif, pas de relance", !jete);
  meta.reponses = { "333333": [{ status: 429, body: { error: { code: 4, message: "Application request limit reached" } } }] };
  const s4 = { ...site, name: "Débit Fictif" }; await db.doc("crm_leads/site9004").set(s4);
  jete = null; try { await nouveau.metaCapiEtapeLead(evtMaj("site9004", { ...s4, status: "nrp" }, s4)); } catch (e) { jete = e; }
  ok("C2 limite de débit (429) → relance", !!jete);
  meta.reponses = { "333333": [{ reseau: true }] };
  jete = null; try { await nouveau.metaCapiEtapeLead(evtMaj("site9004", { ...s4, status: "nrp" }, s4, new Date(Date.now() - 25 * 3600000).toISOString())); } catch (e) { jete = e; }
  ok("C3 erreur passagère sur un événement de plus de 24 h → abandon journalisé, pas de relance", !jete && logs.some((l) => /abandon après 24 h/.test(l[1])));

  // D. Ancien marqueur : aucune reprise historique.
  const s5 = { ...site, name: "Ancien Fictif" }; await db.doc("crm_leads/site9005").set(s5);
  await db.doc("crm_meta_capi_envoyes/site9005_qualifie").set({ at: new Date("2026-11-28") });
  const nd = meta.appels.length; await nouveau.metaCapiEtapeLead(evtMaj("site9005", { ...s5, status: "nrp" }, s5));
  ok("D1 ancien marqueur présent → rien n'est renvoyé", meta.appels.length === nd);
  ok("D2 l'ancien marqueur est conservé tel quel", (await lire("crm_meta_capi_envoyes/site9005_qualifie")).exists);

  // E. Version de la PR avant correction : refus définitif = échec → relance en boucle par Firebase.
  if (ancien) {
  const s6 = { ...site, name: "Avant Fictif" }; await db.doc("crm_leads/site9006").set(s6);
  meta.reponses = { "444444": [{ status: 400, body: { error: { code: 100 } } }] };
  jete = null; try { await ancien.metaCapiEtapeLead(evtMaj("site9006", { ...s6, status: "nrp" }, s6)); } catch (e) { jete = e; }
  ok("E1 [version PR d'origine] un refus définitif fait échouer la fonction (relances jusqu'à 7 jours)", !!jete, "constat avant correction");
  }

  // F. Valeur envoyée pour un signé selon la marge.
  const vals = [];
  for (const [i, m] of [[1, 0], [2, "0,00 €"], [3, "1 234,50 €"], [4, "1.234,50"], [5, ""], [6, undefined], [7, "-300"]].entries ? [[1, 0], [2, "0,00 €"], [3, "1 234,50 €"], [4, "1.234,50"], [5, ""], [6, undefined], [7, "-300"]] : []) {
    const l = { ...site, name: "Signé Fictif", status: "o_yt99h", fields: { vientDeMeta: "oui", margeNette: m } };
    await db.doc(`crm_leads/sig${i}`).set(l);
    meta.reponses = {};
    const n = meta.appels.length;
    await nouveau.metaCapiEtapeLead(evtMaj(`sig${i}`, { ...l, status: "nrp" }, l));
    vals.push(meta.appels.slice(n).find((a) => a.event_name === "Purchase")?.value);
  }
  ok("F1 valeurs Purchase : 0 · 0 · 1234,5 · 1234,5 · 2500 (inconnue) · 2500 (absente) · 0 (négative)", JSON.stringify(vals) === JSON.stringify([0, 0, 1234.5, 1234.5, 2500, 2500, 0]), JSON.stringify(vals));
  console.log(res.join("\n"));
  process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
