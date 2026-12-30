// ── ⚡ Automatismes : tout voir et tout couper depuis le CRM (demande de Jonas du 9/12) ──
// Page « Automatismes » du CRM : toute l'équipe voit, seul Jonas active ou coupe (JONAS ci-dessous).
// Deux sortes d'automatismes :
//  1. les tâches programmées du serveur (LISTE) : chacune appelle estActif(db, id, défaut) au début ;
//     l'état choisi par Jonas est dans crm_automatismes/etat (collection fermée aux navigateurs,
//     seul le serveur y lit et écrit). Sans choix enregistré, c'est la valeur du code (ACTIF) qui compte.
//  2. les règles « quand l'étiquette change… » (crm_automations, exécutées par runAutomations).
// Tout passe par la fonction appelable `automatismes`, qui refuse tout autre compte que Jonas.
const JONAS = ["jonassitbon8@gmail.com"];

// groupe : partie de la fenêtre ; quand : moment ; detail : ce que ça fait exactement, en français simple.
const LISTE = [
  // ── Leads qui arrivent ──
  { id: "notifyNewLead", groupe: "📥 Quand un lead arrive", titre: "🔔 Mail « Nouveau lead » à contact@", quand: "À chaque demande du site", detail: "Dès qu'un client remplit le site (simulateur ou « être rappelé »), un mail part sur contact@ avec son nom, son téléphone et ses réponses." },
  { id: "notifyMetaFacebookLead", groupe: "📥 Quand un lead arrive", titre: "📘 Mail « Lead Facebook » à contact@", quand: "À chaque formulaire Facebook", detail: "Quand un prospect remplit le formulaire de la pub Facebook, un mail d'alerte part sur contact@ (une seule fois par lead). La fiche arrive dans Pac Pac dans tous les cas." },
  { id: "rattraperLeadsFacebook", groupe: "📥 Quand un lead arrive", titre: "🛟 Rattrapage des leads Facebook oubliés", quand: "Toutes les heures", detail: "Vérifie directement chez Meta que chaque formulaire envoyé ces 3 derniers jours est bien dans Pac Pac. S'il en manque un, sa fiche est créée dans « Nouveaux leads », avec le mail d'alerte et le mail de bienvenue habituels." },
  { id: "pushNewLead", groupe: "📥 Quand un lead arrive", titre: "📲 Notification « Nouveau lead » sur les téléphones", quand: "À chaque lead du site ou de Facebook", detail: "Une notification s'affiche sur les téléphones et ordinateurs de l'équipe qui ont activé les notifications du CRM." },
  { id: "sendLeadWelcomeEmail", groupe: "📥 Quand un lead arrive", titre: "✉️ Mail de bienvenue au client", quand: "À chaque demande du site (PAC) ou du formulaire Facebook", detail: "Le client reçoit un mail d'IP5 Énergie : photos de pompes à chaleur, ce qu'elle lui apporte, Carole qui le rappelle (5 minutes pour organiser la pré-visite) et, quand il est ouvert, le lien vers son espace client. Un seul mail par client, seulement s'il a donné son e-mail." },
  { id: "sendLeadWelcomeSms", groupe: "📥 Quand un lead arrive", titre: "💬 SMS de confirmation au client", quand: "À chaque demande du site", detail: "Le client reçoit un SMS qui confirme sa demande (une seule fois). Ne part pas tant que Twilio n'a pas de crédit." },
  { id: "syncLeadToMonday", groupe: "📥 Quand un lead arrive", titre: "📋 Copie des leads du site dans Monday", quand: "À chaque demande du site", detail: "Chaque demande du site est aussi créée dans le tableau Monday. Inutile si Monday ne sert plus." },
  { id: "importerAppelsRobot", groupe: "📥 Quand un lead arrive", titre: "🤖 Import des appels du robot", quand: "Toutes les 2 minutes", detail: "Lit le Google Sheets du robot d'appel et crée une fiche dans le tableau « Appels robot » pour chaque nouveau lead, triée en bon / à vérifier / pas bon." },
  // ── Relances des clients ──
  { id: "smsApresNrp", groupe: "📞 Relances des clients", titre: "💬 SMS après 2 NRP", quand: "Toutes les 30 min, du lundi au samedi, 9 h – 19 h", detail: "Quand un client du site ou de Facebook passe en « NRP 2 », il reçoit un SMS avec un lien pour choisir lui-même l'heure du rappel. Son choix s'inscrit dans la fiche. Une seule fois par client. Ne part pas tant que Twilio n'a pas de crédit." },
  { id: "relanceIncomplets", groupe: "📞 Relances des clients", titre: "📝 SMS « finissez votre demande »", quand: "Toutes les 15 minutes, 9 h – 20 h", detail: "Une personne a laissé son numéro sur le site sans finir le simulateur : 1 h après, si personne ne l'a appelée, elle reçoit un SMS pour terminer. Une seule fois. Ne part pas tant que Twilio n'a pas de crédit." },
  { id: "importerAvisGoogle", groupe: "📞 Relances des clients", titre: "⭐ Vrais avis Google sur le site", quand: "Toutes les 6 heures", detail: "Lit les mails de Google « … a laissé un avis » reçus sur contact@ et affiche sur le site (/pac, pompe à chaleur, aides, réalisations, solaire) les avis de 4 ou 5 étoiles écrits par des clients, avec leur prénom et l'initiale du nom. Les avis de l'équipe et les notes sans texte ne sont pas affichés. Désactivé : plus aucun nouvel avis n'est ajouté." },
  { id: "demandeAvisApresPose", groupe: "📞 Relances des clients", titre: "⭐ Demande d'avis Google après la pose", quand: "Chaque jour à 11 h 07", detail: "Les clients installés depuis 1 à 30 jours reçoivent une fois un mail qui leur demande un avis Google (poses depuis le 28/11 seulement)." },
  // ── Mails et notifications de l'équipe ──
  { id: "prioritesCommerciales", groupe: "📧 Mails et rappels pour l'équipe", titre: "☀️ Mail « Les appels du jour »", quand: "Chaque jour à 10 h", detail: "Mail sur contact@ : pour Carole, Alexis et Mebarek, les 5 clients les plus importants à appeler aujourd'hui (rendez-vous, signés, propositions, rappels en retard, leads, NRP)." },
  { id: "rappelMail10min", groupe: "📧 Mails et rappels pour l'équipe", titre: "⏰ Mail « À rappeler dans 20 min »", quand: "Toutes les 2 minutes", detail: "20 minutes avant un rappel programmé avec une heure, la personne qui doit rappeler (et contact@) reçoit un mail et une notification." },
  { id: "rappelNrp", groupe: "📧 Mails et rappels pour l'équipe", titre: "📞 Mail « NRP à rappeler »", quand: "Chaque jour à 9 h", detail: "Mail avec la liste des fiches passées en NRP il y a 2 jours, pour les rappeler. Chacun reçoit aussi les siennes." },
  { id: "pushWhatsApp", groupe: "📧 Mails et rappels pour l'équipe", titre: "🟢 Notification « a envoyé un WhatsApp »", quand: "Quand quelqu'un ouvre WhatsApp depuis le CRM", detail: "Prévient les autres personnes de l'équipe. Plusieurs WhatsApp à la suite : une seule notification, qui se met à jour. Coupé ici, le WhatsApp reste écrit dans les commentaires du client." },
  { id: "pushPlanningDemain", groupe: "📧 Mails et rappels pour l'équipe", titre: "🗓️ Notification « Planning de demain »", quand: "Chaque jour à 19 h", detail: "Notification sur les téléphones avec les pré-visites et les poses du lendemain." },
  { id: "rapportLundi", groupe: "📧 Mails et rappels pour l'équipe", titre: "📊 Rapport du lundi (pour toi)", quand: "Le lundi à 8 h", detail: "Mail à jonassitbon8@gmail.com avec les chiffres de la semaine : leads, pub Meta, appels, propositions, signés, raisons de perte et activité de chacun." },
  { id: "releverReponsesBulles", groupe: "📧 Mails et rappels pour l'équipe", titre: "💬 Répondre aux bulles depuis Gmail", quand: "Toutes les minutes", detail: "Quand quelqu'un de l'équipe répond au mail d'une bulle, sa réponse est écrite dans la bulle de la fiche, et les autres sont prévenus comme d'habitude." },
  { id: "alarmeLeads", groupe: "📧 Mails et rappels pour l'équipe", titre: "🚨 Alarme « pas de lead »", quand: "Toutes les 2 h, 8 h – 22 h", detail: "S'il n'arrive aucun lead de la pub depuis 24 h, ou si un paiement Meta / Finom est refusé, tu reçois un mail et un bandeau rouge s'affiche dans Pac Pac. Activer ici enlève aussi une pause en cours." },
  { id: "alertePannes", groupe: "📧 Mails et rappels pour l'équipe", titre: "🚨 Alerte « page en panne »", quand: "Quand une page du CRM plante chez quelqu'un", detail: "Tu reçois un mail avec la page, la personne et l'heure : un par jour au plus pour la même panne, 5 par jour en tout." },
  { id: "rappelExcelMeta", groupe: "📧 Mails et rappels pour l'équipe", titre: "📈 Rappel « export Excel Meta »", quand: "Le dimanche à 10 h", detail: "Mail sur contact@ pour penser à envoyer à Claude l'export d'Ads Manager, qui met à jour la page « Rentabilité Meta »." },
  { id: "journalAidesMail", groupe: "📧 Mails et rappels pour l'équipe", titre: "📰 Mail « Journal des aides »", quand: "Quand la veille des aides est publiée", detail: "Quand les actualités des aides sont publiées dans la page « Actualités aides », un mail récapitulatif part sur contact@ (une fois par jour)." },
  { id: "relanceLead", groupe: "📧 Mails et rappels pour l'équipe", titre: "🙋 Lead que personne n'a pris", quand: "10 minutes après son arrivée, du lundi au samedi de 9 h à 20 h", detail: "Si personne n'a touché « Je m'en occupe », ni appelé, ni écrit un commentaire, l'équipe reçoit une 2e notification. Une seule fois par lead ; un lead de la nuit est signalé à 9 h." },
  { id: "etiquetteOubliee", groupe: "📧 Mails et rappels pour l'équipe", titre: "🏷️ Étiquette oubliée", quand: "Du lundi au samedi à 18 h 30", detail: "Un client encore en « Nouveau lead » en fin de journée reçoit un commentaire dans sa fiche, et l'équipe une notification. Le premier soir, puis tous les 3 jours, 3 fois au plus. Un client avec un rappel prévu n'est pas signalé." },
  // ── Rangement automatique ──
  { id: "nrpDescendre", groupe: "🧹 Rangement automatique des fiches", titre: "📥 NRP des nouveaux leads", quand: "Chaque jour à 8 h 40", detail: "Un nouveau lead qui ne répond pas reste 2 semaines en haut, dans « Nouveaux leads ». Ensuite il descend tout seul dans le groupe « NRP ». Un client avec un rappel prévu ne bouge pas." },
  { id: "recyclerNrp", groupe: "🧹 Rangement automatique des fiches", titre: "🔁 Matin de Mebarek", quand: "Chaque jour à 9 h", detail: "Remet jusqu'à 30 NRP à rappeler et donne 30 contacts jamais appelés à Mebarek, dans « 1/ Leads Mebarek » (jamais les leads frais). Coupé le 8/12 car sa liste était trop longue." },
  // ── Meta et Praimy ──
  { id: "metaCapi", groupe: "🔗 Meta et Praimy", titre: "📈 Envoi des résultats à Meta", quand: "À chaque lead Facebook, « Intéressé » ou « Signé »", detail: "Dit à Meta quels prospects de la pub deviennent intéressés ou signés, pour que la pub trouve plus de bons clients. Aucun nom complet n'est envoyé." },
  { id: "praimyZoneProfilQuotidien", groupe: "🔗 Meta et Praimy", titre: "🔄 Infos Praimy dans les fiches", quand: "Chaque jour à 6 h 30", detail: "Reprend de Praimy la zone, le profil de revenus et les montants d'aides (CEE, MaPrimeRénov') des clients qui ont un dossier, sans toucher au reste de la fiche." },
  { id: "syncPraimyEtapes", groupe: "🔗 Meta et Praimy", titre: "🧭 Étapes des dossiers Praimy", quand: "Plusieurs fois par jour", detail: "Met à jour la colonne « 🧭 Étape » des clients Praimy d'après l'avancement de leur dossier chez Praimy (une ligne d'historique à chaque changement)." },
  // ── Nuit : sauvegardes ──
  { id: "syncMailboxAuto", groupe: "🌙 Boîte mail et sauvegardes", titre: "📨 Mails de contact@ rangés dans les fiches", quand: "Toutes les 15 min, 6 h – 22 h", detail: "Range les nouveaux mails reçus sur contact@ dans les fiches des clients concernés. Le bouton « Actualiser » du CRM marche toujours, même désactivé." },
  { id: "sauvegardeCrm", groupe: "🌙 Boîte mail et sauvegardes", titre: "💾 Sauvegarde du CRM", quand: "Chaque nuit à 2 h 30", detail: "Copie toutes les fiches et tous les fichiers du CRM en lieu sûr (30 jours gardés) et vérifie que rien ne manque. À laisser activé." },
  { id: "copieFichiersDrive", groupe: "🌙 Boîte mail et sauvegardes", titre: "📁 Fichiers clients copiés dans Google Drive", quand: "Chaque nuit à 3 h 40", detail: "Copie les nouveaux fichiers joints aux fiches dans le Drive « Sauvegardes CRM IP5 », rangés par client. Rien n'est jamais supprimé du Drive." },
  { id: "copieDrive", groupe: "🌙 Boîte mail et sauvegardes", titre: "🗄️ Sauvegarde de la semaine dans Google Drive", quand: "Le dimanche à 4 h 15", detail: "Copie la dernière sauvegarde complète du CRM dans le Drive « Sauvegardes CRM IP5 »." },
  { id: "purgeCorbeille", groupe: "🌙 Boîte mail et sauvegardes", titre: "🗑️ Vidage de la corbeille", quand: "Chaque nuit à 4 h 17", detail: "Supprime pour de bon les fiches restées plus de 30 jours dans la corbeille du CRM, avec leurs fichiers. Désactivé : la corbeille garde tout." },
];
const IDS = new Set(LISTE.map((x) => x.id));
// Valeur du code quand Jonas n'a rien choisi (à tenir à jour avec les constantes ACTIF des fichiers).
const DEFAUT = { recyclerNrp: false };

