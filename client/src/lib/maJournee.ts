import { chauffageDe, surfaceDe } from "@/lib/essentielClient";
import { appelsDepuis, reponseDe, type Appel as AppelNote } from "@/lib/bilanAppels";
import { aParis, statusInfo, type Lead } from "@/lib/crm";
import { REQUIRED_LEAD_DOCS } from "@/lib/crmDocs";
import { estPerdu, fileAppel, neVeutPlus, nouveauxLeads, quandAppeler, quiAppelle, type Appel } from "@/lib/fileAppel";
import { dansListe, estPose, estSigne } from "@/lib/listesCarole";
import { avisDemande, estInstalle, peutDonnerAvis } from "@/lib/motsWhatsApp";
import { reponsesFacebook } from "@/lib/noteLead";
import { dateOfYmd, ymdOf } from "@/lib/rappel";
import { datePoseOf, suiviOf } from "@/lib/suiviPraimy";

// ─────────────────────────────────────────────────────────────────────────
// « Ma journée » (Jonas, 30/12) : ce que chacun peut faire maintenant, calculé en direct avec les fiches. Rien n'est écrit
// ici. Les appels suivent exactement les règles du planning et du mail de 10 h (lib/fileAppel.ts) : jamais un lead frais
// pour Mebarek, les dossiers qui avancent à Carole ou Alexis. Un client n'est proposé qu'une fois, pour le plus utile.
// Chaque bouton de la page écrit dans la fiche (étiquette, rappel ou ligne d'historique) : la tâche disparaît alors
// toute seule, pour tout le monde.
// ─────────────────────────────────────────────────────────────────────────
export type TypeTache = "appel" | "devis" | "papiers" | "relance" | "signe" | "avis";
export type Tache = {
  l: Lead;
  type: TypeTache;
  /** Petite étiquette en haut de la carte. */
  titre: string;
  presse?: boolean;
  /** Toujours « Nouveau lead » plusieurs jours après : sûrement appelé sans que l'étiquette soit changée. */
  oubli?: boolean;
  pourquoi: string;
  dire: { titre: string; texte: string };
  a: Appel;
};
/** Ligne écrite dans la fiche par « C'est fait », quand il ne s'agit pas d'un appel. */
export const FAIT: Record<TypeTache, string> = {
  appel: "",
  relance: "",
  signe: "✅ Fait : dossier relancé",
  devis: "✅ Fait : devis demandé",
  papiers: "✅ Fait : papiers demandés",
  avis: "✅ Fait : demande d'avis Google",
};

const H = 3600000;
const J = 24 * H;
const sans = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const nomDe = (l: Lead) => sans(statusInfo(l.status).label);
const ms = (v?: string) => Date.parse(v || "") || 0;
const minutes = (h: string) => (h ? Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)) : 0);
const heureFr = (h: string) => h.replace(/^0/, "").replace(/:00$/, " h").replace(":", " h ");
export const ilYa = (t: number, now: number) => {
  const min = Math.max(1, Math.round((now - t) / 60000));
  if (min < 60) return `il y a ${min} min`;
  if (min < 1440) return `il y a ${Math.floor(min / 60)} h`;
  const j = Math.floor(min / 1440);
  return j === 1 ? "hier" : `il y a ${j} jours`;
};

/** Dernière fois qu'une personne a fait quelque chose pour ce client et qui correspond à `re`. */
const derniere = (l: Lead, re: RegExp) => {
  let t = 0;
  for (const n of l.notes ?? []) if (n.by?.includes("@") && re.test(n.text)) t = Math.max(t, ms(n.at));
  return t;
};
const dernierAppel = (l: Lead) => {
  let t = 0;
  for (const n of l.notes ?? []) if (n.kind === "statut" && n.by?.includes("@") && reponseDe(n.text)) t = Math.max(t, ms(n.at));
  return t;
};

