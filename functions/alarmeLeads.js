const { estActif } = require("./automatismes");
// ── Alarme « pas de lead » (demande de Jonas du 5/12, « go alarme ») ──
// Toutes les 2 heures (8 h – 22 h, Paris) : si aucun lead de la pub (landing du site,
// formulaire Facebook, demande pas finie) n'est arrivé depuis 24 h, ou si un mail de
// paiement refusé (Finom / Meta) arrive dans contact@, on prévient Jonas par mail
// (une fois par jour au plus) et un bandeau rouge s'affiche en haut de Pac Pac.
// Quand les leads reviennent : bandeau retiré et un mail « c'est reparti ».
// État : crm_boards/alarme_leads (lisible par l'équipe ; « pauseJusqu » posé depuis
// le bandeau quand la pub est coupée exprès). ACTIF = false pour couper.
const ACTIF = true;
const DESTINATAIRE = "jonassitbon8@gmail.com";
const H = 3600000;
const SEUIL = 24 * H;

const tms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
// Même découpage que client/src/lib/statsCanaux.ts (leads venus de la pub).
const estPub = (source) => {
  const s = String(source ?? "");
  return /^formulaire-facebook/.test(s) || /^(landing-pac-meta|simulateur-landing)/.test(s) || (/^site \(incomplet\)/i.test(s) && !/whatsapp|reactivation/i.test(s));
};

// Décision pure (testée dans alarmeLeads.test.js).
// leads : [{ source, createdAt, deletedAt }] des 3 derniers jours ; etat : document actuel ;
// paiements : [{ id, sujet }] mails de paiement refusé récents.
function decider({ leads, etat = {}, paiements = [], now }) {
  const pub = leads.filter((l) => !l.deletedAt && estPub(l.source));
  const dernier = pub.reduce((m, l) => Math.max(m, tms(l.createdAt)), 0) || tms(etat.dernierLead) || 0;
  const enPause = tms(etat.pauseJusqu) > now;
  const sansLead = !dernier || now - dernier > SEUIL;
  const dejaVus = new Set(etat.paiementsVus ?? []);
  const nouveauxPaiements = paiements.filter((p) => !dejaVus.has(p.id));
  const active = !enPause && (sansLead || nouveauxPaiements.length > 0 || (!!etat.active && etat.raison === "paiement" && now - tms(etat.depuis) < SEUIL));
  const raison = nouveauxPaiements.length ? "paiement" : sansLead ? "zero_lead" : etat.raison || "";
  const mailDu = active && (nouveauxPaiements.length > 0 || !etat.mailEnvoyeLe || now - tms(etat.mailEnvoyeLe) > 20 * H);
  const reprise = !active && !!etat.active && etat.raison === "zero_lead" && !sansLead && !enPause;
  const heures = dernier ? Math.floor((now - dernier) / H) : null;
  return { active, raison, mailDu, reprise, enPause, dernier, heures, nouveauxPaiements, leads24h: pub.filter((l) => now - tms(l.createdAt) <= SEUIL).length };
}

