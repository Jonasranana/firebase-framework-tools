const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { onRequest, onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { logger } = require("firebase-functions");
const { google } = require("googleapis");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");
const { readFileSync } = require("node:fs");
const path = require("node:path");

initializeApp();
const db = getFirestore();

const GMAIL_CLIENT_ID = defineSecret("GMAIL_CLIENT_ID");
const GMAIL_CLIENT_SECRET = defineSecret("GMAIL_CLIENT_SECRET");
const GMAIL_REFRESH_TOKEN = defineSecret("GMAIL_REFRESH_TOKEN");
const GMAIL_SENDER_EMAIL = defineSecret("GMAIL_SENDER_EMAIL");
const MONDAY_API_TOKEN = defineSecret("MONDAY_API_TOKEN");
const MONDAY_WEBHOOK_SECRET = defineSecret("MONDAY_WEBHOOK_SECRET");
const TWILIO_ACCOUNT_SID = defineSecret("TWILIO_ACCOUNT_SID");
const TWILIO_AUTH_TOKEN = defineSecret("TWILIO_AUTH_TOKEN");
const TWILIO_FROM_NUMBER = "+33939207357";
const PRAIMY_API_KEY = defineSecret("PRAIMY_API_KEY");
const DRIVE_SA_KEY = defineSecret("DRIVE_SA_KEY");

const SITE_URL = "https://ip5energie.fr";

// Les en-têtes (From, Subject...) doivent rester en ASCII : les caractères
// accentués sont encodés au format RFC 2047 (mot encodé), sinon ils sont
// mal réinterprétés par les clients mail (accents en caractères parasites).
function encodeHeaderWord(text) {
  return `=?utf-8?B?${Buffer.from(text, "utf-8").toString("base64")}?=`;
}

function buildRawMessage({ to, from, subject, html }) {
  const message = [
    `From: ${encodeHeaderWord("IP5 Énergie")} <${from}>`,
    `To: ${to}`,
    "Content-Type: text/html; charset=utf-8",
    "MIME-Version: 1.0",
    `Subject: ${encodeHeaderWord(subject)}`,
    "",
    html,
  ].join("\r\n");

  return Buffer.from(message)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

// Variante avec pièce(s) jointe(s) (multipart/mixed) : utilisée pour les
// modèles de mail Monday qui joignent un ou plusieurs documents (ex. fiche
// technique en plusieurs PDF). Sans pièce jointe, retombe sur le message
// simple ci-dessus.
function buildRawMessageWithAttachment({ to, from, subject, html, attachments }) {
  if (!attachments || attachments.length === 0) {
    return buildRawMessage({ to, from, subject, html });
  }
  const boundary = `ip5_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const attachmentParts = attachments.flatMap((attachment) => {
    const fileData = (attachment.content ?? readFileSync(attachment.path)).toString("base64");
    // RFC 2045 : les lignes base64 doivent être limitées à 76 caractères.
    const fileDataWrapped = fileData.match(/.{1,76}/g).join("\r\n");
    return [
      `--${boundary}`,
      `Content-Type: ${attachment.mimeType}; name="${attachment.filename}"`,
      "Content-Transfer-Encoding: base64",
      `Content-Disposition: attachment; filename="${attachment.filename}"`,
      "",
      fileDataWrapped,
      "",
    ];
  });
  const message = [
    `From: ${encodeHeaderWord("IP5 Énergie")} <${from}>`,
    `To: ${to}`,
    "MIME-Version: 1.0",
    `Subject: ${encodeHeaderWord(subject)}`,
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/html; charset=utf-8",
    "",
    html,
    "",
    ...attachmentParts,
    `--${boundary}--`,
  ].join("\r\n");

  return Buffer.from(message)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function buildEmailHtml({ nomContact, isContrat, link, prime }) {
  const intro = isContrat
    ? "Voici le contrat d'entretien de votre station de gonflage à valider et signer en ligne."
    : "Voici le pré-devis de votre station de gonflage à valider et signer en ligne.";

  return `
    <div style="font-family: Arial, sans-serif; color:#1f2937; max-width:560px;">
      <p>Bonjour ${nomContact || ""},</p>
      <p>${intro}</p>
      ${prime ? `<p><strong>Montant financé par la prime CEE : ${prime}</strong></p>` : ""}
      <p>
        <a href="${link}" style="display:inline-block; background:#0f2b4a; color:#ffffff; text-decoration:none; padding:12px 20px; border-radius:10px; font-weight:bold;">
          Consulter et signer le document
        </a>
      </p>
      <p style="font-size:13px; color:#6b7280;">
        Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br/>
        <a href="${link}">${link}</a>
      </p>
      <p>Cordialement,<br/>L'équipe IP5 Énergie</p>
    </div>
  `;
}

// E-mail interne envoyé sur contact@ip5energie.com dès qu'un lead arrive
// dans ip5_leads, avant même la synchro Monday (cron toutes les 15 min) :
// délai de traitement le plus court possible. Envoyé pour tous les leads,
// quel que soit le projet (PAC, solaire, les deux).

// ── Espace client (ip5energie.fr/mon-espace) : voir functions/espaceClient.js ──
const ESPACE = require("./espaceClient")({
  db,
  logger,
  FieldValue: require("firebase-admin/firestore").FieldValue,
  onCall,
  HttpsError,
  getStorage: require("firebase-admin/storage").getStorage,
});
exports.espaceClient = ESPACE.espaceClient;

// Mail de bienvenue (functions/bienvenue.js) : un seul par fiche, même si la
// fonction est rejouée ou si le lead arrive par deux circuits (repère crm_bienvenue/<id>).
// Le lien vers l'espace client n'est ajouté que lorsque l'espace est ouvert.
async function envoyerBienvenue({ leadId, email, name, creneau = null }) {
  const B = require("./bienvenue");
  const to = String(email ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return "sans e-mail";
  const repere = db.doc(`crm_bienvenue/${leadId}`);
  try {
    await repere.create({ etat: "envoi", le: FieldValue.serverTimestamp() });
  } catch {
    return "déjà envoyé";
  }
  let lienEspace = "";
  try {
    if (await ESPACE.ouvert()) lienEspace = `${SITE_URL}/mon-espace?d=${await ESPACE.jetonEspace(leadId)}`;
  } catch (e) {
    logger.warn("Lien espace client non créé", { leadId, error: e.message });
  }
  const oauth2Client = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
  oauth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
  const gmail = google.gmail({ version: "v1", auth: oauth2Client });
  const prenom = B.prenomDe(name);
  const raw = buildRawMessage({
    to,
    from: GMAIL_SENDER_EMAIL.value(),
    subject: B.sujetBienvenue(prenom),
    html: B.htmlBienvenue({ prenom, lienEspace, creneau, contactEmail: GMAIL_SENDER_EMAIL.value() }),
  });
  try {
    await gmail.users.messages.send({ userId: "me", requestBody: { raw } });
  } catch (err) {
    await repere.delete().catch(() => {}); // permet la relance
    throw err;
  }
  await repere.update({ etat: "envoye", avecEspace: !!lienEspace });
  return "envoyé";
}

exports.sendLeadWelcomeEmail = onDocumentCreated(
  {
    document: "ip5_leads/{leadId}",
    secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL],
    region: "europe-west9",
    // Attend jusqu'à 2 min le créneau d'appel choisi sur l'écran « Merci » (21/12).
    timeoutSeconds: 300,
  },
  async (event) => {
    if (!(await require("./automatismes").estActif(db, "sendLeadWelcomeEmail"))) return;
    const data = event.data?.data();
    const leadId = event.params.leadId;
    if (!data || !data.email) {
      logger.info("Lead sans e-mail, envoi de bienvenue ignoré", { leadId });
      return;
    }
    // Contenu propre à la pompe à chaleur : pas pour les leads seulement solaire.
    const projectType = String(data.projectType ?? "").trim().toLowerCase();
    if (!(projectType.includes("pompe") || projectType.includes("les deux"))) {
      logger.info("Lead sans intérêt PAC, envoi de bienvenue ignoré", { leadId, projectType: data.projectType });
      return;
    }
    const S = require("./leadsSuivi");
    // Client qui a refait la simulation : il a déjà reçu son mail de bienvenue.
    const racine = await S.chercherDoublon(db, leadId, data).catch(() => "");
    if (racine) {
      logger.info("Mail de bienvenue ignoré : même client que la demande précédente", { leadId, racine });
      return;
    }
    const creneau = await S.attendreCreneau(event.data.ref, 120000);
    try {
      const r = await envoyerBienvenue({ leadId, email: data.email, name: data.name, creneau });
      logger.info("Mail de bienvenue (site)", { leadId, resultat: r, avecCreneau: !!creneau });
    } catch (err) {
      logger.error("Échec de l'envoi du mail de bienvenue", { leadId, error: err.message });
      throw err;
    }
  },
);

// Même mail pour les leads du formulaire Facebook (ils arrivent directement dans
// crm_leads, sans passer par ip5_leads) : demande de Jonas du 21/12.
exports.bienvenueFacebook = onDocumentCreated(
  {
    document: "crm_leads/{leadId}",
    secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL],
    region: "europe-west9",
  },
  async (event) => {
    const data = event.data?.data();
    if (!data || data.source !== "formulaire-facebook" || !data.email) return;
    if (!(await require("./automatismes").estActif(db, "sendLeadWelcomeEmail"))) return;
    const leadId = event.params.leadId;
    try {
      const r = await envoyerBienvenue({ leadId, email: data.email, name: data.name });
      logger.info("Mail de bienvenue (formulaire Facebook)", { leadId, resultat: r });
    } catch (err) {
      logger.error("Échec de l'envoi du mail de bienvenue", { leadId, error: err.message });
      throw err;
    }
  },
);

// SMS de confirmation envoyé dès qu'une demande arrive du site (en plus du mail de
// bienvenue). Un seul SMS par demande, même si la fonction est rejouée : un document
// repère « lead_sms_sent/<id> » est créé avant l'envoi (create() échoue s'il existe).
exports.sendLeadWelcomeSms = onDocumentCreated(
  {
    document: "ip5_leads/{leadId}",
    secrets: [TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN],
    region: "europe-west9",
  },
  async (event) => {
    if (!(await require("./automatismes").estActif(db, "sendLeadWelcomeSms"))) return;
    const data = event.data?.data();
    const leadId = event.params.leadId;
    if (!data) return;
    // Campagnes de réactivation (anciens contacts relancés) : pas de SMS de bienvenue.
    if (String(data.source ?? "").startsWith("reactivation")) return;
    // Client qui a refait la simulation (même téléphone, moins de 3 jours) : un seul SMS.
    if (await require("./leadsSuivi").chercherDoublon(db, leadId, data).catch(() => "")) return;
    const to = toE164French(data.phone);
    if (!to || !to.startsWith("+")) {
      logger.info("Lead sans numéro valide, SMS de confirmation ignoré", { leadId });
      return;
    }
    const marker = db.doc(`lead_sms_sent/${leadId}`);
    try {
      await marker.create({ at: new Date().toISOString(), to });
    } catch (err) {
      if (err.code === 6) return; // déjà envoyé
      throw err;
    }
    const prenom = String(data.firstName ?? String(data.name ?? "").split(/\s+/)[0] ?? "").trim();
    const body = `IP5 Énergie : ${prenom ? `bonjour ${prenom}, ` : ""}nous avons bien reçu votre demande. Un conseiller va vous rappeler. Pour nous joindre : ${SMS_PHONE_NUMBERS}.`;
    const ok = await sendTwilioSms({ to, body, accountSid: TWILIO_ACCOUNT_SID.value(), authToken: TWILIO_AUTH_TOKEN.value() });
    if (!ok) {
      await marker.delete().catch(() => {});
      logger.error("SMS de confirmation non envoyé", { leadId });
      return;
    }
    logger.info("SMS de confirmation lead envoyé", { leadId });
    // Trace dans le chat de la fiche CRM (si la fiche existe déjà ; jamais de création ici).
    try {
      await db.doc(`crm_leads/${leadId}`).update({
        notes: FieldValue.arrayUnion({
          id: Math.random().toString(36).slice(2, 10),
          text: `💬 SMS envoyé : « ${body} »`,
          by: "automation",
          at: new Date().toISOString(),
          kind: "message",
        }),
      });
    } catch {
      /* la fiche CRM n'est pas encore créée : pas de trace, sans importance */
    }
  },
);

// Demandes incomplètes : un visiteur qui a donné ses coordonnées (nom, téléphone, e-mail) et
// accepté d'être recontacté, puis n'a pas fini le simulateur, a une fiche dans « Nouveaux leads »
// de Pac Pac, avec un message « Demande incomplète » dans la bulle (historique de la fiche), mise à
// jour à chaque réponse. Sans coordonnées complètes et sans accord, rien n'est enregistré (pas de
// démarchage de personnes qui n'ont rien demandé). La fiche part à la corbeille quand la demande
// complète arrive (voir copyLeadToCrm), la vraie fiche prenant sa place.
const TRACK_LABELS = {
  housingType: "Logement",
  ownerStatus: "Propriétaire",
  currentHeating: "Chauffage",
  department: "Département",
  householdSize: "Foyer",
  incomeBracket: "Revenus",
  projectTiming: "Échéance",
  projectType: "Projet",
};
let incompleteSetupDone = false;
async function cleanupOldIncomplete() {
  if (incompleteSetupDone) return;
  // Anciennes fiches anonymes (ancien tableau « Demandes incomplètes ») : à la corbeille (30 jours).
  const old = await db.collection("crm_leads").where("board", "==", "board_incomplets").get();
  await Promise.all(
    old.docs.filter((d) => !d.get("deletedAt")).map((d) =>
      d.ref.update({ deletedAt: FieldValue.serverTimestamp(), deletedBy: "fiche sans coordonnées", updatedBy: "site incomplet" }),
    ),
  );
  incompleteSetupDone = true;
}

// Compteur anonyme du parcours du simulateur (site) : nombre de visiteurs qui VOIENT chaque étape,
// par jour et par source. Aucune donnée personnelle. Lu par le CRM pour savoir où les gens abandonnent.
// Firestore : site_entonnoir/<AAAA-MM-JJ> { "<source>": { "<etape>": n } }.
exports.compterEtape = onRequest({ region: "europe-west9", cors: true, maxInstances: 3 }, async (req, res) => {
  try {
    if (req.method !== "POST") {
      res.status(204).send("");
      return;
    }
    let b = req.body;
    if (typeof b === "string") b = JSON.parse(b || "{}");
    else if (Buffer.isBuffer(b)) b = JSON.parse(b.toString("utf8") || "{}");
    let src = String(b?.src ?? "").replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "site";
    if (src.startsWith("ab_")) src = "site";
    const etape = String(b?.etape ?? "");
    if (!/^(page|chauffage|choix_rappel|choix_simulation|rappel_envoye|appel|arrivee|q[1-9]|q1[0-2]|coordonnees|resultat|lead|radiateurs_(oui|non|nsp))$/.test(etape)) {
      res.status(204).send("");
      return;
    }
    const jour = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    // Test des titres de /pac : visites et demandes envoyées comptées aussi par titre (A ou B).
    const t = b?.t === "A" || b?.t === "B" ? b.t : "";
    const ab = t && /^(page|lead)$/.test(etape) ? { ab_titre: { [t]: { [etape]: FieldValue.increment(1) } } } : {};
    await db.doc(`site_entonnoir/${jour}`).set({ [src]: { [etape]: FieldValue.increment(1) }, ...ab }, { merge: true });
  } catch (err) {
    logger.warn("compterEtape ignoré", { error: err.message });
  }
  res.status(204).send("");
});

exports.trackSimulatorStep = onRequest({ region: "europe-west9", cors: true, maxInstances: 5 }, async (req, res) => {
  try {
    if (req.method !== "POST") {
      res.status(204).end();
      return;
    }
    let b = req.body;
    if (typeof b === "string") b = JSON.parse(b);
    const sid = String(b?.sid ?? "");
    if (!/^[a-z0-9]{16,40}$/.test(sid)) {
      res.status(400).end();
      return;
    }
    const answers = b.answers && typeof b.answers === "object" ? b.answers : {};
    const firstName = String(answers.firstName ?? "").trim().slice(0, 60);
    const lastName = String(answers.lastName ?? "").trim().slice(0, 60);
    const phone = String(answers.phone ?? "").trim().slice(0, 30);
    const email = String(answers.email ?? "").trim().toLowerCase().slice(0, 120);
    const hasContact =
      answers.consent === true &&
      !answers.company &&
      firstName.length >= 2 &&
      lastName.length >= 2 &&
      /^(?:\+33|0)\s*[1-9](?:[\s.\-]*\d{2}){4}$/.test(phone) &&
      /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    if (!hasContact) {
      res.status(204).end();
      return;
    }
    const details = {};
    for (const [k, label] of Object.entries(TRACK_LABELS)) {
      const v = String(answers[k] ?? "").trim().slice(0, 80);
      if (v) details[label] = v;
    }
    const surface = Number(answers.surface);
    if (surface > 0 && surface < 5000 && details["Logement"]) details["Surface"] = `${Math.round(surface)} m²`;
    const step = Math.max(1, Math.min(12, Number(b.step) || 1));
    details["Progression"] = `Arrêté à l'étape ${step} sur 8 du simulateur`;
    const source = String(b.source ?? "site").slice(0, 60);

    await cleanupOldIncomplete();
    const ref = db.doc(`crm_leads/site_${sid}`);
    const contact = { name: `${firstName} ${lastName}`, phone, email, postalCode: String(answers.department ?? "").slice(0, 2) };
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists) {
        if (snap.get("deletedAt")) return; // demande déjà complétée
        tx.update(ref, { ...contact, details, updatedAt: FieldValue.serverTimestamp(), updatedBy: "site incomplet" });
      } else {
        tx.create(ref, {
          ...contact,
          city: "",
          type: crmTypeForSource({ source }),
          source: `Site (incomplet) : ${source}`,
          projet: String(answers.projectType ?? ""),
          status: "nouveau_lead",
          group: "nouveaux",
          rappelLe: "",
          details,
          notes: [
            {
              id: `inc${sid.slice(0, 6)}`,
              text: "⚠️ Demande incomplète : coordonnées laissées sur le site, mais le simulateur n'a pas été terminé. Les réponses déjà données sont dans la fiche (Progression = dernière étape atteinte).",
              by: "Site",
              at: new Date().toISOString(),
              kind: "note",
            },
          ],
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
          updatedBy: "site incomplet",
        });
      }
    });
  } catch (err) {
    logger.warn("trackSimulatorStep", { error: err.message });
  }
  res.status(204).end();
});

exports.notifyNewLead = onDocumentCreated(
  {
    document: "ip5_leads/{leadId}",
    secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL],
    region: "europe-west9",
    // Attend jusqu'à 2 min le créneau d'appel choisi sur l'écran « Merci » (21/12).
    timeoutSeconds: 300,
  },
  async (event) => {
    if (!(await require("./automatismes").estActif(db, "notifyNewLead"))) return;
    const data = event.data?.data();
    const leadId = event.params.leadId;

    if (!data) {
      logger.info("Lead vide, notification interne ignorée", { leadId });
      return;
    }
    const S = require("./leadsSuivi");
    const M = require("./mailEquipe");

    const oauth2Client = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
    oauth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
    const gmail = google.gmail({ version: "v1", auth: oauth2Client });
    const contactEmail = GMAIL_SENDER_EMAIL.value();
    const R = require("./metaLeadResume");
    const { rows: lignesAvis, avis } = R.resumeSite(data);
    // Même note que la colonne « ⭐ Note » de Pac Pac.
    const note = require("./prioritesJour").noteLead({
      source: data.source,
      fields: crmSiteFields(data),
      details: { "Propriétaire": data.ownerStatus, "Logement": data.housingType, "Chauffage": data.currentHeating, "Revenus": data.incomeBracket, "Échéance": data.projectTiming },
    });

    // Même client qui refait la simulation (même téléphone, moins de 3 jours) : pas de 2e lead,
    // une courte réponse dans la conversation du 1er mail (demande de Jonas du 21/12).
    let racine = "";
    try {
      racine = await S.chercherDoublon(db, leadId, data);
    } catch (e) {
      logger.warn("Nouveau lead : recherche de doublon impossible", { leadId, error: e.message });
    }
    if (racine) {
      await event.data.ref.update({ doublonDe: racine }).catch(() => {});
      let base = null;
      for (let i = 0; i < 16; i++) {
        base = await db.doc(`ip5_leads/${racine}`).get();
        if (base.get("notifThreadId")) break;
        await new Promise((r) => setTimeout(r, 10000));
      }
      const thread = base?.get("notifThreadId") || "";
      const html = M.htmlDoublon({ nom: data.name, tel: data.phone, avis, note, ficheUrl: `https://ip5energie.fr/admin?lead=${encodeURIComponent(racine)}` });
      const raw = buildRawMessage({ to: contactEmail, from: contactEmail, subject: base?.get("notifSujet") ? `Re: ${base.get("notifSujet")}` : `🔁 Même client — ${data.name || "sans nom"}`, html });
      await gmail.users.messages.send({ userId: "me", requestBody: { raw, ...(thread ? { threadId: thread } : {}) } });
      logger.info("Lead en double : réponse dans la conversation du 1er", { leadId, racine });
      return;
    }

    // Créneau choisi par le client juste après sa demande : dans ce mail, en gros.
    const creneau = data.requestType ? null : await S.attendreCreneau(event.data.ref, 120000);
    const ficheUrl = `https://ip5energie.fr/admin?lead=${encodeURIComponent(leadId)}`;
    const sujet =
      (creneau?.heure ? `📅 RDV ${creneau.libelle} — ` : "") +
      (data.requestType
        ? `📞 Rappel demandé — ${data.name || "sans nom"}`
        : `🔔 Nouveau lead — ${data.name || "sans nom"}${data.projectType ? ` (${data.projectType})` : ""}`) +
      ` · ${avis.emoji} ${avis.titre}`;
    const raw = buildRawMessage({
      to: contactEmail,
      from: contactEmail,
      subject: sujet,
      html: M.htmlLead({ ...data, extraRows: lignesAvis, avis, note, creneau, ficheUrl, icsUrl: `${AGENDA_URL}?lead=${encodeURIComponent(leadId)}` }),
    });

    try {
      const envoye = await gmail.users.messages.send({ userId: "me", requestBody: { raw } });
      // Fil Gmail gardé : un créneau choisi plus tard arrive dans la même conversation (functions/creneauAppel.js).
      if (envoye?.data?.threadId) await event.data.ref.update({ notifThreadId: envoye.data.threadId, notifSujet: sujet, notifCreneau: creneau?.libelle || "" }).catch(() => {});
      logger.info("Notification interne nouveau lead envoyée", { leadId, to: contactEmail, avecCreneau: !!creneau });
    } catch (err) {
      logger.error("Échec de l'envoi de la notification interne nouveau lead", { leadId, error: err.message });
      throw err;
    }
  },
);

