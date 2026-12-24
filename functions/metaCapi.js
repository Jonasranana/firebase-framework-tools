// ─────────────────────────────────────────────────────────────────────────
// « Dire à Meta qui sont les bons clients » (API Conversions de Meta).
// Quand un lead venu des pubs Meta devient intéressé (ou plus) puis signé dans
// le CRM, le serveur l'envoie à Meta : Meta apprend alors à chercher des gens
// qui ressemblent aux clients qui avancent et signent, pas aux « NRP ».
//
// Réglages : Firestore crm_meta_capi_config/reglages (saisis par Jonas dans la page Pub Meta) :
//   { actif: true, token: "…", pixels: "1241790268079116", ensembleFormulaire?: "2351411198939956", testCode?: "TEST123", version?: "v23.0" }
// Leads du formulaire Facebook (fiches fb_<identifiant Meta>) : envoyés à l'ensemble « IP5 CRM »
// (ensembleFormulaire) avec l'identifiant du lead Meta → Meta les reconnaît exactement.
// Pour eux, l'arrivée du lead (« Lead ») est aussi envoyée, comme Meta le demande.
// Sans jeton ou si actif ≠ true : rien n'est envoyé.
// Données envoyées : seulement chiffrées (SHA-256) — téléphone, e-mail, prénom, nom,
// code postal, pays, identifiant de la fiche — comme le demande Meta.
// Une seule fois par fiche et par étape (repère fields metaCapi.<étape> sur la fiche).
// Journal : crm_meta_capi_log (lu dans la page Pub Meta).
// ─────────────────────────────────────────────────────────────────────────
const crypto = require("node:crypto");

