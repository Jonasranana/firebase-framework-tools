// ─────────────────────────────────────────────────────────────────────────
// Brief commercial du jour (mail à contact@ip5energie.com, 10 h heure de Paris) :
// qui appeler et quels dossiers faire avancer aujourd'hui, d'après Pac Pac.
// Règles (validées avec Jonas le 30/11/2026, voir CLAUDE.md) :
//  - « Dernier appel » = dernier changement d'étiquette fait par une personne, ou relance d'appel
//    tracée (🔁 Relance … : appel) ; sinon « dernier appel non renseigné ».
//  - Mebarek ne fait que les premiers appels : un dossier avancé (docs, propal, signé, pose) va à
//    Carole (Alexis seulement si la fiche lui est attribuée), jamais à Mebarek.
//  - Pas de relance inutile : fiche traitée par quelqu'un depuis moins de 24 h (48 h pour un dossier
//    avancé), rappel prévu plus tard, consigne « ne plus appeler / stop » → pas dans la liste.
//  - Perdus, pas éligibles, pas bons, mauvais numéros, corbeille : jamais.
// Fonctions pures (testables sans base) ; l'envoi est dans rapportLundi.js.
// ─────────────────────────────────────────────────────────────────────────
const sans = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const J = 86400000;
const H = 3600000;
const dateParis = (t) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(t);
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
// Jours du calendrier (heure de Paris) entre une date et maintenant : « avant-hier » = 2 j.
const joursCal = (t, now) => Math.max(0, Math.round((Date.parse(dateParis(now)) - Date.parse(dateParis(t))) / J));
// Lead frais (règle de Jonas du 5/12 : « Mebarek n'appelle pas les leads frais ») :
// rangé dans « Nouveaux leads », ou arrivé depuis moins de 21 jours (hors « 0/ Contacts », la file des vieux contacts).
// Un lead frais n'est jamais donné à Mebarek, ni par le brief ni par le matin de 9 h.
const FRAIS_JOURS = 21;
function estFrais(l, now) {
  if (l.group === "contacts") return false;
  if (l.group === "nouveaux") return true;
  const c = ms(l.createdAt);
  return !!c && now - c < FRAIS_JOURS * J;
}
const jj = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");

// Formulaire Facebook : les réponses sont rangées sous le texte des questions (« quel est votre logement ? »).
// On les ramène aux mêmes cases que le site. Copie de client/src/lib/noteLead.ts.
function reponsesFacebook(l) {
  const d = l.details ?? {};
  if (!d["Formulaire Meta"] && !/facebook/i.test(l.source ?? "")) return d;
  const cles = Object.keys(d).map((k) => [sans(k).replace(/_/g, " "), sans(d[k]).replace(/_/g, " ")]);
  const lire = (re, sauf) => cles.find(([k]) => re.test(k) && !(sauf && sauf.test(k)))?.[1] ?? "";
  const logement = lire(/logement|proprietaire|locataire/, /chauff|surface|principale/);
  return {
    "Propriétaire": d["Propriétaire"] || (/locat|loue/.test(logement) ? "locataire" : /propri/.test(logement) ? "proprietaire" : ""),
    "Logement": d["Logement"] || logement,
    "Chauffage": d["Chauffage"] || lire(/chauff/),
    "Revenus": d["Revenus"] || lire(/revenu/),
    "Échéance": d["Échéance"] || lire(/projet|realiser|quand souhait/),
  };
}

