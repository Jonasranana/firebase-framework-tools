// Webhook Meta « Lead Ads » → CRM maison (étape 6). Remplace l'intégration
// native Meta → Monday : le lead du formulaire Facebook/Instagram arrive
// directement dans crm_leads, avec la même alerte mail interne.
//
// NON ACTIVÉ par défaut : cette fonction a besoin de 3 secrets qui doivent
// exister AVANT le déploiement (sinon firebase refuse de déployer toutes les
// fonctions). Mise en route : voir « Activer le webhook Meta » dans
// functions/README.md, puis décommenter la ligne d'activation en bas de
// functions/index.js.

const crypto = require("node:crypto");
const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { Timestamp } = require("firebase-admin/firestore");
const { logger } = require("firebase-functions");
const { google } = require("googleapis");

const META_VERIFY_TOKEN = defineSecret("META_VERIFY_TOKEN"); // chaîne choisie par vous
const META_APP_SECRET = defineSecret("META_APP_SECRET"); // « Clé secrète » de l'app Meta
const META_PAGE_TOKEN = defineSecret("META_PAGE_TOKEN"); // jeton d'accès de la Page (leads_retrieval)

const GRAPH = "https://graph.facebook.com/v21.0";

// Noms de champs standards d'un formulaire Meta ; les autres questions vont
// dans les « infos » de la fiche.
const STANDARD = {
  full_name: "name",
  nom_complet: "name",
  first_name: "firstName",
  prenom: "firstName",
  last_name: "lastName",
  nom: "lastName",
  nom_de_famille: "lastName",
  email: "email",
  e_mail: "email",
  adresse_e_mail: "email",
  courriel: "email",
  phone_number: "phone",
  numero_de_telephone: "phone",
  telephone: "phone",
  zip_code: "postalCode",
  post_code: "postalCode",
  code_postal: "postalCode",
  city: "city",
  ville: "city",
};

// ── Rattrapage (go de Jonas du 22/12) ──
// Le 14/12, Meta n'a pas prévenu le CRM pour un envoi : le lead a été perdu. On relit donc nous-mêmes
// les envois récents de tous les formulaires de la Page et on ajoute ceux qui manquent.
const RATTRAPAGE_MS = 3 * 86400000; // on regarde 3 jours en arrière
const ATTENTE_MS = 10 * 60000; // un envoi tout récent est laissé au webhook

// envois : [{ id, created_time, field_data… }] ; existe(id) : fiche déjà créée ; creer(envoi) : true si ajoutée.
async function rattraper({ envois, existe, creer, now = Date.now(), log = logger }) {
  const r = { lus: 0, ajoutes: 0, dejaClient: 0, erreurs: 0 };
  for (const e of envois) {
    const t = Date.parse(e.created_time);
    if (!t || now - t > RATTRAPAGE_MS || now - t < ATTENTE_MS) continue;
    r.lus++;
    try {
      if (await existe(e.id)) continue;
      if (await creer(e)) {
        r.ajoutes++;
        log.warn("Lead Facebook rattrapé (Meta n'avait pas prévenu le CRM)", { leadgenId: e.id, envoye: e.created_time });
      } else r.dejaClient++; // même téléphone déjà venu du formulaire Facebook
    } catch (err) {
      r.erreurs++; // les autres envois sont quand même traités ; nouvel essai au passage suivant
      log.error("Lead Facebook : rattrapage échoué", { leadgenId: e.id, error: err.message });
    }
  }
  return r;
}