// Bouton « Ajouter à l'agenda » du mail « Nouveau lead » : fichier .ics sur iPhone, Google Agenda sur Android (22/12).
// Lien seulement dans les mails de l'équipe ; l'identifiant de la demande (20 caractères au hasard) sert de clé.
const AGENDA_URL = "https://europe-west9-kachoto-7554c.cloudfunctions.net/agendaRdv";
exports.agendaRdv = onRequest({ region: "europe-west9", maxInstances: 3 }, async (req, res) => {
  const lead = String(req.query.lead ?? "");
  if (!/^[A-Za-z0-9]{10,40}$/.test(lead)) return void res.status(404).send("Introuvable");
  try {
    const s = await db.doc(`ip5_leads/${lead}`).get();
    const S = require("./leadsSuivi");
    const agenda = s.exists
      ? S.agendaPour(req.get("user-agent"), {
          ymd: s.get("creneauYmd") || "",
          heure: s.get("creneauHeure") || "",
          nom: s.get("name") || "",
          tel: s.get("phone") || "",
          ficheUrl: `https://ip5energie.fr/admin?lead=${encodeURIComponent(s.get("doublonDe") || lead)}`,
          uid: lead,
        })
      : null;
    if (!agenda) return void res.status(404).send("Pas de rendez-vous pour cette demande.");
    res.set("Cache-Control", "no-store");
    if (agenda.url) return void res.redirect(302, agenda.url);
    res.set("Content-Type", "text/calendar; charset=utf-8");
    res.set("Content-Disposition", 'inline; filename="rendez-vous-ip5.ics"');
    res.status(200).send(agenda.ics);
  } catch (e) {
    logger.warn("agendaRdv", { error: e.message });
    res.status(500).send("Erreur");
  }
});

// Synchronisation immédiate des leads vers Monday (tableau "Pac Pac😀"),
// en plus de scripts/sync-leads-to-monday.mjs qui continue de tourner
// toutes les 15 min comme filet de sécurité : il ignore les leads déjà
// marqués mondaySynced=true, donc aucun risque de doublon si cette
// fonction a déjà réussi. Si elle échoue (erreur réseau, API Monday down),
// mondaySynced reste à false et le cron rattrape le lead au tour suivant.
// Logique de mapping des champs dupliquée depuis ce script plutôt que
// partagée : deux runtimes différents (module Node autonome vs Cloud
// Function), la duplication reste plus simple qu'un module commun ici.
const MONDAY_BOARD_ID = "18410104402";
const MONDAY_GROUP_LEADS = "group_mm79ghrj"; // "📥 Nouveaux leads du site internet"

const typeLeadIndexForSource = (source) => {
  const s = String(source ?? "").toLowerCase();
  if (s.includes("sms")) return 4; // 📲 SMS
  if (s.includes("gonflage")) return 8; // 🚗 Gonflage
  if (s.includes("solaire")) return 2; // ☀️ Solaire
  if (s.includes("pac")) return 1; // 🔥 PAC
  return 17; // Autre
};

const MONDAY_COL = {
  statutAppel: "color_mm6vdhz4", // 📞 Statut Appel
  typeDemande: "color_mm7m3q82", // 📥 Type de demande
  typeLead: "color_mm79bwsw", // 🏷️ Type de lead
  telephone: "phone_mm2qnqr2", // 📞 Téléphone
  dateContact: "date_mm6vw6b2", // Date 1er contact
  codePostal: "text_mm2qf4s7", // 📍 Code postal (n° de département)
  foyer: "text_mm747bpc", // Personnes au foyer
  revenus: "text_mm6zss8", // Tranche de revenus
  chauffage: "text_mm747sr4", // Chauffage actuel
  surface: "numeric_mm2q4jsz", // 📐 Surface
  email: "email_mm2qmb9n", // 📧 Email
  source: "text_mm76vm3v", // Source
  projet: "text_mm76rsb3", // 🔧 Projet
  notes: "text_mm2qhek4", // 📝 Notes rapides appel
};

const buildMondayNotes = (f) => {
  const lines = [];
  if (f.requestType) lines.push(`📞 ${f.requestType}`);
  if (f.simulationResult) lines.push(`Résultat affiché : ${f.simulationResult}`);
  if (f.housingType) lines.push(`Logement : ${f.housingType}`);
  if (f.ownerStatus) lines.push(`Propriétaire : ${f.ownerStatus}`);
  if (f.projectTiming) lines.push(`Échéance : ${f.projectTiming}`);
  if (f.contact) lines.push(`Contact pro : ${f.contact}`);
  if (f.typeSite) lines.push(`Type de site : ${f.typeSite}`);
  if (f.nbVehicules) lines.push(`Nb véhicules : ${f.nbVehicules}`);
  return lines.join(" — ");
};

const departementCode = (department) => String(department ?? "").slice(0, 2);

// La colonne "phone" de Monday refuse les espaces et séparateurs.
const normalizePhone = (raw) => {
  let digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.startsWith("33") && digits.length === 11) {
    digits = "0" + digits.slice(2);
  }
  return digits;
};

// createdAt arrive ici comme un Timestamp Firestore (Admin SDK), pas une
// chaîne ISO comme dans le script cron (qui le lit via l'API REST).
const parisDate = (ts) => {
  const date = ts && typeof ts.toDate === "function" ? ts.toDate() : ts ? new Date(ts) : new Date();
  return new Intl.DateTimeFormat("fr-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
};

// « 📥 Type de demande » : ids de libellés vérifiés via get_board_info
// (colonne color_mm7m3q82).
const requestTypeIndex = (f) => {
  const source = String(f.source ?? "");
  if (f.requestType) return 1; // 📞 Rappel demandé
  if (source.startsWith("reactivation")) return 4; // ✉️ Réactivation
  if (source.includes("gonflage")) return null;
  return 7; // 🧮 Simulation
};

async function createMondayItem(f, mondayToken) {
  const columnValues = {
    [MONDAY_COL.statutAppel]: { index: 101 }, // "🆕 Nouveau lead"
    [MONDAY_COL.typeLead]: { index: typeLeadIndexForSource(f.source) },
    [MONDAY_COL.telephone]: { phone: normalizePhone(f.phone), countryShortName: "FR" },
    [MONDAY_COL.dateContact]: { date: parisDate(f.createdAt) },
    [MONDAY_COL.codePostal]: f.postalCode ? String(f.postalCode) : departementCode(f.department),
    [MONDAY_COL.foyer]: String(f.householdSize ?? ""),
    [MONDAY_COL.revenus]: String(f.incomeBracket ?? ""),
    [MONDAY_COL.chauffage]: String(f.currentHeating ?? ""),
    [MONDAY_COL.surface]: String(f.surface ?? ""),
    [MONDAY_COL.source]: String(f.source ?? "site-internet"),
    [MONDAY_COL.projet]: String(f.projectType ?? ""),
    [MONDAY_COL.notes]: buildMondayNotes(f),
  };
  const email = String(f.email ?? "").trim();
  if (email) {
    columnValues[MONDAY_COL.email] = { email, text: email };
  }
  const typeIdx = requestTypeIndex(f);
  if (typeIdx !== null) columnValues[MONDAY_COL.typeDemande] = { index: typeIdx };
  const query = `mutation ($board: ID!, $group: String!, $name: String!, $values: JSON!) {
    create_item(board_id: $board, group_id: $group, item_name: $name, column_values: $values) { id }
  }`;
  const res = await fetch("https://api.monday.com/v2", {
    method: "POST",
    headers: {
      Authorization: mondayToken,
      "Content-Type": "application/json",
      "API-Version": "2024-10",
    },
    body: JSON.stringify({
      query,
      variables: {
        board: MONDAY_BOARD_ID,
        group: MONDAY_GROUP_LEADS,
        name: String(f.name ?? "Lead sans nom").slice(0, 255),
        values: JSON.stringify(columnValues),
      },
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.errors?.length || !body.data?.create_item?.id) {
    throw new Error(`Échec de création Monday: ${JSON.stringify(body)}`);
  }
  return body.data.create_item.id;
}

exports.syncLeadToMonday = onDocumentCreated(
  {
    document: "ip5_leads/{leadId}",
    secrets: [MONDAY_API_TOKEN],
    region: "europe-west9",
  },
  async (event) => {
    if (!(await require("./automatismes").estActif(db, "syncLeadToMonday"))) return;
    const data = event.data?.data();
    const leadId = event.params.leadId;
    if (!data) return;

    try {
      const itemId = await createMondayItem(data, MONDAY_API_TOKEN.value());
      await db.doc(`ip5_leads/${leadId}`).update({ mondaySynced: true, mondayItemId: String(itemId) });
      logger.info("Lead synchronisé sur Monday immédiatement", { leadId, itemId });
    } catch (err) {
      logger.error(
        "Échec de la synchro Monday immédiate, le filet de sécurité (cron 15 min) prendra le relais",
        { leadId, error: err.message },
      );
    }
  },
);

// CRM maison (onglet Leads de /admin) : chaque lead du site est copié dans
// crm_leads avec le même identifiant que dans ip5_leads. Tourne en parallèle
// de Monday pendant la période de transition ; une erreur ici ne doit jamais
// toucher les autres déclencheurs (mails, Monday), d'où le try/catch.
const crmTypeForSource = (f) => {
  const s = `${f.source ?? ""} ${f.projectType ?? ""}`.toLowerCase();
  if (s.includes("gonflage")) return "Gonflage";
  if (s.includes("sms")) return "SMS";
  if (s.includes("solaire")) return "Solaire";
  if (s.includes("pac") || s.includes("pompe") || s.includes("chaleur")) return "PAC";
  return "Autre";
};

// Réponses du formulaire du site → colonnes du tableau Pac Pac (voir LEAD_COLUMNS côté CRM).
const crmSiteFields = (f) => {
  const out = {
    tranche: f.incomeBracket,
    foyerSite: f.householdSize,
    chauffageSite: f.currentHeating,
    surface: f.surface,
  };
  // « Date 1er contact » et « Type de demande » (étiquette) : posés ici, comme le faisait Monday.
  out.premierContact = parisDate(f.createdAt);
  out.typeDemande = crmTypeDemande(f);
  for (const k of Object.keys(out)) {
    const v = String(out[k] ?? "").trim();
    if (v) out[k] = v;
    else delete out[k];
  }
  return out;
};

const crmTypeDemande = (f) => {
  const source = String(f.source ?? "");
  if (f.requestType) return "📞 Rappel demandé";
  if (source.startsWith("reactivation")) return "✉️ Réactivation";
  if (source.includes("gonflage")) return "";
  return "🧮 Simulation";
};

// Pub d'origine d'une demande du site (paramètres utm du lien Meta) → colonnes de la fiche CRM.
const pubVal = (v) => String(v ?? "").trim().slice(0, 120);
const pubFields = (p) =>
  p && typeof p === "object"
    ? Object.fromEntries(
        [["pubSource", p.source], ["pubCampagne", p.campagne], ["pubAnnonce", p.annonce], ["pubEnsemble", p.ensemble]].filter(([, v]) => pubVal(v)).map(([k, v]) => [k, pubVal(v)]),
      )
    : {};
const pubTexte = (p) => (p && typeof p === "object" ? [p.source, p.campagne, p.annonce].map(pubVal).filter(Boolean).join(" · ") : "");

exports.copyLeadToCrm = onDocumentCreated(
  {
    document: "ip5_leads/{leadId}",
    region: "europe-west9",
  },
  async (event) => {
    const f = event.data?.data();
    const leadId = event.params.leadId;
    if (!f) return;

    // Même client qui refait la simulation (même téléphone, moins de 3 jours) : pas de 2e fiche,
    // une note sur la fiche existante (si elle n'est pas à la corbeille).
    try {
      const racine = await require("./leadsSuivi").chercherDoublon(db, leadId, f);
      if (racine) {
        const fiche = await db.doc(`crm_leads/${racine}`).get();
        if (fiche.exists && !fiche.get("deletedAt")) {
          const resume = [f.simulationResult, f.currentHeating, f.surface ? `${f.surface} m²` : "", f.incomeBracket].map((v) => String(v ?? "").trim()).filter(Boolean).join(" · ");
          await fiche.ref.update({
            notes: FieldValue.arrayUnion({ id: Math.random().toString(36).slice(2, 10), text: `🔁 Le client a refait la simulation sur le site${resume ? ` : ${resume}` : ""}.`, by: "Site", at: new Date().toISOString(), kind: "note" }),
            ...(/^(oui|non)$/.test(f.accordPub) ? { accordPub: f.accordPub } : {}), // son dernier choix compte
            updatedAt: FieldValue.serverTimestamp(),
          });
          await event.data.ref.update({ doublonDe: racine }).catch(() => {});
          logger.info("Lead en double : note sur la fiche existante", { leadId, racine });
          return;
        }
      }
    } catch (e) {
      logger.warn("Copie CRM : recherche de doublon impossible", { leadId, error: e.message });
    }

    const details = {
      "Revenus": f.incomeBracket,
      "Foyer": f.householdSize,
      "Chauffage": f.currentHeating,
      "Surface": f.surface ? `${f.surface} m²` : "",
      "Logement": f.housingType,
      "Adresse": f.address,
      "Diagnostic énergétique (DPE)": f.dpe,
      "Propriétaire": f.ownerStatus,
      "Échéance": f.projectTiming,
      "Demande": f.requestType,
      "Résultat simulation": f.simulationResult,
      "Contact pro": f.contact,
      "Type de site": f.typeSite,
      "Véhicules": f.nbVehicules,
      "Message": f.message,
    };
    for (const k of Object.keys(details)) {
      const v = String(details[k] ?? "").trim();
      if (v) details[k] = v;
      else delete details[k];
    }

    try {
      // create() échoue si la fiche existe déjà : pas d'écrasement des notes
      // si l'événement est rejoué.
      await db.doc(`crm_leads/${leadId}`).create({
        name: String(f.name ?? "").trim(),
        phone: String(f.phone ?? "").trim(),
        email: String(f.email ?? "").trim().toLowerCase(),
        postalCode: String(f.postalCode || f.department || "").trim(),
        city: String(f.city ?? "").trim(),
        type: crmTypeForSource(f),
        source: String(f.source ?? "site-internet"),
        // Cookies de pub acceptés (« oui ») ou non : sans accord, metaCapi.js n'envoie rien à Meta.
        ...(/^(oui|non)$/.test(f.accordPub) ? { accordPub: f.accordPub } : {}),
        projet: String(f.projectType ?? ""),
        status: "nouveau_lead",
        group: "nouveaux",
        rappelLe: "",
        // Colonnes « Tranche / Foyer / Chauffage / Surface (Site) » du tableau : remplies directement ici,
        // sans attendre la synchro Monday (arrêtée le 20/10, d'où des fiches sans ces informations).
        fields: { ...crmSiteFields(f), ...pubFields(f.pub) },
        details: { ...details, ...(pubTexte(f.pub) ? { "Pub d'origine": pubTexte(f.pub) } : {}) },
        notes: [],
        createdAt: f.createdAt ?? FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: "",
      });
      logger.info("Lead copié dans le CRM", { leadId });
    } catch (err) {
      if (err.code !== 6) logger.error("Échec de la copie du lead dans le CRM", { leadId, error: err.message });
    }
    // La demande est maintenant complète : la fiche « incomplète » de la même visite part à la corbeille (30 jours).
    const sid = String(f.sessionId ?? "");
    if (/^[a-z0-9]{16,40}$/.test(sid)) {
      await db
        .doc(`crm_leads/site_${sid}`)
        .update({ deletedAt: FieldValue.serverTimestamp(), deletedBy: "demande complétée", updatedBy: "site incomplet" })
        .catch(() => {});
    }
  },
);

// Coquille commune (logo, numéros de rappel, signature) pour les modèles
// de mail déclenchés depuis Monday (voir sendMondayEmailTemplate). Reprend
// le même habillage que l'e-mail de bienvenue lead, sans le dupliquer
// entièrement : ici le corps varie selon le modèle choisi dans Monday.
function buildBrandedEmailShell({ bodyHtml }) {
  const NAVY = "#173a5e";
  const NAVY_DARK = "#122f4d";
  const BLUE = "#2b5a8f";
  const logoUrl = `${SITE_URL}/images/email/logo-ip5-energie.png`;

  return `<!DOCTYPE html>
<html lang="fr">
<body style="margin:0; padding:0; background:#ffffff; font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;">

  <tr>
    <td style="padding:28px 40px 16px 40px; border-bottom:2px solid ${NAVY};" align="left">
      <img src="${logoUrl}" width="150" alt="IP5 Énergie" style="display:block; height:auto;" />
    </td>
  </tr>

  <tr>
    <td style="padding:24px 40px; color:${NAVY_DARK}; font-size:16px; line-height:1.6;">
      ${bodyHtml}
    </td>
  </tr>

  <tr>
    <td style="padding:0 40px 20px 40px; border-top:1px solid #e5e9ef;">
      <div style="padding-top:20px;">
        <p style="margin:0 0 10px 0; color:#5b6b7d; font-size:13px;">Une question, envie de nous rappeler directement&nbsp;?</p>
        <a href="tel:+33695920409" style="display:block; color:${NAVY}; font-weight:bold; font-size:17px; text-decoration:none; margin-bottom:6px;">📞&nbsp;06&nbsp;95&nbsp;92&nbsp;04&nbsp;09</a>
        <a href="tel:+33695920409" style="display:block; color:${NAVY}; font-weight:bold; font-size:17px; text-decoration:none;">📞&nbsp;06&nbsp;95&nbsp;92&nbsp;04&nbsp;09</a>
      </div>
    </td>
  </tr>

  <tr>
    <td style="padding:0 40px 28px 40px; color:#8a94a3; font-size:13px; font-style:italic;">
      — IP5 Énergie
    </td>
  </tr>

</table>
</body>
</html>`;
}

// Mail libre écrit depuis le CRM : le message, puis la même signature que celle de la
// boîte contact@ dans Gmail (logo, nom, société, téléphone, adresse).
function buildFreeMailHtml({ bodyText }) {
  const logoUrl = `${SITE_URL}/images/email/logo-ip5-energie.png`;
  const PURPLE = "#8e7cc3";
  return `<!DOCTYPE html>
<html lang="fr"><body style="margin:0; padding:0; background:#ffffff; font-family:Arial,Helvetica,sans-serif; color:#202124;">
<div style="padding:16px 24px; max-width:640px; font-size:14px; line-height:1.6;">
  <div style="white-space:pre-wrap;">${escapeHtmlText(bodyText)}</div>
  <div style="margin-top:28px; color:#202124;">--</div>
  <img src="${logoUrl}" width="120" alt="IP5 Énergie" style="display:block; height:auto; margin:8px 0;" />
  <div style="font-size:14px; font-weight:bold; line-height:1.7; color:${PURPLE};">
    L'équipe IP5 Énergie<br/>
    06 95 92 04 09<br/>
    45 rue de Maubeuge, 75009 Paris
  </div>
</div></body></html>`;
}

function buildRelanceInjoignableEmailHtml({ nomComplet }) {
  return buildBrandedEmailShell({
    bodyHtml: `
      <p style="margin:0 0 12px 0; font-weight:bold;">Bonjour ${nomComplet},</p>
      <p style="margin:0 0 12px 0;">
        Nous avons essayé de vous joindre, sans succès, pour savoir si vous
        seriez intéressé(e) par les informations concernant la possibilité
        d'installer une pompe à chaleur chez vous.
      </p>
      <p style="margin:0 0 12px 0;">
        Vous pourriez être éligible à une prise en charge à <strong>0&nbsp;€</strong>
        (sous réserve d'éligibilité) : n'hésitez pas à nous rappeler quand cela
        vous conviendra, nous reprendrons votre dossier là où nous l'avions laissé.
      </p>
      <p style="margin:0;">
        Bien cordialement,<br/>
        L'équipe IP5 Énergie
      </p>
    `,
  });
}

function buildRelance2InjoignableEmailHtml({ nomComplet }) {
  return buildBrandedEmailShell({
    bodyHtml: `
      <p style="margin:0 0 12px 0; font-weight:bold;">Bonjour ${nomComplet},</p>
      <p style="margin:0 0 12px 0;">
        Nous revenons vers vous suite à notre précédent message : nous n'avons
        toujours pas réussi à vous joindre au sujet de votre projet de pompe à
        chaleur.
      </p>
      <p style="margin:0 0 12px 0;">
        Votre demande est toujours enregistrée et nous serions ravis d'étudier
        avec vous les aides auxquelles vous pourriez avoir droit (sous réserve
        d'éligibilité). Vous pouvez nous rappeler aux numéros ci-dessous, ou
        simplement répondre à ce mail en nous indiquant le meilleur moment pour
        vous joindre.
      </p>
      <p style="margin:0;">
        Bien cordialement,<br/>
        L'équipe IP5 Énergie
      </p>
    `,
  });
}

function buildRelance3InjoignableEmailHtml({ nomComplet }) {
  return buildBrandedEmailShell({
    bodyHtml: `
      <p style="margin:0 0 12px 0; font-weight:bold;">Bonjour ${nomComplet},</p>
      <p style="margin:0 0 12px 0;">
        Malgré plusieurs tentatives, nous n'avons pas réussi à vous joindre au
        sujet de votre projet de pompe à chaleur.
      </p>
      <p style="margin:0 0 12px 0;">
        Ceci est notre dernier message : sans retour de votre part, nous
        clôturerons votre demande.
      </p>
      <p style="margin:0 0 12px 0;">
        Si vous êtes toujours intéressé(e), il vous suffit de nous rappeler aux
        numéros ci-dessous ou de répondre à ce mail : nous reprendrons votre
        dossier là où nous l'avions laissé.
      </p>
      <p style="margin:0;">
        Bien cordialement,<br/>
        L'équipe IP5 Énergie
      </p>
    `,
  });
}

// Texte dicté par Carole : même corps de mail dans les deux cas (0 € ou
// reste à charge), seule la phrase sur le montant change.
function buildFicheTechniqueEmailHtml({ nomComplet, rac }) {
  const montant = rac
    ? `avec un reste à charge de <strong>${rac}&nbsp;€</strong> sous réserve de votre éligibilité`
    : `sous réserve de votre éligibilité`;
  return buildBrandedEmailShell({
    bodyHtml: `
      <p style="margin:0 0 12px 0; font-weight:bold;">Rebonjour ${nomComplet},</p>
      <p style="margin:0 0 12px 0;">
        Suite à notre conversation téléphonique et comme convenu, veuillez
        trouver ci-joint la fiche technique relative au programme
        d'installation d'une pompe à chaleur, ${montant}.
      </p>
      <p style="margin:0 0 12px 0;">
        Nous restons bien évidemment en contact pour la suite de votre
        dossier.
      </p>
      <p style="margin:0;">
        Bien cordialement,<br/>
        L'équipe IP5 Énergie
      </p>
    `,
  });
}

function buildDemandeAvisImpositionEmailHtml({ nomComplet }) {
  return buildBrandedEmailShell({
    bodyHtml: `
      <p style="margin:0 0 12px 0; font-weight:bold;">Bonjour ${nomComplet},</p>
      <p style="margin:0 0 12px 0;">
        Merci pour votre appel concernant l'installation de votre pompe à
        chaleur.
      </p>
      <p style="margin:0 0 12px 0;">
        Pour finaliser l'étude de votre dossier et déterminer précisément le
        montant de la prise en charge à laquelle vous avez droit, il ne nous
        manque plus que votre avis d'imposition. Vous pouvez nous le
        transmettre par retour de mail, en réponse à ce message.
      </p>
      <p style="margin:0;">
        Bien cordialement,<br/>
        L'équipe IP5 Énergie
      </p>
    `,
  });
}

function buildEligibiliteEmailHtml({ nomComplet }) {
  return buildBrandedEmailShell({
    bodyHtml: `
      <p style="margin:0 0 12px 0; font-weight:bold;">Bonjour ${nomComplet},</p>
      <p style="margin:0 0 12px 0;">
        Pour bénéficier de la prise en charge, il faut être propriétaire ou
        locataire du logement concerné, et le montant dépend de votre revenu
        fiscal de référence (avis d'imposition).
      </p>
      <p style="margin:0 0 12px 0;">
        Vous trouverez également ci-joint la fiche technique de la pompe
        à chaleur.
      </p>
      <p style="margin:0;">
        Bien cordialement,<br/>
        L'équipe IP5 Énergie
      </p>
    `,
  });
}

// Signé "IP5 Énergie" seul (pas un commercial en particulier) : ce mail
// peut être envoyé après un appel passé par n'importe quel commercial.
function buildRemerciementAppelEmailHtml({ nomComplet }) {
  return buildBrandedEmailShell({
    bodyHtml: `
      <p style="margin:0 0 12px 0; font-weight:bold;">Bonjour ${nomComplet},</p>
      <p style="margin:0 0 12px 0;">
        Nous vous remercions pour votre appel concernant l'installation
        d'une pompe à chaleur.
      </p>
      <p style="margin:0 0 12px 0;">
        Nous revenons vers vous prochainement avec plus d'informations
        pour la suite de votre dossier.
      </p>
      <p style="margin:0;">
        Bien cordialement,<br/>
        L'équipe IP5 Énergie
      </p>
    `,
  });
}

// Lien de la fiche Google d'IP5 Énergie pour laisser un avis (donné par Alexis le 26/11/2026).
const GOOGLE_REVIEW_URL = "https://g.page/r/CQreEU8HGP2XEBM/review";

// Demande d'avis Google, à envoyer depuis la fiche une fois la pompe à chaleur installée.
function buildDemandeAvisGoogleEmailHtml({ nomComplet }) {
  return buildBrandedEmailShell({
    bodyHtml: `
      <p style="margin:0 0 12px 0; font-weight:bold;">Bonjour ${nomComplet},</p>
      <p style="margin:0 0 12px 0;">
        Votre pompe à chaleur est installée : merci pour votre confiance !
        Nous espérons qu'elle vous apporte déjà plus de confort.
      </p>
      <p style="margin:0 0 18px 0;">
        Votre avis compte beaucoup pour nous et aide d'autres familles à se lancer.
        Pourriez-vous prendre une minute pour le partager sur Google ?
      </p>
      <p style="margin:0 0 18px 0; text-align:center;">
        <a href="${GOOGLE_REVIEW_URL}" style="display:inline-block; background:#173a5e; color:#ffffff; text-decoration:none; font-weight:bold; padding:12px 22px; border-radius:999px;">
          ⭐ Donner mon avis sur Google
        </a>
      </p>
      <p style="margin:0 0 12px 0;">
        Une question sur votre installation ? Répondez simplement à ce mail, nous sommes là.
      </p>
      <p style="margin:0;">
        Merci encore,<br/>
        L'équipe IP5 Énergie
      </p>
    `,
  });
}

// Modèles de mail pilotés depuis Monday (colonne "📧 Mail ( Auto )",
// color_mm7ensy9, tableau "Pac Pac😀") : choisir une valeur dans cette
// colonne envoie automatiquement l'e-mail correspondant au lead, via un
// webhook Monday -> sendMondayEmailTemplate ci-dessous. Pour ajouter un
// nouveau cas de figure : ajouter le libellé comme option de la colonne
// dans Monday, puis une entrée ici avec son sujet/contenu.
const MONDAY_TEMPLATE_COLUMN_ID = "color_mm7ensy9";

// Reste à charge (RAC) : calculé automatiquement à partir de 3 colonnes
// Monday (précarité, zone, marque), avec la même formule que l'outil
// interne "Marges Prémi" (OutilDevis.tsx) — à garder synchronisé si le
// barème change. Une saisie manuelle dans MONDAY_COL_RAC prend le pas sur
// le calcul automatique (cas particuliers hors barème standard).
const MONDAY_COL_RAC = "numeric_mm7er35c";
const MONDAY_COL_PRECARITE = "color_mm7eq7pm";
const MONDAY_COL_ZONE = "color_mm7eccnx";
const MONDAY_COL_MARQUE = "color_mm7enw6k";

const PREMI_CEE = {
  Bleu: { H1: 8517, H2: 7400 },
  Jaune: { H1: 4580, H2: 3200 },
  Violet: { H1: 4580, H2: 3200 },
};
const PREMI_MPR_BRUT = { Bleu: 5000, Jaune: 4000, Violet: 3000 };
const PREMI_FOURNI_POSE = { Atlantis: 5700, Chappée: 5900 };
const PREMI_COMMISSION = 0.12; // % HT sur MaPrimeRénov
const PREMI_TVA_COMMISSION = 0.2;
const PREMI_TAUX_NET_MPR = 1 - PREMI_COMMISSION * (1 + PREMI_TVA_COMMISSION);
const PREMI_MARGE_MIN = 2500;

// Renvoie undefined si la combinaison précarité/zone/marque est inconnue
// (ex. "Rose", non couvert par ce barème) plutôt que de deviner un montant.
function computeResteACharge({ precarite, zone, marque }) {
  const cee = PREMI_CEE[precarite]?.[zone];
  const mprBrut = PREMI_MPR_BRUT[precarite];
  const cout = PREMI_FOURNI_POSE[marque];
  if (cee === undefined || mprBrut === undefined || cout === undefined) {
    return undefined;
  }
  const mprNet = mprBrut * PREMI_TAUX_NET_MPR;
  const totalPercu = cee + mprNet;
  const marge = totalPercu - cout;
  return Math.max(0, PREMI_MARGE_MIN - marge);
}

const FICHE_TECHNIQUE_ATTACHMENTS = [
  {
    filename: "Fiche technique - Atlantic Alfea Excellia S.pdf",
    mimeType: "application/pdf",
    path: path.join(__dirname, "assets", "fiche-technique-alfea-excellia-s.pdf"),
  },
];
// Mêmes numéros que ceux affichés en pied de page des e-mails (voir
// buildBrandedEmailShell), pour que le SMS permette de rappeler directement.
const SMS_PHONE_NUMBERS = "06 95 92 04 09";

const MONDAY_EMAIL_TEMPLATES = {
  // Numéro en tête de libellé : Monday tronque la fin des étiquettes.
  "1 - relance injoignable": {
    subject: "IP5 Énergie — Nous avons essayé de vous joindre",
    buildHtml: buildRelanceInjoignableEmailHtml,
    buildSms: () =>
      `IP5 Énergie : nous avons essayé de vous joindre pour votre pompe à chaleur. Rappelez-nous au ${SMS_PHONE_NUMBERS} quand vous voulez.`,
  },
  "2 - relance injoignable": {
    subject: "IP5 Énergie — Votre projet de pompe à chaleur",
    buildHtml: buildRelance2InjoignableEmailHtml,
    buildSms: () =>
      `IP5 Énergie : nous n'avons toujours pas réussi à vous joindre pour votre projet de pompe à chaleur. Rappelez-nous au ${SMS_PHONE_NUMBERS} ou répondez à notre e-mail.`,
  },
  "3 - relance injoignable": {
    subject: "IP5 Énergie — Dernier message concernant votre projet",
    buildHtml: buildRelance3InjoignableEmailHtml,
    buildSms: () =>
      `IP5 Énergie : dernier message concernant votre projet de pompe à chaleur. Sans retour de votre part, nous clôturerons votre demande. Pour la poursuivre : ${SMS_PHONE_NUMBERS}.`,
  },
  "📎 demande avis d'imposition": {
    subject: "IP5 Énergie — Merci de nous transmettre votre avis d'imposition",
    buildHtml: buildDemandeAvisImpositionEmailHtml,
    buildSms: () =>
      `IP5 Énergie : pour finaliser votre dossier, merci de nous transmettre votre avis d'imposition (voir e-mail envoyé). Pour nous joindre : ${SMS_PHONE_NUMBERS}.`,
  },
  "🙏 remerciement appel": {
    subject: "IP5 Énergie — Merci pour votre appel",
    buildHtml: buildRemerciementAppelEmailHtml,
    buildSms: () =>
      `IP5 Énergie : merci pour votre appel. Nous revenons vers vous prochainement avec plus d'informations. Pour nous joindre : ${SMS_PHONE_NUMBERS}.`,
  },
  "🏠 explication éligibilité": {
    subject: "IP5 Énergie — Comment bénéficier de la prise en charge",
    buildHtml: buildEligibiliteEmailHtml,
    attachments: FICHE_TECHNIQUE_ATTACHMENTS,
    buildSms: () =>
      `IP5 Énergie : la prise en charge dépend de votre statut (propriétaire/locataire) et de votre revenu fiscal. Détails par e-mail. Pour nous joindre : ${SMS_PHONE_NUMBERS}.`,
  },
  "⭐ demande d'avis Google": {
    subject: "IP5 Énergie — Votre avis compte pour nous",
    buildHtml: buildDemandeAvisGoogleEmailHtml,
    buildSms: () =>
      `IP5 Énergie : merci pour votre confiance ! Votre avis compte beaucoup pour nous, une minute suffit : ${GOOGLE_REVIEW_URL}`,
  },
  "confirmation + fiche technique": {
    subject: "IP5 Énergie — Fiche technique de votre pompe à chaleur",
    buildHtml: buildFicheTechniqueEmailHtml,
    attachments: FICHE_TECHNIQUE_ATTACHMENTS,
    buildSms: () =>
      `IP5 Énergie : merci pour votre appel. La fiche technique de votre pompe à chaleur vient de vous être envoyée par e-mail. Pour nous joindre : ${SMS_PHONE_NUMBERS}.`,
  },
};

// Colonne "phone" Monday : on y écrit toujours des chiffres locaux FR (sans
// +33, voir normalizePhone) à la création de l'item ; on reconvertit donc au
// format E.164 attendu par l'API Twilio pour l'envoi de SMS.
const toE164French = (raw) => {
  const digits = String(raw ?? "").replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("33") && digits.length === 11) return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 10) return `+33${digits.slice(1)}`;
  return digits || undefined;
};

async function fetchMondayItemContact(itemId, mondayToken) {
  const query = `query ($ids: [ID!]) {
    items(ids: $ids) {
      name
      column_values(ids: [
        "email_mm2qmb9n",
        "${MONDAY_COL.telephone}",
        "${MONDAY_COL_RAC}",
        "${MONDAY_COL_PRECARITE}",
        "${MONDAY_COL_ZONE}",
        "${MONDAY_COL_MARQUE}"
      ]) { id text value }
    }
  }`;
  const res = await fetch("https://api.monday.com/v2", {
    method: "POST",
    headers: {
      Authorization: mondayToken,
      "Content-Type": "application/json",
      "API-Version": "2024-10",
    },
    body: JSON.stringify({ query, variables: { ids: [String(itemId)] } }),
  });
  const body = await res.json().catch(() => ({}));
  const item = body?.data?.items?.[0];
  if (!item) {
    throw new Error(`Item Monday introuvable: ${JSON.stringify(body)}`);
  }
  const columns = Object.fromEntries((item.column_values ?? []).map((c) => [c.id, c]));
  // Colonne de type "email" : le champ `text` n'est qu'un libellé d'affichage
  // (peut diverger de l'adresse réelle) ; l'adresse routable est dans
  // `value.email`. On ne retombe sur `text` que si `value` est absent.
  const emailColumn = columns["email_mm2qmb9n"];
  let email;
  try {
    email = JSON.parse(emailColumn?.value ?? "null")?.email;
  } catch {
    email = undefined;
  }
  email = (email ?? emailColumn?.text)?.trim();

  const phoneColumn = columns[MONDAY_COL.telephone];
  let phoneRaw;
  try {
    phoneRaw = JSON.parse(phoneColumn?.value ?? "null")?.phone;
  } catch {
    phoneRaw = undefined;
  }
  const phone = toE164French(phoneRaw ?? phoneColumn?.text);

  const manualRacText = columns[MONDAY_COL_RAC]?.text?.trim();
  let racAmount;
  if (manualRacText) {
    racAmount = Number(manualRacText);
  } else {
    racAmount = computeResteACharge({
      precarite: columns[MONDAY_COL_PRECARITE]?.text?.trim(),
      zone: columns[MONDAY_COL_ZONE]?.text?.trim(),
      marque: columns[MONDAY_COL_MARQUE]?.text?.trim(),
    });
  }

  return { name: item.name, email, phone, racAmount };
}

// Envoie un SMS via l'API Twilio (REST directe, comme pour Monday/Gmail —
// pas besoin du SDK complet pour un seul appel). N'écrit jamais l'échec
// dans la réponse HTTP appelante : un SMS raté ne doit pas faire échouer
// l'envoi du mail qui l'accompagne.
async function sendTwilioSms({ to, body, accountSid, authToken }) {
  const auth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
  const params = new URLSearchParams({ To: to, From: TWILIO_FROM_NUMBER, Body: body });
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });
  const responseBody = await res.json().catch(() => ({}));
  if (!res.ok) {
    logger.error("Échec de l'envoi du SMS Twilio", { to, error: JSON.stringify(responseBody) });
  }
  return res.ok;
}