// Barème de client/src/lib/noteLead.ts.
function noteLead(l) {
  const d = reponsesFacebook(l);
  const f = l.fields ?? {};
  const proprio = sans(d["Propriétaire"]);
  const logement = sans(d["Logement"]);
  const chauffage = sans(d["Chauffage"] || f.chauffageSite);
  const revenus = sans(d["Revenus"] || f.tranche || f.revenus);
  const echeance = sans(d["Échéance"]);
  if (!proprio && !logement && !chauffage && !revenus && !echeance) return null;
  let n = 40;
  if (/locataire/.test(proprio)) n -= 30;
  else if (/proprietaire/.test(proprio)) n += 15;
  if (/appartement/.test(logement)) n -= 25;
  else if (/maison/.test(logement)) n += 10;
  if (/fioul|gaz|propane|charbon/.test(chauffage)) n += 15;
  else if (/electri/.test(chauffage)) n += 5;
  else if (/pompe|pac\b/.test(chauffage)) n -= 20;
  if (/bleu|tres modeste/.test(revenus)) n += 15;
  else if (/jaune|modeste/.test(revenus)) n += 12;
  else if (/violet|intermediaire/.test(revenus)) n += 5;
  else if (/rose|superieur|aise/.test(revenus)) n -= 10;
  if (/des que possible/.test(echeance)) n += 10;
  else if (/6 mois/.test(echeance)) n += 3;
  else if (/renseigne/.test(echeance)) n -= 5;
  if (/rappel/i.test(String(f.typeDemande ?? ""))) n += 5;
  if (/incomplet/i.test(l.source ?? "")) n -= 10;
  return Math.max(1, Math.min(99, n));
}

// Libellés d'origine des étiquettes (client/src/lib/crm.ts) : complétés par ceux du tableau (étiquettes ajoutées).
const BASE = { a_appeler: "À appeler", rappel_demande: "Rappel demandé", interesse: "Intéressé", rdv_pris: "RDV pris", vt_faite_bets: "VT faite par bets", en_cours_bets: "En cours chez BETS", en_cours: "en cours", attente_docs: "Attente docs", docs_recu: "Docs recu", a_relancer: "A Relancer", manque_revenu: "Manque les Revenu", manque_info: "Manque les infos", nrp: "NRP", nrp2: "NRP 2", mauvais_numero: "Mauvais numéro", pas_interesse: "Pas intéressé", pas_eligible_revenu: "Pas éligible revenu", pas_eligible_pac: "Pas éligible à la PAC", panneau_solaire: "Panneau solaire", proposition_envoyee: "Proposition envoyer", me_rappelle: "Me rappelle", instal_prevu: "Installation prévue", propal_praimy: "Proposition PRAIMY à faire", nouveau_lead: "🆕 Nouveau lead", complique: "Compliqué", pas_adapte: "Pas adapté", propal_recu: "PROPAL RECU", installer_bets: "installer bets", pas_bon: "PAS BON", whatsapp_envoye: "whattapp envoyé", attente_revenus: "Attente revenus", vt_praimy: "VT PRAIMY", a_rap_carole: "A RAP CAROLE" };