/** Ce qu'on ne sait pas encore de ce client, à lui demander pendant l'appel. */
function aDemander(l: Lead): string[] {
  const d = reponsesFacebook(l);
  const f = l.fields;
  return [
    !chauffageDe(l) && "son chauffage",
    !surfaceDe(l) && "la surface",
    !String(f.foyerSite || f.foyerCalc || l.details?.["Foyer"] || l.details?.["Personnes au foyer"] || "").trim() && "le nombre de personnes",
    !String(d["Revenus"] || f.revenuFiscal || f.tranche || f.revenus || "").trim() && "ses revenus",
    !l.email && "son mail",
  ].filter((x): x is string => !!x);
}
const enPhrase = (x: string[]) => (x.length > 1 ? `${x.slice(0, -1).join(", ")} et ${x[x.length - 1]}` : x[0] ?? "");
const dernierMot = (l: Lead) => {
  const n = (l.notes ?? []).filter((x) => x.kind === "note" && x.by?.includes("@") && x.text.trim()).sort((a, b) => (a.at < b.at ? 1 : -1))[0];
  // Une réponse à un commentaire garde le message d'origine sur sa première ligne.
  const t = n?.text.replace(/^↩[^\n]*\n/, "").replace(/\s+/g, " ").trim() ?? "";
  return t.length > 130 ? `${t.slice(0, 127).trimEnd()}…` : t;
};
function direAppel(l: Lead, neuf: boolean): Tache["dire"] {
  const mot = neuf ? "" : dernierMot(l);
  if (mot) return { titre: "Dernier commentaire", texte: `« ${mot} »` };
  const q = aDemander(l);
  return q.length ? { titre: "À lui demander", texte: `${enPhrase(q)[0].toUpperCase()}${enPhrase(q).slice(1)}.` } : { titre: "À lui dire", texte: "On a déjà ses réponses. Parle-lui des papiers et de la pré-visite gratuite." };
}

/** Un lead n'est « nouveau » que 3 jours, le temps d'un week-end (Jonas, 30/12) ; après, son étiquette est à vérifier. */
const NEUF = 3 * J;
const encoreNeuf = (l: Lead, now: number) => now - ms(l.createdAt) < NEUF;

const PAPIER: Record<string, string> = { "Avis d'imposition": "l'avis d'imposition", "Pièce d'identité": "la pièce d'identité", "Facture énergie": "une facture d'énergie" };
const manqueDe = (l: Lead) => REQUIRED_LEAD_DOCS.filter((c) => !(l.docCats ?? []).includes(c));

function versAppel(a: Appel, now: number): Tache {
  const { l } = a;
  const t = nomDe(l);
  const auj = ymdOf(aParis(now));
  const base = { l, a, dire: direAppel(l, a.neuf) };
  if (a.neuf && !encoreNeuf(l, now) && l.status !== "nouveau_lead") return { ...base, type: "appel", titre: "Jamais appelé", presse: true, pourquoi: `Arrivé ${ilYa(ms(l.createdAt), now)}, et aucun appel noté.` };
  if (a.neuf && !encoreNeuf(l, now)) return { ...base, type: "appel", titre: "Étiquette à vérifier", presse: true, oubli: true, pourquoi: `Arrivé ${ilYa(ms(l.createdAt), now)}, et aucun appel noté. Si tu l'as déjà eu, touche « Déjà appelé ».` };
  if (a.neuf) return { ...base, type: "appel", titre: "Nouveau lead", presse: true, pourquoi: `Demande arrivée ${ilYa(ms(l.createdAt), now)}. Personne ne l'a encore appelé.` };
  if (a.ymd) {
    const h = a.heure ? ` à ${heureFr(a.heure)}` : "";
    if (a.ymd === auj) return { ...base, type: "appel", titre: "À appeler maintenant", presse: true, pourquoi: l.fields.creneauAppel && h ? `A choisi d'être appelé${h}.` : `Rappel promis aujourd'hui${h}.` };
    return { ...base, type: "appel", titre: "Rappel en retard", presse: true, pourquoi: `Rappel promis ${dateOfYmd(a.ymd).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}${h}.` };
  }
  const depuis = ms(l.statusChangedAt) || ms(l.updatedAt) || ms(l.createdAt);
  if (/propal|proposition|devis/.test(t)) return { ...base, type: "relance", titre: "Proposition à relancer", pourquoi: `Proposition envoyée ${ilYa(depuis, now)}, pas encore de réponse.` };
  if (/\bnrp\b|pas de reponse|sans reponse/.test(t)) return { ...base, type: "appel", titre: "À retenter", pourquoi: `N'a pas répondu ${ilYa(depuis, now)}.` };
  return { ...base, type: "appel", titre: "À appeler", pourquoi: /rappe/.test(t) ? "A demandé à être rappelé." : "Pas encore appelé." };
}

