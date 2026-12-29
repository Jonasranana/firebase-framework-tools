const { createHash } = require("node:crypto");
const { estActif } = require("./automatismes");
// ── Alerte « une page du CRM est en panne » (demande de Jonas du 29/12) ──
// Quand une page plante chez quelqu'un de l'équipe, le CRM le signale ici tout seul (client/src/lib/pannes.ts).
// Même panne = un seul document, crm_pannes/<clé> (serveur seulement) : combien de fois, quand, qui, quelle page, le
// message technique. Mail à Jonas à la première fois, puis au plus un par jour pour la même panne et 5 par jour en tout.
// Ni nom de client, ni numéro, ni adresse mail dans ce qui est gardé (nettoyer).
const ACTIF = true;
const DESTINATAIRE = "jonassitbon8@gmail.com";
const JOUR = 86400000;
const MAX_MAILS = 5;

const nettoyer = (s, n) =>
  String(s ?? "")
    .replace(/[^\s@"'<>]+@[^\s@"'<>]+/g, "<mail>")
    .replace(/(?:\+33|0)[\s.]?[1-9](?:[\s.-]?\d{2}){4}/g, "<numéro>")
    .replace(/[?#][^\s:)]*/g, "")
    .slice(0, n);

/** La même panne après une nouvelle mise en ligne (noms de fichiers et lignes changés) garde la même clé. */
const cleDe = ({ page, message }) => createHash("sha256").update(`${page}|${String(message).replace(/\d+/g, "#")}`).digest("hex").slice(0, 20);

/** Faut-il un mail ? `avant` : la panne déjà connue ; `jour` : les mails du jour. */
const mailDu = (avant, jour, now) => (jour?.n ?? 0) < MAX_MAILS && now - (avant?.mailLe ?? 0) > JOUR;

const APPAREILS = { iphone: "l'appli iPhone", telephone: "un téléphone", ordinateur: "un ordinateur" };

module.exports = ({ db, logger, FieldValue, onCall, HttpsError, isCrmMember, google, buildRawMessage, secrets, maintenant = () => Date.now() }) => {
  const { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL } = secrets;

  const signalerPanne = onCall(
    { region: "europe-west9", timeoutSeconds: 60, maxInstances: 3, secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL] },
    async (request) => {
      if (!isCrmMember(request)) throw new HttpsError("permission-denied", "Accès refusé.");
      const d = request.data ?? {};
      const message = nettoyer(d.message, 300).trim();
      if (!message) throw new HttpsError("invalid-argument", "Message manquant.");
      const p = { message, page: nettoyer(d.page, 60) || "Autre", pile: nettoyer(d.pile, 1500), appareil: APPAREILS[d.appareil] ? d.appareil : "ordinateur", navigateur: nettoyer(d.navigateur, 200) };
      const qui = String(request.auth.token.email).toLowerCase();
      const now = maintenant();
      const ref = db.doc(`crm_pannes/${cleDe(p)}`);
      const jourRef = db.doc(`crm_pannes/_mails_${new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(now)}`);
      const alerte = await estActif(db, "alertePannes", ACTIF);
      const r = await db.runTransaction(async (tx) => {
        const [s, j] = [await tx.get(ref), await tx.get(jourRef)];
        const avant = s.exists ? s.data() : null;
        const mail = alerte && mailDu(avant, j.exists ? j.data() : null, now);
        tx.set(ref, { ...p, n: (avant?.n ?? 0) + 1, premiere: avant?.premiere ?? now, derniere: now, qui: FieldValue.arrayUnion(qui), ...(mail ? { mailLe: now } : {}) }, { merge: true });
        if (mail) tx.set(jourRef, { n: ((j.exists && j.data().n) || 0) + 1, le: now });
        return { mail, n: (avant?.n ?? 0) + 1 };
      });
      logger.warn("Page du CRM en panne", { page: p.page, message: p.message, n: r.n });
      if (r.mail) {
        try {
          const o = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
          o.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
          const heure = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).format(now).replace(":", " h ");
          const html = require("./mailEquipe").htmlPanne({ page: p.page, prenom: String(request.auth.token.name || qui.split("@")[0]).split(" ")[0], appareil: APPAREILS[p.appareil], heure, n: r.n, message: p.message });
          await google.gmail({ version: "v1", auth: o }).users.messages.send({
            userId: "me",
            requestBody: { raw: buildRawMessage({ to: DESTINATAIRE, from: GMAIL_SENDER_EMAIL.value(), subject: `🚨 IP5 · Une page du CRM est en panne : ${p.page}`, html }) },
          });
        } catch (e) {
          // Le mail n'est pas parti : la prochaine fois que la page plante, on réessaie.
          await ref.set({ mailLe: 0 }, { merge: true }).catch(() => {});
          logger.error("Alerte de panne : mail non envoyé", { err: String(e?.message ?? e).slice(0, 200) });
        }
      }
      return { ok: true };
    },
  );
  return { signalerPanne };
};
module.exports.nettoyer = nettoyer;
module.exports.cleDe = cleDe;
module.exports.mailDu = mailDu;
