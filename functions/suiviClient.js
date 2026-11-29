// ─────────────────────────────────────────────────────────────────────────
// Lien de suivi du client (« Où en est mon dossier ? ») : ip5energie.fr/suivi/<jeton>.
// Sans mot de passe : le jeton (24 caractères au hasard) est le secret. Il est créé
// à la demande par l'équipe depuis la fiche Pac Pac (creerLienSuivi) puis envoyé au
// client par le commercial lui-même (SMS / WhatsApp préparés, rien ne part tout seul).
// Le client ne voit que les étapes, les pièces attendues et son conseiller (clientSpace.js),
// jamais les notes internes. Correspondance jeton → fiche : crm_suivi/{jeton} (serveur seulement).
// ─────────────────────────────────────────────────────────────────────────
const crypto = require("node:crypto");
const { buildClientView } = require("./clientSpace");

module.exports = ({ db, logger, FieldValue, onCall, onRequest, HttpsError, isCrmMember }) => {
  const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const nouveauJeton = () => Array.from(crypto.randomBytes(24), (b) => ALPHA[b % ALPHA.length]).join("");

  const creerLienSuivi = onCall({ region: "europe-west9" }, async (request) => {
    if (!isCrmMember(request)) throw new HttpsError("permission-denied", "Accès refusé.");
    const leadId = String(request.data?.leadId ?? "");
    if (!/^[\w-]{3,80}$/.test(leadId)) throw new HttpsError("invalid-argument", "Fiche inconnue.");
    const ref = db.doc(`crm_leads/${leadId}`);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpsError("not-found", "Fiche introuvable.");
    let jeton = String(snap.get("suiviToken") ?? "");
    if (!jeton) {
      jeton = nouveauJeton();
      await db.doc(`crm_suivi/${jeton}`).create({ leadId, creeLe: FieldValue.serverTimestamp(), creePar: String(request.auth?.token?.email ?? "") });
      await ref.update({ suiviToken: jeton });
    }
    const s = (await db.doc(`crm_suivi/${jeton}`).get()).data() ?? {};
    return { jeton, vues: Number(s.vues ?? 0), vuLe: s.vuLe?.toDate?.().toISOString() ?? "" };
  });

  const voirSuivi = onRequest({ region: "europe-west9", cors: true, maxInstances: 3 }, async (req, res) => {
    try {
      if (req.method !== "POST") return void res.status(204).send("");
      let b = req.body;
      if (typeof b === "string") b = JSON.parse(b || "{}");
      else if (Buffer.isBuffer(b)) b = JSON.parse(b.toString("utf8") || "{}");
      const jeton = String(b?.jeton ?? "");
      if (!/^[A-Za-z0-9]{24}$/.test(jeton)) return void res.status(404).json({});
      const lien = db.doc(`crm_suivi/${jeton}`);
      const l = await lien.get();
      if (!l.exists || l.get("off") === true) return void res.status(404).json({});
      const lead = (await db.doc(`crm_leads/${l.get("leadId")}`).get()).data();
      if (!lead || lead.deletedAt || lead.suiviToken !== jeton) return void res.status(404).json({});
      await lien.update({ vues: FieldValue.increment(1), vuLe: FieldValue.serverTimestamp() }).catch(() => {});
      res.status(200).json({ view: buildClientView(lead) });
    } catch (e) {
      logger.warn("voirSuivi", { error: e.message });
      res.status(500).json({});
    }
  });

  return { creerLienSuivi, voirSuivi };
};