// ── « Appeler maintenant » (Jonas, 30/12) : ce qui ne peut pas attendre, tout en haut de « Ma journée » ──
/** Un rappel y est de 10 minutes avant son heure à 10 minutes après, à l'heure française ; ensuite il redevient un rappel en retard. */
const AUTOUR = 10;
/** Heures où on n'appelle pas un nouveau lead : il reste affiché, sans insister. */
const JOUR_APPEL = [9, 20];
export type Urgent = { l: Lead; neuf: boolean; /** Minutes avant l'heure promise (négatif : elle est passée) ; absent sans heure. */ dans?: number; heure: string; qui: string };
export const heuresDAppel = (now: number) => {
  const h = aParis(now).getHours();
  return h >= JOUR_APPEL[0] && h < JOUR_APPEL[1];
};
/** `direction` : toute l'équipe ; sinon seulement ses propres clients, et jamais un nouveau lead pour Mebarek (quiAppelle). */
export function enCeMoment(tous: Lead[], now: number, qui: string, direction: boolean): Urgent[] {
  const p = aParis(now);
  const auj = ymdOf(p);
  const min = p.getHours() * 60 + p.getMinutes();
  const pour = (l: Lead) => direction || quiAppelle(l, now) === qui;
  const heures: Urgent[] = [];
  for (const l of tous) {
    if (l.deletedAt || l.group === "test" || !l.phone || String(l.rappelLe || "").slice(0, 10) !== auj || estPerdu(l) || !pour(l)) continue;
    const { heure } = quandAppeler(l, now);
    if (!heure) continue;
    const dans = minutes(heure) - min;
    if (Math.abs(dans) > AUTOUR) continue;
    // Déjà appelé pour ce rendez-vous : il ne revient pas. Sauf s'il vient de dire « rappelez-moi dans 5 minutes ».
    const debut = now - (AUTOUR - dans) * 60000;
    if ((l.notes ?? []).some((n) => n.kind === "statut" && n.by?.includes("@") && ms(n.at) >= debut && /^(oui|pasrep|non|autre)$/.test(reponseDe(n.text)))) continue;
    heures.push({ l, neuf: l.status === "nouveau_lead", dans, heure, qui: quiAppelle(l, now) });
  }
  heures.sort((a, b) => a.dans! - b.dans!);
  // Tous les leads de moins de 3 jours que personne n'a appelés, les plus récents d'abord ; les plus vieux sont dans la carte. Ceux qui ont choisi une heure l'attendent.
  const neufs = nouveauxLeads(tous, now)
    .filter((a) => a.quand === "libre" && a.l.phone && a.l.group !== "test" && a.l.board === "leads" && encoreNeuf(a.l, now) && pour(a.l))
    .map((a) => ({ l: a.l, neuf: true, heure: "", qui: quiAppelle(a.l, now) }));
  return [...heures, ...neufs];
}

