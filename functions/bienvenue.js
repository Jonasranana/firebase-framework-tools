// ─────────────────────────────────────────────────────────────────────────
// Mail de bienvenue d'un nouveau lead (site ou formulaire Facebook), demande de
// Jonas du 21/12 : plus beau, des photos de pompes à chaleur (pas d'installateur
// souriant), ce que la PAC apporte en quelques mots, Carole qui rappelle, un appel
// de 5 minutes pour tout organiser de A à Z, et en bas le lien vers l'espace client.
// Images hébergées sur le site (client/public/images/email/).
// Fonctions pures : testées par bienvenue.test.js, sans réseau.
// ─────────────────────────────────────────────────────────────────────────
const SITE_URL = "https://ip5energie.fr";
// MaPrimeRénov' ne finance plus une pompe à chaleur seule (nouvelles demandes fermées le 9/12/2026) :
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

// Version du 21/12 (soir), retours de Jonas : plus sobre et plus imposant, une seule police,
// pas d'émojis ; en-tête bleu foncé avec le logo blanc ; rendez-vous choisi sur le site ou
// « Carole va vous appeler » ; signature de Carole avec son 06. Fonds sur les cellules
// (« bgcolor ») : l'appli Gmail retire le fond des liens et des <div>.
function htmlBienvenue({ prenom = "", lienEspace = "", creneau = null, maintenant = Date.now(), contactEmail = "contact@ip5energie.com" } = {}) {
  const NAVY = "#0f2a47";
  const BLEU = "#173a5e";
  const TEXTE = "#334155";
  const GRIS = "#64748b";
  const LIGNE = "#e2e8f0";
  const POLICE = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;";
  const img = (f) => `${SITE_URL}/images/email/${f}`;
  const avantFin = maintenant < FIN_MPR;
  const quand = creneau ? esc(String(creneau.texte || creneau.libelle || "")) : "";
  const Quand = quand ? quand.charAt(0).toUpperCase() + quand.slice(1) : "";

  // Carte du rendez-vous : une petite page de calendrier (mois, jour) et l'heure en grand.
  // Créneau sans date précise (« demain matin ») : la carte affiche seulement le texte.
  const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const carteRdv = (c, texte) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(c?.ymd || ""));
    const h = /^(\d{2}):(\d{2})$/.exec(String(c?.heure || ""));
    let gauche = "";
    let ligne1 = texte;
    let ligne2 = "";
    if (m) {
      const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
      const jour = JOURS[d.getUTCDay()];
      gauche = `
                  <td width="64" valign="top" style="padding:0;">
                    <table role="presentation" width="64" cellpadding="0" cellspacing="0" style="border:1px solid ${LIGNE}; border-radius:10px; border-collapse:separate; overflow:hidden;">
                      <tr><td bgcolor="${NAVY}" align="center" style="${POLICE} background-color:${NAVY}; padding:4px 0; font-size:11px; font-weight:bold; letter-spacing:.08em; text-transform:uppercase; color:#ffffff; border-radius:9px 9px 0 0;">${["JANV", "FÉV", "MARS", "AVR", "MAI", "JUIN", "JUIL", "AOÛT", "SEPT", "OCT", "NOV", "DÉC"][+m[2] - 1]}</td></tr>
                      <tr><td bgcolor="#ffffff" align="center" style="${POLICE} background-color:#ffffff; padding:6px 0 0 0; font-size:26px; font-weight:bold; line-height:28px; color:${NAVY};">${+m[3]}</td></tr>
                      <tr><td bgcolor="#ffffff" align="center" style="${POLICE} background-color:#ffffff; padding:0 0 7px 0; font-size:11px; color:${GRIS}; border-radius:0 0 9px 9px;">${jour.slice(0, 3)}.</td></tr>
                    </table>
                  </td>
                  <td width="16" style="font-size:0; line-height:0;">&nbsp;</td>`;
      ligne1 = `${jour.charAt(0).toUpperCase() + jour.slice(1)} ${+m[3]} ${MOIS[+m[2] - 1]}`;
    }
    if (h) ligne2 = `à ${+h[1]} h ${h[2]}`;
    else if (m) ligne2 = esc(String(c?.libelle || "")).replace(/^[^,]*,\s*/, "");
    return `
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;"><tr>
                <td bgcolor="#f3f7fb" style="background-color:#f3f7fb; border-radius:12px; padding:16px;">
                  <table role="presentation" cellpadding="0" cellspacing="0"><tr>${gauche}
                    <td valign="middle" style="${POLICE}">
                      <p style="margin:0; font-size:17px; font-weight:bold; line-height:1.3; color:${NAVY};">${ligne1}</p>
                      ${ligne2 ? `<p style="margin:2px 0 0 0; font-size:24px; font-weight:bold; line-height:1.25; color:${BLEU};">${ligne2}</p>` : ""}
                      <p style="margin:6px 0 0 0; font-size:13px; line-height:1.4; color:${GRIS};">Carole vous appelle sur le numéro que vous nous avez donné.</p>
                    </td>
                  </tr></table>
                </td>
              </tr></table>`;
  };

  const bouton = (href, texte) => `
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:14px;"><tr>
                <td bgcolor="${BLEU}" style="background-color:${BLEU}; border-radius:8px;">
                  <a href="${esc(href)}" style="${POLICE} display:inline-block; padding:13px 22px; font-size:15px; font-weight:bold; color:#ffffff; text-decoration:none; border-radius:8px;">${texte}</a>
                </td>
              </tr></table>`;

  // Une étape : pastille numérotée de 28 px, titre sur la même ligne (hauteur 28 px),
  // texte en dessous, trait fin entre deux étapes.
  const etape = (n, titre, texte, extra = "", dernier = false) => `
          <tr>
            <td width="28" valign="top" style="padding:${n === 1 ? 0 : 20}px 0 ${dernier ? 0 : 20}px 0;">
              <table role="presentation" cellpadding="0" cellspacing="0"><tr>
                <td bgcolor="${NAVY}" width="28" height="28" align="center" valign="middle" style="${POLICE} background-color:${NAVY}; width:28px; height:28px; border-radius:14px; color:#ffffff; font-size:13px; font-weight:bold; line-height:28px; mso-line-height-rule:exactly;">${n}</td>
              </tr></table>
            </td>
            <td width="16" style="font-size:0; line-height:0;">&nbsp;</td>
            <td valign="top" style="${POLICE} padding:${n === 1 ? 0 : 20}px 0 ${dernier ? 0 : 20}px 0;${dernier ? "" : ` border-bottom:1px solid ${LIGNE};`}">
              <p style="margin:0; font-size:17px; font-weight:bold; line-height:28px; mso-line-height-rule:exactly; color:${NAVY};">${titre}</p>
              <p style="margin:2px 0 0 0; font-size:15px; line-height:1.55; color:${TEXTE};">${texte}</p>${extra}
            </td>
          </tr>`;

  const etape1 = quand
    ? etape(1, "Votre rendez-vous avec Carole", "Un appel de 5 minutes avec Carole Sitbon, votre conseillère, pour faire le point sur votre logement.", carteRdv(creneau, Quand))
    : etape(1, "Carole, votre conseillère, va vous appeler", "Carole Sitbon vous appelle très prochainement. Un appel de 5 minutes pour faire le point sur votre logement.");
  const etape2 = lienEspace
    ? etape(2, "Votre avis d'imposition", "C'est lui qui fixe le montant de vos aides. Déposez-le dans votre espace client, en 2 minutes.", bouton(lienEspace, "Ouvrir mon espace client"))
    : etape(
        2,
        "Votre avis d'imposition",
        `C'est lui qui fixe le montant de vos aides. Envoyez-en la première page à <a href="mailto:${esc(contactEmail)}" style="color:${BLEU}; font-weight:bold;">${esc(contactEmail)}</a>.`,
      );
  const etape3 = etape(3, "Une pré-visite gratuite chez vous", "Ensuite, nous nous occupons de tout, de A à Z : dossier d'aides, pose et mise en service.", "", true);

  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/></head>
