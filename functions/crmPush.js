const { estActif } = require("./automatismes");
// ─────────────────────────────────────────────────────────────────────────
// Notifications du CRM sur téléphone / ordinateur (CRM installé comme appli
// depuis Chrome, ou Safari sur iPhone). Chaque appareil qui active les
// notifications enregistre son jeton FCM dans crm_push_tokens/<id> (écrit
// seulement par le serveur), avec ses choix :
//   leads    : 📥 nouveau lead (site, Facebook, rappel demandé…)
//   rappels  : ⏰ rappel dans 20 min (personne qui doit rappeler)
//   messages : 💬 chaque nouveau message dans la bulle d'une fiche (texte affiché en entier)
//   whatsapp : 🟢 quelqu'un de l'équipe a écrit à un client par WhatsApp (whatsappNotif.js)
//   tags     : 🏷️ tagué(e) avec @ dans une discussion
//   planning : 🗓️ chaque soir, pré-visites et poses du lendemain
//   claude   : ✨ Claudio a répondu sur une fiche (toute l'équipe)
//   demande  : ✨ une question attend Claudio (Jonas seulement, voir demandesClaude.js)
// Un jeton refusé par Google (appareil désinstallé…) est supprimé tout seul.
// ─────────────────────────────────────────────────────────────────────────
const crypto = require("crypto");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { getMessaging } = require("firebase-admin/messaging");

const KINDS = ["leads", "mails", "rappels", "messages", "whatsapp", "tags", "planning", "claude", "demande"];
const DEFAULT_PREFS = { leads: true, mails: true, rappels: true, messages: true, whatsapp: true, tags: true, planning: true, claude: true, demande: true };
// Appli Apple du CRM (ios-crm) : sans ce bloc, l'iPhone n'affiche rien. Ignoré par les autres appareils.
// `silencieux` : remplace la notification déjà affichée (même `tag`), sans sonner.
const alerteApple = (title, body, fil, nonLues, silencieux) => ({
  headers: { "apns-priority": "10", "apns-collapse-id": String(fil).slice(0, 60) },
  payload: { aps: { alert: { title: String(title).slice(0, 120), body: String(body ?? "").slice(0, 1000) }, ...(silencieux ? {} : { sound: "default" }), ...(Number.isInteger(nonLues) ? { badge: nonLues } : {}), "thread-id": String(fil).slice(0, 60) } },
});
// Sources des demandes qui arrivent toutes seules (pas les imports ni les fiches saisies à la main).
const AUTO_SOURCE = /landing|simulateur|site|formulaire-facebook|facebook|contact|rappel|whatsapp|espace-client/i;