module.exports = ({ db, logger, onSchedule, google, buildRawMessage, buildBrandedEmailShell, escapeHtmlText, Timestamp, secrets }) => {
  const { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL } = secrets;
  const ref = db.doc("crm_boards/alarme_leads");

  function gmailClient() {
    const o = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
    o.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
    return google.gmail({ version: "v1", auth: o });
  }

  async function paiementsRefuses(gmail) {
    const q = "newer_than:2d (from:finom.me OR from:facebookmail.com OR from:business.facebook.com OR from:meta.com) (refusé OR refusée OR échoué OR échec OR rejeté OR insuffisant OR declined OR failed OR impayé)";
    const r = await gmail.users.messages.list({ userId: "me", q, maxResults: 5 });
    const out = [];
    for (const m of r.data?.messages ?? []) {
      const d = await gmail.users.messages.get({ userId: "me", id: m.id, format: "metadata", metadataHeaders: ["Subject"] });
      out.push({ id: m.id, sujet: (d.data?.payload?.headers ?? []).find((h) => /^subject$/i.test(h.name))?.value ?? "" });
    }
    return out;
  }

  function mail(d) {
    const fr = (t) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }).format(t);
    if (d.reprise)
      return {
        subject: "✅ IP5 · Les leads de la pub reviennent",
        html: buildBrandedEmailShell({
          bodyHtml: `<h2 style="margin:0 0 10px 0;color:#173a5e;">✅ C'est reparti</h2><p>Un lead de la pub est arrivé ${escapeHtmlText(fr(d.dernier))}. L'alarme est retirée de Pac Pac.</p>`,
        }),
      };
    const p = d.nouveauxPaiements[0];
    const corps =
      d.raison === "paiement"
        ? `<p><b>Un paiement a été refusé</b> : « ${escapeHtmlText(p?.sujet ?? "")} » (boîte contact@).</p><p>Si c'est la pub Meta, elle s'arrête tant que le paiement n'est pas passé.</p>`
        : `<p><b>Aucun lead de la pub depuis ${d.heures === null ? "plus de 3 jours" : `${d.heures} heures`}</b>${d.dernier ? ` (dernier : ${escapeHtmlText(fr(d.dernier))})` : ""}.</p>`;
    return {
      subject: d.raison === "paiement" ? "🚨 IP5 · Paiement refusé : la pub risque de s'arrêter" : "🚨 IP5 · Plus aucun lead de la pub depuis 24 h",
      html: buildBrandedEmailShell({
        bodyHtml: `<h2 style="margin:0 0 10px 0;color:#b91c1c;">🚨 Alarme pub</h2>${corps}
          <p><b>Quoi faire :</b></p>
          <ol>
            <li>Ouvrir le Gestionnaire de publicités Meta : regarder si les pubs sont « Actives » et s'il y a un message rouge (paiement, compte).</li>
            <li>Vérifier le moyen de paiement (Facturation) et qu'il y a de l'argent sur le compte Finom.</li>
            <li>Si tu as coupé la pub exprès : dans Pac Pac, clique sur « Pub coupée exprès » sur le bandeau rouge, je ne te préviens plus pendant 7 jours.</li>
          </ol>
          <p style="margin:18px 0 0 0;"><a href="https://adsmanager.facebook.com/" style="display:inline-block;background:#173a5e;color:#fff;text-decoration:none;padding:10px 18px;border-radius:999px;font-weight:bold;font-size:13px;">Ouvrir Meta</a></p>`,
      }),
    };
  }

  async function verifier(now = Date.now()) {
    const [snap, etatSnap] = await Promise.all([
      db.collection("crm_leads").where("createdAt", ">=", Timestamp.fromMillis(now - 72 * H)).select("source", "createdAt", "deletedAt").get(),
      ref.get(),
    ]);
    const etat = etatSnap.data() ?? {};
    const gmail = gmailClient();
    let paiements = [];
    try {
      paiements = await paiementsRefuses(gmail);
    } catch (e) {
      logger.warn("Alarme : recherche des paiements refusés impossible", { err: String(e?.message ?? e).slice(0, 200) });
    }
    const d = decider({ leads: snap.docs.map((x) => x.data()), etat, paiements, now });
    const maj = {
      active: d.active,
      raison: d.active ? d.raison : "",
      verifieLe: new Date(now).toISOString(),
      leads24h: d.leads24h,
      dernierLead: d.dernier ? new Date(d.dernier).toISOString() : etat.dernierLead ?? "",
      heuresSansLead: d.heures,
      paiementsVus: [...new Set([...(etat.paiementsVus ?? []), ...paiements.map((p) => p.id)])].slice(-30),
      ...(d.active && !etat.active ? { depuis: new Date(now).toISOString() } : {}),
      ...(d.nouveauxPaiements.length ? { paiementSujet: d.nouveauxPaiements[0].sujet.slice(0, 200) } : {}),
    };
    if (d.mailDu || d.reprise) {
      const m = mail(d);
      await gmail.users.messages.send({ userId: "me", requestBody: { raw: buildRawMessage({ to: DESTINATAIRE, from: GMAIL_SENDER_EMAIL.value(), subject: m.subject, html: m.html }) } });
      if (d.mailDu) maj.mailEnvoyeLe = new Date(now).toISOString();
      if (d.reprise) maj.mailEnvoyeLe = "";
      logger.info("Alarme pub : mail envoyé", { raison: d.reprise ? "reprise" : d.raison, heures: d.heures });
    }
    await ref.set(maj, { merge: true });
    return d;
  }

  const alarmeLeads = onSchedule(
    { schedule: "13 8-22/2 * * *", timeZone: "Europe/Paris", region: "europe-west9", timeoutSeconds: 120, retryCount: 1,
      secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL] },
    async () => {
      if (!(await estActif(db, "alarmeLeads", ACTIF))) return;
      await verifier();
    },
  );
  return { alarmeLeads };
};
module.exports.decider = decider;
module.exports.estPub = estPub;