// Signal visible sur l'item Monday (au lieu d'un simple log invisible côté
// serveur) quand l'envoi automatique est bloqué : la commerciale voit tout
// de suite pourquoi rien n'est parti.
async function postMondayUpdate(itemId, body, mondayToken) {
  const mutation = `mutation ($itemId: ID!, $body: String!) {
    create_update(item_id: $itemId, body: $body) { id }
  }`;
  const res = await fetch("https://api.monday.com/v2", {
    method: "POST",
    headers: {
      Authorization: mondayToken,
      "Content-Type": "application/json",
      "API-Version": "2024-10",
    },
    body: JSON.stringify({ query: mutation, variables: { itemId: String(itemId), body } }),
  });
  const responseBody = await res.json().catch(() => ({}));
  if (!res.ok || responseBody.errors?.length) {
    logger.error("Échec de la publication du commentaire Monday", { itemId, error: JSON.stringify(responseBody) });
  }
}

// Bascule visible directement dans le tableau (pas besoin d'ouvrir l'item) :
// la colonne "📧 Mail ( Auto )" elle-même passe sur cette étiquette rouge
// quand l'envoi est bloqué. Rechange plus tard la valeur sur un des vrais
// modèles ré-émet un nouveau webhook, mais "⚠️ infos manquantes" ne
// correspond à aucune clé de MONDAY_EMAIL_TEMPLATES : pas de boucle.
const MONDAY_LABEL_INFOS_MANQUANTES = "⚠️ Infos manquantes";
async function setMondayStatusLabel(itemId, columnId, label, mondayToken) {
  const mutation = `mutation ($boardId: ID!, $itemId: ID!, $columnId: String!, $value: JSON!) {
    change_column_value(board_id: $boardId, item_id: $itemId, column_id: $columnId, value: $value) { id }
  }`;
  const res = await fetch("https://api.monday.com/v2", {
    method: "POST",
    headers: {
      Authorization: mondayToken,
      "Content-Type": "application/json",
      "API-Version": "2024-10",
    },
    body: JSON.stringify({
      query: mutation,
      variables: {
        boardId: MONDAY_BOARD_ID,
        itemId: String(itemId),
        columnId,
        value: JSON.stringify({ label }),
      },
    }),
  });
  const responseBody = await res.json().catch(() => ({}));
  if (!res.ok || responseBody.errors?.length) {
    logger.error("Échec du changement d'étiquette Monday", { itemId, columnId, error: JSON.stringify(responseBody) });
  }
}

// Colonne "📅 Dernier mail envoyé" : mise à jour à chaque envoi réussi
// (relance, confirmation, demande de document), pour voir d'un coup d'œil
// dans le tableau quand le lead a été recontacté pour la dernière fois.
const MONDAY_COL_DERNIER_MAIL = "date_mm7ed3c9";
async function setMondayDateColumn(itemId, columnId, mondayToken) {
  const mutation = `mutation ($boardId: ID!, $itemId: ID!, $columnId: String!, $value: JSON!) {
    change_column_value(board_id: $boardId, item_id: $itemId, column_id: $columnId, value: $value) { id }
  }`;
  const res = await fetch("https://api.monday.com/v2", {
    method: "POST",
    headers: {
      Authorization: mondayToken,
      "Content-Type": "application/json",
      "API-Version": "2024-10",
    },
    body: JSON.stringify({
      query: mutation,
      variables: {
        boardId: MONDAY_BOARD_ID,
        itemId: String(itemId),
        columnId,
        value: JSON.stringify({ date: parisDate() }),
      },
    }),
  });
  const responseBody = await res.json().catch(() => ({}));
  if (!res.ok || responseBody.errors?.length) {
    logger.error("Échec de la mise à jour de la date du dernier mail Monday", { itemId, columnId, error: JSON.stringify(responseBody) });
  }
}

exports.sendMondayEmailTemplate = onRequest(
  {
    secrets: [
      GMAIL_CLIENT_ID,
      GMAIL_CLIENT_SECRET,
      GMAIL_REFRESH_TOKEN,
      GMAIL_SENDER_EMAIL,
      MONDAY_API_TOKEN,
      MONDAY_WEBHOOK_SECRET,
      TWILIO_ACCOUNT_SID,
      TWILIO_AUTH_TOKEN,
    ],
    region: "europe-west9",
  },
  async (req, res) => {
    // Poignée de main de vérification Monday : à la création du webhook,
    // Monday poste { challenge: "..." } et attend la même valeur en retour
    // avant d'activer réellement le webhook.
    if (req.body?.challenge) {
      res.json({ challenge: req.body.challenge });
      return;
    }

    if (req.query.key !== MONDAY_WEBHOOK_SECRET.value()) {
      res.status(403).send("forbidden");
      return;
    }

    const event = req.body?.event;
    if (!event || event.columnId !== MONDAY_TEMPLATE_COLUMN_ID) {
      logger.info("Webhook Monday ignoré (colonne non concernée)", {
        columnId: event?.columnId,
        pulseId: event?.pulseId,
      });
      res.status(200).send("ignored");
      return;
    }

    const label = String(event.value?.label?.text ?? "").trim().toLowerCase();
    const template = MONDAY_EMAIL_TEMPLATES[label];
    if (!template) {
      logger.info("Modèle mail Monday inconnu, envoi ignoré", { label });
      res.status(200).send("unknown template");
      return;
    }

    try {
      const { name, email, phone, racAmount } = await fetchMondayItemContact(event.pulseId, MONDAY_API_TOKEN.value());
      if (!email) {
        logger.warn("Item Monday sans e-mail, envoi de modèle ignoré", { pulseId: event.pulseId });
        await Promise.all([
          postMondayUpdate(
            event.pulseId,
            "⚠️ E-mail non envoyé : aucune adresse e-mail renseignée sur cet item.",
            MONDAY_API_TOKEN.value(),
          ),
          setMondayStatusLabel(
            event.pulseId,
            MONDAY_TEMPLATE_COLUMN_ID,
            MONDAY_LABEL_INFOS_MANQUANTES,
            MONDAY_API_TOKEN.value(),
          ),
        ]);
        res.status(200).send("no email");
        return;
      }
      if (template.requiresResolvedRac && racAmount === undefined) {
        logger.warn(
          "Impossible de déterminer le reste à charge (précarité/zone/marque incomplets ou hors barème, et pas de RAC manuel), envoi ignoré",
          { pulseId: event.pulseId, label },
        );
        await Promise.all([
          postMondayUpdate(
            event.pulseId,
            "⚠️ E-mail non envoyé : renseignez 🏷️ Précarité + 🌡️ Zone + 🔧 Marque (ou 💶 RAC client à la main), puis rechoisissez l'étiquette \"Confirmation + fiche technique\".",
            MONDAY_API_TOKEN.value(),
          ),
          setMondayStatusLabel(
            event.pulseId,
            MONDAY_TEMPLATE_COLUMN_ID,
            MONDAY_LABEL_INFOS_MANQUANTES,
            MONDAY_API_TOKEN.value(),
          ),
        ]);
        res.status(200).send("rac unresolved");
        return;
      }
      const rac = racAmount > 0 ? racAmount.toLocaleString("fr-FR") : undefined;
      const nomComplet = String(name ?? "").trim();

      const oauth2Client = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
      oauth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
      const gmail = google.gmail({ version: "v1", auth: oauth2Client });

      const raw = buildRawMessageWithAttachment({
        to: email,
        from: GMAIL_SENDER_EMAIL.value(),
        subject: template.subject,
        html: template.buildHtml({ nomComplet, rac }),
        attachments: template.attachments,
      });

      await gmail.users.messages.send({ userId: "me", requestBody: { raw } });
      logger.info("E-mail modèle Monday envoyé", { pulseId: event.pulseId, label, to: email });

      // Le SMS accompagne le mail mais ne doit jamais le faire échouer :
      // sendTwilioSms journalise ses propres erreurs sans les relancer.
      if (phone && template.buildSms) {
        await sendTwilioSms({
          to: phone,
          body: template.buildSms({ rac }),
          accountSid: TWILIO_ACCOUNT_SID.value(),
          authToken: TWILIO_AUTH_TOKEN.value(),
        });
        logger.info("SMS modèle Monday envoyé", { pulseId: event.pulseId, label, to: phone });
      } else if (template.buildSms) {
        logger.warn("Item Monday sans téléphone, SMS ignoré", { pulseId: event.pulseId, label });
      }

      await setMondayDateColumn(event.pulseId, MONDAY_COL_DERNIER_MAIL, MONDAY_API_TOKEN.value());
      res.status(200).send("sent");
    } catch (err) {
      logger.error("Échec de l'envoi du modèle mail Monday", { pulseId: event.pulseId, label, error: err.message });
      res.status(500).send("error");
    }
  },
);

// ── CRM maison : envoi de mail / SMS depuis la fiche lead ────────────────
// Réutilise les modèles de MONDAY_EMAIL_TEMPLATES. Appelable uniquement par
// les comptes Google autorisés (même liste blanche que client/src/pages/
// OutilDevis.tsx — à tenir à jour des deux côtés). L'envoi est tracé dans
// les notes de la fiche.
const CRM_ALLOWED_EMAILS = [
  "jonassitbon8@gmail.com",
  "alexis.sitbon@gmail.com",
  "carol.sitbon05@gmail.com",
];

// Membre du CRM : administrateur d'origine (liste ci-dessus) ou personne
// ajoutée depuis la page « Équipe » (revendication crm sur son compte).
const { estCompteDemo } = require("./compteDemo");
const isCrmMember = (request) => {
  const t = request.auth?.token;
  if (!t?.email_verified || estCompteDemo(request)) return false;
  return CRM_ALLOWED_EMAILS.includes(String(t.email ?? "").toLowerCase()) || t.crm === true;
};