module.exports = function buildCrmPush({ db, logger, onCall, HttpsError, isCrmMember, PLANNING_VIEWERS, CRM_ALLOWED_EMAILS = [] }) {
  const tokenId = (token) => crypto.createHash("sha256").update(token).digest("hex").slice(0, 40);
  const cleanPrefs = (p) => Object.fromEntries(KINDS.map((k) => [k, p && typeof p[k] === "boolean" ? p[k] : DEFAULT_PREFS[k]]));

  // Historique « 🔔 Notifs » du CRM : une ligne par destinataire dans crm_notifs/<email>/items
  // (même si cette personne n'a pas activé les notifications sur son téléphone).
  async function teamEmails() {
    const snap = await db.collection("crm_team").get();
    return Array.from(new Set([...CRM_ALLOWED_EMAILS, ...snap.docs.map((d) => d.id)].map((e) => String(e).toLowerCase())));
  }
  async function saveFeed({ kind, emails, exclude, title, body, url, by, leadId, feedId }) {
    try {
      const skip = new Set((exclude ?? []).map((e) => String(e).toLowerCase()));
      const to = (emails ? emails.map((e) => String(e).toLowerCase()) : await teamEmails()).filter((e) => e && !skip.has(e));
      if (!to.length) return;
      const at = new Date().toISOString();
      const batch = db.batch();
      for (const email of Array.from(new Set(to))) {
        const items = db.collection(`crm_notifs/${email}/items`);
        // `feedId` : la même ligne est mise à jour au lieu d'en ajouter une.
        batch.set(feedId ? items.doc(feedId) : items.doc(), {
          kind, title: String(title).slice(0, 160), body: String(body ?? "").slice(0, 1000), url, by: by || "", leadId: leadId || "", at, read: false,
        });
      }
      await batch.commit();
    } catch (err) {
      logger.error("Historique des notifications : écriture échouée", { kind, error: err.message });
    }
  }

  // Photo de profil de la personne qui a écrit (page Équipe), pour l'écran du téléphone : crm-sw.js y colle le logo du type.
  async function photoDe(by) {
    const e = String(by ?? "").toLowerCase();
    if (!e.includes("@") || e.startsWith("contact@")) return "";
    const p = await db.doc(`crm_profiles/${e}`).get().catch(() => null);
    const url = String(p?.get("photoUrl") ?? "");
    return url.startsWith("https://firebasestorage.googleapis.com/") && url.length < 700 ? url : "";
  }

  // Envoie une notification aux appareils qui l'ont choisie (option : seulement certaines adresses)
  // et l'ajoute à l'historique de chaque destinataire.
  async function sendPush({ kind, emails, exclude, title, body, url = "/admin", tag, by, leadId, feedId, silencieux }) {
    await saveFeed({ kind, emails, exclude, title, body, url, by, leadId, feedId });
    try {
      // Peu d'appareils : on lit tout et on filtre (un choix absent = activé, pour les nouveaux types).
      const snap = await db.collection("crm_push_tokens").get();
      const wanted = emails ? new Set(emails.map((e) => String(e).toLowerCase())) : null;
      const skip = new Set((exclude ?? []).map((e) => String(e).toLowerCase()));
      const docs = snap.docs.filter((d) => {
        const email = String(d.get("email")).toLowerCase();
        return d.get(`prefs.${kind}`) !== false && (!wanted || wanted.has(email)) && !skip.has(email);
      });
      if (!docs.length) return 0;
      const photo = await photoDe(by);
      // Nombre sur l'icône de l'appli Apple : les notifications non lues de chaque personne (la liste du CRM en montre 60).
      const nonLues = {};
      await Promise.all(
        Array.from(new Set(docs.map((d) => String(d.get("email")).toLowerCase()))).map(async (e) => {
          const n = await db.collection(`crm_notifs/${e}/items`).where("read", "==", false).count().get().catch(() => null);
          if (n) nonLues[e] = Math.min(n.data().count, 60);
        }),
      );
      const res = await getMessaging().sendEach(
        docs.map((d) => ({
          token: d.get("token"),
          data: { title: String(title).slice(0, 120), body: String(body ?? "").slice(0, 1000), url, tag: tag || kind, kind, ...(silencieux ? { silencieux: "1" } : {}), ...(photo ? { photo } : {}) },
          webpush: { headers: { Urgency: "high", TTL: "86400" } },
          apns: alerteApple(title, body, tag || kind, nonLues[String(d.get("email")).toLowerCase()], silencieux),
        })),
      );
      await Promise.all(
        res.responses.map((r, i) =>
          !r.success && /registration-token-not-registered|invalid-registration-token|invalid-argument/.test(r.error?.code ?? "")
            ? docs[i].ref.delete()
            : null,
        ),
      );
      logger.info("Notifications envoyées", { kind, ok: res.successCount, ko: res.failureCount });
      return res.successCount;
    } catch (err) {
      logger.error("Notifications : envoi échoué", { kind, error: err.message });
      return 0;
    }
  }

  // Appareil : enregistrer / changer les choix / désactiver / tester.
  const crmPushToken = onCall({ region: "europe-west9" }, async (request) => {
    if (!isCrmMember(request)) throw new HttpsError("permission-denied", "Accès refusé.");
    const email = String(request.auth.token.email).toLowerCase();
    const { action, token } = request.data ?? {};
    if (typeof token !== "string" || token.length < 20 || token.length > 4096) throw new HttpsError("invalid-argument", "Jeton invalide.");
    const ref = db.doc(`crm_push_tokens/${tokenId(token)}`);
    if (action === "unregister") {
      await ref.delete();
      return { ok: true };
    }
    if (action === "get") {
      const s = await ref.get();
      return { ok: true, registered: s.exists && s.get("email") === email, prefs: s.exists ? cleanPrefs(s.get("prefs")) : DEFAULT_PREFS };
    }
    if (action === "register" || action === "prefs") {
      const prefs = cleanPrefs(request.data?.prefs);
      await ref.set({ token, email, prefs, device: String(request.data?.device ?? "").slice(0, 120), updatedAt: new Date().toISOString() }, { merge: true });
      return { ok: true, prefs };
    }
    if (action === "test") {
      const s = await ref.get();
      if (!s.exists) throw new HttpsError("failed-precondition", "Notifications non activées sur cet appareil.");
      await getMessaging().send({
        token,
        data: { title: "🔔 Notifications activées", body: "Le CRM IP5 vous préviendra ici.", url: "/admin", tag: "test", kind: "info" },
        webpush: { headers: { Urgency: "high" } },
        apns: alerteApple("🔔 Notifications activées", "Le CRM IP5 vous préviendra ici.", "test"),
      });
      return { ok: true };
    }
    throw new HttpsError("invalid-argument", "Action inconnue.");
  });

  // 📥 Nouveau lead arrivé tout seul (site, formulaire Facebook…).
  const pushNewLead = onDocumentCreated({ document: "crm_leads/{leadId}", region: "europe-west9" }, async (event) => {
    if (!(await estActif(db, "pushNewLead"))) return;
    const x = event.data?.data();
    if (!x || x.deletedAt || !AUTO_SOURCE.test(String(x.source ?? ""))) return;
    const name = String(x.name || "Nouveau client").trim();
    const where = [x.city, x.postalCode].filter(Boolean).join(" ");
    const src = /facebook/i.test(x.source) ? "Formulaire Facebook" : /incomplet/i.test(x.source) ? "Site (demande incomplète)" : "Site";
    await sendPush({
      kind: "leads",
      title: `📥 Nouveau lead : ${name}`,
      body: [where, src, x.phone].filter(Boolean).join(" · "),
      url: `/admin?lead=${encodeURIComponent(event.params.leadId)}`,
      tag: `lead-${event.params.leadId}`,
      leadId: event.params.leadId,
    });
  });

  // 🗓️ Chaque soir à 19 h : pré-visites et poses du lendemain.
  const pushPlanningDemain = onSchedule({ schedule: "every day 19:00", timeZone: "Europe/Paris", region: "europe-west1" }, async () => {
    if (!(await estActif(db, "pushPlanningDemain"))) return;
    const p = Object.fromEntries(
      new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" })
        .formatToParts(new Date(Date.now() + 86400000))
        .map((v) => [v.type, v.value]),
    );
    const demain = `${p.year}-${p.month}-${p.day}`;
    const [vt, pose] = await Promise.all([
      db.collection("crm_leads").where("fields.dateVt", "==", demain).get(),
      db.collection("crm_leads").where("fields.datePose", "==", demain).get(),
    ]);
    const ligne = (d, heureKey) => {
      const h = String(d.get(`fields.${heureKey}`) ?? "").trim();
      return `${h ? `${h} ` : ""}${d.get("name") || "?"}${d.get("city") ? ` (${d.get("city")})` : ""}`;
    };
    const vts = vt.docs.filter((d) => !d.get("deletedAt")).map((d) => ligne(d, "heureVt"));
    const poses = pose.docs.filter((d) => !d.get("deletedAt")).map((d) => ligne(d, "heurePose"));
    if (!vts.length && !poses.length) return;
    const body = [poses.length ? `🔧 Poses : ${poses.join(", ")}` : "", vts.length ? `🔍 Pré-visites : ${vts.join(", ")}` : ""].filter(Boolean).join("\n");
    await sendPush({ kind: "planning", emails: PLANNING_VIEWERS, title: `🗓️ Demain : ${poses.length} pose(s), ${vts.length} pré-visite(s)`, body, url: "/admin#planning", tag: `planning-${demain}` });
  });

  // Historique « 🔔 Notifs » : liste (60 dernières), marquer lue(s).
  const crmNotifs = onCall({ region: "europe-west9" }, async (request) => {
    if (!isCrmMember(request)) throw new HttpsError("permission-denied", "Accès refusé.");
    const email = String(request.auth.token.email).toLowerCase();
    const col = db.collection(`crm_notifs/${email}/items`);
    const { action, id } = request.data ?? {};
    if (action === "read" && typeof id === "string" && id) {
      await col.doc(id).set({ read: true }, { merge: true });
      return { ok: true };
    }
    if (action === "readAll") {
      const unread = await col.where("read", "==", false).get();
      // Par paquets : une seule écriture groupée a une taille limite.
      for (let i = 0; i < unread.docs.length; i += 400) {
        const batch = db.batch();
        unread.docs.slice(i, i + 400).forEach((d) => batch.update(d.ref, { read: true }));
        await batch.commit();
      }
      return { ok: true };
    }
    const snap = await col.orderBy("at", "desc").limit(60).get();
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return { items, unread: items.filter((x) => !x.read).length };
  });

  return { sendPush, exports: { crmPushToken, crmNotifs, pushNewLead, pushPlanningDemain } };
};
