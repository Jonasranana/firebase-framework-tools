// ── Mails reçus par l'équipe : une seule présentation, une couleur par type (demande de Jonas du 22/12) ──
// bleu clair = commentaire dans une bulle · bleu nuit = nouveau lead ; rendez-vous choisi par le client dans un encadré rouge.
// Fonctions pures, testées dans mailEquipe.test.js. Tout texte reçu ici est brut : il est échappé ici, une seule fois.

const { lienBienvenue } = require("./messageLead");

const NAVY = "#122f4d";
const GRIS = "#64748b";
const LIGNE = "#e6eaf2";
const POLICE = "font-family:Helvetica,Arial,sans-serif;";
// Bleu nuit d'IP5 pour les nouveaux leads (Jonas : pas d'orange ni de vert, « plus classe »), bleu clair pour les commentaires.
// Le rouge ne sert qu'au rendez-vous et à l'alarme pub.
const COULEURS = { lead: "#122f4d", commentaire: "#3576b5", alarme: "#d92d20" };
const ROUGE = "#d92d20";
const ARDOISE = "#5d6f8b";
const VERT = "#1fa653"; // « Appeler » seulement (Jonas : « appeler c'est toujours en vert »)
const BLEU_AGENDA = "#2f7ae5"; // « Agenda » seulement
const CLAIR = { lead: "#25527f", commentaire: "#5a9ad6", alarme: "#ee5a4d" }; // fin du dégradé de la bande
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const maj = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const telLien = (t) => String(t ?? "").replace(/[^\d+]/g, "");
const telLisible = (t) => {
  const n = telLien(t).replace(/^(\+33|0033)/, "0");
  return /^0\d{9}$/.test(n) ? n.replace(/(\d{2})(?=\d)/g, "$1 ") : String(t ?? "");
};

// ── Mise en page (demande de Jonas : « mieux organisé », « homogène ») ──
// Des blocs de la même largeur, l'un sous l'autre. Dans un bloc : l'info à gauche, son bouton à droite.
// La note est un cercle, aligné sous les boutons ronds. Les revenus sont en étiquette dans le tableau. Mêmes coins, même taille partout.
const etiquetteHtml = (texte, fond, couleur = "#ffffff") =>
  `<span style="display:inline-block; background-color:${fond}; color:${couleur}; border-radius:6px; padding:2px 10px; font-size:14px; font-weight:bold; line-height:20px;">${texte}</span>`;
// Un bloc = deux lignes, toujours aux mêmes tailles : le client et le rendez-vous ont donc le même rectangle.
const deuxLignes = (haut, bas = "") => `<p style="margin:0; font-size:18px; font-weight:bold; line-height:26px;">${haut}</p>${bas && `
        <p style="margin:0; font-size:15px; line-height:24px;">${bas}</p>`}`;
const bouton = (href, texte, fond, large) => `
      <td><table role="presentation" width="${large}" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="${fond}" style="background-color:${fond}; border-radius:8px;"><a href="${esc(href)}" style="${POLICE} display:block; padding:9px 0; font-size:14px; font-weight:bold; line-height:18px; color:#ffffff; text-decoration:none; white-space:nowrap; border-radius:8px;">${esc(texte)}</a></td></tr></table></td>`;
// Bouton rond avec une icône, comme sur un téléphone. Si les images sont bloquées, le mot s'affiche sur la couleur.
const rond = (href, image, texte, fond) => {
  const img = `<img src="https://ip5energie.fr/images/email/${image}.png" width="48" height="48" alt="${esc(texte)}" style="display:block; width:48px; height:48px; border:0; border-radius:24px;"/>`;
  return `
      <td width="58" align="right" valign="middle" style="padding-left:10px;"><table role="presentation" width="48" cellpadding="0" cellspacing="0"><tr><td align="center" valign="middle" height="48" bgcolor="${fond}" style="${POLICE} height:48px; background-color:${fond}; border-radius:24px; font-size:11px; font-weight:bold; color:#ffffff;">${href ? `<a href="${esc(href)}" style="display:block; color:#ffffff; text-decoration:none;">${img}</a>` : img}</td></tr></table></td>`;
};
const bloc = (gauche, droite = "", { fond = "#f6f8fb", bord = LIGNE } = {}) => `
  <tr><td height="8" style="height:8px; font-size:0; line-height:0;">&nbsp;</td></tr>
  <tr><td bgcolor="${fond}" style="background-color:${fond}; border:1px solid ${bord}; border-radius:10px; padding:12px 13px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td valign="middle" height="50" style="${POLICE} height:50px; color:${NAVY};">${gauche}</td>${droite}
    </tr></table></td></tr>`;