// Modèles proposés dans le CRM (clé = libellé Monday). « confirmation +
// fiche technique » est exclu : il exige un reste à charge calculé.
// Modèles ajoutés depuis le CRM (fiche → Gmail → « ＋ Nouveau modèle ») et modèles d'origine masqués :
// Firestore crm_boards/modeles_mail = { custom: [{ id, name, subject, body, sms }], hidden: [clé, …] }.
// Un modèle ajouté part avec la même signature que le mail libre (logo, nom, téléphone, adresse) ;
// « {nom} » dans l'objet ou le message est remplacé par le nom du client.
const PERSO_PREFIX = "perso:";
async function loadModelesMail() {
  const d = (await db.doc("crm_boards/modeles_mail").get()).data() ?? {};
  return {
    custom: (Array.isArray(d.custom) ? d.custom : []).filter((m) => m && m.id && m.name && m.subject && m.body),
    hidden: Array.isArray(d.hidden) ? d.hidden.map(String) : [],
  };
}
function modelePersoComme(m) {
  const remplir = (t, nomComplet) => String(t ?? "").replace(/\{nom\}/gi, nomComplet || "");
  return {
    perso: true,
    subject: String(m.subject).slice(0, 150),
    subjectFor: (nomComplet) => remplir(m.subject, nomComplet).slice(0, 150),
    buildHtml: ({ nomComplet }) => buildFreeMailHtml({ bodyText: remplir(m.body, nomComplet).slice(0, 5000) }),
    buildSms: m.sms ? () => String(m.sms).slice(0, 480) : undefined,
  };
}
async function resolveModele(key) {
  if (!key) return undefined;
  if (String(key).startsWith(PERSO_PREFIX)) {
    const { custom } = await loadModelesMail();
    const m = custom.find((x) => PERSO_PREFIX + x.id === key);
    return m ? modelePersoComme(m) : undefined;
  }
  return MONDAY_EMAIL_TEMPLATES[key];
}
const crmTemplates = async () => {
  const { custom, hidden } = await loadModelesMail();
  const origine = Object.entries(MONDAY_EMAIL_TEMPLATES)
    .filter(([key, t]) => !t.requiresResolvedRac && !hidden.includes(key))
    .map(([key, t]) => ({ key, subject: t.subject, sms: t.buildSms ? t.buildSms({}) : "" }));
  const perso = custom.map((m) => ({ key: PERSO_PREFIX + m.id, name: m.name, subject: m.subject, sms: m.sms ?? "", perso: true }));
  return [...origine, ...perso];
};

// Contenu exact d'un mail du CRM (objet + HTML) : utilisé à la fois par l'envoi
// (sendLeadMessage) et par l'aperçu (previewLeadMessage), pour que l'aperçu soit
// strictement identique à ce que le client reçoit.
function buildLeadMailContent({ lead, tpl, customSubject, customBody }) {
  const nomComplet = String(lead.name ?? "").trim();
  if (tpl) return { subject: tpl.subjectFor ? tpl.subjectFor(nomComplet) : tpl.subject, html: tpl.buildHtml({ nomComplet, rac: undefined }), attachmentNames: (tpl.attachments ?? []).map((a) => a.filename) };
  // « {nom} » dans un mail libre : remplacé par le nom du client (comme dans les modèles ajoutés).
  const remplir = (t) => String(t ?? "").replace(/\{nom\}/gi, nomComplet);
  return { subject: remplir(customSubject), html: buildFreeMailHtml({ bodyText: remplir(customBody) }), attachmentNames: [] };
}

exports.sendLeadMessage = onCall(
  {
    secrets: [
      GMAIL_CLIENT_ID,
      GMAIL_CLIENT_SECRET,
      GMAIL_REFRESH_TOKEN,
      GMAIL_SENDER_EMAIL,
      TWILIO_ACCOUNT_SID,
      TWILIO_AUTH_TOKEN,
    ],
    region: "europe-west9",
  },
  async (request) => {
    const caller = String(request.auth?.token?.email ?? "").toLowerCase();
    if (!isCrmMember(request)) {
      throw new HttpsError("permission-denied", "Accès refusé.");
    }
    const { leadId, channel, template, text, subject: freeSubject, body: freeBody, files: freeFiles } = request.data ?? {};
    if (typeof leadId !== "string" || !leadId || !["mail", "sms"].includes(channel)) {
      throw new HttpsError("invalid-argument", "Requête invalide.");
    }
    const ref = db.doc(`crm_leads/${leadId}`);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpsError("not-found", "Lead introuvable.");
    const lead = snap.data();
    const nomComplet = String(lead.name ?? "").trim();
    const tpl = await resolveModele(template);
    if (template && (!tpl || tpl.requiresResolvedRac)) {
      throw new HttpsError("invalid-argument", "Modèle inconnu.");
    }

    let summary;
    if (channel === "mail") {
      const to = String(lead.email ?? "").trim();
      const customSubject = String(freeSubject ?? "").trim().slice(0, 150);
      const customBody = String(freeBody ?? "").trim().slice(0, 5000);
      if (!tpl && (!customSubject || !customBody)) {
        throw new HttpsError("invalid-argument", "Choisissez un modèle ou écrivez un objet et un message.");
      }
      if (!to) throw new HttpsError("failed-precondition", "Ce lead n'a pas d'adresse e-mail.");
      // Pièces jointes (mail libre) : 5 fichiers et 6 Mo au total au maximum.
      const customAttachments = [];
      if (!tpl && Array.isArray(freeFiles)) {
        let total = 0;
        for (const f of freeFiles.slice(0, 5)) {
          const content = Buffer.from(String(f?.data ?? ""), "base64");
          total += content.length;
          const filename = String(f?.name ?? "fichier").replace(/[^\w .()\-À-ÿ]/g, "_").slice(0, 100) || "fichier";
          if (/\.(exe|bat|cmd|com|scr|js|vbs|msi|jar)$/i.test(filename)) {
            throw new HttpsError("invalid-argument", "Ce type de fichier ne peut pas être envoyé par mail.");
          }
          if (content.length) customAttachments.push({ filename, mimeType: String(f?.type || "application/octet-stream").slice(0, 100), content });
        }
        if (total > 6 * 1024 * 1024) throw new HttpsError("invalid-argument", "Pièces jointes trop lourdes (6 Mo maximum au total).");
      }
      const oauth2Client = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
      oauth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
      const gmail = google.gmail({ version: "v1", auth: oauth2Client });
      const content = buildLeadMailContent({ lead, tpl, customSubject, customBody });
      const raw = buildRawMessageWithAttachment({
        to,
        from: GMAIL_SENDER_EMAIL.value(),
        subject: content.subject,
        html: content.html,
        attachments: tpl ? tpl.attachments : customAttachments,
      });
      try {
        await gmail.users.messages.send({ userId: "me", requestBody: { raw } });
      } catch (err) {
        logger.error("Échec de l'envoi du mail CRM", { leadId, error: err.message });
        throw new HttpsError("internal", "Échec de l'envoi du mail (voir les journaux).");
      }
      summary = `✉️ Mail envoyé : « ${content.subject} »${customAttachments.length ? ` (📎 ${customAttachments.map((a) => a.filename).join(", ")})` : ""}`;
    } else {
      const to = toE164French(lead.phone);
      if (!to || !to.startsWith("+")) {
        throw new HttpsError("failed-precondition", "Ce lead n'a pas de numéro valide.");
      }
      const body = String(text ?? (tpl?.buildSms ? tpl.buildSms({}) : "")).trim();
      if (!body || body.length > 480) {
        throw new HttpsError("invalid-argument", "Message vide ou trop long (480 caractères max).");
      }
      const ok = await sendTwilioSms({
        to,
        body,
        accountSid: TWILIO_ACCOUNT_SID.value(),
        authToken: TWILIO_AUTH_TOKEN.value(),
      });
      if (!ok) throw new HttpsError("internal", "Échec de l'envoi du SMS (voir les journaux).");
      summary = `💬 SMS envoyé : « ${body} »`;
    }

    await ref.update({
      notes: FieldValue.arrayUnion({
        id: Math.random().toString(36).slice(2, 10),
        text: summary,
        by: caller,
        at: new Date().toISOString(),
        kind: "message",
      }),
      lastContactAt: new Date().toISOString(),
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: caller,
    });
    logger.info("Message CRM envoyé", { leadId, channel, template: template ?? null, by: caller });
    return { ok: true };
  },
);

// Aperçu exact d'un mail avant envoi (même fabrication que sendLeadMessage, rien n'est envoyé).
exports.previewLeadMessage = onCall({ region: "europe-west9" }, async (request) => {
  if (!isCrmMember(request)) {
    throw new HttpsError("permission-denied", "Accès refusé.");
  }
  const { leadId, template, subject: freeSubject, body: freeBody } = request.data ?? {};
  if (typeof leadId !== "string" || !leadId) throw new HttpsError("invalid-argument", "Requête invalide.");
  const snap = await db.doc(`crm_leads/${leadId}`).get();
  if (!snap.exists) throw new HttpsError("not-found", "Lead introuvable.");
  const tpl = await resolveModele(template);
  if (template && (!tpl || tpl.requiresResolvedRac)) throw new HttpsError("invalid-argument", "Modèle inconnu.");
  const content = buildLeadMailContent({
    lead: snap.data(),
    tpl,
    customSubject: String(freeSubject ?? "").trim().slice(0, 150),
    customBody: String(freeBody ?? "").trim().slice(0, 5000),
  });
  return { to: String(snap.data().email ?? "").trim(), ...content };
});

exports.listLeadTemplates = onCall({ region: "europe-west9" }, async (request) => {
  const caller = String(request.auth?.token?.email ?? "").toLowerCase();
  if (!isCrmMember(request)) {
    throw new HttpsError("permission-denied", "Accès refusé.");
  }
  return { templates: await crmTemplates() };
});

// Espace client (désactivé tant que le document crm_settings/client_space n'a pas { enabled: true }).
// Le client connecté (e-mail VÉRIFIÉ) ne voit que son propre dossier, sous forme d'étapes :
// jamais de notes internes ni d'autres clients.
exports.getClientSpace = onCall({ region: "europe-west9" }, async (request) => {
  const flag = await db.doc("crm_settings/client_space").get();
  if (!flag.exists || flag.get("enabled") !== true) return { enabled: false };
  const t = request.auth?.token;
  if (!t?.email || !t.email_verified) {
    throw new HttpsError("unauthenticated", "Connectez-vous avec une adresse e-mail vérifiée.");
  }
  const email = String(t.email).toLowerCase();
  const snap = await db.collection("crm_leads").where("email", "==", email).limit(10).get();
  const lead = snap.docs
    .map((d) => d.data())
    .filter((d) => !d.deletedAt && (!d.board || d.board === "leads"))
    .sort((a, b) => Number(b.createdAt?.toMillis?.() ?? 0) - Number(a.createdAt?.toMillis?.() ?? 0))[0];
  if (!lead) return { enabled: true, view: null };
  return { enabled: true, view: require("./clientSpace").buildClientView(lead) };
});

// Solde du compte Twilio (crédits restants), affiché dans le chat du CRM.
exports.getTwilioBalance = onCall(
  { secrets: [TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN], region: "europe-west9" },
  async (request) => {
    if (!isCrmMember(request)) {
      throw new HttpsError("permission-denied", "Accès refusé.");
    }
    const sid = TWILIO_ACCOUNT_SID.value();
    const auth = Buffer.from(`${sid}:${TWILIO_AUTH_TOKEN.value()}`).toString("base64");
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Balance.json`, {
      headers: { Authorization: `Basic ${auth}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      logger.error("Solde Twilio illisible", { status: res.status, error: JSON.stringify(data) });
      throw new HttpsError("unavailable", "Solde Twilio indisponible.");
    }
    return { balance: Number(data.balance), currency: String(data.currency ?? "") };
  },
);

exports.sendGonflageSignatureEmail = onDocumentCreated(
  {
    document: "gonflage_signatures/{token}",
    secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL],
    region: "europe-west9",
  },
  async (event) => {
    const data = event.data?.data();
    const token = event.params.token;

    if (!data || !data.email) {
      logger.warn("Jeton de signature sans e-mail, envoi ignoré", { token });
      return;
    }

    const oauth2Client = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
    oauth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
    const gmail = google.gmail({ version: "v1", auth: oauth2Client });

    const isContrat = data.type === "contrat";
    const link = `${SITE_URL}/gonflage-signature/${token}`;
    const subject = isContrat
      ? `IP5 Énergie — Contrat d'entretien à signer (${data.raisonSociale || ""})`
      : `IP5 Énergie — Votre pré-devis Station de gonflage (${data.raisonSociale || ""})`;
    const prime =
      typeof data.primeCEE === "number"
        ? `${data.primeCEE.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`
        : null;

    const raw = buildRawMessage({
      to: data.email,
      from: GMAIL_SENDER_EMAIL.value(),
      subject,
      html: buildEmailHtml({ nomContact: data.nomContact, isContrat, link, prime }),
    });

    try {
      await gmail.users.messages.send({ userId: "me", requestBody: { raw } });
      logger.info("E-mail de signature envoyé", { token, to: data.email });
    } catch (err) {
      logger.error("Échec de l'envoi de l'e-mail de signature", { token, error: err.message });
      throw err;
    }
  },
);

// ─────────────────────────────────────────────────────────────────────────
// Campagne de réactivation par e-mail (contacts LED du groupe « 0/ Contacts »).
// Déclenchée en créant un document dans « campaign_runs » (voir
// functions/scripts/campaign-run.js, lancé par le workflow GitHub
// « Campagne réactivation ») avec un champ mode :
//   • preview : calcule la liste des destinataires, n'envoie rien ;
//   • test    : envoie le mail à testEmail uniquement ;
//   • send    : envoie aux destinataires pas encore servis, par lots (max).
// Chaque envoi est tracé dans « campaign_sends » : relancer « send » ne
// renvoie jamais deux fois le même mail. Les désinscrits (« email_optouts »)
// sont toujours exclus.
// ─────────────────────────────────────────────────────────────────────────
const crypto = require("node:crypto");
const { FieldValue } = require("firebase-admin/firestore");

const REACTIVATION_CAMPAIGN_ID = "led-2026-09";
const REACTIVATION_LANDING_URL = `${SITE_URL}/aides-pac`;
const REACTIVATION_GROUP_ID = "group_mm6vrsfd"; // « 0/ Contacts »
const REACTIVATION_SUBJECT = "Suite à nos échanges sur l'éclairage LED";
// Fiches jamais abouties uniquement : on n'écrit pas aux dossiers en cours,
// aux refus ni aux non-éligibles.
const REACTIVATION_ALLOWED_STATUSES = new Set([
  "",
  "à appeler",
  "nrp",
  "nrp 2",
  "a relancer",
  "rappel demandé",
  "me rapelle",
  "me rappelle",
  "manque les info",
  "manque les infos",
  "🆕 nouveau lead",
]);
const INTERNAL_EMAILS = new Set([
  "contact@ip5energie.com",
  "jonassitbon8@gmail.com",
  "alexis.sitbon@gmail.com",
  "carol.sitbon05@gmail.com",
]);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const emailKey = (email) => crypto.createHash("sha256").update(email).digest("hex");

function unsubscribeToken(email, secret) {
  return crypto.createHmac("sha256", secret).update(email).digest("hex").slice(0, 32);
}

function unsubscribeUrl(email, secret) {
  const e = Buffer.from(email, "utf-8").toString("base64url");
  return `${SITE_URL}/desinscription?e=${e}&t=${unsubscribeToken(email, secret)}`;
}

function buildReactivationLedEmailHtml({ unsubscribe }) {
  return buildBrandedEmailShell({
    bodyHtml: `
      <p style="margin:0 0 12px 0;">Bonjour,</p>
      <p style="margin:0 0 12px 0;">
        Nous avions échangé il y a quelque temps au sujet de l'éclairage LED
        financé par les Certificats d'Économies d'Énergie (CEE), et nous vous
        avions dit que nous reviendrions vers vous en cas de nouveauté.
      </p>
      <p style="margin:0 0 12px 0;">
        IP5 Énergie accompagne aujourd'hui d'autres travaux financés par les
        CEE, notamment l'installation d'une pompe à chaleur pour votre
        logement, avec une prime déduite du devis selon votre éligibilité.
      </p>
      <p style="margin:0 0 12px 0;">
        Si vous chauffez votre maison au fioul ou au gaz, vous pouvez faire
        la simulation gratuite en 30 secondes&nbsp;:
      </p>
      <p style="margin:0 0 20px 0;">
        <a href="${REACTIVATION_LANDING_URL}" style="display:inline-block; background:#2b5a8f; color:#ffffff; text-decoration:none; padding:12px 22px; border-radius:8px; font-weight:bold;">Faire ma simulation</a>
      </p>
      <p style="margin:0 0 12px 0;">
        Vous pouvez aussi nous appeler aux numéros ci-dessous, ou simplement
        répondre à ce mail.
      </p>
      <p style="margin:0 0 20px 0;">
        Bien cordialement,<br/>
        L'équipe IP5 Énergie
      </p>
      <p style="margin:0; color:#8a94a3; font-size:12px; line-height:1.5;">
        Vous recevez ce message suite à nos échanges concernant l'éclairage LED.
        Pour ne plus recevoir nos messages,
        <a href="${unsubscribe}" style="color:#8a94a3;">cliquez ici</a>.
      </p>
    `,
  });
}

function buildReactivationLedEmailText({ unsubscribe }) {
  return [
    "Bonjour,",
    "",
    "Nous avions échangé il y a quelque temps au sujet de l'éclairage LED financé par les Certificats d'Économies d'Énergie (CEE), et nous vous avions dit que nous reviendrions vers vous en cas de nouveauté.",
    "",
    "IP5 Énergie accompagne aujourd'hui d'autres travaux financés par les CEE, notamment l'installation d'une pompe à chaleur pour votre logement, avec une prime déduite du devis selon votre éligibilité.",
    "",
    "Si vous chauffez votre maison au fioul ou au gaz, vous pouvez faire la simulation gratuite en 30 secondes :",
    REACTIVATION_LANDING_URL,
    "",
    "Vous pouvez aussi appeler Carole au 06 95 92 04 09, ou simplement répondre à ce mail.",
    "",
    "Bien cordialement,",
    "IP5 Énergie",
    "",
    `Pour ne plus recevoir nos messages : ${unsubscribe}`,
  ].join("\r\n");
}

// Version texte + HTML (multipart/alternative) avec en-tête List-Unsubscribe :
// deux signaux que les filtres anti-spam attendent d'un envoi groupé propre.
function buildRawAlternativeMessage({ to, from, subject, html, text, unsubscribe }) {
  const boundary = `alt_${crypto.randomBytes(12).toString("hex")}`;
  const b64 = (s) => Buffer.from(s, "utf-8").toString("base64").replace(/.{76}/g, "$&\r\n");
  const message = [
    `From: ${encodeHeaderWord("IP5 Énergie")} <${from}>`,
    `To: ${to}`,
    `Reply-To: ${from}`,
    `Subject: ${encodeHeaderWord(subject)}`,
    `List-Unsubscribe: <${unsubscribe}>, <mailto:${from}?subject=STOP>`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    b64(text),
    `--${boundary}`,
    "Content-Type: text/html; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    b64(html),
    `--${boundary}--`,
  ].join("\r\n");
  return Buffer.from(message).toString("base64url");
}

async function mondayQuery(query, variables, mondayToken) {
  const res = await fetch("https://api.monday.com/v2", {
    method: "POST",
    headers: { Authorization: mondayToken, "Content-Type": "application/json", "API-Version": "2024-10" },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.errors?.length) throw new Error(`Monday: ${JSON.stringify(body.errors ?? body)}`);
  return body.data;
}

async function fetchAllBoardItems(mondayToken) {
  const fields = `cursor items { id name group { id } column_values(ids: ["${MONDAY_COL.statutAppel}", "email_mm2qmb9n"]) { id text } }`;
  let data = await mondayQuery(
    `query ($b: ID!) { boards(ids: [$b]) { items_page(limit: 500) { ${fields} } } }`,
    { b: MONDAY_BOARD_ID },
    mondayToken,
  );
  let page = data.boards[0].items_page;
  const items = [...page.items];
  while (page.cursor) {
    data = await mondayQuery(`query ($c: String!) { next_items_page(limit: 500, cursor: $c) { ${fields} } }`, { c: page.cursor }, mondayToken);
    page = data.next_items_page;
    items.push(...page.items);
  }
  return items;
}

async function buildReactivationRecipients(mondayToken) {
  const items = await fetchAllBoardItems(mondayToken);
  const col = (it, id) => (it.column_values.find((c) => c.id === id)?.text ?? "").trim();
  // Une adresse présente dans un dossier en cours (autre groupe) n'est jamais
  // relancée comme un « ancien contact ».
  const activeEmails = new Set(
    items
      .filter((it) => it.group.id !== REACTIVATION_GROUP_ID)
      .map((it) => col(it, "email_mm2qmb9n").toLowerCase())
      .filter(Boolean),
  );
  const optouts = new Set((await db.collection("email_optouts").select().get()).docs.map((d) => d.id));

  const excluded = { sansEmail: 0, emailInvalide: 0, statut: 0, dossierEnCours: 0, interne: 0, doublon: 0, desinscrit: 0 };
  const seen = new Set();
  const list = [];
  for (const it of items) {
    if (it.group.id !== REACTIVATION_GROUP_ID) continue;
    const email = col(it, "email_mm2qmb9n").toLowerCase();
    if (!email) { excluded.sansEmail++; continue; }
    if (!EMAIL_RE.test(email)) { excluded.emailInvalide++; continue; }
    if (!REACTIVATION_ALLOWED_STATUSES.has(col(it, MONDAY_COL.statutAppel).toLowerCase())) { excluded.statut++; continue; }
    if (INTERNAL_EMAILS.has(email)) { excluded.interne++; continue; }
    if (activeEmails.has(email)) { excluded.dossierEnCours++; continue; }
    if (seen.has(email)) { excluded.doublon++; continue; }
    if (optouts.has(emailKey(email))) { excluded.desinscrit++; continue; }
    seen.add(email);
    list.push({ itemId: it.id, name: it.name, email });
  }
  return { list, excluded };
}

const maskEmail = (email) => email.replace(/^(.{2})[^@]*/, "$1***");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

exports.runReactivationCampaign = onDocumentCreated(
  {
    document: "campaign_runs/{runId}",
    secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL, MONDAY_API_TOKEN, MONDAY_WEBHOOK_SECRET],
    region: "europe-west9",
    timeoutSeconds: 540,
    memory: "512MiB",
    retry: false,
  },
  async (event) => {
    const ref = event.data?.ref;
    const { mode, testEmail, max = 150 } = event.data?.data() ?? {};
    const startedAt = Date.now();
    try {
      const secret = MONDAY_WEBHOOK_SECRET.value();
      const from = GMAIL_SENDER_EMAIL.value();
      const oauth2Client = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
      oauth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
      const gmail = google.gmail({ version: "v1", auth: oauth2Client });
      const sendTo = async (to) => {
        const unsubscribe = unsubscribeUrl(to, secret);
        const raw = buildRawAlternativeMessage({
          to,
          from,
          subject: REACTIVATION_SUBJECT,
          html: buildReactivationLedEmailHtml({ unsubscribe }),
          text: buildReactivationLedEmailText({ unsubscribe }),
          unsubscribe,
        });
        await gmail.users.messages.send({ userId: "me", requestBody: { raw } });
      };

      if (mode === "test") {
        const to = String(testEmail ?? "").trim().toLowerCase();
        if (!EMAIL_RE.test(to)) throw new Error("testEmail invalide");
        await sendTo(to);
        await ref.update({ status: "done", result: { test: to } });
        return;
      }

      const { list, excluded } = await buildReactivationRecipients(MONDAY_API_TOKEN.value());
      const sentSnap = await db.collection("campaign_sends").where("campaign", "==", REACTIVATION_CAMPAIGN_ID).select().get();
      const alreadySent = new Set(sentSnap.docs.map((d) => d.id));
      const pending = list.filter((r) => !alreadySent.has(`${REACTIVATION_CAMPAIGN_ID}_${emailKey(r.email)}`));

      if (mode === "preview") {
        await ref.update({
          status: "done",
          result: {
            destinataires: list.length,
            dejaEnvoyes: list.length - pending.length,
            restantAEnvoyer: pending.length,
            exclus: excluded,
            apercu: pending.slice(0, 40).map((r) => `${r.name} — ${maskEmail(r.email)}`),
          },
        });
        return;
      }

      if (mode !== "send") throw new Error(`mode inconnu : ${mode}`);
      let sent = 0;
      const errors = [];
      for (const r of pending) {
        if (sent >= Number(max) || Date.now() - startedAt > 450_000) break;
        try {
          await sendTo(r.email);
          await db.doc(`campaign_sends/${REACTIVATION_CAMPAIGN_ID}_${emailKey(r.email)}`).set({
            campaign: REACTIVATION_CAMPAIGN_ID,
            itemId: r.itemId,
            sentAt: FieldValue.serverTimestamp(),
          });
          await setMondayDateColumn(r.itemId, MONDAY_COL_DERNIER_MAIL, MONDAY_API_TOKEN.value());
          sent++;
        } catch (err) {
          errors.push(`${maskEmail(r.email)} : ${err.message}`);
          if (errors.length >= 5) break;
        }
        // Rythme volontairement lent : un envoi groupé trop rapide est un
        // signal de spam pour Gmail et les messageries des destinataires.
        await sleep(2500);
      }
      await ref.update({ status: "done", result: { envoyes: sent, restants: pending.length - sent, erreurs: errors } });
    } catch (err) {
      logger.error("Campagne réactivation en échec", { error: err.message });
      await ref?.update({ status: "error", error: err.message });
    }
  },
);

