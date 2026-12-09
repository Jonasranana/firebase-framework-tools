// ── ⚡ Automatismes : tout voir et tout couper depuis le CRM (demande de Jonas du 9/12) ──
// Bouton en haut à droite du CRM, visible et utilisable seulement par Jonas (JONAS ci-dessous).
// Deux sortes d'automatismes :
//  1. les tâches programmées du serveur (LISTE) : chacune appelle estActif(db, id, défaut) au début ;
//     l'état choisi par Jonas est dans crm_automatismes/etat (collection fermée aux navigateurs,
//     seul le serveur y lit et écrit). Sans choix enregistré, c'est la valeur du code (ACTIF) qui compte.
//  2. les règles « quand l'étiquette change… » (crm_automations, exécutées par runAutomations).
// Tout passe par la fonction appelable `automatismes`, qui refuse tout autre compte que Jonas.
const JONAS = ["jonassitbon8@gmail.com"];

const LISTE = [
  { id: "prioritesCommerciales", titre: "☀️ Brief des appels du jour", quand: "Chaque jour à 10 h", detail: "Mail à contact@ avec les 5 clients à appeler par personne." },
  { id: "rapportLundi", titre: "📊 Rapport du lundi", quand: "Le lundi à 8 h", detail: "Mail de bilan de la semaine." },
  { id: "rappelMail10min", titre: "⏰ Mail « À rappeler dans 20 min »", quand: "Toutes les 2 minutes", detail: "Prévient la personne qui doit rappeler un client." },
  { id: "rappelNrp", titre: "📞 Mail « NRP à rappeler »", quand: "Chaque jour à 9 h", detail: "Liste des fiches passées en NRP il y a 2 jours." },
  { id: "recyclerNrp", titre: "🔁 Matin de Mebarek (NRP + 30 contacts)", quand: "Chaque jour à 9 h", detail: "Remet des NRP à rappeler et donne 30 contacts à Mebarek." },
  { id: "smsApresNrp", titre: "💬 SMS après 2 NRP", quand: "Toutes les 30 min, lun–sam 9 h–19 h", detail: "SMS au client avec un lien pour choisir un créneau." },
  { id: "relanceIncomplets", titre: "📝 Relance des demandes pas finies", quand: "Toutes les 15 minutes", detail: "SMS au client qui n'a pas fini le formulaire du site." },
  { id: "demandeAvisApresPose", titre: "⭐ Demande d'avis Google après la pose", quand: "Chaque jour à 11 h 07", detail: "E-mail au client 1 à 30 jours après la pose." },
  { id: "alarmeLeads", titre: "🚨 Alarme « pas de lead »", quand: "Toutes les 2 h, 8 h–22 h", detail: "Mail à Jonas si aucun lead de la pub depuis 24 h ou paiement refusé." },
  { id: "importerAppelsRobot", titre: "🤖 Import des appels du robot", quand: "Toutes les 2 minutes", detail: "Remplit le tableau « Appels robot » depuis le Google Sheets." },
  { id: "pushPlanningDemain", titre: "🗓️ Notification du planning de demain", quand: "Chaque jour à 19 h", detail: "Pré-visites et poses du lendemain sur les téléphones." },
  { id: "rappelExcelMeta", titre: "📈 Rappel export Excel Meta", quand: "Le dimanche à 10 h", detail: "Mail pour penser à envoyer l'export d'Ads Manager." },
  { id: "praimyZoneProfilQuotidien", titre: "🔄 Reprise des infos Praimy", quand: "Chaque jour à 6 h 30", detail: "Zone, profil et montants d'aides repris de Praimy." },
];
const IDS = new Set(LISTE.map((x) => x.id));
// Valeur du code quand Jonas n'a rien choisi (à tenir à jour avec les constantes ACTIF des fichiers).
const DEFAUT = { recyclerNrp: false };

const ETAT = "crm_automatismes/etat";
let cache = { at: 0, actif: {} };

async function lireEtat(db) {
  if (Date.now() - cache.at < 30_000) return cache.actif;
  const s = await db.doc(ETAT).get();
  cache = { at: Date.now(), actif: (s.exists && s.get("actif")) || {} };
  return cache.actif;
}

// Au début de chaque tâche programmée. En cas d'erreur de lecture : la valeur du code.
async function estActif(db, id, defaut = true) {
  try {
    const v = (await lireEtat(db))[id];
    return typeof v === "boolean" ? v : defaut;
  } catch {
    return defaut;
  }
}

const estJonas = (request) => {
  const t = request.auth?.token;
  return !!t?.email_verified && JONAS.includes(String(t.email ?? "").toLowerCase());
};

function build({ db, onCall, HttpsError, FieldValue }) {
  const automatismes = onCall({ region: "europe-west9" }, async (request) => {
    if (!estJonas(request)) throw new HttpsError("permission-denied", "Réservé à Jonas.");
    const { action, id, actif } = request.data ?? {};
    const qui = String(request.auth.token.email).toLowerCase();

    if (action === "basculer") {
      if (!IDS.has(id) || typeof actif !== "boolean") throw new HttpsError("invalid-argument", "Automatisme inconnu.");
      await db.doc(ETAT).set({ actif: { [id]: actif }, modifie: { [id]: { par: qui, le: new Date().toISOString() } } }, { merge: true });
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
    return {
      taches: LISTE.map((x) => {
        const def = DEFAUT[x.id] ?? true;
        return { ...x, actif: typeof etat[x.id] === "boolean" ? etat[x.id] : def };
      }),
      regles,
    };
  });
  return { automatismes };
}

module.exports = build;
module.exports.estActif = estActif;
module.exports.LISTE = LISTE;
module.exports.JONAS = JONAS;