// Fine bande de couleur (type du mail seulement), puis les blocs, déjà en HTML.
function coque({ type, etiquette, apercu = "", corps }) {
  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/></head>
<body style="margin:0; padding:0; background-color:#ffffff; ${POLICE}">
<div style="display:none; max-height:0; overflow:hidden;">${esc(String(apercu).slice(0, 140))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
  <tr><td bgcolor="${COULEURS[type]}" style="${POLICE} background-color:${COULEURS[type]}; background-image:linear-gradient(90deg, ${COULEURS[type]} 35%, ${CLAIR[type]}); border-radius:10px; padding:8px 14px; font-size:14px; font-weight:bold; line-height:1.4; color:#ffffff;">${esc(etiquette)}</td></tr>${corps}
</table>
</body>
</html>`;
}

// Bloc client : le nom (il ouvre la fiche ou la bulle), une ligne dessous, le bouton à droite.
const blocClient = ({ nom, lien, dessous = "", droite = "" }) => {
  const n = esc(nom || "Sans nom");
  return bloc(deuxLignes(lien ? `<a href="${esc(lien)}" style="color:${NAVY}; text-decoration:none;">${n}</a>` : n, dessous), droite);
};
// Commentaire : le client et la bulle à droite.
const blocBulle = ({ nom, lien }) => blocClient({ nom, lien, droite: rond(lien, "bouton-bulle", "Bulle", COULEURS.commentaire) });
const blocLead = ({ nom, tel, ficheUrl, qui = "" }) => {
  const t = telLien(tel);
  return blocClient({
    nom, lien: ficheUrl,
    dessous: [t && `<a href="tel:${esc(t)}" style="color:${NAVY}; text-decoration:none; white-space:nowrap;">${esc(telLisible(tel))}</a>`, qui && `<span style="color:${GRIS};">${esc(qui)}</span>`].filter(Boolean).join(" · "),
    droite: t && rond(`tel:${t}`, "bouton-appeler", "Appeler", VERT),
  });
};

// Rendez-vous choisi par le client, en rouge : le jour, puis « Appeler à 14 h 30, pas avant » ; bouton agenda bleu à droite (agendaRdv reconnaît iPhone ou Android).
function blocRdv({ creneau, icsUrl }) {
  const precis = !!(creneau.ymd && creneau.heure);
  const texte = String(creneau.texte || creneau.libelle || "");
  const [, jour, heure] = texte.match(/^(.+?) ((?:à|entre) \d.*)$/) ?? [null, texte, ""]; // « demain à 14 h 30 », « demain entre 9 h et 12 h »
  const serre = (t) => esc(t).replace(/(\d) h( \d)?/g, (x) => x.replace(/ /g, "&nbsp;")); // l'heure n'est jamais coupée
  const consigne = heure ? `Appeler ${serre(heure)}${precis ? ", pas avant" : ""}` : precis ? "Appeler à cette heure, pas avant" : "";
  return bloc(deuxLignes(`<span style="color:${ROUGE};">${serre(maj(jour))}</span>`, consigne && `<b style="color:${ROUGE};">${consigne}</b>`),
    precis && icsUrl ? rond(icsUrl, "bouton-agenda", "Agenda", BLEU_AGENDA) : "", { fond: "#fef1f0", bord: ROUGE });
}

// Message de bienvenue par WhatsApp, déjà écrit avec la brochure (messageLead.js). Rien pour un numéro fixe.
const blocWhatsApp = (d) => {
  const lien = lienBienvenue(d);
  return lien ? bloc(deuxLignes("Message de bienvenue", "Déjà écrit, avec la brochure"), rond(lien, "bouton-whatsapp", "WhatsApp", VERT)) : "";
};

// Tableau des infos : [libellé, valeur en HTML].
const tableau = (lignes) => `
  <tr><td style="padding:10px 14px 16px 14px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${POLICE} font-size:15px; line-height:1.45; color:${NAVY};">${lignes
    .map(([l, v], i) => {
      const trait = i ? `border-top:1px solid ${LIGNE};` : "";
      return `
      <tr><td valign="top" width="38%" style="padding:8px 12px 8px 0; ${trait} color:${GRIS};">${esc(l)}</td><td valign="top" style="padding:8px 0; ${trait}">${v}</td></tr>`;
    })
    .join("")}
    </table></td></tr>`;

// Avis, avec la note de la fiche (colonne « ⭐ Note » de Pac Pac) dans un cercle qui se remplit : une image par note (scripts/icones-mail.cjs).
const AVIS = { bon: "#128a43", verifier: "#a36a00", non: ROUGE };
const cercleNote = (note) => {
  const n = Math.min(99, Math.max(0, Math.round(Number(note) || 0)));
  return n ? `
      <td width="58" align="right" valign="middle" style="${POLICE} padding-left:10px; font-size:15px; font-weight:bold;"><img src="https://ip5energie.fr/images/email/note/${n}.png" width="48" height="48" alt="${n} %" style="display:block; width:48px; height:48px; border:0;"/></td>` : "";
};
const blocAvis = (a, note) =>
  bloc(deuxLignes(`<span style="color:${AVIS[a.niveau]};">${esc(a.titre)}</span>`, esc(maj(a.detail).replace(/^Propriétaire d'une maison, chauffée (au .+)$/, "Propriétaire, maison $1"))), cercleNote(note));

// Revenus en étiquette, à la couleur du profil d'aides (mêmes couleurs que le simulateur). Texte foncé sur le jaune, pour rester lisible.
const PROFILS = [[/bleu/i, "#2563eb", "#ffffff"], [/jaune/i, "#fbbf24", NAVY], [/violet/i, "#7c3aed", "#ffffff"], [/rose/i, "#ec4899", "#ffffff"]];
const valeurHtml = (libelle, v) => {
  const p = libelle === "Revenus" && PROFILS.find(([re]) => re.test(v));
  return p ? etiquetteHtml(esc(v), p[1], p[2]) : esc(v);
};

// Questions que le client peut passer dans le simulateur : « Pas répondu » en rouge, pour les demander au téléphone (Jonas, 24/12).
const FACULTATIVES = ["Revenus", "Surface", "Foyer", "Échéance"];
const PAS_REPONDU = etiquetteHtml("Pas répondu", ROUGE);

// Nouveau lead (site, demande de rappel ou formulaire Facebook). d : champs bruts de la demande.
function htmlLead(d) {
  const simulateur = !!d.simulationResult && !d.requestType && d.via !== "facebook";
  const rempli = (v) => (typeof v === "string" || typeof v === "number") && !!String(v).trim();
  const lignes = [
    ["Revenus", d.incomeBracket],
    ["Projet", d.projectType],
    ["Logement", d.housingType],
    ["Occupant", d.ownerStatus],
    ["Chauffage actuel", d.currentHeating],
    ["Surface", d.surface ? `${d.surface} m²` : ""],
    ["Foyer", d.householdSize],
    ["Échéance", d.projectTiming],
    ["Code postal", [d.postalCode, d.city].filter(Boolean).join(" ")],
    ...(d.extraRows ?? []),
    ["E-mail", d.email],
    ["Résultat affiché", d.simulationResult],
  ].filter(([l, v]) => rempli(v) || (simulateur && FACULTATIVES.includes(l)));
  const origine = d.via === "facebook" ? "formulaire Facebook" : "site";
  const etiquette = d.creneau ? "Nouveau lead avec rendez-vous" : /rappel/i.test(d.requestType || "") ? "Nouveau lead, demande de rappel" : "Nouveau lead";
  const infos = [...lignes, ["Vient du", origine]].map(([l, v]) => [l, rempli(v) ? valeurHtml(l, v) : PAS_REPONDU]);
  return coque({
    type: "lead",
    etiquette,
    apercu: [d.creneau && `Rendez-vous ${d.creneau.texte || d.creneau.libelle}`, d.avis && `${d.avis.titre} : ${d.avis.detail}`].filter(Boolean).join(". "),
    corps: `${d.creneau ? blocRdv(d) : ""}${blocLead({ nom: d.name, tel: d.phone, ficheUrl: d.ficheUrl })}${d.avis?.niveau === "non" ? "" : blocWhatsApp({ nom: d.name, tel: d.phone, creneau: d.creneau, souhait: d.souhait })}${d.avis ? blocAvis(d.avis, d.note) : ""}${tableau(infos)}${d.ref ? `
  <tr><td style="${POLICE} padding:0 14px 16px 14px; font-size:11px; color:#94a3b8;">Réf. ${esc(d.ref)}</td></tr>` : ""}`,
  });
}

// Suites d'un lead déjà reçu, envoyées dans la même conversation.
const htmlCreneauApres = ({ creneau, nom, tel, ficheUrl, icsUrl }) =>
  coque({
    type: "lead", etiquette: "Rendez-vous choisi par le client", apercu: creneau.texte || creneau.libelle,
    corps: `${blocRdv({ creneau, icsUrl })}${blocLead({ nom, tel, ficheUrl })}${blocWhatsApp({ nom, tel, creneau })}`,
  });
const htmlDoublon = ({ nom, tel, avis, note = 0, ficheUrl }) =>
  coque({
    type: "lead", etiquette: "Même client, nouvelle simulation", apercu: "Pas de nouvelle fiche : tout est sur la fiche existante.",
    corps: `${blocLead({ nom, tel, ficheUrl })}${blocAvis(avis, note)}${bloc(deuxLignes("Pas de nouvelle fiche", "Tout est sur la fiche existante"), rond(ficheUrl, "bouton-refait", "Fiche", ARDOISE))}`,
  });

// « À rappeler dans 20 min » : l'heure d'abord, puis le client. En rouge seulement si le client a choisi l'heure lui-même.
function htmlRappel({ nom, tel, ficheUrl, heure, minutes, rdv, lead, origine, qui, codePostal, dernier }) {
  const h = heure.replace(/^0?(\d+):(\d+)$/, (_, a, b) => `${a}&nbsp;h${b === "00" ? "" : `&nbsp;${b}`}`);
  const c = rdv ? ROUGE : NAVY;
  return coque({
    type: "lead",
    etiquette: rdv ? "Rendez-vous téléphonique dans un instant" : lead ? "Lead à rappeler" : "Client à rappeler",
    apercu: `À rappeler dans ${minutes} min${qui ? `, par ${qui}` : ""}`,
    corps: `${bloc(deuxLignes(`<span style="color:${c};">Dans ${Number(minutes)} min</span>`, `<b style="color:${c};">Appeler à ${h}${rdv ? ", pas avant" : ""}</b>`), rond("", "bouton-heure", "Heure", ROUGE), rdv ? { fond: "#fef1f0", bord: ROUGE } : {})}${blocLead({ nom, tel, ficheUrl })}${tableau([
      ["À rappeler par", qui ? `<b>${esc(qui)}</b>` : "personne n'est désigné, à voir avec l'équipe"],
      rdv && ["Heure choisie par", "le client lui-même"],
      (rdv || lead) && ["Vient du", esc(origine)],
      codePostal && ["Code postal", esc(codePostal)],
      dernier && ["Dernier message", esc(dernier)],
    ].filter(Boolean))}`,
  });
}
// Mail de 9 h : les NRP à retenter, un bloc par client.
const htmlNrp = (liste) =>
  coque({
    type: "lead", etiquette: `${liste.length} NRP à rappeler aujourd'hui`, apercu: "Ils ne répondaient pas il y a 2 jours : on retente un appel.",
    corps: `
  <tr><td style="${POLICE} padding:12px 14px 4px 14px; font-size:15px; line-height:1.45; color:${NAVY};">Ils ne répondaient pas il y a 2 jours : on retente un appel.</td></tr>${liste.map(({ nom, tel, ficheUrl, qui }) => blocLead({ nom, tel, ficheUrl, qui })).join("")}`,
  });