const ETAT = "crm_automatismes/etat";
const CAPI = "crm_meta_capi_config/reglages";
const ALARME = "crm_boards/alarme_leads";
let cache = { at: 0, actif: {} };

async function lireEtat(db) {
  if (Date.now() - cache.at < 30_000) return cache.actif;
  const s = await db.doc(ETAT).get();
  cache = { at: Date.now(), actif: (s.exists && s.get("actif")) || {} };
  return cache.actif;
}

// Dernier passage de chaque automatisme (affiché dans la page « Automatismes »), au plus une écriture
// par automatisme toutes les 10 minutes. Une erreur ici ne bloque jamais la tâche.
const PASSAGES = "crm_automatismes/passages";
const notes = new Map();
async function noterPassage(db, id) {
  const now = Date.now();
  if (now - (notes.get(id) ?? 0) < 10 * 60_000) return;
  notes.set(id, now);
  await Promise.race([db.doc(PASSAGES).set({ [id]: new Date(now).toISOString() }, { merge: true }), new Promise((r) => setTimeout(r, 3000).unref?.())]).catch(() => {});
}

// Au début de chaque tâche programmée. En cas d'erreur de lecture : la valeur du code.
// noter = false : simple lecture de l'interrupteur, la tâche ne tourne pas vraiment ici.
async function estActif(db, id, defaut = true, noter = true) {
  let actif = defaut;
  try {
    const v = (await lireEtat(db))[id];
    if (typeof v === "boolean") actif = v;
  } catch {
    /* valeur du code */
  }
  if (actif && noter) await noterPassage(db, id).catch(() => {});
  return actif;
}

