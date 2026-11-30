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
const jj = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");

// Barème de client/src/lib/noteLead.ts.
function noteLead(l) {
  const d = l.details ?? {};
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
const BASE = { a_appeler: "À appeler", rappel_demande: "Rappel demandé", interesse: "Intéressé", rdv_pris: "RDV pris", vt_faite_bets: "VT faite par bets", en_cours_bets: "En cours chez BETS", en_cours: "en cours", attente_docs: "Attente docs", docs_recu: "Docs recu", a_relancer: "A Relancer", manque_revenu: "Manque les Revenu", manque_info: "Manque les info", nrp: "NRP", nrp2: "NRP 2", mauvais_numero: "Mauvais numéro", pas_interesse: "Pas intéressé", pas_eligible_revenu: "Pas éligible revenu", pas_eligible_pac: "Pas eligible a la Pac", panneau_solaire: "Panneau solaire", proposition_envoyee: "Proposition envoyer", me_rappelle: "ME RAPELLE", instal_prevu: "Instal Prevu", propal_praimy: "PROPAL PRAIMY A FAIRE", nouveau_lead: "🆕 Nouveau lead", complique: "Compliqué", pas_adapte: "Pas adapté", propal_recu: "PROPAL RECU", installer_bets: "installer bets", pas_bon: "PAS BON", whatsapp_envoye: "whattapp envoyé", attente_revenus: "Attente revenus", vt_praimy: "VT PRAIMY", a_rap_carole: "A RAP CAROLE" };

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
    const avance = (et && !/^(rdv|nouveau|a appeler)/.test(et)) || /sign|attente docs|docs? recu|manque|installer|instal prevu|en cours chez bets|propal praimy|vt |en traitement|attente retour|attente d'un tiers|attente info/.test(a.tag) || /pose programmee|mandat|devis en signature|audit/.test(pipe);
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
      else if (/pose programmee|installer|instal prevu/.test(tout)) quoi = `Confirmer la date de pose${a.f.datePose ? ` (${jj(String(a.f.datePose))})` : ""} avec le client et l'installateur.`;
      else if (/visite technique|vt /.test(tout)) quoi = "Confirmer la visite technique (date, heure) avec le client.";
      else if (/manque.*info|attente info|manque les info/.test(tout)) quoi = "Rappeler le client pour obtenir les informations qui manquent (revenus, foyer, chauffage) et compléter la fiche.";
      else if (/manque.*revenu|attente revenus/.test(tout)) quoi = "Récupérer l'avis d'imposition (revenus) pour calculer les aides.";
      else if (/attente docs|docs demandes/.test(tout)) quoi = a.pieces.length ? `Relancer pour les documents manquants : ${a.pieces.join(", ")}.` : "Relancer pour les documents manquants et les ranger dans la fiche.";
      else if (/docs? recus?/.test(tout)) quoi = "Vérifier les documents reçus et lancer le dossier (Praimy / BETS).";
      else if (/propal praimy|propal.*a faire/.test(tout)) quoi = "Préparer et envoyer la proposition Praimy.";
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
    // Qui s'en occupe : Mebarek seulement pour les premiers appels ; dès que le client avance, Carole (ou Alexis si attribué).
    // Code d'une étiquette « Attribué à » supprimée (o_xxxxx sans nom) : traité comme non attribué.
    const nomAttribue = (v) => { const t = String(labels[v] ?? v ?? ""); return /^o_[a-z0-9]{4,}$/i.test(t) ? "" : t; };
    const attribue = nomAttribue(a.f.attribue) || nomAttribue(a.f.commercial);
    let qui;
    if (/caro/.test(a.tag)) qui = "Carole";
    else if (/alex/.test(a.tag)) qui = "Alexis";
    else if (section === "dossiers" || section === "propals" || interesse || avance) qui = /alex/i.test(attribue) ? "Alexis" : "Carole"; // Carole fait avancer la plupart des dossiers (Jonas, 30/11) ; Alexis s'il est attribué
    else qui = attribue || "Mebarek (pas encore attribué)";
    sections[section].push({
      id: l.id, nom: l.name || "Fiche sans nom", tel: l.phone || "", qui, statut: a.label || "sans étiquette", etape: a.etape, score: a.score,
      dernierAppel: a.appel ? `${joursCal(ms(a.appel.at), now) ? `il y a ${joursCal(ms(a.appel.at), now)} j` : "aujourd'hui"} (${jj(dateParis(ms(a.appel.at)))}, ${nomEquipe(a.appel.by)})` : "dernier appel non renseigné",
      appels: a.appels, pourquoi, quoi, commentaire: String(a.commentaire || "").replace(/\s+/g, " ").slice(0, 180),
      tri: section === "creneaux" ? String(a.f.rappelHeure || "99") : section === "nouveaux" || section === "nrp" ? -(a.score ?? 0) * 1e13 - depuis : section === "retard" ? rappel : section === "dossiers" ? poids * 1e13 - Math.min(depuis, 365 * J) : -depuis,
    });
  }
  for (const k of Object.keys(sections)) sections[k].sort((x, y) => (x.tri < y.tri ? -1 : x.tri > y.tri ? 1 : 0));
  return { today, sections, ecartes };
}