// ── Le Journal des aides ── les nouvelles importantes d'abord (encadré rouge clair), puis les autres.
// n : le document crm_news du jour ; dateFr : « mercredi 23 décembre ».
const lienWeb = (u) => (/^https?:\/\//i.test(String(u ?? "")) ? String(u) : "");
const blocActu = (x) => {
  const imp = x.importance === "haute";
  const url = lienWeb(x.url);
  return `
  <tr><td height="8" style="height:8px; font-size:0; line-height:0;">&nbsp;</td></tr>
  <tr><td bgcolor="${imp ? "#fef1f0" : "#f6f8fb"}" style="${POLICE} background-color:${imp ? "#fef1f0" : "#f6f8fb"}; border:1px solid ${imp ? ROUGE : LIGNE}; border-radius:10px; padding:13px 14px; color:${NAVY};">
    <p style="margin:0; font-size:13px; line-height:20px; color:${GRIS};">${imp ? `<b style="color:${ROUGE};">Important</b>${x.category ? " · " : ""}` : ""}${esc(x.category)}</p>
    <p style="margin:2px 0 0 0; font-size:17px; font-weight:bold; line-height:24px;">${esc(x.title)}</p>${x.summary ? `
    <p style="margin:6px 0 0 0; font-size:15px; line-height:22px; color:#334155;">${esc(x.summary)}</p>` : ""}${x.impact ? `
    <p style="margin:10px 0 0 0; padding-top:10px; border-top:1px solid ${imp ? "#f6cfcb" : LIGNE}; font-size:15px; line-height:22px;"><b>Pour IP5 :</b> ${esc(x.impact)}</p>` : ""}${url ? `
    <p style="margin:8px 0 0 0; font-size:13px; line-height:20px;"><a href="${esc(url)}" style="color:${COULEURS.commentaire}; text-decoration:underline;">${esc(x.sourceName || "Lire l'article")}</a></p>` : ""}
  </td></tr>`;
};
function htmlJournal(n, dateFr) {
  const items = n.nothingNew || !Array.isArray(n.items) ? [] : n.items;
  const tries = [...items.filter((x) => x.importance === "haute"), ...items.filter((x) => x.importance !== "haute")];
  const titre = n.title || (items.length ? "Les nouvelles du jour" : "Rien de nouveau aujourd'hui");
  const resume = n.summary || (items.length ? "" : "Rien de nouveau aujourd'hui sur MaPrimeRénov', les CEE et les pompes à chaleur.");
  return coque({
    type: "lead", etiquette: `Journal des aides · ${dateFr}`, apercu: resume || titre,
    corps: `
  <tr><td style="${POLICE} padding:14px 14px 6px 14px; color:${NAVY};">
    <p style="margin:0; font-size:20px; font-weight:bold; line-height:27px;">${esc(titre)}</p>${resume ? `
    <p style="margin:6px 0 0 0; font-size:15px; line-height:22px; color:#334155;">${esc(resume)}</p>` : ""}
  </td></tr>${tries.map(blocActu).join("")}
  <tr><td style="padding:16px 14px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${bouton("https://ip5energie.fr/admin#actus", "Voir dans le CRM", COULEURS.lead, 150)}</tr></table></td></tr>`,
  });
}

const titrePartie = (texte) => `
  <tr><td style="${POLICE} padding:20px 14px 0 14px; font-size:18px; font-weight:bold; line-height:26px; color:${NAVY};">${esc(texte)}</td></tr>`;
const paragraphe = (html, gris = false) => `
  <tr><td style="${POLICE} padding:12px 14px 4px 14px; font-size:${gris ? 13 : 15}px; line-height:1.45; color:${gris ? GRIS : NAVY};">${html}</td></tr>`;
const boutonBas = (href, texte) => `
  <tr><td style="padding:16px 14px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${bouton(href, texte, COULEURS.lead, 150)}</tr></table></td></tr>`;
// Une seule carte, plusieurs lignes séparées par un trait.
const carteLignes = (lignes) => `
  <tr><td height="8" style="height:8px; font-size:0; line-height:0;">&nbsp;</td></tr>
  <tr><td bgcolor="#f6f8fb" style="background-color:#f6f8fb; border:1px solid ${LIGNE}; border-radius:10px; padding:2px 13px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lignes.map((l, i) => `
    <tr><td style="padding:11px 0;${i ? ` border-top:1px solid ${LIGNE};` : ""}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${l}</tr></table></td></tr>`).join("")}
  </table></td></tr>`;

// ── Brief de 10 h : une carte par personne, une ligne par client (ce qui se passe, puis ce qu'il faut faire). ──
// personnes : [{ qui, clients: [{ nom, tel, ficheUrl, constat, action }], ensuite }]
const htmlBrief = ({ jour, personnes, ref }) =>
  coque({
    type: "lead", etiquette: `Les appels du jour · ${jour}`,
    apercu: personnes.map((p) => `${p.qui} : ${p.clients.length}`).join(" · ") || "Rien d'urgent aujourd'hui.",
    corps: `${paragraphe(personnes.length ? "Bonjour à tous. Commencez par le premier de votre liste." : "Bonjour à tous. Rien d'urgent aujourd'hui.")}${personnes.map((p) => `${titrePartie(p.qui)}${carteLignes(p.clients.map((c) => {
      const t = telLien(c.tel);
      return `<td valign="middle" style="${POLICE} color:${NAVY};">
        <p style="margin:0; font-size:16px; font-weight:bold; line-height:23px;"><a href="${esc(c.ficheUrl)}" style="color:${NAVY}; text-decoration:none;">${esc(c.nom)}</a></p>${t ? `
        <p style="margin:0; font-size:14px; line-height:21px;"><a href="tel:${esc(t)}" style="color:${GRIS}; text-decoration:none; white-space:nowrap;">${esc(telLisible(c.tel))}</a></p>` : ""}
        <p style="margin:3px 0 0 0; font-size:14px; line-height:20px; color:#334155;">${esc(maj(c.constat))}</p>
        <p style="margin:2px 0 0 0; font-size:15px; font-weight:bold; line-height:21px;">${esc(maj(c.action))}</p></td>${t ? rond(`tel:${t}`, "bouton-appeler", "Appeler", VERT) : ""}`;
    }))}${p.ensuite ? paragraphe(esc(p.ensuite), true) : ""}`).join("")}${ref ? `
  <tr><td style="${POLICE} padding:16px 14px; font-size:11px; color:#94a3b8;">Réf. ${esc(ref)}</td></tr>` : ""}`,
  });

// ── Rapport du lundi ── tuiles : [[titre, valeur, détail]], par deux ; personnes : [{ nom, actions, interesses, propals, nrp }]
function htmlSemaine({ periode, tuiles, pasAppeles, creneaux, raisons, personnes }) {
  const tuile = ([titre, valeur, detail]) => `<td width="49%" valign="top" bgcolor="#f6f8fb" style="${POLICE} background-color:#f6f8fb; border:1px solid ${LIGNE}; border-radius:10px; padding:11px 13px; color:${NAVY};">
        <p style="margin:0; font-size:13px; line-height:19px; color:${GRIS};">${esc(titre)}</p>
        <p style="margin:0; font-size:24px; font-weight:bold; line-height:32px;">${esc(valeur)}</p>${detail ? `
        <p style="margin:0; font-size:12px; line-height:17px; color:${GRIS};">${esc(detail)}</p>` : ""}</td>`;
  const paires = [];
  for (let i = 0; i < tuiles.length; i += 2) paires.push(tuiles.slice(i, i + 2));
  const pl = (n) => (n > 1 ? "s" : "");
  const cel = (v, gauche, tete) => `<td align="${gauche ? "left" : "center"}" style="padding:8px 2px; ${tete ? `color:${GRIS}; font-size:12px;` : `border-top:1px solid ${LIGNE};${gauche ? " font-weight:bold;" : ""}`}">${esc(v)}</td>`;
  return coque({
    type: "lead", etiquette: `Ta semaine IP5 · ${periode}`, apercu: tuiles.map(([t, v]) => `${t} : ${v}`).join(" · "),
    corps: `${pasAppeles ? bloc(deuxLignes(`<span style="color:${ROUGE};">${pasAppeles} lead${pl(pasAppeles)} pas encore appelé${pl(pasAppeles)}</span>`, "En ce moment, dans Pac Pac"), rond("https://ip5energie.fr/admin", "bouton-heure", "Voir", ROUGE), { fond: "#fef1f0", bord: ROUGE }) : ""}${paires.map((p) => `
  <tr><td height="8" style="height:8px; font-size:0; line-height:0;">&nbsp;</td></tr>
  <tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;"><tr>${p.map(tuile).join(`<td width="2%" style="font-size:0;">&nbsp;</td>`)}</tr></table></td></tr>`).join("")}${creneaux ? paragraphe(`${creneaux} client${creneaux > 1 ? "s ont choisi leur" : " a choisi son"} heure d'appel sur le site.`) : ""}${raisons.length ? `${titrePartie("Pourquoi on a perdu des leads")}${tableau(raisons.map(([r, n]) => [r, `<b>${esc(n)}</b>`]))}` : ""}${personnes.length ? `${titrePartie("Qui a fait quoi")}
  <tr><td style="padding:4px 14px 0 14px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${POLICE} font-size:15px; line-height:1.4; color:${NAVY};">
    <tr>${["", "Actions", "Intéressés", "Propals", "NRP"].map((t, i) => cel(t, !i, true)).join("")}</tr>${personnes.map((p) => `
    <tr>${[p.nom, p.actions, p.interesses, p.propals, p.nrp].map((v, i) => cel(v, !i)).join("")}</tr>`).join("")}
  </table></td></tr>` : ""}${boutonBas("https://ip5energie.fr/admin#renta", "Ouvrir Publicité")}`,
  });
}

// ── Alarme pub ── seul mail à bande rouge. dernier : date du dernier lead déjà écrite en français.
function htmlAlarme({ raison, sujet, heures, dernier }) {
  const paiement = raison === "paiement";
  const etapes = [
    ["Regarde tes pubs dans Meta", "Sont-elles « Actives » ? Y a-t-il un message rouge (paiement, compte) ?"],
    ["Vérifie le paiement", "La carte dans « Facturation », et l'argent sur le compte Finom."],
    ["Pub coupée exprès ?", "Dans Pac Pac, touche « Pub coupée exprès » : plus d'alerte pendant 7 jours."],
  ];
  const titre = paiement ? "Un paiement a été refusé" : `Aucun lead depuis ${heures == null ? "plus de 3 jours" : `${heures} heures`}`;
  return coque({
    type: "alarme", etiquette: "Alarme pub", apercu: titre,
    corps: `${bloc(deuxLignes(`<span style="color:${ROUGE};">${esc(titre)}</span>`, paiement ? esc(sujet) : dernier && `Dernier lead : ${esc(dernier)}`), "", { fond: "#fef1f0", bord: ROUGE })}${paiement ? paragraphe("Le mail est dans la boîte contact@. Si c'est la pub Meta, elle s'arrête tant que le paiement n'est pas passé.") : ""}${titrePartie("Quoi faire")}${carteLignes(etapes.map(([t, d], i) => `<td width="34" valign="top" style="${POLICE} font-size:20px; font-weight:bold; line-height:23px; color:${COULEURS.commentaire};">${i + 1}</td><td valign="top" style="${POLICE} color:${NAVY};">
        <p style="margin:0; font-size:16px; font-weight:bold; line-height:23px;">${esc(t)}</p>
        <p style="margin:0; font-size:14px; line-height:20px; color:#334155;">${esc(d)}</p></td>`))}${boutonBas("https://adsmanager.facebook.com/", "Ouvrir Meta")}`,
  });
}
function htmlPanne({ page, prenom, appareil, heure, n, message }) {
  return coque({
    type: "alarme", etiquette: "Page en panne", apercu: `${page} : ${prenom}, ${heure}`,
    corps: `${bloc(deuxLignes(`<span style="color:${ROUGE};">${esc(page)}</span>`, `Chez ${esc(prenom)}, sur ${esc(appareil)}, à ${esc(heure)}${n > 1 ? ` · ${n} fois en tout` : ""}`), "", { fond: "#fef1f0", bord: ROUGE })}${paragraphe("Cette page ne s'est pas affichée. Le reste du CRM marche toujours.")}${paragraphe("<b>Quoi faire :</b> envoie ce mail à Claude, il a ce qu'il faut pour réparer.")}${paragraphe(`Message technique : ${esc(message)}`, true)}`,
  });
}
const htmlReprise = ({ dernier }) =>
  coque({ type: "lead", etiquette: "Pub : c'est reparti", apercu: "Un lead de la pub est arrivé.", corps: `${bloc(deuxLignes("Les leads reviennent", `Dernier lead : ${esc(dernier)}`))}${paragraphe("L'alarme est retirée de Pac Pac.")}` });

module.exports = { htmlPanne, htmlBrief, htmlSemaine, htmlAlarme, htmlReprise, htmlJournal, htmlRappel, htmlNrp, blocBulle, COULEURS, coque, bouton, htmlLead, htmlCreneauApres, htmlDoublon, esc, LIGNE, GRIS };