exports.unsubscribeEmail = onRequest(
  {
    secrets: [MONDAY_WEBHOOK_SECRET],
    region: "europe-west9",
    cors: [SITE_URL, "https://ip5-energie.web.app", "https://www.ip5energie.fr"],
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).send("method not allowed");
      return;
    }
    let email;
    try {
      email = Buffer.from(String(req.body?.e ?? ""), "base64url").toString("utf-8").trim().toLowerCase();
    } catch {
      email = "";
    }
    const expected = EMAIL_RE.test(email) ? unsubscribeToken(email, MONDAY_WEBHOOK_SECRET.value()) : "";
    const given = String(req.body?.t ?? "");
    if (!expected || given.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
      res.status(400).send("invalid");
      return;
    }
    await db.doc(`email_optouts/${emailKey(email)}`).set({ at: FieldValue.serverTimestamp() }, { merge: true });
    logger.info("Désinscription e-mail enregistrée");
    res.status(200).send("ok");
  },
);

// ─── Avis clients (page /avis, QR code) ──────────────────────────────────
// Enregistre l'avis dans Firestore (ip5_avis, statut "a_moderer") et prévient
// l'équipe par mail. Rien n'est publié automatiquement sur le site. Tous les
// avis sont acceptés, bons comme mauvais : pas de filtrage selon la note.
const escapeHtmlText = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

exports.submitReview = onRequest(
  {
    secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL],
    region: "europe-west9",
    cors: [SITE_URL, "https://www.ip5energie.fr", "https://ip5-energie.web.app"],
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).send("method not allowed");
      return;
    }
    const b = req.body ?? {};
    if (b.company) {
      res.status(200).send("ok"); // champ piège anti-robot
      return;
    }
    const rating = Number(b.rating);
    const clip = (v, n) => String(v ?? "").trim().slice(0, n);
    const review = {
      rating,
      name: clip(b.name, 60),
      city: clip(b.city, 60),
      work: clip(b.work, 60),
      comment: clip(b.comment, 2000),
      publishConsent: b.publishConsent === true,
    };
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !review.name || review.comment.length < 3) {
      res.status(400).send("invalid");
      return;
    }
    await db.collection("ip5_avis").add({ ...review, status: "a_moderer", createdAt: FieldValue.serverTimestamp() });

    try {
      const oauth2Client = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
      oauth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
      const gmail = google.gmail({ version: "v1", auth: oauth2Client });
      const contactEmail = GMAIL_SENDER_EMAIL.value();
      const stars = "★".repeat(rating) + "☆".repeat(5 - rating);
      const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#122f4d">
        <p style="font-size:20px;color:#f59e0b;margin:0 0 8px">${stars}</p>
        <p><b>${escapeHtmlText(review.name)}</b>${review.city ? ` — ${escapeHtmlText(review.city)}` : ""}${review.work ? `<br>Travaux : ${escapeHtmlText(review.work)}` : ""}</p>
        <p style="white-space:pre-wrap;border-left:3px solid #2b5a8f;padding-left:10px">${escapeHtmlText(review.comment)}</p>
        <p style="color:#5b6b7d;font-size:12px">Publication sur le site autorisée : ${review.publishConsent ? "oui" : "non"}</p>
      </div>`;
      const raw = buildRawMessage({ to: contactEmail, from: contactEmail, subject: `⭐ Nouvel avis ${rating}/5 — ${review.name}`, html });
      await gmail.users.messages.send({ userId: "me", requestBody: { raw } });
    } catch (err) {
      logger.error("Avis enregistré mais notification mail échouée", { error: err.message });
    }
    res.status(200).send("ok");
  },
);

// Copie un lead Facebook dans le CRM maison (crm_leads). Utilisé par le
// webhook Monday ci-dessous (intégration native Meta → Monday) et par le
// webhook Meta direct (functions/metaLeads.js). Anti-doublon : un lead
// Facebook de même téléphone déjà dans le CRM n'est pas recréé, ce qui évite
// les doubles quand les deux circuits tournent en parallèle.
const phoneKeyOf = (raw) => {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.startsWith("33") && d.length === 11) d = "0" + d.slice(2);
  return d;
};

// Réponses du formulaire Facebook → colonnes du tableau (comme crmSiteFields
// pour le site) : chauffage, foyer, surface, date du 1er contact, type de demande.
const crmFacebookFields = (details, createdAt) => {
  const out = { premierContact: parisDate(createdAt), typeDemande: "📘 Formulaire Facebook" };
  for (const [k, v] of Object.entries(details ?? {})) {
    const val = String(v ?? "").replace(/_/g, " ").trim();
    if (!val) continue;
    if (/chauff/i.test(k) && !out.chauffageSite) out.chauffageSite = val;
    else if (/foyer|personnes/i.test(k) && !out.foyerSite) {
      out.foyerSite = val;
      const n = parseInt(val, 10); // « 5 et + » → 5 : sert au calcul du profil d'aides
      if (n > 0) out.foyerCalc = String(n);
    }
    else if (/surface/i.test(k) && !out.surface) out.surface = val;
  }
  return out;
};
async function createCrmFacebookLead({ docId, name, phone, email, postalCode, city, details, createdAt, notifyMeta = false, notes = [] }) {
  try {
    const phoneKey = phoneKeyOf(phone);
    if (phoneKey) {
      const dup = await db
        .collection("crm_leads")
        .where("phoneKey", "==", phoneKey)
        .where("source", "==", "formulaire-facebook")
        .limit(1)
        .get();
      if (!dup.empty) return false;
    }
    const batch = db.batch();
    batch.create(db.doc(`crm_leads/${docId}`), {
      name: String(name ?? "").trim(),
      phone: String(phone ?? "").trim(),
      phoneKey,
      email: String(email ?? "").trim().toLowerCase(),
      postalCode: String(postalCode ?? "").trim(),
      city: String(city ?? "").trim(),
      type: "PAC",
      source: "formulaire-facebook",
      projet: "Pompe à chaleur",
      status: "nouveau_lead",
      group: "nouveaux",
      rappelLe: "",
      details: details ?? {},
      fields: crmFacebookFields(details, createdAt),
      notes,
      createdAt: createdAt ?? FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: "",
    });
    if (notifyMeta) {
      batch.create(db.doc(`crm_meta_alertes/${docId}`), { status: "pending", leadId: docId });
    }
    await batch.commit();
    return true;
  } catch (err) {
    if (err.code !== 6) logger.error("Lead Facebook : copie CRM échouée", { docId, error: err.message });
    if (notifyMeta && err.code !== 6) throw err;
    return false;
  }
}

// ─── Alerte mail pour les leads du formulaire Facebook ───────────────────
// Les leads du formulaire instantané Meta arrivent dans Monday par
// l'intégration native Meta → Monday, sans passer par Firestore : ils ne
// déclenchent donc pas notifyNewLead. Un webhook Monday "create_item" sur le
// tableau PAC appelle cette fonction, qui envoie la même notification interne
// et complète Source + Type de lead.
// Pas de clé dans l'URL : la fonction relit l'item via l'API Monday et n'agit
// que sur un item récent du groupe « Nouveaux leads », sans Source (les leads
// du site en ont toujours une) et avec un téléphone ou un e-mail. Remplir la
// Source rend l'opération idempotente si Monday renvoie le webhook.
const FB_LEAD_SOURCE = "formulaire-facebook";
const FB_LEAD_MAX_AGE_MS = 30 * 60 * 1000;

exports.notifyMondayFacebookLead = onRequest(
  {
    secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL, MONDAY_API_TOKEN],
    region: "europe-west9",
  },
  async (req, res) => {
    if (req.body?.challenge) {
      res.json({ challenge: req.body.challenge });
      return;
    }
    const pulseId = req.body?.event?.pulseId;
    if (!pulseId) {
      res.status(200).send("ignored");
      return;
    }

    const token = MONDAY_API_TOKEN.value();
    const query = `query ($ids: [ID!]) {
      items(ids: $ids) {
        id name created_at
        board { id }
        group { id }
        column_values(ids: ["${MONDAY_COL.source}", "${MONDAY_COL.telephone}", "email_mm2qmb9n", "${MONDAY_COL.codePostal}"]) { id text }
      }
    }`;
    const r = await fetch("https://api.monday.com/v2", {
      method: "POST",
      headers: { Authorization: token, "Content-Type": "application/json", "API-Version": "2024-10" },
      body: JSON.stringify({ query, variables: { ids: [String(pulseId)] } }),
    });
    const item = (await r.json().catch(() => ({})))?.data?.items?.[0];
    if (!item) {
      res.status(200).send("not found");
      return;
    }
    const col = Object.fromEntries((item.column_values ?? []).map((c) => [c.id, (c.text ?? "").trim()]));
    const phone = col[MONDAY_COL.telephone];
    const email = col["email_mm2qmb9n"];
    const isFacebookLead =
      item.board?.id === MONDAY_BOARD_ID &&
      item.group?.id === MONDAY_GROUP_LEADS &&
      !col[MONDAY_COL.source] &&
      (phone || email) &&
      Date.now() - new Date(item.created_at).getTime() < FB_LEAD_MAX_AGE_MS;
    if (!isFacebookLead) {
      res.status(200).send("ignored");
      return;
    }

    const changeQuery = `mutation ($board: ID!, $item: ID!, $values: JSON!) {
      change_multiple_column_values(board_id: $board, item_id: $item, column_values: $values) { id }
    }`;
    await fetch("https://api.monday.com/v2", {
      method: "POST",
      headers: { Authorization: token, "Content-Type": "application/json", "API-Version": "2024-10" },
      body: JSON.stringify({
        query: changeQuery,
        variables: {
          board: MONDAY_BOARD_ID,
          item: String(pulseId),
          values: JSON.stringify({
            [MONDAY_COL.source]: FB_LEAD_SOURCE,
            [MONDAY_COL.typeLead]: { index: typeLeadIndexForSource("pac") },
          }),
        },
      }),
    }).catch((err) => logger.error("Lead Facebook : mise à jour Source/Type échouée", { pulseId, error: err.message }));

    await createCrmFacebookLead({
      docId: `monday_${pulseId}`,
      name: item.name,
      phone,
      email,
      postalCode: col[MONDAY_COL.codePostal],
      createdAt: Timestamp.fromDate(new Date(item.created_at)),
    });

    const data = { name: item.name, phone, email, postalCode: col[MONDAY_COL.codePostal], via: "facebook" };
    const oauth2Client = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
    oauth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
    const gmail = google.gmail({ version: "v1", auth: oauth2Client });
    const contactEmail = GMAIL_SENDER_EMAIL.value();
    const raw = buildRawMessage({
      to: contactEmail,
      from: contactEmail,
      subject: `📘 Lead Formulaire Facebook — ${item.name || "sans nom"}`,
      html: require("./mailEquipe").htmlLead(data),
    });
    try {
      await gmail.users.messages.send({ userId: "me", requestBody: { raw } });
      logger.info("Notification lead Facebook envoyée", { pulseId });
      res.status(200).send("sent");
    } catch (err) {
      logger.error("Échec notification lead Facebook", { pulseId, error: err.message });
      res.status(500).send("error");
    }
  },
);

// ─── Recrutement des artisans poseurs (espace /espace-pro) ───────────────
// 1) submitArtisanGrid : la page /espace-pro (sans compte) poste la grille
//    remplie avec prénom, nom, SIRET et e-mail. La fonction l'enregistre,
//    range l'artisan dans le groupe « ✅ Grilles remplies » du tableau Monday
//    de recrutement (fiche existante déplacée, sinon nouvelle fiche) et
//    envoie le PDF à IP5 et à l'artisan.
// 2) sendRecruitmentEmail : webhook Monday sur la colonne « Mail auto » du
//    tableau de recrutement ; envoie le mail correspondant (sans aucun tarif
//    IP5) avec le lien vers /espace-pro, puis met à jour « Statut ».
const ARTISAN = require("./artisanGrid");

function buildArtisanGridPdf(grid) {
  const PDFDocument = require("pdfkit");
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    const NAVY = "#0f2b4a";
    const GREY = "#607083";
    const prices = grid.prices ?? {};
    const travel = grid.travel ?? {};
    const val = (v) => String(v ?? "").trim();

    doc.image(path.join(__dirname, "assets", "logo-ip5-energie.png"), 48, 40, { width: 110 });
    doc.fillColor(NAVY).fontSize(18).font("Helvetica-Bold").text("Grille de prix de pose", 200, 50, { align: "right" });
    doc.fillColor(GREY).fontSize(9).font("Helvetica").text(
      `Transmise le ${new Date().toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })} via ip5energie.fr/espace-pro`,
      200, 74, { align: "right" },
    );
    doc.moveDown(3);
    doc.x = 48;

    const heading = (t) => {
      if (doc.y > 740) doc.addPage();
      doc.moveDown(0.6).fillColor(NAVY).font("Helvetica-Bold").fontSize(12).text(t, 48);
      doc.moveTo(48, doc.y + 2).lineTo(547, doc.y + 2).strokeColor("#dfe7e3").stroke();
      doc.moveDown(0.4);
    };
    const row = (label, value, unit) => {
      if (doc.y > 770) doc.addPage();
      const y = doc.y;
      doc.font("Helvetica").fontSize(10).fillColor("#1d2b3a").text(label, 56, y, { width: 330 });
      const shown = value ? `${value} ${unit ?? ""}`.trim() : "—";
      doc.font(value ? "Helvetica-Bold" : "Helvetica").fillColor(value ? NAVY : "#a0aab4")
        .text(shown, 390, y, { width: 157, align: "right" });
      doc.y = Math.max(doc.y, y + 14);
    };

    const id = grid.identity ?? {};
    heading("Artisan");
    row("Nom", `${val(id.prenom)} ${val(id.nom)}`.trim(), "");
    if (val(grid.mondayName)) row("Entreprise (Monday)", val(grid.mondayName), "");
    if (val(grid.mondayZone)) row("Zone", val(grid.mondayZone), "");
    row("Ville", val(id.ville), "");
    row("SIRET", val(id.siret), "");
    row("E-mail", val(id.email), "");
    if (val(id.telephone)) row("Téléphone", val(id.telephone), "");

    heading("Déplacements");
    for (const f of ARTISAN.TRAVEL_FIELDS) row(f.label, val(travel[f.id]), f.unit);

    for (const s of ARTISAN.ARTISAN_GRID_SECTIONS) {
      heading(s.title);
      for (const l of s.lines) row(l.label, val(prices[l.id]), l.unit);
    }

    if (val(grid.comment)) {
      heading("Commentaire");
      doc.font("Helvetica").fontSize(10).fillColor("#1d2b3a").text(val(grid.comment), 56, doc.y, { width: 490 });
    }

    doc.moveDown(1.5).font("Helvetica").fontSize(8.5).fillColor(GREY).text(
      "Prix de pose hors taxes indiqués par l'artisan. Matériel (Atlantic ; Chappée prochainement) fourni et livré par IP5 Énergie. " +
        "Document informatif, sans engagement des parties tant qu'un contrat de sous-traitance n'est pas signé.",
      48, doc.y, { width: 499 },
    );
    doc.end();
  });
}

const RECRUIT_BOARD_ID = "18435041484";
const RECRUIT_COL = {
  zone: "text_mm8232wx",
  email: "email_mm82w6sr",
  statut: "color_mm82r5tz",
  mailAuto: "color_mm8211c8",
  relance: "date_mm82zjr3",
  telephone: "text_mm825e9m",
  siret: "text_mm82j894",
  ville: "text_mm82ax38",
};
const RECRUIT_GROUP_GRILLES = "group_mm829371"; // ✅ Grilles remplies

const normalizeLabel = (s) =>
  String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function recruitButton(label) {
  return `<p style="margin:22px 0;"><a href="${SITE_URL}/espace-pro" style="display:inline-block;background:#f28c28;color:#ffffff;text-decoration:none;padding:14px 26px;border-radius:999px;font-weight:bold;font-size:16px;">${label}</a></p>`;
}
const RECRUIT_STOP = `<p style="margin:18px 0 0 0;color:#8a94a3;font-size:12px;">Vous ne souhaitez plus recevoir nos messages ? Répondez simplement « STOP » à ce mail.</p>`;

// Clés = libellés de « Mail auto » normalisés (sans accents ni ponctuation).
// « Proposition » = nouveau nom de l'étiquette « Mail 1 (avant l'appel) ».
const RECRUIT_TEMPLATES = {
  "mail 1 avant l appel": {
    statut: "Mail 1 envoye",
    relanceInDays: 3,
    subject: (zone) => `Des chantiers de pompes à chaleur${zone ? ` en ${zone}` : " dans votre secteur"} — partenariat IP5 Énergie`,
    body: () => `
      <img src="${SITE_URL}/images/email/artisans-hero.jpg" width="520" alt="Un installateur partenaire IP5 Énergie avec des propriétaires satisfaits" style="display:block; width:100%; max-width:520px; height:auto; border-radius:12px; margin:0 0 20px 0;" />
      <p style="margin:0 0 12px 0; font-weight:bold;">Bonjour,</p>
      <p style="margin:0 0 12px 0;"><b>IP5 Énergie</b> accompagne des particuliers qui remplacent leur chaudière fioul ou gaz par une pompe à chaleur. Nous cherchons des <b>artisans RGE QualiPAC</b> dans votre secteur pour réaliser la pose.</p>
      <p style="margin:0 0 6px 0; font-weight:bold;">Ce que nous vous proposons :</p>
      <ul style="margin:0 0 14px 18px; padding:0;">
        <li style="margin-bottom:4px;"><b>Des chantiers près de chez vous</b> : nous trouvons les clients, vous n'avez pas à démarcher.</li>
        <li style="margin-bottom:4px;"><b>Matériel fourni et livré</b> (Atlantic, et Chappée prochainement) : vous n'avancez rien.</li>
        <li style="margin-bottom:4px;"><b>Zéro administratif</b> : dossiers d'aides, devis et suivi client sont gérés par notre équipe.</li>
        <li><b>Vos prix, vos conditions</b> : vous fixez vos tarifs de pose et votre rayon d'intervention.</li>
      </ul>
      <p style="margin:0 0 12px 0;">Pour que nous puissions vous proposer des chantiers adaptés, il suffit de remplir <b>votre grille de tarifs de pose</b> (5 minutes, sur téléphone ou ordinateur, sans créer de compte) :</p>
      ${recruitButton("Remplir ma grille de tarifs")}
      <p style="margin:0;">Nous revenons vers vous dès réception. Une question ? Répondez simplement à ce mail.<br>Bien cordialement,<br>L'équipe IP5 Énergie</p>`,
  },
  relance: {
    statut: "Relance envoyee",
    relanceInDays: 4,
    subject: () => "Partenariat pose de pompes à chaleur — IP5 Énergie",
    body: () => `
      <p style="margin:0 0 12px 0; font-weight:bold;">Bonjour,</p>
      <p style="margin:0 0 12px 0;">Je reviens vers vous au sujet de notre recherche d'artisans RGE QualiPAC pour la pose de pompes à chaleur dans votre secteur (matériel fourni et livré par IP5 Énergie, dossiers gérés par nos soins).</p>
      <p style="margin:0 0 12px 0;">Si le sujet vous intéresse, vous pouvez indiquer vos tarifs de pose en quelques minutes :</p>
      ${recruitButton("Indiquer mes tarifs de pose")}
      <p style="margin:0;">Bien cordialement,<br>L'équipe IP5 Énergie</p>`,
  },
  "dernier message": {
    statut: "Dernier message envoye",
    relanceInDays: null,
    subject: () => "Dernier message — partenariat pose PAC IP5 Énergie",
    body: () => `
      <p style="margin:0 0 12px 0; font-weight:bold;">Bonjour,</p>
      <p style="margin:0 0 12px 0;">Sans retour de votre part, ce sera mon dernier message. Si un partenariat pour la pose de pompes à chaleur vous intéresse plus tard, notre espace partenaires reste ouvert :</p>
      ${recruitButton("Accéder à l'espace partenaires")}
      <p style="margin:0;">Bonne continuation,<br>L'équipe IP5 Énergie</p>`,
  },
  "mail apres appel": {
    statut: null,
    relanceInDays: 3,
    subject: () => "Suite à notre échange — partenariat IP5 Énergie",
    body: () => `
      <p style="margin:0 0 12px 0; font-weight:bold;">Bonjour,</p>
      <p style="margin:0 0 12px 0;">Merci pour notre échange téléphonique. Comme convenu, voici le lien pour indiquer vos tarifs de pose (matériel Atlantic fourni et livré par IP5 Énergie) :</p>
      ${recruitButton("Indiquer mes tarifs de pose")}
      <p style="margin:0 0 12px 0;">Une fois votre grille complétée, vous recevrez une copie en PDF et nous reviendrons vers vous rapidement.</p>
      <p style="margin:0;">Bien cordialement,<br>L'équipe IP5 Énergie</p>`,
  },
};

