// « 📰 Le Journal des aides » : dès que la veille du soir est publiée dans crm_news/{AAAA-MM-JJ}
// (page « Actualités aides » du CRM), un mail récapitulatif part sur contact@ (demandé par Jonas le 15/11/2026).
// Un seul mail par jour (trace rappel_mails/journal_<date>) : un complément publié le même jour ne renvoie rien.
const { onDocumentWritten } = require("firebase-functions/v2/firestore");

module.exports = function buildJournalAidesMail({ db, logger, google, buildRawMessage, GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL }) {
  const journalAidesMail = onDocumentWritten(
    {
      document: "crm_news/{day}",
      region: "europe-west9",
      secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL],
      timeoutSeconds: 60,
    },
    async (event) => {
      const n = event.data?.after?.exists ? event.data.after.data() : null;
      if (!n) return;
      if (!(await require("./automatismes").estActif(db, "journalAidesMail"))) return;
      const day = event.params.day;
      try {
        await db.doc(`rappel_mails/journal_${day}`).create({ at: new Date().toISOString() });
      } catch {
        return; // déjà envoyé pour ce jour
      }
      const dateFr = new Date(`${day}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
      const items = Array.isArray(n.items) ? n.items : [];
      const imp = items.filter((x) => x.importance === "haute").length;
      const html = require("./mailEquipe").htmlJournal(n, dateFr);
      const subject = `📰 Le Journal des aides du ${new Date(`${day}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "Europe/Paris" })}${imp ? " · ⚠️ à lire" : ""} : ${n.nothingNew || !items.length ? "rien de nouveau" : String(n.title || "").slice(0, 90)}`;
      try {
        const oauth2Client = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
        oauth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
        const gmail = google.gmail({ version: "v1", auth: oauth2Client });
        const from = GMAIL_SENDER_EMAIL.value();
        await gmail.users.messages.send({ userId: "me", requestBody: { raw: buildRawMessage({ to: from, from, subject, html }) } });
        logger.info("Journal des aides envoyé", { day, items: items.length });
      } catch (err) {
        logger.error("Journal des aides : envoi échoué", { day, error: err.message });
      }
    },
  );
  return { journalAidesMail };
};
