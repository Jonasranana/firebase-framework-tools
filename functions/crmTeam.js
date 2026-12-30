// Équipe du CRM (/admin) et mises à jour des fiches.
//
// - Les 3 administrateurs d'origine sont dans CRM_ALLOWED_EMAILS (index.js) et
//   dans les règles Firestore/Storage. Les personnes ajoutées depuis la page
//   « Équipe » sont listées dans Firestore (crm_team/<e-mail>) et reçoivent
//   l'accès par une « revendication » de leur compte (claim crm = true), que
//   les règles Firestore/Storage acceptent à la place de la liste d'e-mails.
// - postUpdate : ajoute une mise à jour (la « bulle » du tableau) à une fiche
//   et prévient toute l'équipe par e-mail.

const B = require("./bulleMail");
const { COMPTE_DEMO } = require("./compteDemo");

const ROOT_NAMES = {
  "jonassitbon8@gmail.com": "Jonas Sitbon",
  "alexis.sitbon@gmail.com": "Alexis Sitbon",
  "carol.sitbon05@gmail.com": "Carole Sitbon",
};

// Personnes que l'on peut taguer dans une bulle avec « @ » (et leurs surnoms).
const MENTIONS = [
  { name: "Carole", email: "carol.sitbon05@gmail.com", keys: ["carole", "carol", "maman"] },
  { name: "Mebarek", email: "mebarouk2012@gmail.com", keys: ["mebarek", "mebarouk", "mebarak"] },
  { name: "Alexis", email: "alexis.sitbon@gmail.com", keys: ["alexis", "papa"] },
  { name: "Jonas", email: "jonassitbon8@gmail.com", keys: ["jonas"] },
];
const findMentions = (text) => {
  const found = [];
  for (const m of String(text).matchAll(/@([\p{L}]+)/gu)) {
    const k = m[1].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const p = MENTIONS.find((x) => x.keys.includes(k));
    if (p && !found.includes(p)) found.push(p);
  }
  return found;
};