<body style="margin:0; padding:0; background-color:#eef2f6; ${POLICE}">
<div style="display:none; max-height:0; overflow:hidden;">${quand ? `Votre rendez-vous téléphonique avec Carole : ${quand}.` : "Carole, votre conseillère, vous appelle très bientôt."}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#eef2f6" style="background-color:#eef2f6; padding:20px 0;">
<tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px; width:100%; background-color:#ffffff; border-radius:14px; overflow:hidden;">

  <tr>
    <td bgcolor="${NAVY}" style="background-color:${NAVY}; padding:28px 32px 30px 32px; ${POLICE}">
      <img src="${img("logo-ip5-blanc.png")}" width="120" alt="IP5 Énergie" style="display:block; width:120px; height:auto;" />
      <p style="margin:26px 0 0 0; font-size:28px; font-weight:bold; line-height:1.2; color:#ffffff;">Votre demande est bien enregistrée</p>
      <p style="margin:10px 0 0 0; font-size:16px; line-height:1.5; color:#cbd5e1;">${prenom ? `Bonjour ${esc(prenom)}, merci` : "Merci"} pour votre confiance.</p>
    </td>
  </tr>

  <tr>
    <td style="padding:0;">
      <img src="${img("pac-atlantic-entiere.jpg")}" width="600" alt="Pompe à chaleur air/eau Atlantic posée contre une maison" style="display:block; width:100%; height:auto;" />
    </td>
  </tr>
  <tr>
    <td style="padding:8px 32px 0 32px; ${POLICE} font-size:12px; line-height:1.4; color:${GRIS};">Pompe à chaleur air/eau : l'unité extérieure capte la chaleur de l'air, le module intérieur chauffe vos radiateurs et votre eau.</td>
  </tr>

  <tr>
    <td style="padding:26px 32px 0 32px; ${POLICE}">
      <p style="margin:0; font-size:20px; line-height:1.4; color:${NAVY};">Vous avez peut-être droit à une <strong>prime déduite directement de votre devis</strong>*.</p>
    </td>
  </tr>

  <tr>
    <td style="padding:26px 32px 0 32px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-top:1px solid ${LIGNE}; font-size:0; line-height:0;">&nbsp;</td></tr></table>
      <p style="margin:22px 0 18px 0; ${POLICE} font-size:12px; font-weight:bold; letter-spacing:.1em; text-transform:uppercase; color:${GRIS};">Les prochaines étapes</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${etape1}${etape2}${etape3}
      </table>
    </td>
  </tr>
