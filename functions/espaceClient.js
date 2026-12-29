// ─────────────────────────────────────────────────────────────────────────
// Espace client (ip5energie.fr/mon-espace), demande de Jonas du 21/12 : le client
// se connecte (Google, e-mail + mot de passe, ou code par SMS), voit où en est son
// projet étape par étape, et dépose son avis d'imposition pour connaître son profil
// d'aides.
// Fermé tant que crm_settings/client_space n'a pas { enabled: true }.
// Lien personnel envoyé dans le mail de bienvenue : /mon-espace?d=<jeton> ; à la
// première connexion, le jeton relie le compte du client à sa fiche (crm_espace/<jeton>,
// serveur seulement). Sans jeton : fiche retrouvée par l'e-mail vérifié ou le téléphone.
// Personne trouvé (demande de Jonas du 21/12) : le dossier est créé tout de suite dans
// Pac Pac (« Nouveaux leads », source « espace-client »), une seule fois par compte.
// Chaque passage du client est noté sur la fiche (espaceClient) : l'équipe voit dans
// la fiche ce qu'il voit.
// Le client ne voit jamais les notes internes ni les autres clients.
// ─────────────────────────────────────────────────────────────────────────
const crypto = require("node:crypto");
const { buildClientView } = require("./clientSpace");
const { estCompteDemo } = require("./compteDemo");

const BUCKET = "kachoto-7554c.firebasestorage.app";
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const nouveauJeton = () => Array.from(crypto.randomBytes(24), (b) => ALPHA[b % ALPHA.length]).join("");
const JETON_OK = /^[A-Za-z0-9]{24}$/;
const MAX_OCTETS = 8 * 1024 * 1024;
const TYPES = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/heic": "heic", "image/webp": "webp" };

// Plafonds de revenus (revenu fiscal de référence) : [Bleu, Jaune, Violet] pour 1 à 5 personnes ; au-delà de 5, + par
// personne. Une table par année, copie exacte de client/src/lib/plafonds.json ; elle change seule au 1er janvier (Paris).
const PLAFONDS = require("./plafonds.json");
const seuilsDe = (quand) => {
  const annee = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric" }).format(quand);
  const annees = Object.keys(PLAFONDS).sort();
  return PLAFONDS[annees.filter((a) => a <= annee).pop() ?? annees[0]];
};
const IDF = ["75", "77", "78", "91", "92", "93", "94", "95"];
const PROFILS = {
  bleu: { nom: "Bleu", couleur: "#2563EB", libelle: "revenus très modestes", crm: "🔵 Bleu" },
  jaune: { nom: "Jaune", couleur: "#F59E0B", libelle: "revenus modestes", crm: "🟡 Jaune" },
  violet: { nom: "Violet", couleur: "#7C3AED", libelle: "revenus intermédiaires", crm: "🟣 Violet" },
  rose: { nom: "Rose", couleur: "#EC4899", libelle: "revenus supérieurs", crm: "🌸 Rose" },
};

const departementDe = (cp) => {
  const s = String(cp ?? "").trim().toUpperCase();
  if (/^2[AB]/.test(s)) return s.slice(0, 2);
  return /^\d{2}/.test(s) ? s.slice(0, 2) : "";
};

function profilDe({ rfr, foyer, departement }, quand = new Date()) {
  const r = Number(rfr);
  const n = Math.round(Number(foyer));
  if (!(r >= 0) || !(n >= 1) || !departement) return null;
  const t = seuilsDe(quand)[IDF.includes(departement) ? "idf" : "hors"];
  const ligne = t.base[Math.min(n, 5) - 1].map((v, i) => v + Math.max(0, n - 5) * t.plus[i]);
  const cle = r <= ligne[0] ? "bleu" : r <= ligne[1] ? "jaune" : r <= ligne[2] ? "violet" : "rose";
  return { cle, ...PROFILS[cle] };
}

const phoneKeyOf = (raw) => {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.startsWith("33") && d.length === 11) d = "0" + d.slice(2);
  return d;
};
const prenomDe = (nom) => {
  const p = String(nom ?? "").trim().split(/\s+/)[0] ?? "";
  return /\d|@/.test(p) ? "" : p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
};