RECRUIT_TEMPLATES.proposition = RECRUIT_TEMPLATES["mail 1 avant l appel"];

exports.sendRecruitmentEmail = onRequest(
  {
    secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL, MONDAY_API_TOKEN, MONDAY_WEBHOOK_SECRET],
    region: "europe-west9",
  },
  async (req, res) => {
    if (req.body?.challenge) {
      res.json({ challenge: req.body.challenge });
      return;
    }
    if (req.query.key !== MONDAY_WEBHOOK_SECRET.value()) {
      res.status(403).send("forbidden");
      return;
    }
    const event = req.body?.event;
    if (!event || String(event.boardId) !== RECRUIT_BOARD_ID || event.columnId !== RECRUIT_COL.mailAuto) {
      res.status(200).send("ignored");
      return;
    }
    const key = normalizeLabel(event.value?.label?.text);
    const template = RECRUIT_TEMPLATES[key];
    if (!template) {
      res.status(200).send("unknown template");
      return;
    }
    const itemId = String(event.pulseId);
    const token = MONDAY_API_TOKEN.value();

    // Un même modèle n'est jamais envoyé deux fois au même artisan
    // (Monday peut renvoyer un webhook).
    let sendRef = null;
    try {
      const data = await mondayQuery(
        `query ($ids: [ID!]) { items(ids: $ids) { name column_values(ids: ["${RECRUIT_COL.zone}", "${RECRUIT_COL.email}", "${RECRUIT_COL.statut}"]) { id text value } } }`,
        { ids: [itemId] },
        token,
      );
      const item = data.items?.[0];
      const cols = Object.fromEntries((item?.column_values ?? []).map((c) => [c.id, c]));
      let email;
      try {
        email = JSON.parse(cols[RECRUIT_COL.email]?.value ?? "null")?.email;
      } catch {
        email = undefined;
      }
      email = String(email ?? cols[RECRUIT_COL.email]?.text ?? "").trim();
      const statut = normalizeLabel(cols[RECRUIT_COL.statut]?.text);
      if (!EMAIL_RE.test(email)) {
        await postMondayUpdate(itemId, "⚠️ Mail non envoyé : adresse e-mail manquante ou invalide.", token);
        res.status(200).send("no email");
        return;
      }
      if (statut === "dead" || statut === "signe" || (await db.doc(`email_optouts/${emailKey(email.toLowerCase())}`).get()).exists) {
        await postMondayUpdate(itemId, "⚠️ Mail non envoyé : artisan marqué Dead / Signé ou désinscrit.", token);
        res.status(200).send("skipped");
        return;
      }
      const zone = String(cols[RECRUIT_COL.zone]?.text ?? "").trim();

      // Un même modèle n'est jamais envoyé deux fois à la même adresse pour
      // la même fiche (Monday peut renvoyer un webhook). Changer l'e-mail de
      // la fiche permet un nouvel envoi.
      sendRef = db.doc(`recruit_sends/${itemId}_${key.replace(/ /g, "_")}_${emailKey(email.toLowerCase()).slice(0, 16)}`);
      try {
        await sendRef.create({ at: FieldValue.serverTimestamp(), template: key });
      } catch {
        sendRef = null;
        await postMondayUpdate(itemId, "ℹ️ Mail déjà envoyé à cette adresse pour ce modèle : pas de second envoi.", token);
        res.status(200).send("already sent");
        return;
      }

      const oauth2Client = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
      oauth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
      const gmail = google.gmail({ version: "v1", auth: oauth2Client });
      await gmail.users.messages.send({
        userId: "me",
        requestBody: {
          raw: buildRawMessage({
            to: email,
            from: GMAIL_SENDER_EMAIL.value(),
            subject: template.subject(zone),
            html: buildBrandedEmailShell({ bodyHtml: template.body() + RECRUIT_STOP }),
          }),
        },
      });
      logger.info("Mail de recrutement artisan envoyé", { itemId, template: key });

      const values = {};
      if (template.statut) values[RECRUIT_COL.statut] = { label: template.statut };
      if (template.relanceInDays) {
        const d = new Date(Date.now() + template.relanceInDays * 86400000);
        values[RECRUIT_COL.relance] = { date: d.toISOString().slice(0, 10) };
      }
      if (Object.keys(values).length) {
        await mondayQuery(
          `mutation ($b: ID!, $i: ID!, $v: JSON!) { change_multiple_column_values(board_id: $b, item_id: $i, column_values: $v) { id } }`,
          { b: RECRUIT_BOARD_ID, i: itemId, v: JSON.stringify(values) },
          token,
        ).catch((err) => logger.error("Recrutement : mise à jour Statut échouée", { itemId, error: err.message }));
      }
      res.status(200).send("sent");
    } catch (err) {
      if (sendRef) await sendRef.delete().catch(() => {});
      logger.error("Échec du mail de recrutement artisan", { itemId, error: err.message });
      res.status(500).send("error");
    }
  },
);

// ── CRM maison : artisans (collection crm_artisans) ─────────────────────
// Étape de suivi CRM correspondant à l'étiquette Monday posée par un modèle.
const CRM_ARTISAN_STATUS_BY_MONDAY = {
  "Mail 1 envoye": "mail1",
  "Relance envoyee": "relance",
  "Dernier message envoye": "dernier",
};

// Enregistre une grille reçue dans le CRM : met à jour la fiche existante
// (même e-mail, y compris importée de Monday) ou en crée une. Ne bloque
// jamais la réponse à l'artisan : les erreurs sont seulement journalisées.
async function upsertCrmArtisanGrid({ identity, prices, travel, comment, mondayItemId }) {
  try {
    const grille = { prices, travel, comment, submittedAt: new Date().toISOString() };
    const note = {
      id: Math.random().toString(36).slice(2, 10),
      text: "🧰 Grille de prix de pose remplie sur ip5energie.fr/espace-pro",
      by: "espace-pro",
      at: new Date().toISOString(),
      kind: "statut",
    };
    const found = await db.collection("crm_artisans").where("email", "==", identity.email).limit(1).get();
    if (!found.empty) {
      await found.docs[0].ref.update({
        status: "grille",
        grille,
        siret: identity.siret,
        ville: identity.ville,
        ...(identity.telephone && !found.docs[0].get("telephone") ? { telephone: identity.telephone } : {}),
        notes: FieldValue.arrayUnion(note),
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: "espace-pro",
      });
      return;
    }
    await db.doc(`crm_artisans/web_${emailKey(identity.email).slice(0, 20)}`).set({
      name: `${identity.prenom} ${identity.nom}`.trim(),
      email: identity.email,
      telephone: identity.telephone,
      siret: identity.siret,
      ville: identity.ville,
      zone: "",
      status: "grille",
      relanceLe: "",
      rgeVerifie: false,
      grille,
      notes: [note],
      source: "espace-pro",
      mondayItemId: mondayItemId ? String(mondayItemId) : "",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: "espace-pro",
    });
  } catch (err) {
    logger.error("Grille artisan : copie dans le CRM échouée", { error: err.message });
  }
}

// Mails de recrutement envoyés depuis la fiche artisan du CRM (mêmes
// modèles et même anti-doublon que sendRecruitmentEmail côté Monday).
exports.sendArtisanMessage = onCall(
  {
    secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL],
    region: "europe-west9",
  },
  async (request) => {
    const caller = String(request.auth?.token?.email ?? "").toLowerCase();
    if (!isCrmMember(request)) {
      throw new HttpsError("permission-denied", "Accès refusé.");
    }
    const { artisanId, template } = request.data ?? {};
    const tplKey = normalizeLabel(template);
    const tpl = RECRUIT_TEMPLATES[tplKey];
    if (typeof artisanId !== "string" || !artisanId || !tpl) {
      throw new HttpsError("invalid-argument", "Requête invalide.");
    }
    const ref = db.doc(`crm_artisans/${artisanId}`);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpsError("not-found", "Artisan introuvable.");
    const a = snap.data();
    const email = String(a.email ?? "").trim();
    if (!EMAIL_RE.test(email)) throw new HttpsError("failed-precondition", "Adresse e-mail manquante ou invalide.");
    if (["dead", "signe"].includes(a.status)) {
      throw new HttpsError("failed-precondition", "Artisan marqué Dead / Signé : envoi bloqué.");
    }
    if ((await db.doc(`email_optouts/${emailKey(email.toLowerCase())}`).get()).exists) {
      throw new HttpsError("failed-precondition", "Cet artisan s'est désinscrit.");
    }
    const sendRef = db.doc(`recruit_sends/crm_${artisanId}_${tplKey.replace(/ /g, "_")}_${emailKey(email.toLowerCase()).slice(0, 16)}`);
    try {
      await sendRef.create({ at: FieldValue.serverTimestamp(), template: tplKey });
    } catch {
      throw new HttpsError("already-exists", "Ce modèle a déjà été envoyé à cette adresse.");
    }
    try {
      const oauth2Client = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
      oauth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
      const gmail = google.gmail({ version: "v1", auth: oauth2Client });
      const subject = tpl.subject(String(a.zone ?? "").trim());
      await gmail.users.messages.send({
        userId: "me",
        requestBody: {
          raw: buildRawMessage({
            to: email,
            from: GMAIL_SENDER_EMAIL.value(),
            subject,
            html: buildBrandedEmailShell({ bodyHtml: tpl.body() + RECRUIT_STOP }),
          }),
        },
      });
      const patch = {
        notes: FieldValue.arrayUnion({
          id: Math.random().toString(36).slice(2, 10),
          text: `✉️ Mail envoyé : « ${subject} »`,
          by: caller,
          at: new Date().toISOString(),
          kind: "message",
        }),
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: caller,
      };
      const newStatus = CRM_ARTISAN_STATUS_BY_MONDAY[tpl.statut];
      if (newStatus && a.status !== "grille" && a.status !== "potentiel") patch.status = newStatus;
      if (tpl.relanceInDays) {
        patch.relanceLe = new Date(Date.now() + tpl.relanceInDays * 86400000).toISOString().slice(0, 10);
      }
      await ref.update(patch);
      logger.info("Mail artisan CRM envoyé", { artisanId, template: tplKey, by: caller });
      return { ok: true };
    } catch (err) {
      await sendRef.delete().catch(() => {});
      logger.error("Échec du mail artisan CRM", { artisanId, error: err.message });
      throw new HttpsError("internal", "Échec de l'envoi du mail (voir les journaux).");
    }
  },
);

// Recherche d'une fiche du tableau de recrutement par e-mail (toutes pages).
async function findRecruitItemByEmail(email, token) {
  const fields = `cursor items { id name column_values(ids: ["${RECRUIT_COL.email}", "${RECRUIT_COL.zone}", "${RECRUIT_COL.telephone}"]) { id text value } }`;
  let data = await mondayQuery(`query ($b: [ID!]) { boards(ids: $b) { items_page(limit: 500) { ${fields} } } }`, { b: [RECRUIT_BOARD_ID] }, token);
  let page = data.boards?.[0]?.items_page;
  const items = [...(page?.items ?? [])];
  while (page?.cursor) {
    data = await mondayQuery(`query ($c: String!) { next_items_page(limit: 500, cursor: $c) { ${fields} } }`, { c: page.cursor }, token);
    page = data.next_items_page;
    items.push(...(page?.items ?? []));
  }
  return (
    items.find((it) => {
      const col = it.column_values.find((c) => c.id === RECRUIT_COL.email);
      let mail;
      try {
        mail = JSON.parse(col?.value ?? "null")?.email;
      } catch {
        mail = undefined;
      }
      return String(mail ?? col?.text ?? "").trim().toLowerCase() === email;
    }) ?? null
  );
}

// Fiche Monday de l'artisan dans « ✅ Grilles remplies » : la fiche
// prospect existante (même e-mail) y est déplacée, sinon une nouvelle fiche
// est créée. Statut = « Grille remplie », SIRET et téléphone renseignés,
// résumé de la grille en commentaire.
async function upsertRecruitGridItem({ identity, summary }, token) {
  const existing = await findRecruitItemByEmail(identity.email, token);
  const values = {
    [RECRUIT_COL.statut]: { label: "Grille remplie" },
    [RECRUIT_COL.siret]: identity.siret,
    [RECRUIT_COL.ville]: identity.ville,
  };
  const existingTel = existing?.column_values.find((c) => c.id === RECRUIT_COL.telephone)?.text;
  if (identity.telephone && !existingTel) values[RECRUIT_COL.telephone] = identity.telephone;
  let itemId;
  if (existing) {
    itemId = existing.id;
    await mondayQuery(
      `mutation ($i: ID!, $g: String!) { move_item_to_group(item_id: $i, group_id: $g) { id } }`,
      { i: itemId, g: RECRUIT_GROUP_GRILLES },
      token,
    );
    await mondayQuery(
      `mutation ($b: ID!, $i: ID!, $v: JSON!) { change_multiple_column_values(board_id: $b, item_id: $i, column_values: $v, create_labels_if_missing: true) { id } }`,
      { b: RECRUIT_BOARD_ID, i: itemId, v: JSON.stringify(values) },
      token,
    );
  } else {
    values[RECRUIT_COL.email] = { email: identity.email, text: identity.email };
    if (identity.telephone) values[RECRUIT_COL.telephone] = identity.telephone;
    const data = await mondayQuery(
      `mutation ($b: ID!, $g: String!, $n: String!, $v: JSON!) { create_item(board_id: $b, group_id: $g, item_name: $n, column_values: $v, create_labels_if_missing: true) { id } }`,
      { b: RECRUIT_BOARD_ID, g: RECRUIT_GROUP_GRILLES, n: `${identity.prenom} ${identity.nom}`, v: JSON.stringify(values) },
      token,
    );
    itemId = data.create_item.id;
  }
  await postMondayUpdate(itemId, summary, token);
  return {
    id: itemId,
    created: !existing,
    name: existing?.name ?? `${identity.prenom} ${identity.nom}`,
    zone: existing?.column_values.find((c) => c.id === RECRUIT_COL.zone)?.text ?? "",
  };
}

const ARTISAN_LINE_IDS = new Set(ARTISAN.ARTISAN_GRID_SECTIONS.flatMap((s) => s.lines.map((l) => l.id)));
const ARTISAN_TRAVEL_IDS = new Set(ARTISAN.TRAVEL_FIELDS.map((f) => f.id));
const cleanAmount = (v) => String(v ?? "").replace(/[^0-9.,\s]/g, "").trim().slice(0, 12);

// ── Accès personnel à la grille artisan ─────────────────────────────────
// La grille de /espace-pro n'est plus visible par tout le monde :
// 1) action « request » : l'artisan donne prénom, nom, SIRET, ville, e-mail
//    (et téléphone). On crée un lien personnel (jeton aléatoire stocké dans
//    artisan_access/{jeton}) et on le lui envoie par e-mail ; IP5 est prévenu.
// 2) action « check » : la page /espace-pro?acces=… vérifie le jeton et
//    récupère les coordonnées pour afficher la grille.
// submitArtisanGrid n'accepte ensuite que les envois avec un jeton valide.
exports.artisanAccess = onRequest(
  {
    secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL],
    region: "europe-west9",
    cors: [SITE_URL, "https://www.ip5energie.fr", "https://ip5-energie.web.app"],
    timeoutSeconds: 60,
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).send("method not allowed");
      return;
    }
    const b = req.body ?? {};
    const clip = (v, n) => String(v ?? "").trim().slice(0, n);

    if (b.action === "check") {
      const token = clip(b.token, 80);
      if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) {
        res.status(404).send("not found");
        return;
      }
      const snap = await db.doc(`artisan_access/${token}`).get();
      if (!snap.exists) {
        res.status(404).send("not found");
        return;
      }
      res.status(200).json({ identity: snap.data().identity ?? {} });
      return;
    }

    if (b.action !== "request") {
      res.status(400).send("invalid");
      return;
    }
    if (b.company) {
      res.status(200).send("ok"); // champ piège anti-robot
      return;
    }
    const identity = {
      prenom: clip(b.identity?.prenom, 60),
      nom: clip(b.identity?.nom, 60),
      siret: clip(b.identity?.siret, 20).replace(/\s/g, ""),
      ville: clip(b.identity?.ville, 80),
      email: clip(b.identity?.email, 120).toLowerCase(),
      telephone: clip(b.identity?.telephone, 30),
    };
    if (!identity.prenom || !identity.nom || !identity.ville || !/^\d{14}$/.test(identity.siret) || !EMAIL_RE.test(identity.email)) {
      res.status(400).send("invalid");
      return;
    }

    // Anti-abus : au plus une demande de lien toutes les 2 minutes par e-mail.
    const lockRef = db.doc(`artisan_access_requests/${emailKey(identity.email)}`);
    const lock = await lockRef.get();
    if (lock.exists && Date.now() - (lock.data().at?.toMillis?.() ?? 0) < 2 * 60 * 1000) {
      res.status(429).send("too many");
      return;
    }
    await lockRef.set({ at: FieldValue.serverTimestamp() });

    const token = crypto.randomBytes(24).toString("base64url");
    await db.doc(`artisan_access/${token}`).set({ identity, createdAt: FieldValue.serverTimestamp() });
    const link = `${SITE_URL}/espace-pro?acces=${token}`;

    try {
      const oauth2Client = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
      oauth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
      const gmail = google.gmail({ version: "v1", auth: oauth2Client });
      const from = GMAIL_SENDER_EMAIL.value();
      await gmail.users.messages.send({
        userId: "me",
        requestBody: {
          raw: buildRawMessage({
            to: identity.email,
            from,
            subject: "IP5 Énergie — Votre accès à la grille de prix de pose",
            html: buildBrandedEmailShell({
              bodyHtml: `
                <p style="margin:0 0 12px 0; font-weight:bold;">Bonjour ${escapeHtmlText(identity.prenom)},</p>
                <p style="margin:0 0 12px 0;">Merci pour votre intérêt pour un partenariat avec IP5 Énergie. Voici votre accès personnel pour remplir votre grille de prix de pose (5 minutes, sur téléphone ou ordinateur) :</p>
                <p style="margin:22px 0;"><a href="${link}" style="display:inline-block;background:#173a5e;color:#ffffff;text-decoration:none;padding:14px 26px;border-radius:999px;font-weight:bold;font-size:16px;">Remplir ma grille</a></p>
                <p style="margin:0 0 12px 0; color:#607083; font-size:13px;">Ce lien vous est personnel : merci de ne pas le transférer.</p>
                <p style="margin:0;">À très vite,<br>L'équipe IP5 Énergie</p>`,
            }),
          }),
        },
      });
      await gmail.users.messages.send({
        userId: "me",
        requestBody: {
          raw: buildRawMessage({
            to: from,
            from,
            subject: `🧰 Demande d'accès grille artisan — ${identity.prenom} ${identity.nom}`,
            html: `<div style="font-family:Arial,sans-serif;font-size:14px;color:#122f4d">
              <p><b>${escapeHtmlText(`${identity.prenom} ${identity.nom}`)}</b> a demandé l'accès à la grille de prix de pose. Le lien personnel lui a été envoyé par e-mail.</p>
              <p>${escapeHtmlText(identity.ville)} · SIRET ${escapeHtmlText(identity.siret)} · ${escapeHtmlText(identity.email)}${identity.telephone ? ` · ${escapeHtmlText(identity.telephone)}` : ""}</p>
            </div>`,
          }),
        },
      });
    } catch (err) {
      logger.error("Accès grille artisan : envoi du mail échoué", { error: err.message });
      res.status(502).send("mail failed");
      return;
    }
    res.status(200).send("ok");
  },
);

