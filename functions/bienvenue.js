// ─────────────────────────────────────────────────────────────────────────
// Mail de bienvenue d'un nouveau lead (site ou formulaire Facebook), demande de
// Jonas du 21/12 : plus beau, des photos de pompes à chaleur (pas d'installateur
// souriant), ce que la PAC apporte en quelques mots, Carole qui rappelle, un appel
// de 5 minutes pour tout organiser de A à Z, et en bas le lien vers l'espace client.
// Images hébergées sur le site (client/public/images/email/).
// Fonctions pures : testées par bienvenue.test.js, sans réseau.
// ─────────────────────────────────────────────────────────────────────────
const SITE_URL = "https://ip5energie.fr";
// MaPrimeRénov' ne finance plus les pompes à chaleur à partir du 1/1/2027 :
// le bloc « avant le 31 décembre » disparaît tout seul à cette date (heure de Paris).
const FIN_MPR = Date.parse("2026-12-31T23:00:00Z");

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// « jean-pierre DUPONT » → « Jean-Pierre »
function prenomDe(nom) {
  const p = String(nom ?? "").trim().split(/\s+/)[0] ?? "";
  if (!p || /\d|@/.test(p)) return "";
  return p
    .toLowerCase()
    .replace(/(^|[-'’])(\p{L})/gu, (_, sep, l) => sep + l.toUpperCase())
    .slice(0, 40);
}

const sujetBienvenue = (prenom) =>
  prenom ? `${prenom}, votre projet de pompe à chaleur est bien enregistré` : "Votre projet de pompe à chaleur est bien enregistré";

function htmlBienvenue({ prenom = "", lienEspace = "", lienCreneau = "", maintenant = Date.now(), contactEmail = "contact@ip5energie.com" } = {}) {
  const NAVY = "#0f2a47";
  const BLEU = "#173a5e";
  const TEINTE = "#eef4fa";
  const ORANGE = "#f97316";
  const img = (f) => `${SITE_URL}/images/email/${f}`;
  const bonjour = prenom ? `Bonjour ${esc(prenom)},` : "Bonjour,";
  const avantFin = maintenant < FIN_MPR;

  const atout = (icone, titre, texte) => `
          <tr>
            <td width="44" valign="top" style="padding:8px 0;">
              <div style="width:34px; height:34px; border-radius:10px; background:${TEINTE}; text-align:center; line-height:34px; font-size:17px;">${icone}</div>
            </td>
            <td valign="top" style="padding:8px 0 8px 8px; font-size:14px; line-height:1.5; color:#334155;">
              <strong style="color:${NAVY};">${titre}</strong><br/>${texte}
            </td>
          </tr>`;

  const photo = (fichier, legende) => `
            <td width="50%" valign="top" style="padding:6px;">
              <img src="${img(fichier)}" width="264" alt="${esc(legende)}" style="display:block; width:100%; height:auto; border-radius:12px;" />
              <p style="margin:6px 0 0 0; font-size:12px; color:#64748b; text-align:center;">${legende}</p>
            </td>`;

  const urgence = avantFin
    ? `
  <tr>
    <td style="padding:8px 28px 4px 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff7ed; border:1px solid #fed7aa; border-radius:14px;">
        <tr><td style="padding:14px 16px; font-size:14px; line-height:1.55; color:#7c2d12;">
          ⏳ <strong>À savoir :</strong> MaPrimeRénov' ne financera plus les pompes à chaleur à partir du 1er&nbsp;janvier.
          Plus votre dossier est lancé tôt, mieux c'est : c'est pour cela que Carole vous appelle rapidement.
        </td></tr>
      </table>
    </td>
  </tr>`
    : "";

  const espace = lienEspace
    ? `
  <tr>
    <td style="padding:8px 28px 8px 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${TEINTE}; border-radius:16px;">
        <tr><td style="padding:20px 20px 22px 20px; text-align:center;">
          <p style="margin:0 0 4px 0; font-size:16px; font-weight:bold; color:${NAVY};">Envie d'avancer avant son appel&nbsp;?</p>
          <p style="margin:0 0 16px 0; font-size:14px; line-height:1.55; color:#475569;">
            Ouvrez votre espace client : déposez votre avis d'imposition en 2 minutes
            et découvrez tout de suite votre profil d'aides.
          </p>
          <a href="${esc(lienEspace)}" style="display:inline-block; background:${BLEU}; color:#ffffff; font-size:15px; font-weight:bold; text-decoration:none; padding:14px 26px; border-radius:999px;">
            Ouvrir mon espace client&nbsp;→
          </a>
          <p style="margin:14px 0 0 0; font-size:12px; line-height:1.5; color:#64748b;">
            Après la pré-visite, vous recevrez un lien de suivi personnel pour suivre votre dossier jusqu'à la pose.
          </p>
        </td></tr>
      </table>
    </td>
  </tr>`
    : `
  <tr>
    <td style="padding:8px 28px 8px 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${TEINTE}; border-radius:16px;">
        <tr><td style="padding:18px 20px; font-size:14px; line-height:1.55; color:#475569;">
          <strong style="color:${NAVY};">Envie d'avancer avant son appel&nbsp;?</strong>
          Envoyez-nous la première page de votre dernier avis d'imposition à
          <a href="mailto:${esc(contactEmail)}" style="color:${BLEU}; font-weight:bold;">${esc(contactEmail)}</a> :
          c'est lui qui fixe le montant de vos aides.
        </td></tr>
      </table>
    </td>
  </tr>`;

  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/></head>
<body style="margin:0; padding:0; background:#f1f5f9; font-family:Arial,Helvetica,sans-serif;">
<div style="display:none; max-height:0; overflow:hidden;">Carole, votre conseillère, vous appelle très bientôt pour organiser votre projet.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9; padding:24px 0;">
<tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px; width:100%; background:#ffffff; border-radius:22px; overflow:hidden; border:1px solid #e2e8f0;">

  <tr>
    <td style="padding:20px 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td align="left" valign="middle"><img src="${img("logo-ip5-energie.png")}" width="140" alt="IP5 Énergie" style="display:block; height:auto;" /></td>
        <td align="right" valign="middle"><span style="display:inline-block; background:${TEINTE}; color:${BLEU}; font-size:12px; font-weight:bold; padding:6px 12px; border-radius:999px;">🇫🇷 Entreprise française</span></td>
      </tr></table>
    </td>
  </tr>

  <tr>
    <td style="padding:0 28px;">
      <img src="${img("pac-jardin.jpg")}" width="544" alt="Pompe à chaleur installée dans un jardin" style="display:block; width:100%; height:auto; border-radius:16px;" />
    </td>
  </tr>

  <tr>
    <td style="padding:26px 28px 6px 28px; color:${NAVY};">
      <p style="margin:0 0 10px 0; font-size:22px; font-weight:bold; line-height:1.3;">${bonjour}<br/>votre demande est bien arrivée&nbsp;! 🎉</p>
      <p style="margin:0; font-size:15px; line-height:1.6; color:#334155;">
        Merci de votre confiance. Bonne nouvelle : votre pompe à chaleur peut être financée
        <strong style="color:${BLEU};">jusqu'à 100&nbsp;%</strong> grâce aux aides à la rénovation énergétique*.
      </p>
    </td>
  </tr>

  <tr>
    <td style="padding:18px 28px 4px 28px;">
      <p style="margin:0 0 4px 0; font-size:13px; font-weight:bold; letter-spacing:.06em; text-transform:uppercase; color:#64748b;">Ce qu'elle change chez vous</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${atout("🌬️", "3 à 4 fois plus de chaleur", "que l'électricité qu'elle consomme : elle capte les calories gratuites de l'air extérieur.")}
        ${atout("💶", "Jusqu'à 60&nbsp;% d'économies", "sur votre facture de chauffage, par rapport au fioul ou au gaz.")}
        ${atout("❄️", "Au chaud même quand il gèle", "elle continue de chauffer par grand froid.")}
        ${atout("🚿", "Chauffage et eau chaude", "réunis dans un seul appareil, silencieux.")}
        ${atout("🏡", "Une maison qui prend de la valeur", "avec un meilleur classement au DPE.")}
      </table>
    </td>
  </tr>

  <tr>
    <td style="padding:18px 22px 4px 22px;">
      <p style="margin:0 6px 6px 6px; font-size:13px; font-weight:bold; letter-spacing:.06em; text-transform:uppercase; color:#64748b;">Les pompes à chaleur que nous installons</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>${photo("pac-chappee.jpg", "Chappée")}${photo("pac-daikin.jpg", "Daikin")}</tr>
        <tr>${photo("pac-hiver.jpg", "Même en plein hiver")}${photo("pac-pose-ip5.jpg", "Une de nos poses")}</tr>
      </table>
      <p style="margin:4px 6px 0 6px; font-size:13px; color:#64748b;">Des marques reconnues (Atlantic, Chappée, Daikin, De Dietrich…), posées par un artisan RGE QualiPAC.</p>
    </td>
  </tr>
${urgence}
  <tr>
    <td style="padding:16px 28px 6px 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:2px solid ${BLEU}; border-radius:18px;">
        <tr><td style="padding:20px;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td valign="middle" width="52"><div style="width:44px; height:44px; border-radius:50%; background:${BLEU}; color:#ffffff; text-align:center; line-height:44px; font-size:20px; font-weight:bold;">C</div></td>
            <td valign="middle" style="padding-left:10px; color:${NAVY};">
              <p style="margin:0; font-size:16px; font-weight:bold;">Carole, votre conseillère, vous appelle très bientôt</p>
              <p style="margin:2px 0 0 0; font-size:13px; color:#64748b;">Gardez votre téléphone à portée de main 📞</p>
            </td>
          </tr></table>
          <p style="margin:16px 0 0 0; font-size:15px; line-height:1.6; color:${NAVY};">
            <strong>Il suffit d'un appel de 5 minutes.</strong> Carole vérifie avec vous quelques informations sur votre logement,
            puis <strong>organise une pré-visite gratuite chez vous</strong>.
          </p>
          <p style="margin:10px 0 0 0; font-size:15px; line-height:1.6; color:${NAVY};">
            <strong>Ensuite, nous nous occupons de tout, de A à Z :</strong> le dossier d'aides, l'installation et la mise en service.
            Les aides sont déduites directement de votre devis.
          </p>${lienCreneau ? `
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px; background:${TEINTE}; border-radius:14px;">
            <tr><td style="padding:16px 16px 18px 16px; text-align:center;">
              <p style="margin:0 0 4px 0; font-size:15px; font-weight:bold; color:${NAVY};">Choisissez le moment de son appel</p>
              <p style="margin:0 0 14px 0; font-size:13px; line-height:1.5; color:#475569;">
                Le soir ou le week-end, nous ne pouvons pas toujours vous appeler tout de suite.
                Indiquez le jour et l'heure qui vous arrangent : Carole vous appelle à ce moment-là.
              </p>
              <a href="${esc(lienCreneau)}" style="display:inline-block; background:${ORANGE}; color:#ffffff; font-size:15px; font-weight:bold; text-decoration:none; padding:13px 24px; border-radius:999px;">
                📅 Choisir l'heure de l'appel
              </a>
            </td></tr>
          </table>` : ""}
        </td></tr>
      </table>
    </td>
  </tr>
${espace}
  <tr>
    <td style="padding:14px 28px 6px 28px; color:#475569; font-size:14px;">
      Une question en attendant&nbsp;? Appelez-nous&nbsp;:
      <a href="tel:+33749525267" style="color:${BLEU}; font-weight:bold; text-decoration:none; white-space:nowrap;">07&nbsp;49&nbsp;52&nbsp;52&nbsp;67</a>
      ou
      <a href="tel:+33695920409" style="color:${BLEU}; font-weight:bold; text-decoration:none; white-space:nowrap;">06&nbsp;95&nbsp;92&nbsp;04&nbsp;09</a>
    </td>
  </tr>

  <tr>
    <td style="padding:10px 28px 24px 28px; color:${NAVY}; font-size:14px;">
      À très vite,<br/><strong>Carole et toute l'équipe IP5 Énergie</strong>
    </td>
  </tr>

  <tr>
    <td style="padding:14px 28px 20px 28px; border-top:1px solid #e2e8f0; color:#94a3b8; font-size:11px; line-height:1.5;">
      * Selon vos revenus, votre logement et les aides en vigueur au moment du dépôt du dossier ; montant confirmé après l'étude de votre dossier.<br/>
      IP5 Conseils (IP5 Énergie) · 45 rue de Maubeuge, 75009 Paris · <a href="${SITE_URL}" style="color:#94a3b8;">ip5energie.fr</a>
    </td>
  </tr>

</table>
</td></tr>
</table>
</body>
</html>`;
}

module.exports = { htmlBienvenue, sujetBienvenue, prenomDe, FIN_MPR };