// Étapes vues par le client : demande, avis d'imposition, appel de Carole, pré-visite,
// installation, mise en service. L'avancement vient de la fiche (clientSpace.js).
// Lien de suivi du dossier chez notre partenaire (repris de Praimy, ou collé par l'équipe dans la fiche).
function lienSuiviDe(lead) {
  const v = String(lead.fields?.lienSuiviPraimy ?? "").trim();
  return /^https:\/\/[^\s"<>]+$/i.test(v) ? v : "";
}

function etapesDe(lead, avisRecu) {
  const v = buildClientView(lead);
  const i = v.currentIndex; // 0 étude, 1 dossier, 2 visite, 3 pose, 4 terminé
  const dateVt = v.stages[2]?.date;
  const creneau = String(lead.fields?.creneauAppel ?? "").trim();
  // L'espace sert au début du projet (jusqu'à la pré-visite) : ensuite le client
  // reçoit le lien de suivi de notre partenaire, qui suit le dossier jusqu'à la pose.
  const e = [
    { cle: "demande", titre: "Votre demande", texte: "Nous avons bien reçu votre demande de pompe à chaleur.", fait: true },
    { cle: "avis", titre: "Votre avis d'imposition", texte: "Il fixe le montant de vos aides.", fait: avisRecu || i >= 1 },
    {
      cle: "appel",
      titre: "L'appel de Carole",
      texte: creneau && i < 1 ? `Prévu : ${creneau.charAt(0).toLowerCase() + creneau.slice(1)}. 5 minutes pour préparer la pré-visite.` : "5 minutes pour préciser votre projet et fixer la pré-visite.",
      fait: i >= 1,
    },
    { cle: "visite", titre: "La pré-visite gratuite", texte: "Un technicien vient voir votre logement et valide la pompe à chaleur adaptée.", fait: i >= 3, date: dateVt },
    {
      cle: "suivi",
      titre: "Votre lien de suivi personnel",
      texte: lienSuiviDe(lead)
        ? "Votre lien de suivi est prêt : suivez votre dossier en direct jusqu'à la pose. Les aides sont déduites de votre devis."
        : "Après la pré-visite, vous recevez un lien pour suivre votre dossier en direct jusqu'à la pose. Les aides sont déduites de votre devis.",
      fait: i >= 3 || !!lienSuiviDe(lead),
    },
  ];
  const k = e.findIndex((x) => !x.fait);
  return e.map((x, j) => ({ ...x, etat: x.fait ? "fait" : j === k ? "en_cours" : "a_venir" }));
}

module.exports = ({ db, logger, FieldValue, onCall, HttpsError, getStorage }) => {
  async function ouvert() {
    const f = await db.doc("crm_settings/client_space").get();
    return f.exists && f.get("enabled") === true;
  }

  // Lien personnel du mail de bienvenue (créé une seule fois par fiche).
  async function jetonEspace(leadId) {
    const deja = await db.collection("crm_espace").where("leadId", "==", leadId).limit(1).get();
    if (!deja.empty) return deja.docs[0].id;
    const jeton = nouveauJeton();
    await db.doc(`crm_espace/${jeton}`).create({ leadId, creeLe: FieldValue.serverTimestamp(), uids: [] });
    return jeton;
  }

  const valide = (d) => d.exists && !d.get("deletedAt") && (!d.get("board") || d.get("board") === "leads");
  const plusRecent = (docs) =>
    docs.filter(valide).sort((a, b) => Number(b.get("createdAt")?.toMillis?.() ?? 0) - Number(a.get("createdAt")?.toMillis?.() ?? 0))[0] ?? null;

  async function trouverFiche(request) {
    const uid = request.auth?.uid;
    if (!uid) throw new HttpsError("unauthenticated", "Connectez-vous pour ouvrir votre espace.");
    const t = request.auth.token ?? {};
    const jeton = String(request.data?.jeton ?? "");
    if (JETON_OK.test(jeton)) {
      const lien = await db.doc(`crm_espace/${jeton}`).get();
      if (lien.exists && lien.get("off") !== true) {
        const ref = db.doc(`crm_leads/${lien.get("leadId")}`);
        const fiche = await ref.get();
        if (valide(fiche)) {
          if (!(fiche.get("espaceUids") ?? []).includes(uid)) {
            await ref.update({ espaceUids: FieldValue.arrayUnion(uid) });
            await lien.ref.update({ uids: FieldValue.arrayUnion(uid), relieLe: FieldValue.serverTimestamp() });
          }
          return await ref.get();
        }
      }
    }
    const parUid = await db.collection("crm_leads").where("espaceUids", "array-contains", uid).limit(5).get();
    let f = plusRecent(parUid.docs);
    if (f) return f;
    if (t.email && t.email_verified) {
      const q = await db.collection("crm_leads").where("email", "==", String(t.email).toLowerCase()).limit(10).get();
      f = plusRecent(q.docs);
    }
    if (!f && t.phone_number) {
      const k = phoneKeyOf(t.phone_number);
      const variantes = [k, `+33${k.slice(1)}`, `${k.slice(0, 2)} ${k.slice(2, 4)} ${k.slice(4, 6)} ${k.slice(6, 8)} ${k.slice(8, 10)}`];
      const [a, b] = await Promise.all([
        db.collection("crm_leads").where("phoneKey", "==", k).limit(10).get(),
        db.collection("crm_leads").where("phone", "in", variantes).limit(10).get(),
      ]);
      f = plusRecent([...a.docs, ...b.docs]);
    }
    if (f && !(f.get("espaceUids") ?? []).includes(uid)) await f.ref.update({ espaceUids: FieldValue.arrayUnion(uid) });
    return f;
  }

  function vueDe(fiche) {
    const l = fiche.data();
    const f = l.fields ?? {};
    const cats = l.docCats ?? [];
    const avis = l.espaceAvis ?? null;
    const avisRecu = !!avis || cats.includes("Avis d'imposition");
    const cp = String(l.postalCode ?? f.codePostal ?? "").trim();
    const foyer = Number(f.foyerCalc ?? parseInt(String(f.foyerSite ?? l.householdSize ?? ""), 10)) || null;
    const surface = parseInt(String(f.surface ?? l.surface ?? "").replace(/\D+/g, " ").trim().split(" ")[0] ?? "", 10) || 110;
    return {
      prenom: prenomDe(l.name),
      surface: Math.min(Math.max(surface, 50), 250),
      codePostal: cp,
      foyer,
      avis: avis ? { recu: true, le: avis.le ?? "", profil: avis.profil ?? null } : { recu: avisRecu, profil: null },
      creneau: String(f.creneauAppel ?? "").trim(),
      appelFait: buildClientView(l).currentIndex >= 1,
      lienSuivi: lienSuiviDe(l),
      manque: { nom: !String(l.name ?? "").trim(), tel: !String(l.phone ?? "").trim() },
      etapes: etapesDe(l, avisRecu),
    };
  }

  // Téléphone du compte (+33612345678) → « 06 12 34 56 78 ».
  const telLisible = (e164) => {
    const d = String(e164 ?? "").replace(/\D/g, "");
    const n = d.startsWith("33") ? `0${d.slice(2)}` : d;
    return /^0\d{9}$/.test(n) ? n.replace(/(\d{2})(?=\d)/g, "$1 ").trim() : "";
  };

  // Pas de dossier : on le crée (identifiant lié au compte, donc jamais deux fois).
  async function creerFiche(request) {
    const uid = request.auth.uid;
    const t = request.auth.token ?? {};
    const ref = db.doc(`crm_leads/espace_${uid.replace(/[^A-Za-z0-9]/g, "").slice(0, 40)}`);
    const le = new Date().toISOString();
    const email = t.email ? String(t.email).toLowerCase() : "";
    const phone = telLisible(t.phone_number);
    const moyen = t.firebase?.sign_in_provider === "google.com" ? "Google" : t.phone_number ? "code SMS" : "e-mail";
    try {
      await ref.create({
        name: String(t.name ?? "").trim().slice(0, 80),
        phone,
        email,
        postalCode: "",
        city: "",
        type: "PAC",
        source: "espace-client",
        projet: "Pompe à chaleur",
        status: "nouveau_lead",
        group: "nouveaux",
        rappelLe: "",
        fields: { typeDemande: "Espace client" },
        details: {},
        espaceUids: [uid],
        espaceClient: { premiere: le, derniere: le, visites: 1, moyen },
        notes: [
          {
            id: Math.random().toString(36).slice(2, 10),
            text: `🏠 Nouveau client : il a créé son espace client sur le site (${moyen}), sans dossier existant.${phone ? "" : " Pas encore de téléphone : il peut le donner dans son espace."}`,
            by: "automation",
            at: le,
            kind: "note",
          },
        ],
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: "espace client",
      });
      logger.info("Dossier créé depuis l'espace client", { leadId: ref.id, moyen });
    } catch (err) {
      if (err.code !== 6) throw err;
    }
    return ref.get();
  }

  // Passage du client : noté sur la fiche (au plus une fois toutes les 15 minutes).
  async function noterVisite(fiche) {
    const e = fiche.get("espaceClient") ?? {};
    const now = Date.now();
    if (e.derniere && now - Date.parse(e.derniere) < 15 * 60000) return;
    const le = new Date(now).toISOString();
    const maj = { "espaceClient.derniere": le, "espaceClient.visites": FieldValue.increment(1) };
    if (!e.premiere) {
      maj["espaceClient.premiere"] = le;
      maj.notes = FieldValue.arrayUnion({ id: Math.random().toString(36).slice(2, 10), text: "🏠 Le client a ouvert son espace client.", by: "automation", at: le, kind: "note" });
    }
    await fiche.ref.update(maj).catch((err) => logger.warn("Passage espace client non noté", { leadId: fiche.id, error: err.message }));
  }

  const espaceClient = onCall({ region: "europe-west9", memory: "512MiB", maxInstances: 5 }, async (request) => {
    if (!(await ouvert())) return { ouvert: false };
    if (estCompteDemo(request)) throw new HttpsError("permission-denied", "Compte de démonstration : aucun accès aux vraies données.");
    const action = String(request.data?.action ?? "voir");
    let fiche = await trouverFiche(request);
    if (!fiche) fiche = await creerFiche(request);
    if (!fiche?.exists) return { ouvert: true, vue: null };

    if (action === "voir") {
      await noterVisite(fiche);
      return { ouvert: true, vue: vueDe(fiche) };
    }

    // Le client complète son nom ou son téléphone (seulement s'ils manquent sur la fiche).
    if (action === "coordonnees") {
      const l = fiche.data();
      const nom = String(request.data?.nom ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
      const chiffres = String(request.data?.tel ?? "").replace(/\D/g, "");
      const tel = telLisible(chiffres.startsWith("0") ? `33${chiffres.slice(1)}` : chiffres);
      const maj = {};
      if (nom && !String(l.name ?? "").trim()) maj.name = nom;
      if (chiffres && !tel) throw new HttpsError("invalid-argument", "Numéro de téléphone invalide.");
      if (tel && !String(l.phone ?? "").trim()) maj.phone = tel;
      if (Object.keys(maj).length) {
        const le = new Date().toISOString();
        maj.updatedAt = FieldValue.serverTimestamp();
        maj.updatedBy = "espace client";
        maj.notes = FieldValue.arrayUnion({ id: Math.random().toString(36).slice(2, 10), text: `🏠 Le client a complété son espace client : ${[maj.name ? "nom" : "", maj.phone ? "téléphone" : ""].filter(Boolean).join(" et ")}.`, by: "automation", at: le, kind: "note" });
        await fiche.ref.update(maj);
      }
      return { ouvert: true, vue: vueDe(await fiche.ref.get()) };
    }

    if (action === "avis") {
      const d = request.data ?? {};
      const type = String(d.type ?? "");
      const ext = TYPES[type];
      if (!ext) throw new HttpsError("invalid-argument", "Envoyez une photo ou un PDF.");
      const buf = Buffer.from(String(d.b64 ?? ""), "base64");
      if (!buf.length || buf.length > MAX_OCTETS) throw new HttpsError("invalid-argument", "Fichier vide ou trop lourd (8 Mo au plus).");
      const rfr = Math.round(Number(String(d.rfr ?? "").replace(/[\s ]/g, "")));
      const foyer = Math.round(Number(d.foyer));
      const cp = String(d.codePostal ?? "").trim();
      if (!(rfr >= 0 && rfr < 10000000)) throw new HttpsError("invalid-argument", "Revenu fiscal de référence illisible.");
      if (!(foyer >= 1 && foyer <= 12)) throw new HttpsError("invalid-argument", "Nombre de personnes illisible.");
      if (!/^(\d{5}|2[AB]\d{3})$/i.test(cp)) throw new HttpsError("invalid-argument", "Code postal illisible.");
      const profil = profilDe({ rfr, foyer, departement: departementDe(cp) });

      const l = fiche.data();
      const path = `crm/leads/${fiche.id}/${Date.now()}_avis-imposition-espace-client.${ext}`;
      const token = crypto.randomUUID();
      await getStorage().bucket(BUCKET).file(path).save(buf, { contentType: type, metadata: { metadata: { firebaseStorageDownloadTokens: token } } });
      const url = `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
      await db.collection("crm_documents").add({
        ownerType: "lead",
        ownerId: fiche.id,
        ownerName: String(l.name ?? ""),
        name: `Avis d'imposition (espace client).${ext}`,
        category: "Avis d'imposition",
        size: buf.length,
        contentType: type,
        path,
        url,
        source: "espace-client",
        uploadedBy: "client (espace client)",
        createdAt: FieldValue.serverTimestamp(),
      });
      const le = new Date().toISOString();
      const fields = { ...(l.fields ?? {}) };
      const maj = {
        espaceAvis: { le, profil: profil ? { cle: profil.cle, nom: profil.nom, couleur: profil.couleur, libelle: profil.libelle } : null, rfr, foyer },
        docCats: FieldValue.arrayUnion("Avis d'imposition"),
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: "espace client",
        notes: FieldValue.arrayUnion({
          id: Math.random().toString(36).slice(2, 10),
          text: `📄 Avis d'imposition déposé par le client dans son espace (revenu fiscal indiqué : ${rfr.toLocaleString("fr-FR")} €, ${foyer} pers.${profil ? `, profil ${profil.nom}` : ""}). À vérifier sur le document.`,
          by: "automation",
          at: le,
          kind: "note",
        }),
      };
      // On ne remplace jamais une valeur déjà saisie par l'équipe.
      if (!String(fields.revenuFiscal ?? "").trim()) maj["fields.revenuFiscal"] = String(rfr);
      if (!String(fields.foyerCalc ?? "").trim()) maj["fields.foyerCalc"] = String(foyer);
      if (!String(l.postalCode ?? "").trim()) maj.postalCode = cp;
      await fiche.ref.update(maj);
      logger.info("Avis d'imposition déposé depuis l'espace client", { leadId: fiche.id, profil: profil?.cle ?? "" });
      return { ouvert: true, profil, vue: vueDe(await fiche.ref.get()) };
    }

    // Lien « choisir l'heure de l'appel » (crm_creneau, même page que le mail et le SMS).
    if (action === "rdv") {
      const l = fiche.data();
      if (String(l.fields?.creneauAppel ?? "").trim() || buildClientView(l).currentIndex >= 1) return { ouvert: true, jeton: null };
      const deja = await db.collection("crm_creneau").where("leadId", "==", fiche.id).get();
      const libre = deja.docs.find((d) => !d.get("creneau") && Date.now() - Date.parse(d.get("creeLe") || "") < 6 * 86400000);
      if (libre) return { ouvert: true, jeton: libre.id };
      const jeton = nouveauJeton().slice(0, 24);
      await db.doc(`crm_creneau/${jeton}`).create({ leadId: fiche.id, creeLe: new Date().toISOString(), origine: "espace" });
      return { ouvert: true, jeton };
    }

    throw new HttpsError("invalid-argument", "Action inconnue.");
  });

  return { espaceClient, jetonEspace, ouvert };
};

module.exports.profilDe = profilDe;
module.exports.departementDe = departementDe;
module.exports.etapesDe = etapesDe;