exports.submitArtisanGrid = onRequest(
  {
    secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL, MONDAY_API_TOKEN],
    region: "europe-west9",
    cors: [SITE_URL, "https://www.ip5energie.fr", "https://ip5-energie.web.app"],
    timeoutSeconds: 120,
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).send("method not allowed");
      return;
    }
    const b = req.body ?? {};
    if (b.company) {
      res.status(200).send("ok"); // champ piège anti-robot
      return;
    }
    const clip = (v, n) => String(v ?? "").trim().slice(0, n);
    // Accès personnel obligatoire : les coordonnées viennent du lien envoyé
    // par e-mail (artisan_access), pas du formulaire.
    const token = clip(b.token, 80);
    const access = /^[A-Za-z0-9_-]{20,80}$/.test(token) ? await db.doc(`artisan_access/${token}`).get() : null;
    if (!access?.exists) {
      res.status(403).send("forbidden");
      return;
    }
    const known = access.data().identity ?? {};
    const identity = {
      prenom: clip(known.prenom, 60),
      nom: clip(known.nom, 60),
      siret: clip(known.siret, 20).replace(/\s/g, ""),
      ville: clip(known.ville, 80),
      email: clip(known.email, 120).toLowerCase(),
      telephone: clip(b.identity?.telephone || known.telephone, 30),
    };
    const prices = {};
    for (const [k, v] of Object.entries(b.prices ?? {})) if (ARTISAN_LINE_IDS.has(k) && cleanAmount(v)) prices[k] = cleanAmount(v);
    const travel = {};
    for (const [k, v] of Object.entries(b.travel ?? {})) if (ARTISAN_TRAVEL_IDS.has(k) && cleanAmount(v)) travel[k] = cleanAmount(v);
    const comment = clip(b.comment, 2000);
    if (!identity.prenom || !identity.nom || !identity.ville || !/^\d{14}$/.test(identity.siret) || !EMAIL_RE.test(identity.email) || !Object.keys(prices).length) {
      res.status(400).send("invalid");
      return;
    }

    // Anti-abus : au plus un envoi toutes les 5 minutes par adresse e-mail.
    const lockRef = db.doc(`artisan_grid_sends/${emailKey(identity.email)}`);
    const lock = await lockRef.get();
    if (lock.exists && Date.now() - (lock.data().at?.toMillis?.() ?? 0) < 5 * 60 * 1000) {
      res.status(429).send("too many");
      return;
    }
    await lockRef.set({ at: FieldValue.serverTimestamp() });
    await db.collection("artisan_submissions").add({ identity, prices, travel, comment, accessToken: token, createdAt: FieldValue.serverTimestamp() });
    await access.ref.set({ lastSubmittedAt: FieldValue.serverTimestamp() }, { merge: true });

    const lineLabel = Object.fromEntries(
      ARTISAN.ARTISAN_GRID_SECTIONS.flatMap((s) => s.lines.map((l) => [l.id, `${s.title.replace(/^Pose — /, "")} ${l.label}`])),
    );
    const summary = [
      `🧰 Grille remplie sur ip5energie.fr/espace-pro`,
      `${identity.prenom} ${identity.nom} · ${identity.ville} · SIRET ${identity.siret} · ${identity.email}${identity.telephone ? ` · ${identity.telephone}` : ""}`,
      ...ARTISAN.TRAVEL_FIELDS.filter((f) => travel[f.id]).map((f) => `${f.label} : ${travel[f.id]} ${f.unit}`),
      ...Object.entries(prices).map(([k, v]) => `${lineLabel[k]} : ${v} €`),
      comment ? `Commentaire : ${comment}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    let mondayItem = null;
    try {
      mondayItem = await upsertRecruitGridItem({ identity, summary }, MONDAY_API_TOKEN.value());
    } catch (err) {
      logger.error("Grille artisan : mise à jour Monday échouée", { error: err.message });
    }
    await upsertCrmArtisanGrid({ identity, prices, travel, comment, mondayItemId: mondayItem?.id });

    try {
      const pdf = await buildArtisanGridPdf({ identity, prices, travel, comment, mondayName: mondayItem?.name, mondayZone: mondayItem?.zone });
      const nomBrut = `${identity.prenom} ${identity.nom}`;
      const filename = `Grille-pose-${nomBrut.replace(/[^A-Za-z0-9-]+/g, "-").slice(0, 40)}.pdf`;
      const attachments = [{ content: pdf, filename, mimeType: "application/pdf" }];
      const oauth2Client = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
      oauth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
      const gmail = google.gmail({ version: "v1", auth: oauth2Client });
      const from = GMAIL_SENDER_EMAIL.value();
      const mondayLine = mondayItem
        ? mondayItem.created
          ? "Nouvelle fiche créée dans Monday (groupe « ✅ Grilles remplies »)."
          : `Fiche Monday existante « ${escapeHtmlText(mondayItem.name)} »${mondayItem.zone ? ` (${escapeHtmlText(mondayItem.zone)})` : ""} déplacée dans « ✅ Grilles remplies ».`
        : "⚠️ Mise à jour Monday échouée : fiche à créer à la main.";
      await gmail.users.messages.send({
        userId: "me",
        requestBody: {
          raw: buildRawMessageWithAttachment({
            to: from,
            from,
            subject: `🧰 Grille artisan reçue — ${nomBrut}`,
            html: `<div style="font-family:Arial,sans-serif;font-size:14px;color:#122f4d">
              <p><b>${escapeHtmlText(nomBrut)}</b> vient de transmettre sa grille de prix de pose (PDF joint).</p>
              <p>${escapeHtmlText(identity.ville)} · SIRET ${escapeHtmlText(identity.siret)} · ${escapeHtmlText(identity.email)}${identity.telephone ? ` · ${escapeHtmlText(identity.telephone)}` : ""}</p>
              <p>${mondayLine}</p>
            </div>`,
            attachments,
          }),
        },
      });
      await gmail.users.messages.send({
        userId: "me",
        requestBody: {
          raw: buildRawMessageWithAttachment({
            to: identity.email,
            from,
            subject: "IP5 Énergie — Copie de votre grille de prix de pose",
            html: buildBrandedEmailShell({
              bodyHtml: `
                <p style="margin:0 0 12px 0; font-weight:bold;">Bonjour ${escapeHtmlText(identity.prenom)},</p>
                <p style="margin:0 0 12px 0;">Merci d'avoir complété votre grille de prix de pose. Vous en trouverez une copie en PDF dans ce mail.</p>
                <p style="margin:0 0 12px 0;">Nous l'étudions et revenons vers vous très rapidement.</p>
                <p style="margin:0;">À très vite,<br>L'équipe IP5 Énergie</p>`,
            }),
            attachments,
          }),
        },
      });
      logger.info("Grille artisan envoyée", { monday: mondayItem?.id ?? null });
    } catch (err) {
      logger.error("Grille artisan : envoi du PDF échoué", { error: err.message });
    }
    res.status(200).send("ok");
  },
);

// ── Webhook Meta Lead Ads → CRM (étape 6) ────────────────────────────────
// Activé le 04/11/2026 : les 3 secrets META_* existent dans Secret Manager
// (app Meta « IP5 CRM », utilisateur système ip5-crm). Voir functions/metaLeads.js.
Object.assign(
  exports,
  require("./metaLeads")({
    db, onDocumentCreated,
    createCrmFacebookLead,
    buildRawMessage,
    escapeHtmlText,
    GMAIL_CLIENT_ID,
    GMAIL_CLIENT_SECRET,
    GMAIL_REFRESH_TOKEN,
    GMAIL_SENDER_EMAIL,
  }),
);

// ── Notifications du CRM sur téléphone (appli installée depuis Chrome / Safari) ──
// Voir functions/crmPush.js. Planning du lendemain : mêmes personnes que la page « Planning chantiers ».
const crmPush = require("./crmPush")({
  db,
  logger,
  onCall,
  HttpsError,
  isCrmMember,
  CRM_ALLOWED_EMAILS,
  PLANNING_VIEWERS: ["jonassitbon8@gmail.com", "alexis.sitbon@gmail.com", "carol.sitbon05@gmail.com", "contact@ip5energie.com"],
});
Object.assign(exports, crmPush.exports);

// ── Mail « ⏰ Rappel dans 10 min » à la personne qui doit rappeler ──
Object.assign(
  exports,
  require("./rappelMails")({ db, logger, google, buildRawMessage, escapeHtmlText, GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL, sendPush: crmPush.sendPush }),
);

// ── « 📰 Le Journal des aides » : mail sur contact@ à chaque veille du soir publiée ──
Object.assign(
  exports,
  require("./journalAidesMail")({ db, logger, google, buildRawMessage, escapeHtmlText, GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL }),
);

// ── Assistant de relance (CRM) : compte-rendu d'appel → plan de relance ──
// Activé : le secret ANTHROPIC_API_KEY existe dans Secret Manager (créé par
// Jonas le 04/11/2026). Voir functions/relanceIA.js.
Object.assign(
  exports,
  require("./relanceIA")({ db, onCall, HttpsError, defineSecret, FieldValue: require("firebase-admin/firestore").FieldValue, logger }),
);

// ── Rapport du lundi matin pour Jonas (activé le 28/11/2026) ──
// Voir functions/rapportLundi.js.
Object.assign(
  exports,
  require("./rapportLundi")({
    db,
    logger,
    onSchedule: require("firebase-functions/v2/scheduler").onSchedule,
    google,
    buildRawMessage,
    buildBrandedEmailShell,
    escapeHtmlText,
    secrets: { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL },
  }),
);

// ── Alarme « pas de lead » (go de Jonas du 5/12) : voir functions/alarmeLeads.js ──
Object.assign(
  exports,
  require("./alarmeLeads")({
    db,
    logger,
    onSchedule: require("firebase-functions/v2/scheduler").onSchedule,
    google,
    buildRawMessage,
    buildBrandedEmailShell,
    escapeHtmlText,
    Timestamp,
    secrets: { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL },
  }),
);

// ── Alerte « une page du CRM est en panne » (demande de Jonas du 29/12) : voir functions/pannes.js ──
Object.assign(
  exports,
  require("./pannes")({
    db, logger, onCall, HttpsError, isCrmMember, google, buildRawMessage,
    FieldValue: require("firebase-admin/firestore").FieldValue,
    secrets: { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL },
  }),
);

// ── « Demander à l'assistant » dans la fiche d'un client (demande de Jonas du 30/12) : voir functions/demandesClaude.js ──
Object.assign(exports, require("./demandesClaude")({ db, logger, onCall, HttpsError, isCrmMember, sendPush: crmPush.sendPush }));

// ── 🤖 Appels robot (demande de Jonas du 8/12) : voir functions/appelsRobot.js ──
Object.assign(exports, require("./automatismes")({ db, onCall, HttpsError, isCrmMember, FieldValue: require("firebase-admin/firestore").FieldValue }));
Object.assign(exports, require("./appelsRobot")({ db, logger, onSchedule: require("firebase-functions/v2/scheduler").onSchedule, google }));

// ── ⭐ Vrais avis Google sur le site (demande de Jonas du 15/12) : voir functions/avisGoogle.js ──
Object.assign(
  exports,
  require("./avisGoogle")({
    db,
    logger,
    onSchedule: require("firebase-functions/v2/scheduler").onSchedule,
    onRequest,
    google,
    secrets: { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN },
  }),
);

// ── Créneau d'appel choisi par le client sur l'écran « Merci » de /pac ──
// Voir functions/creneauAppel.js.
Object.assign(
  exports,
  require("./creneauAppel")({
    db,
    logger,
    FieldValue: require("firebase-admin/firestore").FieldValue,
    onRequest,
    google,
    buildRawMessage,
    secrets: { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL },
    // Mail laissé sur l'écran « Demande envoyée » : mêmes conditions que sendLeadWelcomeEmail.
    bienvenue: async ({ leadId, lead, email, creneau }) => {
      if (!(await require("./automatismes").estActif(db, "sendLeadWelcomeEmail"))) return;
      if (!/pompe|les deux/i.test(String(lead.projectType ?? ""))) return;
      const r = await envoyerBienvenue({ leadId, email, name: lead.name, creneau });
      logger.info("Mail de bienvenue (mail laissé après la demande)", { leadId, resultat: r });
    },
  }),
);

// ── Demande d'avis Google automatique après la pose (activée avec l'accord de Jonas le 28/11/2026) ──
// Voir functions/avisApresPose.js.
Object.assign(
  exports,
  require("./avisApresPose")({
    db,
    logger,
    FieldValue: require("firebase-admin/firestore").FieldValue,
    onSchedule: require("firebase-functions/v2/scheduler").onSchedule,
    google,
    toE164French,
    sendTwilioSms,
    buildRawMessageWithAttachment,
    EMAIL_RE,
    MONDAY_EMAIL_TEMPLATES,
    secrets: { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN },
  }),
);

// ── Parrainage : SMS envoyé par Twilio et crédit restant (23/12) : voir functions/parrainageSms.js ──
Object.assign(
  exports,
  require("./parrainageSms")({
    db,
    logger,
    FieldValue: require("firebase-admin/firestore").FieldValue,
    onCall,
    HttpsError,
    isCrmMember,
    toE164French,
    TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN,
    TWILIO_FROM_NUMBER,
  }),
);

// ── Relance SMS des demandes incomplètes du site (texte validé par Jonas le 28/11/2026) ──
// Voir functions/relanceIncomplets.js.
// ── SMS « choisissez un créneau » après 2 NRP (6/12) : voir functions/smsNrp.js ──
Object.assign(
  exports,
  require("./smsNrp")({
    db,
    logger,
    FieldValue: require("firebase-admin/firestore").FieldValue,
    onSchedule: require("firebase-functions/v2/scheduler").onSchedule,
    toE164French,
    sendTwilioSms,
    TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN,
  }),
);

Object.assign(
  exports,
  require("./relanceIncomplets")({
    db,
    logger,
    FieldValue: require("firebase-admin/firestore").FieldValue,
    onSchedule: require("firebase-functions/v2/scheduler").onSchedule,
    toE164French,
    sendTwilioSms,
    TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN,
  }),
);

// ── API Conversions de Meta : dire à Meta quels leads des pubs avancent et signent ──
// Inactif tant que Jonas n'a pas saisi le jeton (crm_meta_capi_config/reglages). Voir functions/metaCapi.js.
Object.assign(
  exports,
  require("./metaCapi")({
    db,
    logger,
    FieldValue: require("firebase-admin/firestore").FieldValue,
    onDocumentUpdated: require("firebase-functions/v2/firestore").onDocumentUpdated,
    onDocumentCreated,
  }),
);

// ── NRP des nouveaux leads : 2 semaines en haut, puis groupe « NRP » (chaque matin à 8 h 40) : voir functions/nrpDescendre.js ──
Object.assign(exports, require("./nrpDescendre")({ db, logger, FieldValue: require("firebase-admin/firestore").FieldValue, onSchedule: require("firebase-functions/v2/scheduler").onSchedule }));

// ── Nouveau lead que personne n'a pris : 2e notification au bout de 10 minutes : voir functions/relanceLead.js ──
Object.assign(exports, require("./relanceLead")({ db, logger, onSchedule: require("firebase-functions/v2/scheduler").onSchedule, sendPush: crmPush.sendPush, pasPour: require("./crmTeam").PAS_LEADS_FRAIS }));
// ── WhatsApp ouvert depuis le CRM : l'équipe est prévenue : voir functions/whatsappNotif.js ──
Object.assign(exports, require("./whatsappNotif")({ db, logger, onDocumentUpdated: require("firebase-functions/v2/firestore").onDocumentUpdated, sendPush: crmPush.sendPush }));
// ── Étiquette oubliée : commentaire et notification à 18 h 30 pour un client encore en « Nouveau lead » : voir functions/etiquetteOubliee.js ──
Object.assign(exports, require("./etiquetteOubliee")({ db, logger, FieldValue: require("firebase-admin/firestore").FieldValue, onSchedule: require("firebase-functions/v2/scheduler").onSchedule, sendPush: crmPush.sendPush }));

// ── NRP remis à rappeler pour Mebarek (chaque matin à 9 h) : voir functions/recyclerNrp.js ──
Object.assign(exports, require("./recyclerNrp")({ db, logger, FieldValue: require("firebase-admin/firestore").FieldValue, onSchedule: require("firebase-functions/v2/scheduler").onSchedule }));

// ── Application du poseur (ip5energie.fr/poseur#<jeton>) : voir functions/poseurApp.js ──
Object.assign(
  exports,
  require("./poseurApp")({ db, logger, FieldValue: require("firebase-admin/firestore").FieldValue, onCall, onRequest, HttpsError, isCrmMember }),
);

// ── Lien de suivi du client (ip5energie.fr/suivi/<jeton>) : voir functions/suiviClient.js ──
Object.assign(
  exports,
  require("./suiviClient")({ db, logger, FieldValue: require("firebase-admin/firestore").FieldValue, onCall, onRequest, HttpsError, isCrmMember }),
);

// ── Boîte mail contact@ ↔ CRM ────────────────────────────────────────────
// Range les mails reçus/envoyés (et leurs pièces jointes) dans la fiche du
// lead ou de l'artisan correspondant. Voir functions/crmMail.js.
Object.assign(
  exports,
  require("./crmMail")({
    sendPush: crmPush.sendPush,
    db,
    logger,
    google,
    FieldValue: require("firebase-admin/firestore").FieldValue,
    getStorage: require("firebase-admin/storage").getStorage,
    onDocumentCreated,
    GMAIL_CLIENT_ID,
    GMAIL_CLIENT_SECRET,
    GMAIL_REFRESH_TOKEN,
    GMAIL_SENDER_EMAIL,
  }),
);

// ── Équipe du CRM et mises à jour des fiches (functions/crmTeam.js) ──────
Object.assign(
  exports,
  require("./crmTeam")({
    sendPush: crmPush.sendPush,
    db,
    logger,
    google,
    FieldValue: require("firebase-admin/firestore").FieldValue,
    getAuth: require("firebase-admin/auth").getAuth,
    onCall,
    onSchedule: require("firebase-functions/v2/scheduler").onSchedule,
    HttpsError,
    CRM_ALLOWED_EMAILS,
    isCrmMember,
    SITE_URL,
    GMAIL_CLIENT_ID,
    GMAIL_CLIENT_SECRET,
    GMAIL_REFRESH_TOKEN,
    GMAIL_SENDER_EMAIL,
  }),
);

// ── Automatisations du CRM (functions/crmAutomations.js) ─────────────────
Object.assign(
  exports,
  require("./crmAutomations")({
    computeResteACharge,
    db,
    logger,
    google,
    FieldValue: require("firebase-admin/firestore").FieldValue,
    GMAIL_CLIENT_ID,
    GMAIL_CLIENT_SECRET,
    GMAIL_REFRESH_TOKEN,
    GMAIL_SENDER_EMAIL,
    TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN,
    CRM_ALLOWED_EMAILS,
    EMAIL_RE,
    SITE_URL,
    MONDAY_EMAIL_TEMPLATES,
    buildRawMessage,
    buildRawMessageWithAttachment,
    buildBrandedEmailShell,
    escapeHtmlText,
    sendTwilioSms,
    toE164French,
    normalizeLabel,
  }),
);

// ── Intégration Praimy (Dossiers PAC Gary) ────────────────────────────────
exports.listPraimyDossiers = onCall(
  {
    secrets: [PRAIMY_API_KEY],
    region: "europe-west9",
  },
  async (request) => {
    if (!isCrmMember(request)) {
      throw new HttpsError("permission-denied", "Accès refusé.");
    }
    const key = String(PRAIMY_API_KEY.value()).trim();
    try {
      return { items: await fetchAllPraimyDossiers(key) };
    } catch (e) {
      logger.error("Erreur API Praimy listPraimyDossiers", { err: String(e?.message || e) });
      throw e instanceof HttpsError ? e : new HttpsError("internal", "Erreur Praimy");
    }
  }
);