const TITRES = {
  creneaux: ["📅 Rappels promis pour aujourd'hui", 50],
  retard: ["⏰ Rappels en retard", 15],
  dossiers: ["📁 Dossiers à faire avancer", 15],
  propals: ["📨 Propositions à relancer", 10],
  nouveaux: ["🆕 Leads à appeler", 15],
  nrp: ["📞 NRP à retenter", 10],
};

function render({ today, sections, ecartes }, esc, ref = "") {
  const total = Object.values(sections).reduce((x, s) => x + s.length, 0);
  const carte = (r) => `
    <div style="border:1px solid #e5e7eb;border-radius:10px;padding:10px 12px;margin:0 0 8px 0;">
      <p style="margin:0;font-size:15px;"><b>${esc(r.nom)}</b>${r.tel ? ` · <a href="tel:${esc(r.tel.replace(/\s/g, ""))}" style="color:#173a5e;">${esc(r.tel)}</a>` : ""}${r.score != null ? ` · ⭐ ${r.score}` : ""}</p>
      <p style="margin:2px 0 0 0;font-size:13px;color:#6b7280;">👤 ${esc(r.qui)} · ${esc(r.statut)}${r.etape ? ` · ${esc(r.etape)}` : ""}</p>
      <p style="margin:4px 0 0 0;font-size:13px;">📞 Dernier appel : ${esc(r.dernierAppel)}${r.appels ? ` · appels : ${esc(r.appels)}` : ""}</p>
      <p style="margin:2px 0 0 0;font-size:13px;">❓ Pourquoi aujourd'hui : ${esc(r.pourquoi)}</p>
      <p style="margin:2px 0 0 0;font-size:13px;"><b>✅ À faire :</b> ${esc(r.quoi)}</p>
      ${r.commentaire ? `<p style="margin:2px 0 0 0;font-size:12px;color:#6b7280;">💬 ${esc(r.commentaire)}</p>` : ""}
      <p style="margin:4px 0 0 0;font-size:12px;"><a href="https://ip5energie.fr/admin?lead=${encodeURIComponent(r.id)}" style="color:#1f4b7f;">Ouvrir la fiche</a></p>
    </div>`;
  // Résumé par personne : combien de clients chacun a dans le brief.
  const parQui = {};
  for (const [k, l] of Object.entries(sections)) for (const r of l) { const q = (parQui[r.qui] ??= {}); q[k] = (q[k] ?? 0) + 1; }
  const court = { creneaux: ["rappel du jour", "rappels du jour"], retard: ["rappel en retard", "rappels en retard"], dossiers: ["dossier", "dossiers"], propals: ["propal", "propals"], nouveaux: ["lead", "leads"], nrp: ["NRP", "NRP"] };
  const resume = Object.entries(parQui).sort((x, y) => Object.values(y[1]).reduce((a, b) => a + b, 0) - Object.values(x[1]).reduce((a, b) => a + b, 0))
    .map(([q, c]) => `<li style="margin:0 0 2px 0;"><b>${esc(q)}</b> : ${Object.entries(c).map(([k, n]) => `${n} ${court[k][n > 1 ? 1 : 0]}`).join(", ")}</li>`).join("");
  const blocs = Object.entries(TITRES).map(([k, [titre, max]]) => {
    const s = sections[k];
    if (!s.length) return "";
    return `<h3 style="margin:18px 0 8px 0;font-size:16px;color:#173a5e;">${titre} (${s.length})</h3>${s.slice(0, max).map(carte).join("")}${s.length > max ? `<p style="margin:0 0 8px 0;font-size:13px;color:#6b7280;">+ ${s.length - max} autre${s.length - max > 1 ? "s" : ""} dans Pac Pac.</p>` : ""}`;
  }).join("");
  return `<div style="font-family:Arial,Helvetica,sans-serif;color:#122f4d;max-width:640px;">
    <h2 style="margin:0 0 4px 0;font-size:20px;">Les priorités du ${jj(today)}</h2>
    <p style="margin:0 0 6px 0;font-size:14px;color:#374151;">${total} client${total > 1 ? "s" : ""} à traiter aujourd'hui, du plus urgent au moins urgent.</p>
    <p style="margin:0 0 4px 0;font-size:12px;color:#6b7280;">Pas dans la liste : ${ecartes.recents} déjà traité${ecartes.recents > 1 ? "s" : ""} ces dernières 24–48 h, ${ecartes.rappelFutur} avec un rappel prévu plus tard, ${ecartes.consigne} avec une consigne « ne plus appeler »${ecartes.vieuxRappels ? `, ${ecartes.vieuxRappels} rappel${ecartes.vieuxRappels > 1 ? "s" : ""} de plus de 14 jours à nettoyer` : ""}.</p>
    ${resume ? `<ul style="margin:8px 0 4px 18px;padding:0;font-size:14px;">${resume}</ul>` : ""}
    ${blocs || "<p>Rien d'urgent aujourd'hui.</p>"}
    ${ref ? `<p style="color:#9ca3af;font-size:11px;margin:16px 0 0 0;">Réf. ${esc(ref)}</p>` : ""}
  </div>`;
}

module.exports = { priorites, render, dateParis, noteLead };
