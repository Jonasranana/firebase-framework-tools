// Barème de client/src/lib/noteLead.ts pour les fonctions Firebase.
const sans = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();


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
  const r = [];
  const add = (p, why) => {
    n += p;
    r.push(`${p > 0 ? "+" : ""}${p} ${why}`);
  };
  if (/locataire/.test(proprio)) add(-30, "locataire");
  else if (/proprietaire/.test(proprio)) add(15, "propriétaire");
  if (/appartement/.test(logement)) add(-25, "appartement");
  else if (/maison/.test(logement)) add(10, "maison");
  if (/fioul|gaz|propane|charbon/.test(chauffage)) add(15, `chauffage ${chauffage.split(/\s/)[0]}`);
  else if (/electri/.test(chauffage)) add(5, "chauffage électrique");
  else if (/pompe|pac\b/.test(chauffage)) add(-20, "déjà une pompe à chaleur");
  if (/bleu|tres modeste/.test(revenus)) add(15, "revenus bleus");
  else if (/jaune|modeste/.test(revenus)) add(12, "revenus jaunes");
  else if (/violet|intermediaire/.test(revenus)) add(5, "revenus violets");
  else if (/rose|superieur|aise/.test(revenus)) add(-10, "revenus roses");
  if (/des que possible/.test(echeance)) add(10, "veut avancer vite");
  else if (/6 mois/.test(echeance)) add(3, "projet dans les 6 mois");
  else if (/renseigne/.test(echeance)) add(-5, "se renseigne");
  if (/rappel/i.test(String(f.typeDemande ?? ""))) add(5, "a demandé un rappel");
  if (/incomplet/i.test(l.source ?? "")) add(-10, "formulaire pas terminé");
  return { n: Math.max(1, Math.min(99, n)), raisons: r };
}


const DAY = 86400000;
const dateParis = time => new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Paris"}).format(time);
const ms = value => value?.toMillis?.() || Date.parse(value || "") || 0;

function priorites(leads, labels, now) {
  const today = dateParis(now);
  const rows = [];
  for (const l of leads) {
    if (l.deletedAt || (l.board || "leads") !== "leads") continue;
    const status = labels[l.status] || String(l.status || "").replaceAll("_", " ");
    const tag = sans(status);
    if (/pas interesse|mauvais numero|pas eligible|pas adapte|pas bon|instal prevu|install[eé]|desinscrit|ne pas (appeler|contacter)|refus|signe|perdu|termine/.test(tag)) continue;
    const rappel = String(l.rappelLe || "");
    if (rappel > today) continue;
    const notes = (l.notes || []).filter(n => n && n.kind !== "ia" && ms(n.at)).sort((a,b)=>ms(b.at)-ms(a.at));
    const call = notes.find(n => n.kind === "appel" || (n.kind === "statut" && /→\s*nrp\b/i.test(n.text || "")));
    const last = Math.max(ms(l.statusChangedAt), ms(l.createdAt), ...notes.filter(n=>String(n.by || "").includes("@")).map(n=>ms(n.at)));
    const age = last ? (now-last)/DAY : 0;
    let rank, action;
    if (rappel) { rank=0; action="Rappel prévu le "+rappel+" "+(l.fields?.rappelHeure || "")+" — respecter le créneau ou reprendre le rappel en retard."; }
    else if (/propal.*faire|attente docs|manque|docs recu|en cours.*bets/.test(tag)) { rank=1; action="Faire avancer le dossier selon son étape « "+status+" » et noter la prochaine action."; }
    else if (/propal|proposition|devis envoye/.test(tag) && age >= 3 && age < 30) { rank=2; action="Proposition sans action consignée depuis "+Math.floor(age)+" jours. Vérifier sa réception et demander la décision du client."; }
    else if (/nouveau lead|a appeler|rappel demande|interesse|a relancer/.test(tag)) { rank=3; action="Contacter le client au sujet de son projet. Motif CRM : "+status+"."; }
    else if (/nrp/.test(tag) && age >= (/2/.test(tag)?1:1/6) && age < 14) { rank=4; action="Tentative précédente sans réponse. Réessayer et convenir d’un créneau."; }
    else continue;
    rows.push({l, status, rank, action, last, score:noteLead(l)?.n ?? null,
      called:call ? dateParis(ms(call.at))+" · il y a "+Math.floor((now-ms(call.at))/DAY)+" j" : "aucun appel daté identifié",
      note:notes.find(n=>n.kind !== "statut" && n.text && String(n.by || "").includes("@"))?.text || ""});
  }
  return rows.sort((a,b)=>a.rank-b.rank || (a.rank===0 ? (a.l.rappelLe+(a.l.fields?.rappelHeure||"")).localeCompare(b.l.rappelLe+(b.l.fields?.rappelHeure||"")) : 0) || (b.score??0)-(a.score??0) || a.last-b.last);
}

function render(rows, esc) {
  const selected = rows.slice(0,30);
  const cards = selected.map(({l,status,action,called,score,note}) => {
    const owner = l.fields?.attribue || l.fields?.commercial || "À attribuer";
    return '<p><strong>'+esc(l.name || "Fiche sans nom")+'</strong> · '+esc(owner)+' · '+esc(status)+' · Note '+(score ?? "—")+
      '<br>Dernier appel tracé : '+esc(called)+'<br><b>À faire :</b> '+esc(action)+
      (note ? '<br>Dernière note : '+esc(String(note).slice(0,200)) : '')+
      '<br><a href="https://ip5energie.fr/admin?lead='+encodeURIComponent(l.id)+'">Ouvrir la fiche</a></p>';
  });
  return '<h2>Priorités IP5 du jour</h2><p>'+selected.length+' dossiers affichés sur '+rows.length+' à traiter.</p>'+cards.join('');
}
module.exports = { priorites, render, dateParis };
