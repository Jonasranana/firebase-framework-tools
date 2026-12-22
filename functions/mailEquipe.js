// ── Mails reçus par l'équipe : une seule présentation, une couleur par type (demande de Jonas du 22/12) ──
// bleu = commentaire dans une bulle · vert = nouveau lead · orange = lead qui a choisi son rendez-vous.
// Fonctions pures, testées dans mailEquipe.test.js. Tout texte reçu ici est brut : il est échappé ici, une seule fois.
const { lienAgenda } = require("./leadsSuivi");

const NAVY = "#122f4d";
const BLEU = "#1f4b7f";
const GRIS = "#64748b";
const LIGNE = "#e6eaf2";
const POLICE = "font-family:Helvetica,Arial,sans-serif;";
const COULEURS = { commentaire: "#122f4d", lead: "#0f7a45", rdv: "#c2410c" };
const CLAIR = { commentaire: "#2f6db0", lead: "#1fa765", rdv: "#f5792a" }; // fin du dégradé de la bande
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const maj = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const telLien = (t) => String(t ?? "").replace(/[^\d+]/g, "");
const telLisible = (t) => {
  const n = telLien(t).replace(/^(\+33|0033)/, "0");
  return /^0\d{9}$/.test(n) ? n.replace(/(\d{2})(?=\d)/g, "$1 ") : String(t ?? "");
};

const bouton = (href, texte, { fond = "#f97316", couleur = "#ffffff" } = {}) => `
        <td bgcolor="${fond}" style="background-color:${fond}; border-radius:16px;"><a href="${esc(href)}" style="${POLICE} display:inline-block; padding:7px 16px; font-size:14px; font-weight:bold; line-height:18px; color:${couleur}; text-decoration:none; white-space:nowrap; border-radius:16px;">${esc(texte)}</a></td>`;
const boutons = (liste, marge = 20) => `
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:${marge}px;"><tr>${liste.filter(Boolean).join('<td width="8" style="font-size:0;">&nbsp;</td>')}</tr></table>`;

