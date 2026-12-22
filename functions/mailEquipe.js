// ── Mails reçus par l'équipe : une seule présentation, une couleur par type (demande de Jonas du 22/12) ──
// bleu = commentaire dans une bulle · corail = nouveau lead ; rendez-vous choisi par le client dans un encadré rouge.
// Fonctions pures, testées dans mailEquipe.test.js. Tout texte reçu ici est brut : il est échappé ici, une seule fois.

const NAVY = "#122f4d";
const BLEU = "#1f4b7f";
const GRIS = "#64748b";
const LIGNE = "#e6eaf2";
const POLICE = "font-family:Helvetica,Arial,sans-serif;";
// Mêmes couleurs que les étiquettes de Pac Pac : « Nouveau lead » corail (#ff6d3b), avec ou sans rendez-vous. Le rendez-vous est en rouge.
const CORAIL = "#ff6d3b";
const COULEURS = { commentaire: "#122f4d", lead: "#f45f2c" };
const ROUGE = "#d92d20";
const CLAIR = { commentaire: "#2f6db0", lead: "#ff8455" }; // fin du dégradé de la bande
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

// Rendez-vous choisi par le client : quand, et la consigne.
function blocRdv({ creneau }) {
  const plage = /entre/.test(creneau.texte || ""); // « demain entre 9 h et 12 h »
  const quand = esc(maj(creneau.texte || creneau.libelle)).replace(/(\d) h( \d)?/g, (t) => t.replace(/ /g, "&nbsp;")); // l'heure n'est jamais coupée
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;"><tr><td bgcolor="#fef1f0" style="${POLICE} background-color:#fef1f0; border:2px solid ${ROUGE}; border-radius:10px; padding:11px 14px; color:${ROUGE};">
      <p style="margin:0; font-size:20px; font-weight:bold; line-height:1.3;">${quand}</p>${estPrecis(creneau) ? `
      <p style="margin:3px 0 0 0; font-size:15px; font-weight:bold; line-height:1.4;">${plage ? "Appeler pendant cette plage" : "Appeler à cette heure"}, pas avant.</p>` : ""}
    </td></tr></table>`;
}
const estPrecis = (c) => !!(c?.ymd && c?.heure);

// Avis en étiquette, comme dans Pac Pac, avec la note de la fiche (colonne « ⭐ Note »). Pour un bon profil, la raison est déjà dans les détails.
const AVIS = { bon: CORAIL, verifier: "#b98900", non: "#bb3354" };
const blocAvis = (a, note) => `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:10px;"><tr><td bgcolor="${AVIS[a.niveau]}" style="${POLICE} background-color:${AVIS[a.niveau]}; border-radius:6px; padding:4px 11px; font-size:14px; font-weight:bold; line-height:18px; color:#ffffff; white-space:nowrap;">${esc(a.titre)}${note ? ` &nbsp;${Number(note)} %` : ""}</td></tr></table>${a.niveau === "bon" ? "" : `
    <p style="margin:6px 0 0 0; font-size:15px; line-height:1.5; color:#334155;">${esc(maj(a.detail))}</p>`}`;
// « Appeler », et « Ajouter à l'agenda » s'il y a un rendez-vous (un seul lien : agendaRdv reconnaît iPhone ou Android).
// Sans rendez-vous, le numéro est à côté. La fiche s'ouvre en touchant le nom du client.
const actions = ({ tel, agenda = "" }) => {
  const appeler = telLien(tel) && bouton(`tel:${telLien(tel)}`, "Appeler", { fond: CORAIL });
  if (agenda) return boutons([appeler, bouton(agenda, "Ajouter à l'agenda", { fond: ROUGE })], 14);
  return appeler
    ? boutons([appeler, `
        <td style="${POLICE} font-size:16px; color:${NAVY}; white-space:nowrap;"><a href="tel:${esc(telLien(tel))}" style="color:${NAVY}; text-decoration:none;">${esc(telLisible(tel))}</a></td>`], 14)
    : "";
};

// Revenus en étiquette, à la couleur du profil d'aides (mêmes couleurs que le simulateur). Texte foncé sur le jaune, pour rester lisible.
const PROFILS = [[/bleu/i, "#2563eb", "#ffffff"], [/jaune/i, "#fbbf24", NAVY], [/violet/i, "#7c3aed", "#ffffff"], [/rose/i, "#ec4899", "#ffffff"]];
const valeurHtml = (libelle, v) => {
  const p = libelle === "Revenus" && PROFILS.find(([re]) => re.test(v));
  return p ? `<span style="display:inline-block; background-color:${p[1]}; color:${p[2]}; border-radius:6px; padding:2px 10px; font-size:14px; font-weight:bold;">${esc(v)}</span>` : esc(v);
};

// Nouveau lead (site, demande de rappel ou formulaire Facebook). d : champs bruts de la demande.
function htmlLead(d) {
  const agenda = estPrecis(d.creneau) ? d.icsUrl : "";
  const lignes = [
    ["Téléphone", agenda ? telLisible(d.phone) : ""],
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
  const corps = `${d.creneau ? blocRdv(d) : ""}${d.avis ? blocAvis(d.avis, d.note) : ""}${actions({ tel: d.phone, agenda })}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${POLICE} margin-top:20px; font-size:15px; line-height:1.45; color:${NAVY};">${[...lignes, ["Vient du", origine]]
      .map(
        ([l, v]) => `
      <tr><td valign="top" width="38%" style="padding:7px 12px 7px 0; border-top:1px solid ${LIGNE}; color:${GRIS};">${esc(l)}</td><td valign="top" style="padding:7px 0; border-top:1px solid ${LIGNE};">${valeurHtml(l, v)}</td></tr>`,
      )
      .join("")}
    </table>${d.ref ? `
    <p style="margin:12px 0 0 0; font-size:11px; color:#94a3b8;">Réf. ${esc(d.ref)}</p>` : ""}`;
  return coque({
    type: "lead",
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
    type: "lead", etiquette: "Rendez-vous choisi par le client", titre: nom || "Sans nom", lien: ficheUrl, apercu: creneau.texte || creneau.libelle,
    corps: `${blocRdv({ creneau })}${actions({ tel, agenda: estPrecis(creneau) ? icsUrl : "" })}`,
  });
const htmlDoublon = ({ nom, tel, avis, note = 0, ficheUrl }) =>
  coque({
    type: "lead", etiquette: "Même client, nouvelle simulation", titre: nom || "Sans nom", lien: ficheUrl, apercu: "Pas de nouvelle fiche : tout est sur la fiche existante.",
    corps: `
    <p style="margin:8px 0 0 0; font-size:15px; line-height:1.5; color:#334155;">Pas de nouvelle fiche : tout est sur la fiche existante.</p>${blocAvis(avis, note)}${actions({ tel })}`,
  });

module.exports = { coque, bouton, boutons, htmlLead, htmlCreneauApres, htmlDoublon, esc, LIGNE, GRIS };