module.exports = function buildCrmTeam({
  sendPush,
  db,
  logger,
  google,
  FieldValue,
  getAuth,
  onCall,
  onSchedule,
  HttpsError,
  CRM_ALLOWED_EMAILS,
  isCrmMember,
  SITE_URL,
  GMAIL_CLIENT_ID,
  GMAIL_CLIENT_SECRET,
  GMAIL_REFRESH_TOKEN,
  GMAIL_SENDER_EMAIL,
}) {
  const callerEmail = (request) => String(request.auth?.token?.email ?? "").toLowerCase();
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  // Profils (nom d'affichage, poste, téléphone, photo, notifications) : collection
  // crm_profiles/<e-mail>, écrite uniquement par la fonction manageTeam.
  async function teamMembers() {
    const [teamSnap, profSnap] = await Promise.all([db.collection("crm_team").get(), db.collection("crm_profiles").get()]);
    const profiles = Object.fromEntries(profSnap.docs.map((d) => [d.id, d.data()]));
    const extra = teamSnap.docs.map((d) => ({
      email: d.id,
      name: d.get("name") || d.id,
      root: false,
      addedBy: d.get("addedBy") ?? "",
    }));
    const roots = CRM_ALLOWED_EMAILS.map((e) => ({ email: e, name: ROOT_NAMES[e] ?? e, root: true, addedBy: "" }));
    return [...roots, ...extra.filter((m) => !CRM_ALLOWED_EMAILS.includes(m.email))].map((m) => {
      const p = profiles[m.email] ?? {};
      return {
        ...m,
        name: p.name || m.name,
        title: p.title ?? "",
        phone: p.phone ?? "",
        photoUrl: p.photoUrl ?? "",
        notify: p.notify !== false,
      };
    });
  }

  const manageTeam = onCall({ region: "europe-west9" }, async (request) => {
    if (!isCrmMember(request)) throw new HttpsError("permission-denied", "Accès refusé.");
    const caller = callerEmail(request);
    const { action } = request.data ?? {};
    if (action === "list") return { members: await teamMembers() };

    // Modifier un profil : chacun modifie le sien, les administrateurs modifient tous les profils.
    if (action === "update-profile") {
      const email = String(request.data?.email ?? caller).trim().toLowerCase();
      if (email !== caller && !CRM_ALLOWED_EMAILS.includes(caller)) {
        throw new HttpsError("permission-denied", "Vous ne pouvez modifier que votre propre profil.");
      }
      const members = await teamMembers();
      if (!members.some((m) => m.email === email)) throw new HttpsError("not-found", "Personne inconnue.");
      const d = request.data ?? {};
      const patch = { updatedAt: FieldValue.serverTimestamp(), updatedBy: caller };
      if (typeof d.name === "string" && d.name.trim()) patch.name = d.name.trim().slice(0, 80);
      if (typeof d.title === "string") patch.title = d.title.trim().slice(0, 80);
      if (typeof d.phone === "string") patch.phone = d.phone.trim().slice(0, 30);
      if (typeof d.notify === "boolean") patch.notify = d.notify;
      if (typeof d.photoUrl === "string") {
        // Seules les adresses de notre propre stockage sont acceptées.
        if (d.photoUrl && !d.photoUrl.startsWith("https://firebasestorage.googleapis.com/")) {
          throw new HttpsError("invalid-argument", "Photo invalide.");
        }
        patch.photoUrl = d.photoUrl;
      }
      await db.doc(`crm_profiles/${email}`).set(patch, { merge: true });
      return { members: await teamMembers() };
    }

    // Seuls les administrateurs d'origine ajoutent ou retirent quelqu'un.
    if (!CRM_ALLOWED_EMAILS.includes(caller)) {
      throw new HttpsError("permission-denied", "Seuls les administrateurs gèrent l'équipe.");
    }
    const email = String(request.data?.email ?? "").trim().toLowerCase();
    if (!EMAIL_RE.test(email)) throw new HttpsError("invalid-argument", "Adresse e-mail invalide.");
    if (action === "add" && email === COMPTE_DEMO) throw new HttpsError("invalid-argument", "Le compte de démonstration ne peut pas entrer dans l'équipe.");
    if (CRM_ALLOWED_EMAILS.includes(email)) throw new HttpsError("invalid-argument", "Cette personne est déjà administratrice.");

    if (action === "add") {
      const name = String(request.data?.name ?? "").trim().slice(0, 80) || email;
      await db.doc(`crm_team/${email}`).set({ email, name, addedBy: caller, addedAt: FieldValue.serverTimestamp() });
      // Si la personne s'est déjà connectée au site, elle reçoit l'accès tout de suite.
      try {
        const u = await getAuth().getUserByEmail(email);
        await getAuth().setCustomUserClaims(u.uid, { ...(u.customClaims ?? {}), crm: true });
      } catch {
        /* pas encore de compte : l'accès sera donné à sa première connexion (claimTeamAccess) */
      }
      logger.info("Équipe CRM : membre ajouté", { by: caller, email });
      return { members: await teamMembers() };
    }
    if (action === "remove") {
      await db.doc(`crm_team/${email}`).delete();
      try {
        const u = await getAuth().getUserByEmail(email);
        await getAuth().setCustomUserClaims(u.uid, { ...(u.customClaims ?? {}), crm: false });
      } catch {
        /* pas de compte : rien à retirer */
      }
      logger.info("Équipe CRM : membre retiré", { by: caller, email });
      return { members: await teamMembers() };
    }
    throw new HttpsError("invalid-argument", "Action inconnue.");
  });

  // Appelée à la connexion par une personne ajoutée à l'équipe mais dont le compte
  // n'a pas encore l'accès : si son e-mail est dans crm_team, on le lui donne.
  const claimTeamAccess = onCall({ region: "europe-west9" }, async (request) => {
    const email = callerEmail(request);
    if (!request.auth?.token?.email_verified || !email || email === COMPTE_DEMO) throw new HttpsError("permission-denied", "Accès refusé.");
    const doc = await db.doc(`crm_team/${email}`).get();
    if (!doc.exists) return { ok: false };
    await getAuth().setCustomUserClaims(request.auth.uid, { ...(request.auth.token.customClaims ?? {}), crm: true });
    return { ok: true };
  });

  const postUpdate = onCall(
    {
      secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL],
      region: "europe-west9",
    },
    async (request) => {
      if (!isCrmMember(request)) throw new HttpsError("permission-denied", "Accès refusé.");
      const author = callerEmail(request);
      const { kind, id } = request.data ?? {};
      const text = String(request.data?.text ?? "").trim().slice(0, 4000);
      if (!["lead", "artisan"].includes(kind) || typeof id !== "string" || !id || !text) {
        throw new HttpsError("invalid-argument", "Requête invalide.");
      }
      const r = await ajouterMessage({ kind, id, text, author });
      if (!r) throw new HttpsError("not-found", "Fiche introuvable.");
      return r;
    },
  );

  // Réponses aux mails des bulles : relevées chaque minute dans la boîte contact@ (adresse contact+bulle-<jeton>@…).
  // Une réponse n'est écrite que si le jeton existe et si l'expéditeur, vérifié par Google, fait partie de l'équipe.
  const etatRef = db.doc("crm_bulles_etat/main");
  const releverReponsesBulles = onSchedule(
    {
      schedule: "* * * * *",
      timeZone: "Europe/Paris",
      region: "europe-west9",
      timeoutSeconds: 55,
      maxInstances: 1,
      secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL],
    },
    async () => {
      if (!(await require("./automatismes").estActif(db, "releverReponsesBulles"))) return;
      const debut = Date.now();
      const etat = (await etatRef.get()).data() ?? {};
      const depuis = Math.max(etat.depuis ?? debut, debut - 7 * 86400000) - 10 * 60000;
      const vus = new Set(etat.vus ?? []);
      const gmail = gmailClient();
      const boite = GMAIL_SENDER_EMAIL.value();
      const ids = [];
      let pageToken;
      do {
        const r = await gmail.users.messages.list({ userId: "me", q: `after:${Math.floor(depuis / 1000)} -in:draft`, maxResults: 100, pageToken });
        ids.push(...(r.data.messages ?? []).map((m) => m.id));
        pageToken = r.data.nextPageToken;
      } while (pageToken);
      const nouveaux = ids.filter((id) => !vus.has(id)).reverse();
      for (const id of nouveaux) {
        try {
          const tete = (await gmail.users.messages.get({ userId: "me", id, format: "metadata", metadataHeaders: ["To", "Cc", "Delivered-To", "X-Original-To", "Auto-Submitted", "Precedence", "X-IP5-Bulle"] })).data;
          const jeton = B.jetonDe(tete);
          if (jeton) await recevoirReponse(gmail, id, jeton, boite);
          vus.add(id);
        } catch (err) {
          logger.error("Réponse à une bulle non traitée (nouvel essai dans une minute)", { id, error: err.message });
        }
      }
      if (nouveaux.length || !etat.depuis || debut - etat.depuis > 5 * 60000) await etatRef.set({ depuis: debut, vus: [...vus].slice(-400) });
    },
  );

  async function recevoirReponse(gmail, gmailId, jeton, boite) {
    const j = (await db.doc(`crm_bulles_jetons/${jeton}`).get()).data();
    if (!j) return logger.warn("Réponse à une bulle ignorée : jeton inconnu", { gmailId });
    const msg = (await gmail.users.messages.get({ userId: "me", id: gmailId, format: "full" })).data;
    const author = B.expediteurVerifie(msg, boite);
    const equipe = [boite.toLowerCase(), ...(await teamMembers()).map((m) => m.email.toLowerCase())];
    if (!author || !equipe.includes(author)) return logger.warn("Réponse à une bulle ignorée : expéditeur hors équipe ou non vérifié", { gmailId });
    const text = B.texteReponse(msg);
    if (!text) return logger.warn("Réponse à une bulle ignorée : message vide", { gmailId });
    const r = await ajouterMessage({ kind: j.kind, id: j.id, text, author, gmailId, enPlus: j.auteur ? [j.auteur] : [], at: new Date(Number(msg.internalDate) || Date.now()).toISOString() });
    logger.info("Réponse Gmail écrite dans la bulle", { gmailId, fiche: j.id, resultat: r ? "ok" : "fiche introuvable" });
  }

  function gmailClient() {
    const oauth2Client = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
    oauth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
    return google.gmail({ version: "v1", auth: oauth2Client });
  }

  // Écrit un message dans la bulle, puis prévient par mail (contact@ + personnes taguées + enPlus) et sur les téléphones.
  // gmailId : message venu d'une réponse Gmail, écrit une seule fois. Renvoie null si la fiche n'existe pas.
  async function ajouterMessage({ kind, id, text, author, gmailId = "", enPlus = [], at = new Date().toISOString() }) {
    const ref = db.doc(`${kind === "lead" ? "crm_leads" : "crm_artisans"}/${id}`);
    const snap = await ref.get();
    if (!snap.exists) return null;

    const members = await teamMembers();
    const nomDe = (e) => members.find((m) => m.email === e)?.name ?? (e === GMAIL_SENDER_EMAIL.value().toLowerCase() ? "IP5" : e);
    const authorName = nomDe(author);
    const tagged = findMentions(text);
    const batch = db.batch();
    if (gmailId) batch.create(db.doc(`crm_bulles_recues/${gmailId}`), { fiche: id, at });
    batch.update(ref, {
      notes: FieldValue.arrayUnion({
        id: Math.random().toString(36).slice(2, 10),
        text,
        by: author,
        at,
        kind: "note",
        ...(tagged.length ? { mentions: tagged.map((p) => p.name) } : {}),
      }),
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: author,
    });
    try {
      await batch.commit();
    } catch (err) {
      if (gmailId && err.code === 6) return { ok: true, notified: 0, tagged: [], deja: true };
      throw err;
    }

    // Un échec d'envoi ne doit jamais empêcher l'enregistrement du message.
    const name = snap.get("name") || "(sans nom)";
    let notified = 0;
    try {
      const boite = GMAIL_SENDER_EMAIL.value();
      const gmail = gmailClient();
      // contact@ garde toujours sa copie, sauf si le message vient d'une réponse écrite depuis contact@.
      const a = [...new Set([boite, ...tagged.map((p) => p.email), ...enPlus].map((e) => e.toLowerCase()))].filter((e) => e !== author || (e === boite.toLowerCase() && !gmailId));
      // L'encadré « répondez à ce mail » seulement si la relève des réponses est activée (⚡ Automatismes).
      const repondable = await require("./automatismes").estActif(db, "releverReponsesBulles", true, false);
      for (const addr of a) {
        const jeton = B.nouveauJeton();
        await db.doc(`crm_bulles_jetons/${jeton}`).set({ kind, id, auteur: author, pour: addr, at });
        const reponse = B.adresseReponse(boite, jeton);
        const aTague = tagged.some((p) => p.email === addr);
        await gmail.users.messages.send({
          userId: "me",
          requestBody: {
            raw: B.mailBrut({
              de: boite,
              deNom: `${B.prenom(authorName)}${aTague ? " vous a tagué(e)" : ""} · CRM IP5`,
              // Répondre à un mail qu'on s'est envoyé repart vers « À » : la copie de contact@ part donc à l'adresse de la bulle.
              a: addr === boite.toLowerCase() ? reponse : addr,
              repondreA: reponse,
              objet: `💬 ${name}`,
              fil: `bulle-${kind}-${String(id).replace(/[^\w-]/g, "")}@ip5energie.fr`,
              html: B.htmlBulle({
                auteur: authorName,
                client: name,
                texte: text,
                lien: kind === "lead" ? B.lienBulle(SITE_URL, id) : `${SITE_URL}/admin#artisans`,
                estFiche: kind === "lead",
                repondable,
              }),
            }),
          },
        });
        notified++;
      }
    } catch (err) {
      logger.error("Mise à jour CRM : e-mails d'équipe non envoyés", { error: err.message });
    }
    // Notifications sur téléphone : les personnes taguées (« tags »), puis tout le reste de l'équipe
    // (« messages », sauf l'auteur), avec le message en entier comme dans le mail.
    if (sendPush) {
      const url = kind === "lead" ? `/admin?lead=${encodeURIComponent(id)}&bulle=1` : "/admin#artisans";
      const taggedEmails = tagged.map((p) => p.email).filter((e) => e && e !== author);
      if (taggedEmails.length) {
        await sendPush({ kind: "tags", emails: taggedEmails, title: `🏷️ ${authorName} vous a tagué(e) — ${name}`, body: text, url, tag: `msg-${id}`, by: author, leadId: kind === "lead" ? id : "" });
      }
      await sendPush({ kind: "messages", exclude: [author, ...taggedEmails], title: `💬 ${authorName} — ${name}`, body: text, url, tag: `msg-${id}`, by: author, leadId: kind === "lead" ? id : "" });
    }
    return { ok: true, notified, tagged: tagged.map((p) => p.name) };
  }

  return { manageTeam, claimTeamAccess, postUpdate, releverReponsesBulles };
};

// Règle de Jonas du 5/12 : Mebarek n'appelle pas les leads frais (relanceLead.js).
module.exports.PAS_LEADS_FRAIS = MENTIONS.filter((p) => p.name === "Mebarek").map((p) => p.email);
