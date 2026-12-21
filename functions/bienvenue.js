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

// Version du 21/12 (retours de Jonas sur les mails de test : rendez-vous choisi sur le site ou « Carole vous appelle très bientôt », pas de bouton de créneau, signature de Carole avec son 06) : logo sans fond, une seule photo
// entière avec sa légende, texte court, « comment on avance » en 3 étapes (l'essentiel en gras),
// avantages en petit. Boutons et pastilles en « bgcolor » de cellule : l'appli Gmail retire
// le fond des liens et des <div>.
function htmlBienvenue({ prenom = "", lienEspace = "", creneau = null, maintenant = Date.now(), contactEmail = "contact@ip5energie.com" } = {}) {
  const NAVY = "#0f2a47";
  const BLEU = "#173a5e";
  const ORANGE = "#f97316";
  const GRIS = "#64748b";
  const img = (f) => `${SITE_URL}/images/email/${f}`;
  const bonjour = prenom ? `Bonjour ${esc(prenom)},` : "Bonjour,";
  const avantFin = maintenant < FIN_MPR;

  // Bouton « à l'épreuve » de Gmail (fond sur la cellule) : sobre, coins doux, flèche.
  const bouton = (href, texte, couleur) => `
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:12px;"><tr>
                <td bgcolor="${couleur}" style="background-color:${couleur}; border-radius:10px;">
                  <a href="${esc(href)}" style="display:inline-block; padding:12px 18px; font-size:14px; font-weight:bold; letter-spacing:.01em; color:#ffffff; text-decoration:none; border-radius:10px;">${texte}&nbsp;&nbsp;›</a>
                </td>
              </tr></table>`;

  const etape = (n, titre, texte, extra = "") => `
          <tr>
            <td width="40" valign="top" style="padding:12px 0 0 0;">
              <table role="presentation" cellpadding="0" cellspacing="0"><tr>
                <td bgcolor="${BLEU}" width="28" height="28" align="center" valign="middle" style="background-color:${BLEU}; width:28px; height:28px; border-radius:14px; color:#ffffff; font-size:14px; font-weight:bold; line-height:28px;">${n}</td>
              </tr></table>
            </td>
            <td valign="top" style="padding:12px 0 0 4px;">
              <p style="margin:0; font-size:16px; font-weight:bold; line-height:1.35; color:${NAVY};">${titre}</p>
              <p style="margin:3px 0 0 0; font-size:14px; line-height:1.5; color:#475569;">${texte}</p>${extra}
            </td>
          </tr>`;

  // Étape 1 : le rendez-vous choisi sur le site, sinon « Carole vous appelle très bientôt ».
  const quand = creneau ? esc(String(creneau.texte || creneau.libelle || "")) : "";
  const etape1 = quand
    ? etape(
        1,
        "Votre rendez-vous téléphonique avec Carole",
        "Carole Sitbon, votre conseillère, vous appelle à l'heure que vous avez choisie. Un appel de 5 minutes pour vérifier votre logement et votre chauffage.",
        `
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:12px;"><tr>
                <td bgcolor="#eef4fa" style="background-color:#eef4fa; border-left:4px solid ${ORANGE}; border-radius:10px; padding:10px 14px; font-size:16px; font-weight:bold; color:${NAVY};">📅&nbsp;${quand.charAt(0).toUpperCase() + quand.slice(1)}</td>
              </tr></table>`,
      )
    : etape(1, "Carole, votre conseillère, va vous appeler", "Carole Sitbon vous appelle très prochainement : un appel de 5 minutes pour vérifier votre logement et votre chauffage.");
  const etape2 = lienEspace
    ? etape(2, "Votre avis d'imposition", "C'est lui qui fixe le montant de vos aides. Déposez-le en 2 minutes dans votre espace client.", bouton(lienEspace, "Ouvrir mon espace client", BLEU))
    : etape(
        2,
        "Votre avis d'imposition",
        `C'est lui qui fixe le montant de vos aides. Envoyez la première page à <a href="mailto:${esc(contactEmail)}" style="color:${BLEU}; font-weight:bold;">${esc(contactEmail)}</a>.`,
      );
  const etape3 = etape(3, "Une pré-visite gratuite chez vous", "Puis on s'occupe de tout, de A à Z : dossier d'aides, pose et mise en service. Les aides sont déduites du devis.");

  const urgence = avantFin
    ? `
  <tr>
    <td style="padding:14px 28px 0 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td bgcolor="#fff7ed" style="background-color:#fff7ed; border:1px solid #fed7aa; border-radius:12px; padding:10px 14px; font-size:13px; line-height:1.5; color:#7c2d12;">
          ⏳ MaPrimeRénov' ne financera plus les pompes à chaleur à partir du 1er&nbsp;janvier : mieux vaut lancer le dossier tôt.
        </td>
      </tr></table>
    </td>
  </tr>`
    : "";

  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/></head>
<body style="margin:0; padding:0; background-color:#f1f5f9; font-family:Arial,Helvetica,sans-serif;">
<div style="display:none; max-height:0; overflow:hidden;">${quand ? `Votre rendez-vous téléphonique avec Carole : ${quand}.` : "Carole, votre conseillère, vous appelle très bientôt."} Voici comment on avance.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f1f5f9" style="background-color:#f1f5f9; padding:20px 0;">
<tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px; width:100%; background-color:#ffffff; border-radius:20px; overflow:hidden; border:1px solid #e2e8f0;">

  <tr>
    <td style="padding:22px 28px 14px 28px;">
      <img src="${img("logo-ip5-transparent.png")}" width="130" alt="IP5 Énergie" style="display:block; width:130px; height:auto;" />
    </td>
  </tr>

  <tr>
    <td style="padding:0 28px;">
      <img src="${img("pac-atlantic-entiere.jpg")}" width="544" alt="Pompe à chaleur air/eau Atlantic posée contre une maison" style="display:block; width:100%; height:auto; border-radius:14px;" />
      <p style="margin:6px 0 0 0; font-size:12px; line-height:1.4; color:${GRIS};">Pompe à chaleur air/eau Atlantic : l'unité dehors capte la chaleur de l'air, le module dans la maison chauffe les radiateurs et l'eau.</p>
    </td>
  </tr>

  <tr>
    <td style="padding:22px 28px 0 28px; color:${NAVY};">
      <p style="margin:0; font-size:22px; font-weight:bold; line-height:1.3;">${bonjour} votre demande est bien arrivée&nbsp;!</p>
      <p style="margin:8px 0 0 0; font-size:16px; line-height:1.5; color:${NAVY};">Votre pompe à chaleur peut être financée <strong>jusqu'à 100&nbsp;%</strong>*.</p>
    </td>
  </tr>

  <tr>
    <td style="padding:20px 28px 0 28px;">
      <p style="margin:0; font-size:12px; font-weight:bold; letter-spacing:.08em; text-transform:uppercase; color:${GRIS};">Comment on avance</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${etape1}${etape2}${etape3}
      </table>
    </td>
  </tr>
${urgence}
  <tr>
    <td style="padding:20px 28px 0 28px;">
      <p style="margin:0; font-size:12px; line-height:1.6; color:${GRIS};">
        <strong style="color:#475569;">Pourquoi une pompe à chaleur&nbsp;?</strong>
        Jusqu'à 60&nbsp;% d'économies sur le chauffage par rapport au fioul ou au gaz · chauffage et eau chaude dans un seul appareil · elle chauffe même par grand froid.
      </p>
    </td>
  </tr>

  <tr>
    <td style="padding:22px 28px 22px 28px;">
      <p style="margin:0 0 10px 0; font-size:14px; color:${NAVY};">À très vite,</p>
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="border-left:3px solid ${BLEU}; padding:2px 0 2px 12px;">
          <p style="margin:0; font-size:15px; font-weight:bold; color:${NAVY};">Carole Sitbon</p>
          <p style="margin:2px 0 0 0; font-size:13px; color:${GRIS};">Votre conseillère · IP5 Énergie</p>
          <p style="margin:6px 0 0 0; font-size:15px;"><a href="tel:+33695920409" style="color:${BLEU}; font-weight:bold; text-decoration:none; white-space:nowrap;">06&nbsp;95&nbsp;92&nbsp;04&nbsp;09</a></p>
        </td>
      </tr></table>
    </td>
  </tr>

  <tr>
    <td style="padding:12px 28px 18px 28px; border-top:1px solid #e2e8f0; color:#94a3b8; font-size:11px; line-height:1.5;">
      * Selon vos revenus, votre logement et les aides en vigueur ; montant confirmé après l'étude de votre dossier. Pose par un artisan RGE QualiPAC.<br/>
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