const PIECES = ["Avis d'imposition", "Pièce d'identité", "Facture énergie"];
const SLOTS = [["premierAppel", "1er"], ["deuxiemeAppel", "2e"], ["troisiemeAppel", "3e"], ["quatriemeAppel", "4e"], ["cinquiemeAppel", "5e"]];
// Traces automatiques qui ne sont pas des actions commerciales.
const AUTO = /^(Groupe\b|Attribué à|Rangement|Importé depuis Monday|Restauration|Étape : vide|Etape : vide|Montant attendu|% de réussite|Prime CEE|MaPrimeRénov' \(Praimy\)|Date prévue|Suivi Praimy|⚡ Automatisation|Fiche archivée|Fiche ressortie)/i;
const humain = (n) => /@/.test(String(n?.by ?? "")) && !/^(automation|assistant-ia|import)/i.test(String(n?.by ?? ""));

function nomEquipe(v) {
  const s = sans(v);
  if (/meba/.test(s)) return "Mebarek";
  if (/carol/.test(s)) return "Carole";
  if (/alexis/.test(s)) return "Alexis";
  if (/jonas/.test(s)) return "Jonas";
  if (/^contact/.test(s)) return "l'équipe (contact@)";
  return String(v ?? "").split("@")[0];
}

function analyser(l, labels, now) {
  const f = l.fields ?? {};
  const label = String(labels[l.status] ?? BASE[l.status] ?? l.status ?? "").trim();
  const tag = sans(label);
  const etape = String(labels[f.c_sxgefs] ?? f.c_sxgefs ?? "").trim();
  const notes = (l.notes ?? []).filter((n) => n && ms(n.at)).sort((a, b) => ms(b.at) - ms(a.at));
  const humaines = notes.filter(humain);
  const actions = humaines.filter((n) => !(n.kind === "statut" && AUTO.test(String(n.text ?? ""))) && n.kind !== "ia");
  const appel = actions.find((n) => (n.kind === "statut" && /→/.test(n.text ?? "") && !/^(🔔|🔕)/.test(n.text ?? "")) || /🔁 Relance .*: appel/.test(n.text ?? ""));
  const derniereAction = actions[0] ? ms(actions[0].at) : 0;
  const commentaire = humaines.find((n) => n.kind === "note" && !/^🔁/.test(n.text ?? ""))?.text || f.notesRapides || f.resume || "";
  const texteNotes = sans(humaines.filter((n) => n.kind === "note").map((n) => n.text).join(" \n "));
  const consigneStop = /ne (plus|pas) (l')?(appeler|rappeler|contacter|deranger)|\bstop\b|ne veut plus|plus interesse/.test(texteNotes);
  const relanceRecente = humaines.find((n) => /^🔁 Relance/.test(n.text ?? "") && now - ms(n.at) < 3 * J);
  const mailRecent = notes.find((n) => (n.kind === "mail" || n.kind === "message") && now - ms(n.at) < 2 * J);
  const appels = SLOTS.filter(([k]) => f[k]).map(([k, s]) => `${s} ${f[k]}`).join(", ");
  const pieces = PIECES.filter((p) => !(l.docCats ?? []).includes(p));
  return { f, label, tag, etape, appel, derniereAction, commentaire, consigneStop, relanceRecente, mailRecent, appels, pieces, score: noteLead(l) };
}

const PERDU = /pas interesse|mauvais numero|pas eligible|pas adapte|pas bon|prospe pas bon|lead pas bon|desinscrit|perdu|ne donne pas suite|panneau solaire/;
const AVANCE = /sign|attente docs|docs? recu|manque|installer|instal|en cours chez bets|vt |propal praimy|praimy|bets/;

function priorites(leads, labels, now, optouts = new Set()) {
  const today = dateParis(now);
  const sections = { creneaux: [], retard: [], dossiers: [], propals: [], nouveaux: [], nrp: [] };
  const ecartes = { recents: 0, consigne: 0, rappelFutur: 0, vieuxRappels: 0 };
  for (const l of leads) {
    if (l.deletedAt || (l.board || "leads") !== "leads") continue;
    const a = analyser(l, labels, now);
    if (PERDU.test(a.tag)) continue;
    if (a.consigneStop || (l.email && optouts.has(String(l.email).trim().toLowerCase()) && /nrp|a appeler/.test(a.tag))) { ecartes.consigne++; continue; }
    const rappel = String(l.rappelLe || "").slice(0, 10);
    if (rappel && rappel > today) { ecartes.rappelFutur++; continue; }
    const depuis = a.derniereAction ? now - a.derniereAction : Infinity;
    const et = sans(a.etape);
    const pipe = sans(a.f.pipeline);
    if (/^(pose|termine|installe)/.test(et) || /installe$/.test(pipe)) continue; // chantier terminé
    // Dossier avancé : étape « 🧭 Étape » renseignée (hors tout début), étiquette ou pipeline d'un dossier en cours.
    const avance = (et && !/^(rdv|nouveau|a appeler)/.test(et)) || /sign|attente docs|docs? recu|manque|installer|instal prevu|installation prevue|en cours chez bets|propal praimy|proposition praimy|vt |en traitement|attente retour|attente d'un tiers|attente info/.test(a.tag) || /pose programmee|mandat|devis en signature|audit/.test(pipe);
    const interesse = /interesse|client qualifie|rdv pris/.test(a.tag);
    let section, pourquoi, quoi, poids = 0;
    if (rappel === today) {
      section = "creneaux";
      pourquoi = `Rappel promis pour aujourd'hui${a.f.rappelHeure ? ` à ${a.f.rappelHeure}` : ""}${a.f.creneauAppel ? ` (créneau choisi par le client : ${a.f.creneauAppel})` : ""}.`;
      quoi = "Appeler à l'heure promise, puis mettre à jour l'étiquette.";
    } else if (rappel && rappel < today) {
      if (now - Date.parse(`${rappel}T12:00:00Z`) > 14 * J) { ecartes.vieuxRappels++; continue; }
      if (depuis < 24 * H) { ecartes.recents++; continue; }
      section = "retard";
      pourquoi = `Rappel prévu le ${jj(rappel)}${a.f.rappelHeure ? ` à ${a.f.rappelHeure}` : ""}, pas encore fait.`;
      quoi = "Rappeler aujourd'hui ; si le client ne répond pas, reprogrammer le rappel dans la fiche (sinon il reste en retard).";
    } else if (/propal|proposition/.test(et) && !/a faire/.test(et) || (/propal|proposition/.test(a.tag) && !/praimy|a faire/.test(a.tag) && !et)) {
      if (depuis < 3 * J || a.relanceRecente) { ecartes.recents++; continue; }
      if (depuis > 30 * J) continue;
      section = "propals";
      pourquoi = `Proposition envoyée, sans réponse depuis ${Math.floor(depuis / J)} j.`;
      quoi = "Appeler pour savoir si le client a bien reçu la proposition et ce qu'il décide ; répondre à ses questions sur le reste à charge.";
    } else if (avance) {
      if (depuis < 2 * J) { ecartes.recents++; continue; }
      section = "dossiers";
      // L'étape « 🧭 Étape » prime ; sinon le pipeline ; sinon l'étiquette.
      const tout = et || pipe || a.tag;
      if (/mandat/.test(tout)) quoi = "Faire signer le mandat MaPrimeRénov' au client.";
      else if (/devis en signature|signature/.test(et + " " + pipe)) quoi = "Relancer le client pour la signature du devis.";
      else if (/audit valide|audit \/ valide/.test(tout)) quoi = "Audit validé : programmer la pré-visite puis la pose avec l'installateur.";
      else if (/audit en cours|audit/.test(tout)) quoi = "Vérifier dans Praimy si l'audit est validé ; sinon relancer l'auditeur et prévenir le client.";
      else if (/complique/.test(tout)) quoi = "Dossier compliqué : relire la dernière note et décider avec l'équipe (continuer, attendre ou classer).";
      else if (/bloque/.test(et)) quoi = "Dossier bloqué : relire la dernière note, appeler le client (ou le partenaire) pour lever le blocage et noter la suite.";
      else if (/pose programmee|installer|instal prevu|installation prevue/.test(tout)) quoi = `Confirmer la date de pose${a.f.datePose ? ` (${jj(String(a.f.datePose))})` : ""} avec le client et l'installateur.`;
      else if (/visite technique|vt /.test(tout)) quoi = "Confirmer la visite technique (date, heure) avec le client.";
      else if (/manque.*info|attente info|manque les info/.test(tout)) quoi = "Rappeler le client pour obtenir les informations qui manquent (revenus, foyer, chauffage) et compléter la fiche.";
      else if (/manque.*revenu|attente revenus/.test(tout)) quoi = "Récupérer l'avis d'imposition (revenus) pour calculer les aides.";
      else if (/attente docs|docs demandes/.test(tout)) quoi = a.pieces.length ? `Relancer pour les documents manquants : ${a.pieces.join(", ")}.` : "Relancer pour les documents manquants et les ranger dans la fiche.";
      else if (/docs? recus?/.test(tout)) quoi = "Vérifier les documents reçus et lancer le dossier (Praimy / BETS).";
      else if (/propal praimy|proposition praimy|propal.*a faire/.test(tout)) quoi = "Préparer et envoyer la proposition Praimy.";
      else if (/attente retour|attente d'un tiers/.test(tout)) quoi = "Relancer la personne qu'on attend (client ou partenaire) et noter la réponse.";
      else if (/sign/.test(tout)) quoi = "Client signé : vérifier où en est le dossier dans Praimy et écrire la prochaine étape dans la fiche.";
      else quoi = `Faire avancer le dossier (étape « ${a.etape || a.label} ») et noter la prochaine action.`;
      pourquoi = a.derniereAction ? `Aucune action notée depuis ${Math.floor(depuis / J)} j.` : "Aucune action notée sur ce dossier.";
      poids = /sign/.test(a.tag) ? 0 : /mandat|devis en signature|audit|pose|visite/.test(tout) ? 1 : /docs|info|revenu/.test(tout) ? 2 : /propal/.test(tout) ? 3 : 4;
    } else if (/nrp/.test(a.tag)) {
      const second = /2|deux/.test(a.tag);
      if (a.relanceRecente || depuis < (second ? 24 * H : 4 * H)) { ecartes.recents++; continue; }
      if (depuis > 14 * J) continue;
      section = "nrp";
      pourquoi = `${second ? "Deuxième" : "Première"} tentative sans réponse, il y a ${joursCal(a.derniereAction, now) || 1} j.`;
      quoi = second ? "Dernier essai : appeler à une autre heure, sinon envoyer le SMS de relance depuis Pac Pac." : "Rappeler à une autre heure que la première fois.";
    } else if (/nouveau lead|a appeler|rappel demande|a relancer|me rappel|a rap|client a rap/.test(a.tag) || interesse || l.group === "nouveaux") {
      if (depuis < 24 * H) { ecartes.recents++; continue; }
      const age = now - ms(l.createdAt);
      // Vieux contacts « À appeler » / nouveaux sans suite : file « 0/ Contacts », pas le brief du jour.
      if (age > 21 * J && /nouveau lead|a appeler/.test(a.tag)) continue;
      section = "nouveaux";
      pourquoi = /rappel demande|me rappel|a rap/.test(a.tag) ? "Le client a demandé qu'on le rappelle." : interesse ? "Client intéressé : à faire avancer vers la proposition." : /a relancer/.test(a.tag) ? "Client à relancer." : `Nouveau lead${age < 2 * J ? " du jour" : ` arrivé il y a ${Math.floor(age / J)} j`}, pas encore traité.`;
      quoi = interesse ? "Rappeler pour compléter les infos (revenus, chauffage, surface) et préparer la proposition." : "Appeler, vérifier l'éligibilité (propriétaire, maison, chauffage, revenus) et mettre l'étiquette.";
    } else continue;
    // Qui s'en occupe : Mebarek seulement pour les premiers appels des vieux contacts et des NRP qui ne sont plus frais ;
    // lead frais ou client qui avance : Carole (ou Alexis si attribué).
    // Code d'une étiquette « Attribué à » supprimée (o_xxxxx sans nom) : traité comme non attribué.
    const nomAttribue = (v) => { const t = String(labels[v] ?? v ?? ""); return /^o_[a-z0-9]{4,}$/i.test(t) ? "" : t; };
    const attribue = nomAttribue(a.f.attribue) || nomAttribue(a.f.commercial);
    let qui;
    if (/caro/.test(a.tag)) qui = "Carole";
    else if (/alex/.test(a.tag)) qui = "Alexis";
    else if (section === "dossiers" || section === "propals" || interesse || avance) qui = /alex/i.test(attribue) ? "Alexis" : "Carole"; // Carole fait avancer la plupart des dossiers (Jonas, 30/11) ; Alexis s'il est attribué
    else if (estFrais(l, now)) qui = attribue && !/meba/i.test(attribue) ? attribue : "Carole"; // lead frais : jamais Mebarek (Jonas, 5/12)
    else qui = attribue || "Mebarek (pas encore attribué)";
    // Une phrase simple pour le mail : ce qui se passe → ce qu'il faut faire.
    const h = a.f.rappelHeure ? ` à ${a.f.rappelHeure}` : "";
    const ilya = (t) => (t ? ` (rien de noté depuis ${Math.floor((now - t) / J)} j)` : " (rien de noté sur le dossier)");
    let constat, action;
    if (section === "creneaux") [constat, action] = [`il attend notre appel aujourd'hui${h}`, "l'appeler à l'heure prévue"];
    else if (section === "retard") {
      const ctx = /sign/.test(a.tag) ? "client signé, " : /propal|proposition/.test(a.tag + " " + sans(a.etape)) ? "proposition en cours, " : interesse ? "client intéressé, " : /rappel demande|me rappel|a rap/.test(a.tag) ? "il avait demandé qu'on le rappelle, " : "";
      [constat, action] = [`${ctx}on devait le rappeler le ${jj(rappel)}${h}`, "le rappeler aujourd'hui"];
    }
    else if (section === "propals") [constat, action] = [`proposition envoyée il y a ${Math.floor(depuis / J)} j, toujours pas de réponse`, "l'appeler pour avoir sa décision"];
    else if (section === "nrp") [constat, action] = [`n'a pas répondu il y a ${joursCal(a.derniereAction, now) || 1} j`, "réessayer à une autre heure"];
    else if (section === "nouveaux") {
      if (/rappel demande|me rappel|a rap/.test(a.tag)) [constat, action] = ["il a demandé qu'on le rappelle", "l'appeler"];
      else if (interesse) [constat, action] = ["il est intéressé", "l'appeler pour compléter ses infos et préparer la proposition"];
      else [constat, action] = [`nouveau lead (arrivé il y a ${Math.max(0, Math.floor((now - ms(l.createdAt)) / J))} j), pas encore traité`, "l'appeler et vérifier s'il est éligible"];
    } else {
      const sig = /sign/.test(a.tag) ? "signé, " : "";
      const q = sans(quoi);
      if (/mandat/.test(q)) [constat, action] = [`${sig}le mandat MaPrimeRénov' n'est pas encore signé`, "le lui faire signer"];
      else if (/signature du devis/.test(q)) [constat, action] = ["le devis n'est pas encore signé", "le relancer pour la signature"];
      else if (/audit valide/.test(q)) [constat, action] = [`${sig}l'audit est validé`, "programmer la pré-visite et la pose"];
      else if (/audit/.test(q)) [constat, action] = [`${sig}l'audit est en cours`, "vérifier dans Praimy s'il est validé"];
      else if (/bloque/.test(q)) [constat, action] = [`${sig}le dossier est bloqué`, "l'appeler pour débloquer (voir la dernière note)"];
      else if (/complique/.test(q)) [constat, action] = ["dossier compliqué", "décider de la suite avec l'équipe"];
      else if (/date de pose/.test(q)) [constat, action] = ["pose à caler", "confirmer la date avec lui et l'installateur"];
      else if (/visite technique/.test(q)) [constat, action] = ["visite technique à caler", "confirmer la date avec lui"];
      else if (/informations qui manquent/.test(q)) [constat, action] = ["il manque des infos (revenus, foyer, chauffage)", "l'appeler pour les avoir"];
      else if (/avis d'imposition/.test(q)) [constat, action] = ["il manque son avis d'imposition", "le lui demander"];
      else if (/documents manquants/.test(q)) [constat, action] = [`il manque des documents${a.pieces.length ? ` (${a.pieces.join(", ").toLowerCase()})` : ""}`, "les lui redemander"];
      else if (/documents recus/.test(q)) [constat, action] = ["documents reçus", "les vérifier et lancer le dossier"];
      else if (/proposition praimy/.test(q)) [constat, action] = ["la proposition Praimy n'est pas encore faite", "la préparer et l'envoyer"];
      else if (/personne qu'on attend/.test(q)) [constat, action] = ["on attend une réponse", "relancer"];
      else if (/signe/.test(q)) [constat, action] = ["client signé", "vérifier dans Praimy où en est le dossier et noter la suite"];
      else [constat, action] = [`dossier « ${a.etape || a.label} »`, "le faire avancer et noter la suite"];
      constat += ilya(a.derniereAction);
    }
    sections[section].push({
      constat, action, poids,
      id: l.id, nom: l.name || "Fiche sans nom", tel: l.phone || "", qui, statut: a.label || "sans étiquette", etape: a.etape, score: a.score,
      dernierAppel: a.appel ? `${joursCal(ms(a.appel.at), now) ? `il y a ${joursCal(ms(a.appel.at), now)} j` : "aujourd'hui"} (${jj(dateParis(ms(a.appel.at)))}, ${nomEquipe(a.appel.by)})` : "dernier appel non renseigné",
      appels: a.appels, pourquoi, quoi, commentaire: String(a.commentaire || "").replace(/\s+/g, " ").slice(0, 180),
      tri: section === "creneaux" ? String(a.f.rappelHeure || "99") : section === "nouveaux" || section === "nrp" ? -(a.score ?? 0) * 1e13 - depuis : section === "retard" ? rappel : section === "dossiers" ? poids * 1e13 - Math.min(depuis, 365 * J) : -depuis,
    });
  }
  for (const k of Object.keys(sections)) sections[k].sort((x, y) => (x.tri < y.tri ? -1 : x.tri > y.tri ? 1 : 0));
  return { today, sections, ecartes };
}

// Mail simple : pour chaque personne, ses 5 clients les plus importants, une phrase chacun.
const ORDRE = ["creneaux", "retard", "dossiers", "propals", "nouveaux", "nrp"];
const PAR_PERSONNE = 5;
const quiMail = (q) => (/^mebarek/i.test(q) ? "Mebarek" : q);

function render({ today, sections }, esc, ref = "") {
  const parQui = {};
  for (const k of ORDRE) for (const r of sections[k]) (parQui[quiMail(r.qui)] ??= []).push({ ...r, k });
  const nrpMebarek = (parQui.Mebarek ?? []).filter((r) => r.k === "nrp").length;
  const ordreQui = ["Carole", "Alexis", "Mebarek"].filter((q) => parQui[q]).concat(Object.keys(parQui).filter((q) => !["Carole", "Alexis", "Mebarek"].includes(q)));
  const blocs = ordreQui.map((q) => {
    const tout = parQui[q];
    // Ordre dans la liste de chacun : rendez-vous du jour, dossiers signés, propositions, rappels en retard,
    // autres dossiers, leads, NRP.
    const rang = (r) => (r.k === "creneaux" ? 0 : r.k === "dossiers" && r.poids <= 1 ? 1 : r.k === "propals" ? 2 : r.k === "retard" ? 3 : r.k === "dossiers" ? 4 : r.k === "nouveaux" ? 5 : 6);
    const liste = tout.map((r, i) => [r, i]).sort((x, y) => rang(x[0]) - rang(y[0]) || x[1] - y[1]).map(([r]) => r);
    const top = liste.slice(0, PAR_PERSONNE);
    const reste = liste.length - top.length;
    return `<h3 style="margin:20px 0 6px 0;font-size:17px;color:#173a5e;">${esc(q)}</h3>
      <ol style="margin:0;padding-left:20px;font-size:15px;line-height:1.5;">${top.map((r) => `<li style="margin:0 0 8px 0;"><a href="https://ip5energie.fr/admin?lead=${encodeURIComponent(r.id)}" style="color:#122f4d;font-weight:bold;">${esc(r.nom)}</a>${r.tel ? ` · ${esc(r.tel)}` : ""}<br>${esc(r.constat)} → <b>${esc(r.action)}</b>.</li>`).join("")}</ol>
      ${reste > 0 ? `<p style="margin:2px 0 0 0;font-size:13px;color:#6b7280;">Ensuite : ${q === "Mebarek" && nrpMebarek ? `${nrpMebarek} NRP à retenter (groupe NRP dans Pac Pac)` : `${reste} autre${reste > 1 ? "s" : ""} dans Pac Pac`}.</p>` : ""}`;
  }).join("");
  return `<div style="font-family:Arial,Helvetica,sans-serif;color:#122f4d;max-width:600px;">
    <p style="margin:0 0 6px 0;font-size:16px;">Bonjour à tous ☀️</p>
    <p style="margin:0 0 4px 0;font-size:15px;">Voici les appels les plus importants aujourd'hui (${today.slice(8, 10)}/${today.slice(5, 7)}). Commencez par le n° 1 de votre liste.</p>
    ${blocs || "<p>Rien d'urgent aujourd'hui.</p>"}
    ${ref ? `<p style="color:#9ca3af;font-size:11px;margin:18px 0 0 0;">Réf. ${esc(ref)}</p>` : ""}
  </div>`;
}

module.exports = { priorites, render, dateParis, noteLead, estFrais, FRAIS_JOURS };
