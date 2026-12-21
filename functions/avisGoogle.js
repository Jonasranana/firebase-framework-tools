const { estActif } = require("./automatismes");
// ── ⭐ Vrais avis Google sur le site (demande de Jonas du 15/12) ──
// Google envoie sur contact@ un mail « <Nom> a laissé un avis sur IP5 ÉNERGIE » avec la note
// et le texte. Toutes les 6 heures, importerAvisGoogle lit ces mails et range chaque avis dans
// site_avis/<id du mail> (collection fermée aux navigateurs). avisSite renvoie au site les avis
// de 4 ou 5 étoiles avec un texte, laissés par des clients (pas par l'équipe). Le site indique
// que c'est une sélection et renvoie vers la page Google. Rien n'est inventé ni modifié.
const ACTIF = true;
const MIN_NOTE = 4;
const EQUIPE = /sitbon|mebarek|mebarouk|\bloan\b|ip5/i;

// Lecture d'un mail de Google (fonction pure, testée dans avisGoogle.test.js).
function lireAvis(sujet, texte) {
  const nom = (/^(.+?) a laissé un avis sur/i.exec(String(sujet || "")) || [])[1]?.trim() || "";
  const note = Number((/avis avec (\d) étoile/i.exec(texte || "") || [])[1]) || 0;
  if (!nom || !note) return null;
  const lignes = String(texte || "").split(/\r?\n/).map((l) => l.trim());
  // Le nom complet est sur sa propre ligne après « Lire l'avis » ; le texte suit, jusqu'à « Répondre aux avis ».
  const iLire = lignes.findIndex((l) => /^Lire l'avis/i.test(l));
  const iRep = lignes.findIndex((l, i) => i > iLire && /^Répondre aux avis/i.test(l));
  const bloc = lignes.slice(iLire + 1, iRep < 0 ? undefined : iRep).filter((l) => l && !/^<https?:/.test(l));
  const nomComplet = bloc[0] || nom;
  const corps = bloc.slice(1).filter((l) => !/n'a laissé qu'une note/i.test(l)).join(" ").replace(/\s+/g, " ").trim();
  const mots = nomComplet.split(/\s+/).filter(Boolean);
  const affiche = mots.length > 1 ? `${mots[0]} ${mots[mots.length - 1][0].toUpperCase()}.` : mots[0] || nom;
  return { nom: affiche, note, texte: corps.slice(0, 600), equipe: EQUIPE.test(nomComplet) || EQUIPE.test(nom) };
}

// Ce que voit le site (fonction pure).
function pourSite(avis) {
  return avis
    .filter((a) => !a.equipe && a.note >= MIN_NOTE && a.texte)
    .sort((a, b) => (b.le || 0) - (a.le || 0))
    .slice(0, 6)
    .map(({ nom, note, texte, le }) => ({ nom, note, texte, le }));
}

const corpsTexte = (payload) => {
  const parts = [payload];
  while (parts.length) {
    const p = parts.shift();
    if (!p) continue;
    if (p.mimeType === "text/plain" && p.body?.data) return Buffer.from(p.body.data, "base64url").toString("utf8");
    parts.push(...(p.parts || []));
  }
  return "";
};

module.exports = ({ db, logger, onSchedule, onRequest, google, secrets }) => {
  const { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN } = secrets;
  const gmailClient = () => {
    const o = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
    o.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
    return google.gmail({ version: "v1", auth: o });
  };

  const importerAvisGoogle = onSchedule(
    { schedule: "17 */6 * * *", timeZone: "Europe/Paris", region: "europe-west9", secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN], timeoutSeconds: 120 },
    async () => {
      if (!(await estActif(db, "importerAvisGoogle", ACTIF))) return;
      const gmail = gmailClient();
      const r = await gmail.users.messages.list({ userId: "me", q: 'from:businessprofile-noreply@google.com subject:"a laissé un avis"', maxResults: 50 });
      let nouveaux = 0;
      for (const m of r.data.messages || []) {
        const ref = db.collection("site_avis").doc(m.id);
        if ((await ref.get()).exists) continue;
        const d = await gmail.users.messages.get({ userId: "me", id: m.id, format: "full" });
        const sujet = (d.data.payload?.headers || []).find((h) => h.name === "Subject")?.value || "";
        const a = lireAvis(sujet, corpsTexte(d.data.payload));
        if (!a) continue;
        await ref.set({ ...a, le: Number(d.data.internalDate) || Date.now() });
        nouveaux++;
      }
      logger.info("avis Google importés", { nouveaux });
    },
  );

  let cache = { at: 0, data: null };
  const avisSite = onRequest({ region: "europe-west9", cors: true, maxInstances: 3, timeoutSeconds: 30 }, async (req, res) => {
    try {
      if (!cache.data || Date.now() - cache.at > 10 * 60_000) {
        const snap = await db.collection("site_avis").get();
        cache = { at: Date.now(), data: { avis: pourSite(snap.docs.map((x) => x.data())) } };
      }
      res.set("Cache-Control", "public, max-age=600");
      res.json(cache.data);
    } catch (e) {
      logger.error("avisSite", e);
      res.json({ avis: [] });
    }
  });

  return { importerAvisGoogle, avisSite };
};
module.exports.lireAvis = lireAvis;
module.exports.pourSite = pourSite;