exports.exportLeadToPraimy = onCall(
  {
    secrets: [PRAIMY_API_KEY],
    region: "europe-west9",
  },
  async (request) => {
    if (!isCrmMember(request)) {
      throw new HttpsError("permission-denied", "Accès refusé.");
    }
    const { leadId } = request.data ?? {};
    if (typeof leadId !== "string" || !leadId) {
      throw new HttpsError("invalid-argument", "ID lead manquant.");
    }
    const snap = await db.doc(`crm_leads/${leadId}`).get();
    if (!snap.exists) throw new HttpsError("not-found", "Lead introuvable.");
    const lead = snap.data();

    // Découpage Prénom / Nom
    const fullName = String(lead.name ?? "").trim();
    const parts = fullName.split(/\s+/);
    const firstName = parts.length > 1 ? parts[0] : "";
    const lastName = parts.length > 1 ? parts.slice(1).join(" ") : fullName || "Client";

    // Réponses de qualification (simulateur / appel) → champs du prospect Praimy.
    const d = lead.details ?? {};
    const fl = lead.fields ?? {};
    const pick = (...keys) => {
      for (const k of keys) {
        const v = String(d[k] ?? fl[k] ?? "").trim();
        if (v) return v;
      }
      return "";
    };
    const norm = (v) => v.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const num = (v) => {
      const m = String(v).replace(",", ".").match(/\d+(\.\d+)?/);
      return m ? Math.round(Number(m[0])) : null;
    };
    const owner = norm(pick("Propriétaire"));
    const statutOccupation = owner.includes("bailleur")
      ? "bailleur"
      : owner.includes("locataire")
        ? "loc"
        : owner.includes("propri")
          ? "prop"
          : null;
    const heat = norm(pick("Chauffage", "chauffage"));
    const chauffage = !heat
      ? null
      : heat.includes("gaz")
        ? "gaz"
        : heat.includes("fioul") || heat.includes("mazout")
          ? "fioul"
          : heat.includes("charbon")
            ? "charbon"
            : "autre";
    const logement = norm(pick("Logement"));
    const typologie = logement.includes("maison") ? "Maison individuelle" : null;
    const surface = num(pick("Surface", "surface"));
    const foyer = num(pick("Foyer", "foyer"));

    // Résumé de tout ce qui n'a pas de case dédiée chez Praimy.
    const resume = [];
    for (const [k, v] of Object.entries(d)) {
      if (v && k !== "Progression") resume.push(`${k} : ${v}`);
    }
    if (lead.projet) resume.push(`Projet : ${lead.projet}`);
    const lastNotes = (Array.isArray(lead.notes) ? lead.notes : [])
      .filter((n) => !n.kind || n.kind === "note")
      .slice(-5)
      .map((n) => `• ${n.text}`);
    const notes = [
      "Envoyé depuis le CRM IP5 Énergie.",
      ...resume,
      ...(lastNotes.length ? ["Notes :", ...lastNotes] : []),
    ].join("\n").slice(0, 3000);

    const payload = {
      civility: null,
      first_name: firstName || null,
      last_name: lastName || null,
      phone: lead.phone || "",
      email: lead.email || null,
      code_postal: lead.postalCode || null,
      ville: lead.city || null,
      source: "IP5 Énergie – CRM",
      notes,
      statut_occupation: statutOccupation,
      typologie,
      surface_m2: surface && surface < 5000 ? surface : null,
      chauffage_actuel: chauffage,
      foyer_size: foyer && foyer < 20 ? foyer : null,
      force: request.data?.force === true,
    };
    if (!payload.phone) {
      throw new HttpsError("failed-precondition", "Praimy exige un numéro de téléphone : ajoutez-le sur la fiche.");
    }

    const key = String(PRAIMY_API_KEY.value()).trim();
    const post = (body) =>
      fetch("https://portail.praimy.fr/api/v1/leads/", {
        method: "POST",
        headers: { "X-API-Key": key, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
      });
    let res = await post(payload);
    let data = await res.json().catch(() => ({}));
    // Valeur refusée par le formulaire de qualification : on renvoie sans la typologie (le reste passe).
    if (res.status === 422 && payload.typologie) {
      res = await post({ ...payload, typologie: null });
      data = await res.json().catch(() => ({}));
    }
    if (res.status === 409) {
      logger.warn("Prospect Praimy déjà existant", { leadId, data });
      throw new HttpsError(
        "already-exists",
        "Ce contact existe déjà chez Praimy (même téléphone ou e-mail). Rien n'a été créé.",
      );
    }
    if (!res.ok) {
      logger.error("Erreur création prospect Praimy", { status: res.status, data });
      const detail = typeof data.detail === "string" ? data.detail : `code ${res.status}`;
      throw new HttpsError("internal", `Praimy a refusé l'envoi : ${detail}`);
    }

    // Trace dans la fiche du lead + mise à jour de la colonne Pipeline et Poseur
    const caller = String(request.auth?.token?.email ?? "").toLowerCase();
    const praimyId = String(data.id ?? data.lead?.id ?? "");
    await db.doc(`crm_leads/${leadId}`).update({
      praimyClientId: praimyId || "envoye",
      praimyExportedAt: new Date().toISOString(),
      "fields.pipeline": "PRAIMY",
      "fields.poseur": "PRAIMY",
      notes: require("firebase-admin/firestore").FieldValue.arrayUnion({
        id: Math.random().toString(36).slice(2, 9),
        text: `Envoyé à PRAIMY comme prospect${praimyId ? ` (Réf : ${praimyId})` : ""}`,
        by: caller,
        at: new Date().toISOString(),
        kind: "statut",
      }),
    });

    return { success: true, clientId: praimyId };
  }
);

// Tous les dossiers Praimy (l'API renvoie 50 dossiers par page).
async function fetchAllPraimyDossiers(key) {
  const base = "https://portail.praimy.fr/api/v1/dossiers/";
  const all = new Map();
  let total = Infinity;
  for (let page = 1; page <= 20 && all.size < total; page++) {
    const res = await fetch(page === 1 ? base : `${base}?page=${page}`, {
      headers: { "X-API-Key": key, "Accept": "application/json" },
    });
    if (!res.ok) {
      if (page === 1) throw new HttpsError("internal", `Erreur API Praimy: ${res.status}`);
      break;
    }
    const data = await res.json();
    const items = Array.isArray(data) ? data : data.items || [];
    total = Number(data.total ?? data.count ?? items.length) || items.length;
    const before = all.size;
    for (const d of items) all.set(d.id, d);
    if (all.size === before) break;
  }
  return Array.from(all.values());
}

// Zone climatique + profil (colonne « 🧮 Zone + Profil » du CRM) à partir d'un dossier Praimy :
// zone par le département de la ville du client, profil d'après le montant MaPrimeRénov'.
const PRAIMY_H3 = ["06", "11", "13", "20", "30", "34", "66", "83"];
const PRAIMY_H2 = [
  "04", "07", "09", "12", "16", "17", "18", "22", "24", "26", "28", "29", "31", "32", "33", "35", "36", "37",
  "40", "41", "44", "46", "47", "48", "49", "50", "53", "56", "61", "64", "65", "72", "79", "81", "82", "84", "85", "86",
];
// Département d'une commune (Praimy ne donne que le nom de la ville) : liste des communes embarquée
// (functions/communes-departements.json, tirée de geo.api.gouv.fr). Nom porté par plusieurs communes
// de zones différentes → zone inconnue (on ne devine pas).
let praimyCommunes = null;
const normCommune = (v) =>
  String(v || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/\bsaint\b/g, "st").replace(/\bsainte\b/g, "ste")
    .replace(/[^a-z0-9]/g, "");
const zoneDuDep = (dep) => (!dep ? "" : PRAIMY_H3.includes(dep) ? "H3" : PRAIMY_H2.includes(dep) ? "H2" : "H1");
function praimyZone(d) {
  const cp = (JSON.stringify([d.adresse_localisee, d.ville, d.client_ville]).match(/\b\d{5}\b/) || [])[0];
  if (cp) return zoneDuDep(cp.slice(0, 2));
  if (!praimyCommunes) praimyCommunes = require("./communes-departements.json");
  for (const v of [d.client_ville, d.ville]) {
    const deps = String(praimyCommunes[normCommune(v)] || "").split(",").filter(Boolean);
    const zones = new Set(deps.map(zoneDuDep));
    if (zones.size === 1) return [...zones][0];
  }
  return "";
}

async function praimyZoneProfil(d) {
  const zone = praimyZone(d);
  const mprRaw = d.mpr_octroi_eur ?? d.mpr_amount_eur;
  const mpr = Math.round(Number(mprRaw) || 0);
  let profil = "";
  if (mpr === PREMI_MPR_BRUT.Bleu) profil = "bleu";
  else if (mpr === PREMI_MPR_BRUT.Jaune) profil = "jaune";
  else if (mpr === PREMI_MPR_BRUT.Violet) profil = "classique";
  // Pas de MaPrimeRénov' mais une prime CEE : ménage aux revenus supérieurs (rose) = classique.
  else if (mprRaw !== null && mprRaw !== undefined && mprRaw !== "" && mpr === 0 && Number(d.prime_cee) > 0) profil = "classique";
  return zone && profil ? `${zone} ${profil}` : "";
}

// Fiche du CRM correspondant à un dossier Praimy (nom, référence ou identifiant client).
// Mots d'un nom, sans accents ni civilité (« Mme Béatrice GURY » → beatrice, gury).
const CIVILITES = new Set(["m", "mr", "mme", "mlle", "madame", "monsieur", "et", "de", "du", "la", "le"]);
const motsDuNom = (v) =>
  String(v || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 1 && !CIVILITES.has(w));

// Fiche du CRM correspondant à un dossier Praimy : identifiant ou référence, sinon nom
// (même texte, ou au moins 2 mots en commun quel que soit l'ordre, les accents et les majuscules).
function findLeadForPraimy(leads, d) {
  // Référence tapée à la main dans « 🔗 Réf Praimy » (ex. « #IC-2026-10-0039 ») : prioritaire.
  const ref = (v) => String(v || "").replace(/[#\s]/g, "").toUpperCase();
  const byId = leads.find(
    (l) => (d.client_id && l.praimyClientId === d.client_id) || (d.reference && ref(l.fields?.refPraimy) === ref(d.reference)),
  );
  if (byId) return byId;
  const clientNom = (d.client_nom || "").toLowerCase().trim();
  const exact = leads.find((l) => {
    const lName = String(l.name || "").toLowerCase().trim();
    return (clientNom && lName.includes(clientNom)) || (clientNom && clientNom.includes(lName) && lName.length > 3);
  });
  if (exact) return exact;
  const mots = new Set(motsDuNom(d.client_nom));
  if (!mots.size) return undefined;
  // Plusieurs fiches possibles : on préfère une fiche signée, sinon on ne devine pas.
  const unique = (list) => {
    if (list.length === 1) return list[0];
    const signes = list.filter((l) => /^o_yt99h$|sign/i.test(String(l.status || "")));
    return signes.length === 1 ? signes[0] : undefined;
  };
  const deuxMots = leads.filter((l) => motsDuNom(l.name).filter((w) => mots.has(w)).length >= 2);
  if (deuxMots.length) return unique(deuxMots);
  // Sinon le nom de famille seul (mot d'au moins 4 lettres), s'il ne désigne qu'une fiche.
  const longs = new Set([...mots].filter((w) => w.length >= 4));
  return unique(leads.filter((l) => motsDuNom(l.name).some((w) => longs.has(w))));
}

// Champs repris de Praimy pour les calculs CEE / MaPrimeRénov' (zone + profil, montants).
async function praimyMoneyUpdates(d) {
  const u = {};
  const zp = await praimyZoneProfil(d);
  if (zp) u["fields.zoneProfil"] = zp;
  // Praimy envoie les montants en nombre ou en texte (« 5800.00 »).
  const montant = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Math.round(Number(v)));
  const cee = montant(d.prime_cee);
  if (cee !== null) u["fields.primeCee"] = String(cee);
  const mpr = montant(d.mpr_octroi_eur ?? d.mpr_amount_eur);
  if (mpr !== null) u["fields.mprPraimy"] = String(mpr);
  // Référence affichée dans « 🔗 Réf Praimy » : on voit à quel dossier la fiche est reliée.
  if (d.reference) u["fields.refPraimy"] = String(d.reference);
  // Lien de suivi du client chez Praimy, s'il est donné par l'API : repris tout seul dans l'espace client.
  const lien = praimyLienSuivi(d);
  if (lien) u["fields.lienSuiviPraimy"] = lien;
  return u;
}

// Cherche dans le dossier Praimy une adresse https de suivi pour le client (nom du champ inconnu :
// on prend une clé qui parle de suivi / lien / url, sur un domaine Praimy, hors API).
function praimyLienSuivi(d) {
  const vus = [];
  const parcourir = (o, chemin, prof) => {
    if (!o || typeof o !== "object" || prof > 2) return;
    for (const [k, v] of Object.entries(o)) {
      const c = `${chemin}${k}`.toLowerCase();
      if (typeof v === "string" && /^https:\/\/[^\s]*praimy[^\s]*$/i.test(v) && !/\/api\//i.test(v) && /suivi|lien|link|url|track|client|espace|portail/.test(c)) vus.push({ c, v });
      else if (v && typeof v === "object") parcourir(v, `${c}.`, prof + 1);
    }
  };
  parcourir(d, "", 0);
  vus.sort((a, b) => (/suivi|track/.test(b.c) ? 1 : 0) - (/suivi|track/.test(a.c) ? 1 : 0));
  return vus[0]?.v || "";
}
exports.__praimyLienSuivi = praimyLienSuivi;

// full = bouton « Synchroniser » (pipeline, poseur, référence, montant…) ; sinon seulement zone/profil et montants.
async function runPraimySync(key, full) {
  const dossiers = await fetchAllPraimyDossiers(key);
  const leadsSnap = await db.collection("crm_leads").get();
  const leads = [];
  leadsSnap.forEach((doc) => !doc.data().deletedAt && leads.push({ id: doc.id, ...doc.data() }));

  // Mapping du statut global Praimy vers l'étiquette Pipeline de Pac Pac
  const mapToPipeline = (d) => {
    const g = (d.global_status || "").toLowerCase();
    const s = (d.statut || "").toLowerCase();
    if (s === "abandonne" || g === "abandonne") return "Pas bon";
    // Praimy écrit « installe » / « pose_realisee » une fois la pompe à chaleur posée (vu le 29/12/2026).
    if (s === "installe" || g === "pose_realisee" || s === "pose" || s === "termine") return "Installé";
    if (g === "mandat_mpr_a_signer") return "Mandat MPR à signer";
    if (g === "en_signature_commerciale" || s === "signature") return "Devis en signature";
    if (g === "en_audit_pre_installation" || s === "signe") return "Audit / Validé";
    if (s === "visite") return "VT programmée";
    return "PRAIMY";
  };

  let updatedCount = 0;
  let zoneProfilCount = 0;
  const batch = db.batch();
  const done = new Set();
  for (const d of dossiers) {
    const match = findLeadForPraimy(leads, d);
    if (!match || done.has(match.id)) continue;
    done.add(match.id);
    let updates = await praimyMoneyUpdates(d);
    if (updates["fields.zoneProfil"]) zoneProfilCount++;
    if (full) {
      updates = {
        ...updates,
        "fields.pipeline": mapToPipeline(d),
        "fields.poseur": "PRAIMY",
        "fields.refPraimy": d.reference || "",
        praimyStatut: d.statut || "",
        praimyGlobalStatus: d.global_status || "",
        praimyDossierId: d.id,
      };
      if (typeof d.reste_a_charge_ttc === "number") updates["fields.montant"] = d.reste_a_charge_ttc;
    }
    if (!Object.keys(updates).length) continue;
    batch.update(db.doc(`crm_leads/${match.id}`), updates);
    updatedCount++;
  }
  if (updatedCount > 0) await batch.commit();
  return { success: true, updatedCount, zoneProfilCount, totalPraimy: dossiers.length };
}

exports.syncPraimyToPacPac = onCall(
  {
    secrets: [PRAIMY_API_KEY],
    region: "europe-west9",
  },
  async (request) => {
    if (!isCrmMember(request)) {
      throw new HttpsError("permission-denied", "Accès refusé.");
    }
    return runPraimySync(String(PRAIMY_API_KEY.value()).trim(), true);
  }
);

// Chaque matin : zone + profil et montants CEE / MaPrimeRénov' repris de Praimy dans le CRM (sans toucher au reste).
exports.praimyZoneProfilQuotidien = require("firebase-functions/v2/scheduler").onSchedule(
  { schedule: "every day 06:30", timeZone: "Europe/Paris", region: "europe-west9", secrets: [PRAIMY_API_KEY], timeoutSeconds: 300 },
  async () => {
    if (!(await require("./automatismes").estActif(db, "praimyZoneProfilQuotidien"))) return;
    const r = await runPraimySync(String(PRAIMY_API_KEY.value()).trim(), false);
    logger.info("Praimy → CRM (zone + profil)", r);
  }
);

// ── Export et archivage direct vers Google Drive (Sauvegardes CRM IP5) ────────
const DRIVE_ROOT_ID = "0AAbbtoyad7dUUk9PVA";

const DRIVE_STATUS_LABELS = {
  a_appeler: "À appeler",
  rappel_demande: "Rappel demandé",
  interesse: "Intéressé",
  rdv_pris: "RDV pris",
  vt_faite_bets: "VT faite par bets",
  en_cours_bets: "En cours chez BETS",
  en_cours: "En cours",
  attente_docs: "Attente docs",
  docs_recu: "Docs reçus",
  a_relancer: "À relancer",
  manque_revenu: "Manque les revenus",
  manque_info: "Manque les info",
  nrp: "NRP",
  nrp2: "NRP 2",
  mauvais_numero: "Mauvais numéro",
  pas_interesse: "Pas intéressé",
  pas_eligible_revenu: "Pas éligible revenu",
  pas_eligible_pac: "Pas éligible PAC",
  panneau_solaire: "Panneau solaire",
  proposition_envoyee: "Proposition envoyée",
  me_rappelle: "Me rappelle",
  instal_prevu: "Instal prévue",
  propal_praimy: "Propal Praimy à faire",
  nouveau_lead: "Nouveau lead",
  complique: "Compliqué",
  pas_adapte: "Pas adapté",
  propal_recu: "Propal reçue",
  installer_bets: "Installer BETS",
  pas_bon: "Pas bon",
  whatsapp_envoye: "WhatsApp envoyé",
};

function formatFrenchPhone(raw) {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith("33") && d.length === 11) d = "0" + d.slice(2);
  if (d.length === 9 && !d.startsWith("0")) d = "0" + d;
  if (d.length === 10) {
    return `${d.slice(0, 2)} ${d.slice(2, 4)} ${d.slice(4, 6)} ${d.slice(6, 8)} ${d.slice(8, 10)}`;
  }
  return raw || "";
}

exports.exportLeadsToGoogleDrive = onCall(
  {
    secrets: [DRIVE_SA_KEY],
    region: "europe-west9",
    timeoutSeconds: 300,
  },
  async (request) => {
    if (!isCrmMember(request)) {
      throw new HttpsError("permission-denied", "Accès refusé.");
    }
    const caller = String(request.auth?.token?.email ?? "").toLowerCase();
    const { folderName, leadIds, archiveAfter } = request.data ?? {};
    if (!Array.isArray(leadIds) || !leadIds.length) {
      throw new HttpsError("invalid-argument", "Aucun lead sélectionné.");
    }
    const targetFolder = String(folderName || "Fichiers clients").trim();

    logger.info("Début exportLeadsToGoogleDrive", { caller, targetFolder, count: leadIds.length });

    // Authentification Google Drive & Sheets via DRIVE_SA_KEY
    const saKey = JSON.parse(DRIVE_SA_KEY.value());
    const auth = new google.auth.GoogleAuth({
      credentials: saKey,
      scopes: [
        "https://www.googleapis.com/auth/drive",
        "https://www.googleapis.com/auth/spreadsheets",
      ],
    });
    const drive = google.drive({ version: "v3", auth });
    const sheets = google.sheets({ version: "v4", auth });
    const opt = { supportsAllDrives: true, includeItemsFromAllDrives: true };

    // 1. Trouver ou créer le sous-dossier dans Sauvegardes CRM IP5
    const folderQuery = `'${DRIVE_ROOT_ID}' in parents and name='${targetFolder.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const folderList = await drive.files.list({ q: folderQuery, fields: "files(id, name)", ...opt });
    let folderId = folderList.data.files?.[0]?.id;
    if (!folderId) {
      const createdFolder = await drive.files.create({
        requestBody: {
          name: targetFolder,
          mimeType: "application/vnd.google-apps.folder",
          parents: [DRIVE_ROOT_ID],
        },
        fields: "id",
        ...opt,
      });
      folderId = createdFolder.data.id;
      logger.info("Dossier créé dans Drive", { targetFolder, folderId });
    }

    // 2. Trouver ou créer le Google Sheet dans ce sous-dossier
    const sheetQuery = `'${folderId}' in parents and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`;
    const sheetList = await drive.files.list({ q: sheetQuery, fields: "files(id, name, webViewLink)", ...opt });
    let sheetId = sheetList.data.files?.[0]?.id;
    let webViewLink = sheetList.data.files?.[0]?.webViewLink;

    // Onglet « 📋 Lisible » : colonnes claires, historique complet (une ligne par événement, du plus récent
    // au plus ancien, sans traces techniques). Les anciens onglets d'un Sheet existant ne sont jamais modifiés.
    const TAB = "📋 Lisible";
    const headers = ["Nom", "Téléphone", "Statut", "Département / ville", "Email", "Source", "Reçu le", "Commercial", "Dernier commentaire", "Historique (plus récent en haut)", "Exporté le"];

    if (!sheetId) {
      const today = new Date().toISOString().slice(0, 10);
      const sheetName = `Tableau_${targetFolder.replace(/[\\/:*?"<>|\s]+/g, "_")}_${today}`;
      const newSheet = await drive.files.create({
        requestBody: { name: sheetName, parents: [folderId], mimeType: "application/vnd.google-apps.spreadsheet" },
        fields: "id, name, webViewLink",
        ...opt,
      });
      sheetId = newSheet.data.id;
      webViewLink = newSheet.data.webViewLink;
      logger.info("Nouveau Google Sheet créé dans Drive", { sheetName, sheetId });
    }

    const meta = await sheets.spreadsheets.get({ spreadsheetId: sheetId, fields: "sheets(properties(sheetId,title,index))" });
    let tabId = meta.data.sheets.find((x) => x.properties.title === TAB)?.properties.sheetId;
    if (tabId === undefined) {
      const only = meta.data.sheets.length === 1 ? meta.data.sheets[0].properties : null;
      const firstEmpty = only
        ? !((await sheets.spreadsheets.values.get({ spreadsheetId: sheetId, range: `'${only.title}'!A1:A2` })).data.values ?? []).length
        : false;
      if (firstEmpty) {
        tabId = only.sheetId;
        await sheets.spreadsheets.batchUpdate({ spreadsheetId: sheetId, requestBody: { requests: [{ updateSheetProperties: { properties: { sheetId: tabId, title: TAB }, fields: "title" } }] } });
      } else {
        const res = await sheets.spreadsheets.batchUpdate({ spreadsheetId: sheetId, requestBody: { requests: [{ addSheet: { properties: { title: TAB, index: 0 } } }] } });
        tabId = res.data.replies[0].addSheet.properties.sheetId;
      }
      await sheets.spreadsheets.values.update({ spreadsheetId: sheetId, range: `'${TAB}'!A1`, valueInputOption: "RAW", requestBody: { values: [headers] } });
      const widths = [190, 120, 150, 170, 220, 140, 95, 110, 300, 520, 105];
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId: sheetId,
        requestBody: {
          requests: [
            ...widths.map((w, i) => ({ updateDimensionProperties: { range: { sheetId: tabId, dimension: "COLUMNS", startIndex: i, endIndex: i + 1 }, properties: { pixelSize: w }, fields: "pixelSize" } })),
            { repeatCell: { range: { sheetId: tabId, startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { backgroundColor: { red: 1, green: 0.42, blue: 0.1 }, textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } } } }, fields: "userEnteredFormat(backgroundColor,textFormat)" } },
            { repeatCell: { range: { sheetId: tabId, startRowIndex: 1 }, cell: { userEnteredFormat: { verticalAlignment: "TOP", wrapStrategy: "CLIP" } }, fields: "userEnteredFormat(verticalAlignment,wrapStrategy)" } },
            { repeatCell: { range: { sheetId: tabId, startRowIndex: 1, startColumnIndex: 8, endColumnIndex: 10 }, cell: { userEnteredFormat: { wrapStrategy: "WRAP", textFormat: { fontSize: 9 } } }, fields: "userEnteredFormat(wrapStrategy,textFormat)" } },
            { repeatCell: { range: { sheetId: tabId, startRowIndex: 1, startColumnIndex: 0, endColumnIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true } } }, fields: "userEnteredFormat.textFormat.bold" } },
            { updateSheetProperties: { properties: { sheetId: tabId, gridProperties: { frozenRowCount: 1, frozenColumnCount: 1 } }, fields: "gridProperties(frozenRowCount,frozenColumnCount)" } },
          ],
        },
      });
    }

    // 3. Charger les fiches depuis Firestore
    const colsCfg = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
    const statusLabels = { ...DRIVE_STATUS_LABELS, ...Object.fromEntries((colsCfg.options?.status ?? []).map((o) => [o.key, o.label])) };
    const WHO = { "mebarouk2012@gmail.com": "Mebarek", "alexis.sitbon@gmail.com": "Alexis", "carol.sitbon05@gmail.com": "Carole", "jonassitbon8@gmail.com": "Jonas", "contact@ip5energie.com": "IP5" };
    const who = (by) => WHO[String(by ?? "").toLowerCase()] ?? String(by ?? "").split("@")[0];
    const TECH = /^(Groupe\b|Fiche archivée|Rangement|Restauration|🔔 Rappel supprimé|Attribué à|Importé depuis Monday|Fiche ressortie)/i;
    const cleanTxt = (t) => String(t ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
    const isMail = (t) => /^(📤|📥)/.test(cleanTxt(t));
    const ddmm = (iso) => {
      const [y, m, d] = String(iso ?? "").slice(0, 10).split("-");
      return d ? `${d}/${m}/${y}` : "";
    };
    const toIso = (v) => (v?.toDate ? v.toDate().toISOString() : typeof v === "string" ? v : "");

    const exportDay = ddmm(new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date()));
    const leadsToAdd = [];
    const leadsDocs = [];
    for (const id of leadIds) {
      const snap = await db.doc(`crm_leads/${id}`).get();
      if (!snap.exists) continue;
      leadsDocs.push(snap);
      const l = snap.data();
      const f = l.fields || {};
      const notes = (Array.isArray(l.notes) ? l.notes : []).filter((n) => n?.text && !TECH.test(cleanTxt(n.text)));
      notes.sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
      const hist = notes.map((n) => {
        let t = cleanTxt(n.text);
        if (n.kind === "statut") t = t.replace(/\b([a-z0-9_]+)\b/g, (m) => statusLabels[m] ?? m);
        if (isMail(t)) t = t.slice(0, 90) + (t.length > 90 ? "…" : "");
        return `${ddmm(n.at)} · ${who(n.by)} · ${t}`;
      });
      leadsToAdd.push([
        l.name || "Sans nom",
        formatFrenchPhone(l.phone) || "",
        statusLabels[l.status] || l.status || "Non renseigné",
        [l.postalCode || f.postalCode || f.cp || "", l.city || f.city || ""].filter(Boolean).join(" · "),
        l.email || "",
        l.source || f.source || "",
        ddmm(toIso(l.createdAt)),
        f.attribue || "",
        cleanTxt(notes.find((n) => n.kind !== "statut" && !isMail(n.text))?.text ?? "").slice(0, 300),
        hist.join("\n").slice(0, 45000),
        exportDay,
      ]);
    }

    // 4. Insérer les lignes dans l'onglet « 📋 Lisible »
    if (leadsToAdd.length > 0) {
      await sheets.spreadsheets.values.append({
        spreadsheetId: sheetId,
        range: `'${TAB}'!A1`,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: leadsToAdd },
      });
      logger.info("Lignes ajoutées dans le Google Sheet", { sheetId, count: leadsToAdd.length });
    }

    // 5. Archiver du CRM actif si demandé
    if (archiveAfter !== false) {
      const batchSize = 400;
      for (let i = 0; i < leadsDocs.length; i += batchSize) {
        const batch = db.batch();
        for (const doc of leadsDocs.slice(i, i + batchSize)) {
          batch.update(doc.ref, {
            deletedAt: Timestamp.now(),
            deletedBy: `Archive Drive - ${targetFolder}`,
            archivedToDrive: true,
            updatedAt: Timestamp.now(),
            updatedBy: caller,
          });
        }
        await batch.commit();
      }
      logger.info("Fiches archivées du CRM actif", { count: leadsDocs.length });
    }

    return {
      success: true,
      count: leadsToAdd.length,
      folderName: targetFolder,
      spreadsheetId: sheetId,
      spreadsheetUrl: webViewLink || `https://docs.google.com/spreadsheets/d/${sheetId}/edit`,
    };
  }
);