module.exports = ({ db, logger, FieldValue, onDocumentUpdated, onDocumentCreated }) => {
  const ENSEMBLE_FORMULAIRE = "2351411198939956";
  // Identifiant du lead Meta : fiche fb_<chiffres> créée par le webhook du formulaire Facebook.
  const leadIdMeta = (id, x) => {
    const m = /^fb_(\d{6,25})$/.exec(String(id));
    return m ? m[1] : String(x.fields?.metaLeadId || x.metaLeadId || "");
  };
  const sha = (v) => crypto.createHash("sha256").update(String(v).trim().toLowerCase()).digest("hex");
  const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");

  // Noms des étiquettes ajoutées dans le CRM (clés o_…), relus toutes les 10 minutes.
  let labels = {};
  let labelsAt = 0;
  async function libelle(key) {
    if (Date.now() - labelsAt > 600000) {
      try {
        const cfg = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
        const out = {};
        const visit = (v) => {
          if (Array.isArray(v)) for (const o of v) { if (o && typeof o === "object" && o.key && o.label) out[o.key] = o.label; visit(o); }
          else if (v && typeof v === "object") for (const x of Object.values(v)) visit(x);
        };
        visit(cfg);
        labels = out;
        labelsAt = Date.now();
      } catch {
        /* garde l'ancienne liste */
      }
    }
    return String(labels[key] ?? key ?? "");
  }

  const QUALIFIE = /^(interesse|rdv_pris|proposition_envoyee|propal_praimy|propal_recu|instal_prevu|vt_praimy|vt_faite_bets|en_cours_bets|installer_bets|attente_docs|docs_recu)$/;
  async function etape(status) {
    const s = String(status ?? "");
    const l = await libelle(s);
    if (s === "o_yt99h" || /^\s*sign/i.test(l)) return "signe";
    if (QUALIFIE.test(s) || /propal|int[ée]ress|rdv|devis|visite|vt\b|docs? re/i.test(l)) return "qualifie";
    return null;
  }

  const vientDeMeta = (x) => {
    if (x.fields?.vientDeMeta === "oui") return true;
    if (x.fields?.vientDeMeta === "non") return false;
    if (String(x.fields?.pubSource ?? "").toLowerCase() === "parrainage") return false;
    const src = String(x.source ?? "");
    return /^(landing-pac-meta|simulateur-landing|formulaire-facebook)/.test(src) || (/^site \(incomplet\)/i.test(src) && !/whatsapp|reactivation/i.test(src));
  };

  function userData(id, x) {
    const u = { country: [sha("fr")], external_id: [sha(id)] };
    let tel = String(x.phone ?? "").replace(/[^\d+]/g, "");
    if (tel.startsWith("+")) tel = tel.slice(1);
    else if (tel.startsWith("00")) tel = tel.slice(2);
    else if (tel.startsWith("0") && tel.length === 10) tel = `33${tel.slice(1)}`;
    if (tel.length >= 10) u.ph = [sha(tel)];
    if (/@/.test(x.email ?? "")) u.em = [sha(x.email)];
    const [prenom, ...nom] = String(x.name ?? "").trim().split(/\s+/);
    if (norm(prenom)) u.fn = [sha(norm(prenom))];
    if (nom.length && norm(nom.join(""))) u.ln = [sha(norm(nom.join("")))];
    const cp = String(x.postalCode ?? x.fields?.cp ?? "").replace(/\D/g, "").slice(0, 5);
    if (cp.length === 5) u.zp = [sha(cp)];
    // Formulaire Facebook : l'identifiant du lead Meta permet un rapprochement exact.
    const leadId = leadIdMeta(id, x);
    if (/^\d+$/.test(leadId)) u.lead_id = leadId;
    return u;
  }

  // « 1 234,50 € », « 1.234,50 », « 1234.5 », « 0 » → nombre ; vide ou illisible → null. Jamais négatif.
  function lireMontant(v) {
    if (typeof v === "number") return Number.isFinite(v) ? Math.max(0, v) : null;
    let t = String(v ?? "").replace(/[\s\u00a0\u202f€]/g, "").replace(/[^\d.,-]/g, "");
    if (!t || !/\d/.test(t)) return null;
    if (t.includes(",") && t.includes(".")) t = t.lastIndexOf(",") > t.lastIndexOf(".") ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
    else if (t.includes(",")) t = /^-?\d{1,3}(,\d{3})+$/.test(t) ? t.replace(/,/g, "") : t.replace(",", ".");
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
    const n = Number(t);
    return Number.isFinite(n) ? Math.max(0, n) : null;
  }

  // Erreur passagère (réseau, 5xx, 429, erreur marquée is_transient par Meta) : la fonction est relancée.
  // Refus définitif (jeton, paramètre, destination inconnue…) : journalisé, pas de relance en boucle.
  const passagere = (status, corps) => {
    if (!status || status >= 500 || status === 429) return true;
    try {
      const e = JSON.parse(corps)?.error;
      return e?.is_transient === true || [1, 2, 4, 17, 32, 341, 613].includes(Number(e?.code));
    } catch {
      return false;
    }
  };

  async function envoyer(cfg, id, x, quoi, eventTime) {
    const formulaire = !!leadIdMeta(id, x);
    const liste = formulaire ? String(cfg.ensembleFormulaire || ENSEMBLE_FORMULAIRE) : String(cfg.pixels || "1241790268079116");
    const pixels = liste.split(/[,\s]+/).filter((p) => /^\d{6,20}$/.test(p));
    const version = /^v\d+\.\d+$/.test(cfg.version ?? "") ? cfg.version : "v23.0";
    const nom = quoi === "signe" ? "Purchase" : quoi === "lead" ? "Lead" : "QualifiedLead";
    // Marge saisie : 0 reste 0 ; inconnue → 2 500 €, la marge minimale comptée dans la page Pub Meta (MARGE_MIN, décision de Jonas le 30/11/2026).
    const marge = lireMontant(x.fields?.margeNette);
    const valeur = marge !== null ? marge : (quoi === "signe" ? 2500 : undefined);
    const evt = {
      event_name: nom,
      event_time: quoi === "lead" ? Math.floor((x.createdAt?.toMillis?.() || Date.parse(x.createdAt ?? "") || Date.now()) / 1000) : eventTime,
      action_source: "system_generated",
      event_id: `${id}_${quoi}`,
      user_data: userData(id, x),
      custom_data: { event_source: "crm", lead_event_source: "CRM IP5 Energie", ...(valeur !== undefined && (valeur !== 0 || quoi === "signe") ? { value: valeur, currency: "EUR" } : {}) },
    };
    if (!pixels.length) {
      logger.warn("API Conversions Meta : aucune destination valide", { id });
      return { complet: false };
    }
    const echecs = [];
    const refus = [];
    for (const pixel of new Set(pixels)) {
      const recu = db.doc(`crm_meta_capi_envoyes/${id}_${quoi}/destinations/${pixel}`);
      if ((await recu.get()).exists) continue;
      let ok = false;
      let reponse = "";
      let status = 0;
      let reponseComplete = "";
      try {
        const r = await fetch(`https://graph.facebook.com/${version}/${pixel}/events?access_token=${encodeURIComponent(cfg.token)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: [evt], ...(cfg.testCode ? { test_event_code: String(cfg.testCode) } : {}) }),
        });
        status = Number(r.status) || (r.ok ? 200 : 0);
        reponseComplete = await r.text();
        reponse = reponseComplete.slice(0, 300);
        ok = r.ok && JSON.parse(reponseComplete).events_received === 1;
      } catch (e) {
        if (!reponse) reponse = String(e?.message ?? e).slice(0, 300);
      }
      // Reçu par destination : une reprise ne renvoie qu'aux destinations sans reçu, avec le même event_id.
      if (ok) await recu.set({ at: FieldValue.serverTimestamp(), event_id: evt.event_id });
      else if (status >= 200 && status < 300) echecs.push(pixel); // 200 sans confirmation : on retente (borné à 24 h).
      else if (passagere(status, reponseComplete)) echecs.push(pixel);
      else refus.push(pixel);
      await db.collection("crm_meta_capi_log").add({ at: FieldValue.serverTimestamp(), leadId: id, nom: String(x.name ?? "").split(/\s+/)[0] ?? "", etape: quoi, evenement: nom, pixel, ok, reponse, test: !!cfg.testCode, formulaire });
      if (!ok) logger.warn("API Conversions Meta : envoi refusé", { id, pixel, reponse });
    }
    if (echecs.length) throw new Error("Destinations Meta en échec : " + echecs.join(", "));
    if (refus.length) logger.warn("API Conversions Meta : refus définitif, pas de relance", { id, etape: quoi, destinations: refus });
    return { complet: !refus.length };
  }

  async function uneFois(cfg, id, x, q, time) {
    // Les anciens marqueurs sont ambigus. Leur reprise demande un rapprochement manuel.
    if ((await db.doc(`crm_meta_capi_envoyes/${id}_${q}`).get()).exists) return;
    const r = await envoyer(cfg, id, x, q, Math.floor(Date.parse(time) / 1000));
    if (r.complet) await db.doc(`crm_leads/${id}`).update({ [`metaCapi.${q}`]: new Date().toISOString() });
  }

  // Relance automatique (retry) bornée : au-delà de 24 h après l'événement, on arrête et on journalise.
  const REPRISE_MAX_MS = 24 * 3600000;
  async function borne(event, fn) {
    try {
      await fn();
    } catch (e) {
      if (Date.now() - Date.parse(event.time) > REPRISE_MAX_MS) {
        logger.error("API Conversions Meta : abandon après 24 h de reprises", { id: event.params?.leadId, error: e.message });
        return;
      }
      throw e;
    }
  }

  return {
    metaCapiEtapeLead: onDocumentUpdated({ document: "crm_leads/{leadId}", region: "europe-west9", maxInstances: 3, retry: true }, async (event) => {
      const avant = event.data?.before?.data();
      const apres = event.data?.after?.data();
      if (!avant || !apres || apres.deletedAt) return;
      if (avant.status === apres.status && avant.fields?.vientDeMeta === apres.fields?.vientDeMeta) return;
      if ((apres.board || "leads") !== "leads" || !vientDeMeta(apres)) return;
      // Demande du site : le visiteur n'a pas accepté le suivi publicitaire, rien ne part chez Meta.
      if (apres.accordPub === "non") return;
      const quoi = await etape(apres.status);
      if (!quoi) return;
      // Pas activé (pas de jeton) : on ne marque rien, pour envoyer normalement une fois activé.
      const cfg = (await db.doc("crm_meta_capi_config/reglages").get()).data() ?? {};
      if (cfg.actif !== true || !cfg.token) return;
      const id = event.params.leadId;
      // Un signé est aussi un lead qualifié : les deux étapes sont envoyées (une fois chacune).
      const aFaire = quoi === "signe" ? ["qualifie", "signe"] : ["qualifie"];
      await borne(event, async () => {
        for (const q of aFaire) if (!apres.metaCapi?.[q]) await uneFois(cfg, id, apres, q, event.time);
      });
    }),

    // Lead du formulaire Facebook qui arrive dans le CRM : « Lead » envoyé à l'ensemble « IP5 CRM ».
    metaCapiLeadFormulaire: onDocumentCreated({ document: "crm_leads/{leadId}", region: "europe-west9", maxInstances: 3, retry: true }, async (event) => {
      const id = event.params.leadId;
      const x = event.data?.data();
      if (!x || !/^fb_\d+$/.test(id) || x.deletedAt || (x.board || "leads") !== "leads") return;
      const cfg = (await db.doc("crm_meta_capi_config/reglages").get()).data() ?? {};
      if (cfg.actif !== true || !cfg.token) return;
      await borne(event, () => uneFois(cfg, id, x, "lead", event.time));
    }),
  };
};