// Fine bande de couleur (type du mail seulement), nom du client, puis le corps, déjà en HTML. Rien d'autre en haut
// (demande de Jonas : « beaucoup plus fin », « vraiment épuré »).
function coque({ type, etiquette, titre, lien = "", apercu = "", corps }) {
  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/></head>
<body style="margin:0; padding:0; background-color:#ffffff; ${POLICE}">
<div style="display:none; max-height:0; overflow:hidden;">${esc(String(apercu).slice(0, 140))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
  <tr><td bgcolor="${COULEURS[type]}" style="${POLICE} background-color:${COULEURS[type]}; background-image:linear-gradient(90deg, ${COULEURS[type]} 35%, ${CLAIR[type]}); border-radius:12px; padding:8px 14px; font-size:14px; font-weight:bold; line-height:1.4; color:#ffffff;">${esc(etiquette)}</td></tr>
  <tr><td style="${POLICE} padding:18px 14px 20px 14px;">
    <p style="margin:0; font-size:22px; font-weight:bold; line-height:1.3; color:${NAVY};">${lien ? `<a href="${esc(lien)}" style="color:${NAVY}; text-decoration:none;">${esc(titre)}</a>` : esc(titre)}</p>${corps}
  </td></tr>
</table>
</body>
</html>`;
}

// Rendez-vous choisi par le client : quand, consigne, liens d'agenda.
function blocRdv({ creneau, nom, tel, ficheUrl, icsUrl }) {
  const precis = !!(creneau.ymd && creneau.heure);
  const plage = /entre/.test(creneau.texte || ""); // « demain entre 9 h et 12 h »
  const agenda = precis ? lienAgenda({ ymd: creneau.ymd, heure: creneau.heure, nom, tel, ficheUrl }) : "";
  const quand = esc(maj(creneau.texte || creneau.libelle)).replace(/(\d) h( \d)?/g, (t) => t.replace(/ /g, "&nbsp;")); // l'heure n'est jamais coupée
  const lien = (href, t) => `<a href="${esc(href)}" style="color:${COULEURS.rdv}; font-weight:bold;">${t}</a>`;
  return `
    <p style="margin:8px 0 0 0; font-size:19px; font-weight:bold; line-height:1.35; color:${COULEURS.rdv};">${quand}</p>
    ${precis ? `<p style="margin:2px 0 0 0; font-size:15px; line-height:1.5; color:#334155;">${plage ? "Appeler pendant cette plage" : "Appeler à cette heure"}, pas avant.</p>` : ""}
    ${agenda ? `<p style="margin:6px 0 0 0; font-size:14px; line-height:1.6; color:${GRIS};">Mettre dans mon agenda : ${[icsUrl && lien(icsUrl, "iPhone"), lien(agenda, "Google")].filter(Boolean).join(" ou ")}</p>` : ""}`;
}

// Avis en une ligne, avec la note de la fiche (colonne « ⭐ Note » de Pac Pac). Pour un bon profil, la raison est déjà dans les détails.
const AVIS = { bon: ["#0f7a45", "#e6f6ed"], verifier: ["#a35a00", "#fff3dc"], non: ["#b42318", "#fdeceb"] };
const blocAvis = (a, note) => `
    <p style="margin:8px 0 0 0; font-size:15px; line-height:1.6; color:#334155;"><b style="color:${AVIS[a.niveau][0]};">${esc(a.titre)}</b>${note ? ` &nbsp;<span style="background-color:${AVIS[a.niveau][1]}; color:${AVIS[a.niveau][0]}; border-radius:10px; padding:2px 9px; font-size:14px; font-weight:bold; white-space:nowrap;">${Number(note)} %</span>` : ""}${a.niveau === "bon" ? "" : `<br/>${esc(maj(a.detail))}`}</p>`;
// Petit bouton « Appeler », le numéro à côté. La fiche s'ouvre en touchant le nom du client.
const APPELER = (tel) =>
  telLien(tel)
    ? `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:14px;"><tr>
      <td bgcolor="#f97316" style="background-color:#f97316; border-radius:16px;"><a href="tel:${esc(telLien(tel))}" style="${POLICE} display:inline-block; padding:7px 16px; font-size:14px; font-weight:bold; line-height:18px; color:#ffffff; text-decoration:none; border-radius:16px;">Appeler</a></td>
      <td style="${POLICE} padding-left:12px; font-size:16px; color:${NAVY}; white-space:nowrap;"><a href="tel:${esc(telLien(tel))}" style="color:${NAVY}; text-decoration:none;">${esc(telLisible(tel))}</a></td>
    </tr></table>`
    : "";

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
    ["Code postal", [d.postalCode, d.city].filter(Boolean).join(" ")],
    ...(d.extraRows ?? []),
    ["E-mail", d.email],
    ["Résultat affiché", d.simulationResult],
  ].filter(([, v]) => (typeof v === "string" || typeof v === "number") && String(v).trim());
  const origine = d.via === "facebook" ? "formulaire Facebook" : "site";
  const etiquette = d.creneau ? "Nouveau lead avec rendez-vous" : /rappel/i.test(d.requestType || "") ? "Nouveau lead, demande de rappel" : "Nouveau lead";
  const corps = `${d.creneau ? blocRdv({ creneau: d.creneau, nom: d.name || "", tel: d.phone || "", ficheUrl: d.ficheUrl || "", icsUrl: d.icsUrl || "" }) : ""}${d.avis ? blocAvis(d.avis, d.note) : ""}${APPELER(d.phone)}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${POLICE} margin-top:20px; font-size:15px; line-height:1.45; color:${NAVY};">${[...lignes, ["Vient du", origine]]
      .map(
        ([l, v]) => `
      <tr><td valign="top" width="38%" style="padding:7px 12px 7px 0; border-top:1px solid ${LIGNE}; color:${GRIS};">${esc(l)}</td><td valign="top" style="padding:7px 0; border-top:1px solid ${LIGNE};">${esc(v)}</td></tr>`,
      )
      .join("")}
    </table>${d.ref ? `
    <p style="margin:12px 0 0 0; font-size:11px; color:#94a3b8;">Réf. ${esc(d.ref)}</p>` : ""}`;
  return coque({
    type: d.creneau ? "rdv" : "lead",
    etiquette,
    titre: d.name || "Sans nom",
    lien: d.ficheUrl,
    apercu: [d.creneau && `Rendez-vous ${d.creneau.texte || d.creneau.libelle}`, d.avis && `${d.avis.titre} : ${d.avis.detail}`].filter(Boolean).join(". "),
    corps,
  });
}

// Suites d'un lead déjà reçu, envoyées dans la même conversation.
const htmlCreneauApres = ({ creneau, nom, tel, ficheUrl, icsUrl }) =>
  coque({
    type: "rdv", etiquette: "Rendez-vous choisi par le client", titre: nom || "Sans nom", lien: ficheUrl, apercu: creneau.texte || creneau.libelle,
    corps: `${blocRdv({ creneau, nom, tel, ficheUrl, icsUrl })}${APPELER(tel)}`,
  });
const htmlDoublon = ({ nom, tel, avis, note = 0, ficheUrl }) =>
  coque({
    type: "lead", etiquette: "Même client, nouvelle simulation", titre: nom || "Sans nom", lien: ficheUrl, apercu: "Pas de nouvelle fiche : tout est sur la fiche existante.",
    corps: `
    <p style="margin:8px 0 0 0; font-size:15px; line-height:1.5; color:#334155;">Pas de nouvelle fiche : tout est sur la fiche existante.</p>${blocAvis(avis, note)}${APPELER(tel)}`,
  });

module.exports = { coque, bouton, boutons, htmlLead, htmlCreneauApres, htmlDoublon, esc, LIGNE, GRIS };