/** Tout ce que cette personne peut faire maintenant, le plus pressé d'abord. `qui` vide : toute l'équipe. */
export function tachesDe(tous: Lead[], now: number, qui: string, direction: boolean): Tache[] {
  const file = fileAppel(tous, now, qui);
  const auj = ymdOf(aParis(now));
  const bientot = aParis(now + 20 * 60000);
  const hh = `${String(bientot.getHours()).padStart(2, "0")}:${String(bientot.getMinutes()).padStart(2, "0")}`;
  const pris = new Set<string>();
  const garder = (t: Tache) => !pris.has(t.l.id) && t.l.group !== "test" && !!pris.add(t.l.id);
  // Un rappel prévu plus tard aujourd'hui attend son heure (jamais avant l'heure choisie par le client).
  // Appelé depuis l'heure promise, sans nouvelle date : ce rappel est passé.
  const passe = (a: Appel) => !!a.ymd && dernierAppel(a.l) > (a.ymd === auj ? now - (aParis(now).getHours() * 60 + aParis(now).getMinutes() - minutes(a.heure)) * 60000 : +dateOfYmd(a.ymd) + J);
  const presses = file.maintenant.filter((a) => !passe(a)).filter((a) => a.ymd !== auj || !a.heure || a.heure <= hh || ymdOf(bientot) !== auj).map((a) => versAppel(a, now)).filter(garder);
  // Déjà eu au téléphone aujourd'hui : on ne le propose pas une deuxième fois ; une proposition relancée attend 3 jours.
  const suite = file.ensuite
    .filter((a) => now - dernierAppel(a.l) > (/propal|proposition|devis/.test(nomDe(a.l)) ? 3 * J : /\bnrp\b/.test(nomDe(a.l)) ? 4 * H : 20 * H))
    .map((a) => versAppel(a, now));

  const autres: Tache[] = [];
  if (direction)
    for (const l of tous) {
      if (l.deletedAt || pris.has(l.id) || l.group === "test" || l.board !== "leads" || estPerdu(l) || neVeutPlus(l) || (qui && quiAppelle(l, now) !== qui)) continue;
      const a = quandAppeler(l, now);
      // Un rappel est posé : il dit déjà quand s'en occuper.
      if (a.quand !== "libre") continue;
      const t = nomDe(l);
      const bouge = ms(l.statusChangedAt) || ms(l.updatedAt) || ms(l.createdAt);
      const age = now - bouge;
      const base = { l, a };
      if (estInstalle(l)) {
        if (peutDonnerAvis(l) && !avisDemande(l) && age < 60 * J && now - derniere(l, /^✅ Fait : demande d'avis/) > 90 * J)
          autres.push({ ...base, type: "avis", titre: "Avis Google à demander", pourquoi: datePoseOf(l) ? `Chantier posé ${ilYa(+dateOfYmd(datePoseOf(l)), now)}.` : "Son chantier est posé.", dire: { titre: "Le petit mot est prêt", texte: "Il s'ouvre dans WhatsApp avec le lien Google. Il reste juste à l'envoyer." } });
        continue;
      }
      if (estSigne(l)) {
        if (!estPose(l) && !(datePoseOf(l) >= auj) && dansListe(l, "signes", now) && age < 120 * J && now - derniere(l, /^✅ Fait : dossier/) > 7 * J && now - dernierAppel(l) > 7 * J)
          autres.push({ ...base, type: "signe", titre: "Dossier signé à faire avancer", pourquoi: `Rien n'a bougé depuis ${Math.floor(age / J)} jours.`, dire: { titre: "À faire", texte: "Fixer la pré-visite ou la pose, et le tenir au courant." } });
        continue;
      }
      const suivi = suiviOf(l);
      const envoye = suivi.includes("propal_envoyee") || suivi.includes("propal_signee") || !!String(l.fields.refPraimy ?? "").trim();
      if (envoye || age > 21 * J) continue;
      // « 4/ Propal envoyée » est déjà dans les relances ; ici, le devis n'est pas encore parti.
      const interesse = /^(?!.*pas ).*(interess|qualifi)(?!.*nrp)/.test(t);
      const docs = /docs? recu/.test(t);
      const manque = manqueDe(l);
      if (/praimy a faire|proposition praimy|propal praimy/.test(t) || docs || (interesse && !manque.length)) {
        if (now - derniere(l, /^✅ Fait : devis/) > 5 * J)
          autres.push({ ...base, type: "devis", titre: "Devis à demander", pourquoi: docs || !manque.length ? "Ses papiers sont là, le devis peut partir." : "Il attend sa proposition.", dire: manque.length ? { titre: "Il manque encore", texte: `${enPhrase(manque.map((c) => PAPIER[c] ?? c))[0].toUpperCase()}${enPhrase(manque.map((c) => PAPIER[c] ?? c)).slice(1)}.` } : { titre: "À faire", texte: "Demander son devis chez PRAIMY, puis lui dire que c'est en route." } });
      } else if ((interesse || /attente (docs|revenus)|manque les/.test(t)) && manque.length && now - derniere(l, /^✅ Fait : papiers|Demander les documents|documents demand/i) > 3 * J && age > 12 * H)
        autres.push({ ...base, type: "papiers", titre: "Papiers à demander", pourquoi: interesse ? `Intéressé ${ilYa(bouge, now)}, son dossier attend ses papiers.` : `Dossier en attente ${ilYa(bouge, now).replace("il y a", "depuis").replace("hier", "depuis hier")}.`, dire: { titre: "Il manque", texte: `${enPhrase(manque.map((c) => PAPIER[c] ?? c))[0].toUpperCase()}${enPhrase(manque.map((c) => PAPIER[c] ?? c)).slice(1)}.` } });
    }
  const ordre: Record<TypeTache, number> = { appel: 5, devis: 1, relance: 2, papiers: 3, signe: 4, avis: 6 };
  const recent = (t: Tache) => ms(t.l.statusChangedAt) || ms(t.l.createdAt);
  autres.sort((x, y) => ordre[x.type] - ordre[y.type] || recent(y) - recent(x));
  // Pressé, puis ce qui fait avancer un dossier, puis les autres appels.
  const milieu = [...autres.filter((t) => t.type === "devis"), ...suite.filter((t) => t.type === "relance"), ...autres.filter((t) => t.type === "papiers" || t.type === "signe")];
  return [...presses, ...milieu.filter(garder), ...suite.filter((t) => t.type === "appel").filter(garder), ...autres.filter((t) => t.type === "avis").filter(garder)];
}

/** Clients dont cette personne s'est occupée aujourd'hui : appels notés, messages envoyés, tâches faites. */
export function faitsDuJour(tous: Lead[], now: number, email: string): number {
  const auj = ymdOf(aParis(now));
  const e = email.toLowerCase();
  let n = 0;
  for (const l of tous)
    if ((l.notes ?? []).some((x) => x.by?.toLowerCase() === e && now - ms(x.at) < J && ymdOf(aParis(ms(x.at))) === auj && (x.kind === "message" || (x.kind === "statut" && (/^✅ Fait/.test(x.text) || !!reponseDe(x.text)))))) n++;
  return n;
}

// ── « Pour progresser » : un conseil tiré de ses propres chiffres, jamais une généralité quand on a mieux ──
export type Conseil = { titre: string; texte: string };
const PLAGES: [number, number, string][] = [
  [8, 12, "le matin"],
  [12, 14, "le midi"],
  [14, 17, "l'après-midi"],
  [17, 21, "après 17 h"],
];
export function conseilsPour(tous: Lead[], now: number, email: string, qui: string): Conseil[] {
  const e = email.toLowerCase();
  const l: Conseil[] = [];
  const appels: AppelNote[] = appelsDepuis(tous, now - 45 * J).filter((a) => !qui || a.par === e);
  const miens = tous.filter((x) => !x.deletedAt && x.group !== "test" && x.board === "leads" && !estPerdu(x) && (!qui || quiAppelle(x, now) === qui));
  // L'heure où les clients décrochent.
  const parPlage = PLAGES.map(([a, b, nom]) => {
    const x = appels.filter((c) => {
      const h = aParis(c.at).getHours();
      return h >= a && h < b;
    });
    return { nom, n: x.length, taux: x.length ? Math.round((x.filter((c) => c.r !== "pasrep").length / x.length) * 100) : 0 };
  }).filter((x) => x.n >= 10);
  parPlage.sort((a, b) => b.taux - a.taux);
  if (parPlage.length > 1 && parPlage[0].taux - parPlage[parPlage.length - 1].taux >= 10)
    l.push({ titre: `Appelle plutôt ${parPlage[0].nom}`, texte: `${parPlage[0].taux} % de tes clients décrochent, contre ${parPlage[parPlage.length - 1].taux} % ${parPlage[parPlage.length - 1].nom}.` });
  // Le premier appel d'un nouveau lead.
  const premiers = new Map<string, number>();
  for (const a of appels) if (!premiers.has(a.lead.id)) premiers.set(a.lead.id, a.at);
  const delais = tous
    .filter((x) => now - ms(x.createdAt) < 30 * J && !/^(led_anciens|rdv_mebarek|contacts|test)$/.test(x.group) && premiers.has(x.id))
    .map((x) => (premiers.get(x.id)! - ms(x.createdAt)) / H)
    .filter((h) => h > 0)
    .sort((a, b) => a - b);
  if (delais.length >= 4 && delais[Math.floor(delais.length / 2)] > 3) {
    const h = Math.round(delais[Math.floor(delais.length / 2)]);
    l.push({ titre: "Appelle les nouveaux leads plus vite", texte: `En ce moment, le premier appel part après ${h < 48 ? `${h} h` : `${Math.round(h / 24)} jours`} environ. Dans l'heure, ils se souviennent encore de nous.` });
  }
  const sansDate = miens.filter((x) => /^(?!.*pas ).*(interess|propal|proposition)/.test(nomDe(x)) && !estSigne(x) && !x.rappelLe && now - (ms(x.statusChangedAt) || ms(x.createdAt)) > 2 * J).length;
  if (sansDate >= 2) l.push({ titre: "Finis chaque appel par une date", texte: `${sansDate} clients intéressés n'ont pas de prochain rappel. « Je vous rappelle jeudi à 10 h ? » suffit.` });
  const joints = appels.filter((a) => now - a.at < 14 * J && a.r === "oui");
  const muets = joints.filter((a) => !(a.lead.notes ?? []).some((n) => n.kind === "note" && n.by?.toLowerCase() === a.par && Math.abs(ms(n.at) - a.at) < 3 * H)).length;
  if (joints.length >= 5 && muets / joints.length > 0.5) l.push({ titre: "Écris une phrase après l'appel", texte: `${muets} clients joints sur ${joints.length} n'ont pas de commentaire. La prochaine personne saura où on en est.` });
  const sansMail = miens.filter((x) => !x.email && /^(?!.*pas ).*(interess|propal|proposition|attente|docs|sign)/.test(nomDe(x))).length;
  if (sansMail >= 3) l.push({ titre: "Demande le mail pendant l'appel", texte: `Il manque à ${sansMail} clients avec un projet en cours.` });
  if (!l.length) l.push({ titre: "Continue comme ça", texte: "Tes fiches sont à jour et tes clients sont suivis." });
  // Un conseil différent chaque jour en premier.
  const k = aParis(now).getDate() % l.length;
  return [...l.slice(k), ...l.slice(0, k)];
}