module.exports = function buildMetaLeads({
  db,
  onDocumentCreated,
  createCrmFacebookLead,
  buildLeadNotificationEmailHtml,
  buildRawMessage,
  escapeHtmlText,
  GMAIL_CLIENT_ID,
  GMAIL_CLIENT_SECRET,
  GMAIL_REFRESH_TOKEN,
  GMAIL_SENDER_EMAIL,
}) {
  async function handleLead(leadgenId) {
    const r = await fetch(`${GRAPH}/${encodeURIComponent(leadgenId)}?access_token=${encodeURIComponent(META_PAGE_TOKEN.value())}`);
    const body = await r.json().catch(() => ({}));
    if (!r.ok || !Array.isArray(body.field_data)) {
      throw new Error(`Graph API ${r.status}: ${JSON.stringify(body).slice(0, 300)}`);
    }
    return creerFiche(leadgenId, body);
  }

  // rattrape : date d'envoi (Date) quand la fiche est ajoutée après coup.
  async function creerFiche(leadgenId, body, rattrape = null) {
    const f = {};
    const details = {};
    for (const { name, values } of body.field_data) {
      const v = String(values?.[0] ?? "").trim();
      if (!v) continue;
      // Les formulaires créés en français ont des clés traduites
      // (« nom_complet », « numéro_de_téléphone »…) : on compare sans accents.
      const key = String(name ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "");
      if (STANDARD[key]) f[STANDARD[key]] = v;
      else details[String(name).replace(/_/g, " ")] = v;
    }
    const name = f.name || `${f.firstName ?? ""} ${f.lastName ?? ""}`.trim() || "Lead Facebook";
    if (body.form_id) details["Formulaire Meta"] = String(body.form_id);
    return createCrmFacebookLead({
      docId: `fb_${leadgenId}`,
      name,
      phone: f.phone,
      email: f.email,
      postalCode: f.postalCode,
      city: f.city,
      details,
      notifyMeta: true,
      ...(rattrape
        ? {
            createdAt: Timestamp.fromDate(rattrape),
            notes: [{
              id: `rattrapage-${leadgenId}`,
              text: `📘 Formulaire Facebook envoyé le ${new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" }).format(rattrape)}, ajouté après coup : Meta n'avait pas prévenu le CRM.`,
              by: "automation",
              at: new Date().toISOString(),
              kind: "note",
            }],
          }
        : {}),
    });
  }

  // Envois récents de tous les formulaires de la Page (lecture seule chez Meta).
  async function envoisRecents(depuisMs) {
    const lire = async (chemin, params) => {
      const r = await fetch(`${GRAPH}/${chemin}?${new URLSearchParams(params)}`);
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.error) throw new Error(`Graph API ${r.status} (${chemin}) : ${String(j.error?.message ?? "").slice(0, 200)}`);
      return j;
    };
    const pages = (await lire("me/accounts", { fields: "id,name,access_token", access_token: META_PAGE_TOKEN.value() })).data ?? [];
    const page = pages.find((p) => /ip5/i.test(p.name));
    if (!page) throw new Error("Page IP5 Énergie introuvable avec ce jeton");
    const forms = (await lire(`${page.id}/leadgen_forms`, { fields: "id", limit: "100", access_token: page.access_token })).data ?? [];
    const out = [];
    for (const form of forms) {
      let after = "";
      do {
        const j = await lire(`${form.id}/leads`, {
          fields: "id,created_time,form_id,field_data",
          filtering: JSON.stringify([{ field: "time_created", operator: "GREATER_THAN", value: Math.floor(depuisMs / 1000) }]),
          limit: "100",
          access_token: page.access_token,
          ...(after ? { after } : {}),
        });
        out.push(...(j.data ?? []));
        after = j.paging?.next ? j.paging.cursors?.after ?? "" : "";
      } while (after);
    }
    return out;
  }

  const rattraperLeadsFacebook = onSchedule(
    { schedule: "17 * * * *", timeZone: "Europe/Paris", region: "europe-west9", timeoutSeconds: 120, secrets: [META_PAGE_TOKEN] },
    async () => {
      if (!(await require("./automatismes").estActif(db, "rattraperLeadsFacebook"))) return;
      const r = await rattraper({
        envois: await envoisRecents(Date.now() - RATTRAPAGE_MS),
        existe: async (id) => (await db.doc(`crm_leads/fb_${id}`).get()).exists,
        creer: (e) => creerFiche(e.id, e, new Date(e.created_time)),
      });
      logger.info("Rattrapage des leads Facebook", r);
    },
  );

  // Référence unique écrite dans le mail : permet de retrouver le mail dans Gmail après une coupure.
  const refAlerte = (id) => `IP5ALERTE${String(id).replace(/[^A-Za-z0-9]/g, "")}`;
  const gmailClient = () => {
    const oauth2Client = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
    oauth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
    return google.gmail({ version: "v1", auth: oauth2Client });
  };
  async function alerteDejaDansGmail(id) {
    const r = await gmailClient().users.messages.list({ userId: "me", q: `"${refAlerte(id)}" newer_than:7d`, maxResults: 1, includeSpamTrash: true });
    return (r.data?.messages ?? []).length > 0;
  }

  async function sendAlert(f, id) {
    const name = f.name;
    // Réponses du formulaire en clair + avis rapide (demande de Jonas du 10/12).
    const R = require("./metaLeadResume");
    const { rows, avis } = R.resumeFacebook(f.details, f.postalCode);
    const banner = R.bandeauAvis(avis, escapeHtmlText);
    const gmail = gmailClient();
    const to = GMAIL_SENDER_EMAIL.value();
    await gmail.users.messages.send({
      userId: "me",
      requestBody: {
        raw: buildRawMessage({
          to,
          from: to,
          subject: `📘 Lead Formulaire Facebook — ${name} · ${avis.emoji} ${avis.titre}`,
          html: buildLeadNotificationEmailHtml({
            requestType: "Formulaire Facebook",
            name: escapeHtmlText(name),
            phone: escapeHtmlText(f.phone),
            email: escapeHtmlText(f.email),
            postalCode: escapeHtmlText(f.postalCode),
            extraRows: rows.map(([l, v]) => [escapeHtmlText(l), escapeHtmlText(v)]),
            banner,
            ficheUrl: `https://ip5energie.fr/admin?lead=${encodeURIComponent(id)}`,
            source: "formulaire-facebook",
            via: "le formulaire Facebook",
          }).replace(/(<\/body>|$)/i, `<p style="color:#9ca3af;font-size:11px;margin:12px 0 0 0;">Réf. ${refAlerte(id)}</p>$1`),
        }),
      },
    });
  }

  const metaLeadWebhook = onRequest(
    {
      secrets: [
        META_VERIFY_TOKEN,
        META_APP_SECRET,
        META_PAGE_TOKEN,
        GMAIL_CLIENT_ID,
        GMAIL_CLIENT_SECRET,
        GMAIL_REFRESH_TOKEN,
        GMAIL_SENDER_EMAIL,
      ],
      region: "europe-west9",
    },
    async (req, res) => {
      // Vérification de l'URL par Meta lors de la configuration du webhook.
      if (req.method === "GET") {
        if (req.query["hub.mode"] === "subscribe" && req.query["hub.verify_token"] === META_VERIFY_TOKEN.value()) {
          res.status(200).send(String(req.query["hub.challenge"] ?? ""));
        } else {
          res.status(403).send("forbidden");
        }
        return;
      }
      if (req.method !== "POST") {
        res.status(405).send("method not allowed");
        return;
      }
      // Signature : seul Meta connaît la clé secrète de l'app.
      const expected =
        "sha256=" + crypto.createHmac("sha256", META_APP_SECRET.value()).update(req.rawBody ?? "").digest("hex");
      const given = String(req.get("x-hub-signature-256") ?? "");
      if (given.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
        res.status(403).send("bad signature");
        return;
      }
      const ids = [];
      for (const entry of req.body?.entry ?? []) {
        for (const change of entry.changes ?? []) {
          if (change.field === "leadgen" && change.value?.leadgen_id) ids.push(String(change.value.leadgen_id));
        }
      }
      let failed = false;
      for (const id of ids) {
        try {
          await handleLead(id);
          logger.info("Lead Meta reçu", { leadgenId: id });
        } catch (err) {
          failed = true;
          logger.error("Lead Meta : traitement échoué", { leadgenId: id, error: err.message });
        }
      }
      // 500 → Meta réessaie plus tard ; la création est idempotente (fb_<id>).
      res.status(failed ? 500 : 200).send(failed ? "error" : "ok");
    },
  );

  const notifyMetaFacebookLead = onDocumentCreated({
    document: "crm_meta_alertes/{id}", region: "europe-west9", retry: true, timeoutSeconds: 60,
    secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL],
  }, async event => {
    const ref = event.data.ref;
    const id = event.params.id;
    await require("./metaAlertDelivery")(
      db,
      ref,
      async () => {
        if (!(await require("./automatismes").estActif(db, "notifyMetaFacebookLead"))) return "cancelled";
        const lead = await db.doc(`crm_leads/${id}`).get();
        if (!lead.exists || lead.get("deletedAt")) return "cancelled";
        await sendAlert(lead.data(), id);
        return "sent";
      },
      () => alerteDejaDansGmail(id),
      Date.parse(event.time) || 0,
    );
  });
  return { metaLeadWebhook, notifyMetaFacebookLead, rattraperLeadsFacebook };
};
module.exports.rattraper = rattraper;