// Tâches à heure fixe : au-delà de ce nombre d'heures sans passage, la page affiche « en retard ».
const ATTENDU_H = {
  rattraperLeadsFacebook: 4, importerAppelsRobot: 2, smsApresNrp: 50, relanceIncomplets: 16, importerAvisGoogle: 14,
  demandeAvisApresPose: 27, prioritesCommerciales: 27, rappelMail10min: 2, rappelNrp: 27, pushPlanningDemain: 27,
  rapportLundi: 7 * 24 + 3, releverReponsesBulles: 2, alarmeLeads: 13, rappelExcelMeta: 7 * 24 + 3, recyclerNrp: 27, nrpDescendre: 27, etiquetteOubliee: 51, relanceLead: 40,
  praimyZoneProfilQuotidien: 27, syncPraimyEtapes: 27, syncMailboxAuto: 11, sauvegardeCrm: 32, copieFichiersDrive: 32,
  copieDrive: 8 * 24, purgeCorbeille: 32,
};

const estJonas = (request) => {
  const t = request.auth?.token;
  return !!t?.email_verified && JONAS.includes(String(t.email ?? "").toLowerCase());
};

const IDEES = "crm_automatismes_idees";
const IDEE_MAX = 1000;

// Toute l'équipe du CRM voit la liste et peut proposer une idée ;
// seul Jonas peut activer ou désactiver, et marquer une idée « faite ».
function build({ db, onCall, HttpsError, FieldValue, isCrmMember = () => false }) {
  const automatismes = onCall({ region: "europe-west9" }, async (request) => {
    const jonas = estJonas(request);
    if (!jonas && !isCrmMember(request)) throw new HttpsError("permission-denied", "Réservé à l'équipe du CRM.");
    const { action, id, actif, texte } = request.data ?? {};
    const qui = String(request.auth.token.email).toLowerCase();
    const pourJonas = new Set(["basculer", "basculerRegle", "ideeFaite", "ideeRetirer"]);
    if (pourJonas.has(action) && !jonas) throw new HttpsError("permission-denied", "Seul Jonas peut modifier.");

    if (action === "idee") {
      const t = String(texte ?? "").trim();
      if (t.length < 3) throw new HttpsError("invalid-argument", "Écris ton idée.");
      if (t.length > IDEE_MAX) throw new HttpsError("invalid-argument", `${IDEE_MAX} caractères au plus.`);
      const nom = String(request.auth.token.name ?? "").trim() || qui.split("@")[0];
      await db.collection(IDEES).add({ texte: t, par: qui, nom, le: new Date().toISOString(), fait: false });
    } else if (action === "ideeFaite" || action === "ideeRetirer") {
      if (typeof id !== "string" || !id || id.includes("/")) throw new HttpsError("invalid-argument", "Idée inconnue.");
      const ref = db.doc(`${IDEES}/${id}`);
      if (!(await ref.get()).exists) throw new HttpsError("not-found", "Idée introuvable.");
      if (action === "ideeFaite") await ref.update({ fait: actif !== false, faitPar: qui, faitLe: new Date().toISOString() });
      else await ref.update({ retiree: true, retireePar: qui, retireeLe: new Date().toISOString() });
    } else if (action === "basculer") {
      if (!IDS.has(id) || typeof actif !== "boolean") throw new HttpsError("invalid-argument", "Automatisme inconnu.");
      if (id === "metaCapi") {
        // Interrupteur déjà existant des conversions Meta (lu par functions/metaCapi.js).
        await db.doc(CAPI).set({ actif, modifiePar: qui }, { merge: true });
      } else {
        await db.doc(ETAT).set({ actif: { [id]: actif }, modifie: { [id]: { par: qui, le: new Date().toISOString() } } }, { merge: true });
        // Rallumer l'alarme enlève aussi la pause « pub coupée exprès ».
        if (id === "alarmeLeads" && actif) await db.doc(ALARME).set({ pauseJusqu: FieldValue.delete(), pauseLeveePar: qui }, { merge: true });
      }
      cache.at = 0;
    } else if (action === "basculerRegle") {
      if (typeof id !== "string" || !id || typeof actif !== "boolean") throw new HttpsError("invalid-argument", "Règle inconnue.");
      const ref = db.doc(`crm_automations/${id}`);
      if (!(await ref.get()).exists) throw new HttpsError("not-found", "Règle introuvable.");
      await ref.update({ enabled: actif, modifiePar: qui, modifieLe: FieldValue.serverTimestamp() });
    } else if (action !== "liste") {
      throw new HttpsError("invalid-argument", "Action inconnue.");
    }

    cache.at = 0;
    const etat = await lireEtat(db);
    const regles = (await db.collection("crm_automations").get()).docs.map((d) => ({
      id: d.id,
      nom: String(d.get("name") ?? "Sans nom"),
      actif: d.get("enabled") === true,
      fois: Number(d.get("runs") ?? 0),
    }));
    regles.sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
    const [capi, alarme, ideesSnap, passages] = await Promise.all([
      db.doc(CAPI).get(),
      db.doc(ALARME).get(),
      db.collection(IDEES).orderBy("le", "desc").limit(200).get(),
      db.doc(PASSAGES).get(),
    ]);
    const idees = ideesSnap.docs
      .filter((d) => d.get("retiree") !== true)
      .map((d) => ({ id: d.id, texte: String(d.get("texte") ?? ""), nom: String(d.get("nom") ?? ""), le: String(d.get("le") ?? ""), fait: d.get("fait") === true }));
    const pause = Date.parse(String(alarme.get("pauseJusqu") ?? "")) || 0;
    return {
      taches: LISTE.map((x) => {
        const def = DEFAUT[x.id] ?? true;
        let on = typeof etat[x.id] === "boolean" ? etat[x.id] : def;
        let note = "";
        if (x.id === "metaCapi") {
          on = capi.get("actif") === true;
          if (on && !capi.get("token")) note = "Activé, mais aucun jeton Meta n'est enregistré : rien ne part.";
        }
        if (x.id === "alarmeLeads" && on && pause > Date.now()) {
          on = false;
          note = `En pause jusqu'au ${new Date(pause).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })} (« pub coupée exprès »). Activer la relance tout de suite.`;
        }
        const dernier = String(passages.get(x.id) ?? "");
        const max = ATTENDU_H[x.id];
        const enRetard = !!(on && dernier && max && Date.now() - Date.parse(dernier) > max * 3600_000);
        return { ...x, actif: on, note, dernier, enRetard };
      }),
      regles,
      idees,
      peutModifier: jonas,
    };
  });
  return { automatismes };
}

module.exports = build;
module.exports.estActif = estActif;
module.exports.LISTE = LISTE;
module.exports.JONAS = JONAS;
module.exports.ATTENDU_H = ATTENDU_H;