${
  avantFin
    ? `
  <tr>
    <td style="padding:26px 32px 0 32px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td bgcolor="#f1f5f9" style="${POLICE} background-color:#f1f5f9; border-radius:10px; padding:12px 16px; font-size:13px; line-height:1.5; color:${TEXTE};">
          <strong style="color:${NAVY};">Bon à savoir</strong> · MaPrimeRénov' ne finance plus une pompe à chaleur installée seule. L'aide principale est la prime CEE, plus élevée depuis décembre : nous montons le dossier pour vous.
        </td>
      </tr></table>
    </td>
  </tr>`
    : ""
}
  <tr>
    <td style="padding:28px 32px 0 32px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-top:1px solid ${LIGNE}; font-size:0; line-height:0;">&nbsp;</td></tr></table>
    </td>
  </tr>
  <tr>
    <td style="padding:22px 32px 28px 32px; ${POLICE}">
      <p style="margin:0 0 12px 0; font-size:15px; color:${TEXTE};">À très vite,</p>
      <p style="margin:0; font-size:16px; font-weight:bold; color:${NAVY};">Carole Sitbon</p>
      <p style="margin:2px 0 0 0; font-size:14px; color:${GRIS};">Votre conseillère, IP5 Énergie</p>
      <p style="margin:8px 0 0 0; font-size:16px;"><a href="tel:+33695920409" style="color:${BLEU}; font-weight:bold; text-decoration:none; white-space:nowrap;">06&nbsp;95&nbsp;92&nbsp;04&nbsp;09</a></p>
    </td>
  </tr>

  <tr>
    <td bgcolor="#f8fafc" style="background-color:#f8fafc; padding:16px 32px 20px 32px; ${POLICE} color:#94a3b8; font-size:11px; line-height:1.6;">
      * Selon vos revenus, votre logement et les aides en vigueur ; montant confirmé après l'étude de votre dossier. Pose par un artisan RGE QualiPAC.<br/>
      Jusqu'à 60&nbsp;% d'économies de chauffage par rapport au fioul ou au gaz.<br/>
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
