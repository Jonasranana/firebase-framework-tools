// ── Mails reçus par l'équipe : une seule présentation, une couleur par type (demande de Jonas du 22/12) ──
// bleu = commentaire dans une bulle · vert = nouveau lead · orange = lead qui a choisi son rendez-vous.
// Fonctions pures, testées dans mailEquipe.test.js. Tout texte reçu ici est brut : il est échappé ici, une seule fois.
const { lienAgenda } = require("./leadsSuivi");

const NAVY = "#122f4d";
const BLEU = "#1f4b7f";
const GRIS = "#64748b";
const LIGNE = "#e6eaf2";
const POLICE = "font-family:Helvetica,Arial,sans-serif;";
const SITE = "https://ip5energie.fr";
const COULEURS = {
  commentaire: { fond: "#122f4d", doux: "#cbd5e1" },
  lead: { fond: "#0f7a45", doux: "#d5f2e2" },
  rdv: { fond: "#c2410c", doux: "#ffe6d8" },
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const maj = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const telLien = (t) => String(t ?? "").replace(/[^\d+]/g, "");
const telLisible = (t) => {
  const n = telLien(t).replace(/^(\+33|0033)/, "0");
  return /^0\d{9}$/.test(n) ? n.replace(/(\d{2})(?=\d)/g, "$1 ") : String(t ?? "");
};

const bouton = (href, texte, { fond = "#f97316", couleur = "#ffffff", bord = fond } = {}) => `
        <td bgcolor="${fond}" style="background-color:${fond}; border:1px solid ${bord}; border-radius:8px;"><a href="${esc(href)}" style="${POLICE} display:inline-block; padding:12px 18px; font-size:15px; font-weight:bold; color:${couleur}; text-decoration:none; white-space:nowrap; border-radius:8px;">${esc(texte)}</a></td>`;
const boutons = (liste, marge = 20) => `
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:${marge}px;"><tr>${liste.filter(Boolean).join('<td width="8" style="font-size:0;">&nbsp;</td>')}</tr></table>`;

// En-tête de couleur (logo, type du mail, client, ville et téléphone) puis le corps, déjà en HTML.
function coque({ type, etiquette, titre, ville = "", tel = "", apercu = "", corps }) {
  const c = COULEURS[type];
  const infos = [ville ? esc(ville) : "", telLien(tel) ? `<a href="tel:${esc(telLien(tel))}" style="color:${c.doux}; text-decoration:none;">${esc(telLisible(tel))}</a>` : ""].filter(Boolean).join(" &nbsp;·&nbsp; ");
  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/></head>
<body style="margin:0; padding:0; background-color:#eef2f6; ${POLICE}">
<div style="display:none; max-height:0; overflow:hidden;">${esc(String(apercu).slice(0, 140))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#eef2f6" style="background-color:#eef2f6; padding:20px 0;">
<tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:560px; width:100%; background-color:#ffffff; border-radius:14px; overflow:hidden;">
  <tr>
    <td bgcolor="${c.fond}" style="background-color:${c.fond}; padding:22px 28px 24px 28px; ${POLICE}">
      <img src="${SITE}/images/email/logo-ip5-blanc.png" width="84" alt="IP5 Énergie" style="display:block; width:84px; height:auto;" />
      <p style="margin:18px 0 0 0; font-size:13px; font-weight:bold; line-height:1.4; color:${c.doux};">${esc(etiquette)}</p>
      <p style="margin:3px 0 0 0; font-size:24px; font-weight:bold; line-height:1.25; color:#ffffff;">${esc(titre)}</p>
      ${infos ? `<p style="margin:6px 0 0 0; font-size:15px; line-height:1.5; color:${c.doux};">${infos}</p>` : ""}
    </td>
  </tr>
  <tr>
    <td style="padding:24px 28px 26px 28px; ${POLICE}">${corps}
    </td>
  </tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

// Rendez-vous choisi par le client : quand, consigne, boutons d'agenda.
function blocRdv({ creneau, nom, tel, ficheUrl, icsUrl }) {
  const precis = !!(creneau.ymd && creneau.heure);
  const plage = /entre/.test(creneau.texte || ""); // « demain entre 9 h et 12 h »
  const agenda = precis ? lienAgenda({ ymd: creneau.ymd, heure: creneau.heure, nom, tel, ficheUrl }) : "";
  // Le jour sur une ligne, l'heure sur la suivante, jamais coupée.
  const [jour, ...h] = maj(creneau.texte || creneau.libelle).split(/ (?=à |entre )/);
  const quand = esc(jour) + (h.length ? `<br/>${esc(h.join(" ")).replace(/ /g, "&nbsp;")}` : "");
  const blanc = { fond: "#ffffff", couleur: "#9a3412", bord: "#fdba74" };
  return `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px;"><tr><td bgcolor="#fff4ec" style="${POLICE} background-color:#fff4ec; border-radius:10px; padding:16px 18px;">
        <p style="margin:0; font-size:14px; line-height:1.4; color:#9a3412;">Le client a choisi son rendez-vous téléphonique</p>
        <p style="margin:4px 0 0 0; font-size:23px; font-weight:bold; line-height:1.25; color:#7c2d12;">${quand}</p>
        ${precis ? `<p style="margin:6px 0 0 0; font-size:15px; line-height:1.5; color:#7c2d12;">${plage ? "Appeler pendant cette plage" : "Appeler à cette heure"}, <b>pas avant</b>.</p>` : ""}
        ${agenda ? `<p style="margin:14px 0 0 0; font-size:14px; line-height:1.4; color:#9a3412;">Ajouter à mon agenda</p>` + boutons([icsUrl && bouton(icsUrl, "iPhone", blanc), bouton(agenda, "Google Agenda", blanc)], 6) : ""}
      </td></tr></table>`;
}

const AVIS = { bon: ["#0f7a45", "#edf9f2"], verifier: ["#b45309", "#fff8e8"], non: ["#b42318", "#fdf0ef"] };
const blocAvis = (a) => `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="${AVIS[a.niveau][1]}" style="${POLICE} background-color:${AVIS[a.niveau][1]}; border-left:3px solid ${AVIS[a.niveau][0]}; border-radius:0 10px 10px 0; padding:12px 18px;">
        <p style="margin:0; font-size:17px; font-weight:bold; line-height:1.4; color:${AVIS[a.niveau][0]};">${esc(a.titre)}</p>
        <p style="margin:2px 0 0 0; font-size:15px; line-height:1.5; color:#334155;">${esc(maj(a.detail))}</p>
      </td></tr></table>`;

// Nouveau lead (site, demande de rappel ou formulaire Facebook). d : champs bruts de la demande.
function htmlLead(d) {
  const lignes = [
    ["Projet", d.projectType],
    ["Logement", d.housingType],
    ["Occupant", d.ownerStatus],
    ["Chauffage actuel", d.currentHeating],
    ["Surface", d.surface ? `${d.surface} m²` : ""],
    ["Foyer", d.householdSize],
    ["Revenus", d.incomeBracket],
    ["Échéance", d.projectTiming],
    ...(d.extraRows ?? []),
    ["E-mail", d.email],
    ["Résultat affiché", d.simulationResult],
  ].filter(([, v]) => (typeof v === "string" || typeof v === "number") && String(v).trim());
  const origine = d.via === "facebook" ? "formulaire Facebook" : "site";
  const nom = d.name || "Sans nom";
  const tel = telLien(d.phone);
  const etiquette = d.creneau ? `Nouveau lead avec rendez-vous (${origine})` : /rappel/i.test(d.requestType || "") ? `Nouveau lead, demande de rappel (${origine})` : `Nouveau lead (${origine})`;
  const corps = `${d.creneau ? blocRdv({ creneau: d.creneau, nom: d.name || "", tel: d.phone || "", ficheUrl: d.ficheUrl || "", icsUrl: d.icsUrl || "" }) : ""}${d.avis ? blocAvis(d.avis) : ""}
      ${tel || d.ficheUrl ? boutons([tel && bouton(`tel:${tel}`, "Appeler"), d.ficheUrl && bouton(d.ficheUrl, "Ouvrir la fiche", { fond: "#ffffff", couleur: BLEU, bord: "#b9c7d9" })]) : ""}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${POLICE} margin-top:22px;">${lignes
        .map(
          ([l, v]) => `
        <tr>
          <td valign="top" width="38%" style="padding:9px 12px 9px 0; border-top:1px solid ${LIGNE}; font-size:14px; line-height:1.45; color:${GRIS};">${esc(l)}</td>
          <td valign="top" style="padding:9px 0; border-top:1px solid ${LIGNE}; font-size:15px; line-height:1.45; color:${NAVY};">${esc(v)}</td>
        </tr>`,
        )
        .join("")}
      </table>${d.ref ? `
      <p style="${POLICE} margin:14px 0 0 0; font-size:11px; color:#94a3b8;">Réf. ${esc(d.ref)}</p>` : ""}`;
  return coque({
    type: d.creneau ? "rdv" : "lead",
    etiquette,
    titre: nom,
    ville: [d.postalCode, d.city].filter(Boolean).join(" "),
    tel: d.phone,
    apercu: [d.creneau && `Rendez-vous ${d.creneau.texte || d.creneau.libelle}`, d.avis && `${d.avis.titre} : ${d.avis.detail}`].filter(Boolean).join(". "),
    corps,
  });
}

// Suites d'un lead déjà reçu, envoyées dans la même conversation.
const htmlCreneauApres = ({ creneau, nom, tel, ficheUrl, icsUrl }) =>
  coque({
    type: "rdv", etiquette: "Rendez-vous choisi par le client", titre: nom || "Sans nom", tel, apercu: creneau.texte || creneau.libelle,
    corps: `${blocRdv({ creneau, nom, tel, ficheUrl, icsUrl })}
      <p style="${POLICE} margin:0; font-size:15px; line-height:1.5; color:#334155;">Le rappel est déjà programmé dans Pac Pac.</p>${boutons([bouton(ficheUrl, "Ouvrir la fiche")])}`,
  });
const htmlDoublon = ({ nom, tel, avis, resultat = "", ficheUrl }) =>
  coque({
    type: "lead", etiquette: "Même client, nouvelle simulation", titre: nom || "Sans nom", tel, apercu: "Pas de nouvelle fiche : tout est sur la fiche existante.",
    corps: `
      <p style="${POLICE} margin:0 0 16px 0; font-size:15px; line-height:1.5; color:#334155;">Ce client a refait la simulation avec le même téléphone. Pas de nouvelle fiche : tout est sur la fiche existante.</p>${blocAvis(avis)}${resultat ? `
      <p style="${POLICE} margin:14px 0 0 0; font-size:15px; line-height:1.5; color:#334155;">${esc(resultat)}</p>` : ""}${boutons([bouton(ficheUrl, "Ouvrir la fiche")])}`,
  });

module.exports = { coque, bouton, boutons, htmlLead, htmlCreneauApres, htmlDoublon, esc, POLICE, NAVY, BLEU, GRIS };
