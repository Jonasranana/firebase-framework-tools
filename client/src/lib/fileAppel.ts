import { aParis, statusInfo, type Lead } from "@/lib/crm";
import { ATTRIBUE, ATTRIBUE_KEY, LEAD_COLUMNS } from "@/lib/crmColumns";
import { DEMO } from "@/lib/demo";
import { noteLead } from "@/lib/noteLead";
import { RAPPEL_HEURE_KEY, pasAvant, ymdOf } from "@/lib/rappel";

// ─────────────────────────────────────────────────────────────────────────
// Qui appeler, et quand : les nouveaux leads (premier écran de l'appli), et la liste « À appeler » du planning.
//  1. maintenant : rappels du jour et en retard, nouveaux leads pas encore appelés ;
//  2. ensuite : clients à appeler sans heure fixée (À appeler, NRP à retenter, propositions sans réponse) ;
//  3. plus tard : rappels des jours suivants.
// Mêmes règles que le brief de 10 h (functions/prioritesJour.js) : un lead frais ne va jamais à Mebarek, un dossier
// qui avance va à Carole (ou Alexis), jamais de client perdu ni de consigne « ne plus appeler ».
// ─────────────────────────────────────────────────────────────────────────
const H = 3600000;
const J = 24 * H;
const sans = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const ms = (v?: string) => Date.parse(v || "") || 0;

// On lit le nom affiché de l'étiquette, pas son code : l'équipe les a renommées (« pas_interesse » s'appelle « Client Perdu »).
const PERDU = /pas interess|mauvais numero|pas eligible|pas adapte|pas bon|desinscrit|perdu|ne donne pas suite|deja appele|panneau solaire/;
const AVANCE = /sign|attente|docs? recu|papiers|manque|instal|chez bets|\bvt\b|praimy|pre-?visite|qualif|audit|pose\b|traitement/;
const PROPAL = /propal|proposition|devis/;
const NRP = /^(?!.*qualif).*(\bnrp\b|pas de reponse|sans reponse)/;
const DEMANDE = /rapp?el|relancer|\ba rap\b/;
const STOP = /ne (plus|pas) (l')?(appeler|rappeler|contacter|deranger)|\bstop\b|ne veut plus|plus interesse/;
// Groupes où dorment les anciens contacts : pas d'appel à faire tant que personne ne les a pris.
const DORT = /^(contacts|contacts_anciens|nrp_anciens|pas_eligible)$/;
// Fiches ajoutées récemment, mais pas des demandes de la pub.
const PAS_FRAIS = /^(contacts|rdv_mebarek|led_anciens)$/;

/** Étiquette en minuscules sans accent, telle qu'on la lit dans le CRM. */
const tags = new Map<string, string>();
const tagDe = (l: Lead) => {
  const nom = statusInfo(l.status).label;
  let t = tags.get(nom);
  if (t === undefined) tags.set(nom, (t = sans(nom)));
  return t;
};
export const estPerdu = (l: Lead) => PERDU.test(tagDe(l));

/** Dossier déjà bien engagé : un appel sans réponse ne doit pas effacer son étiquette. */
export const estEngage = (l: Lead) => {
  const t = tagDe(l);
  return !NRP.test(t) && (AVANCE.test(t) || PROPAL.test(t) || /interess|rdv|bets|en cours|complique/.test(t));
};

/** Lead frais (règle de Jonas du 5/12) : « Nouveaux leads », ou arrivé depuis moins de 21 jours hors « 0/ Contacts ». */
export const estFrais = (l: Lead, now: number) => !PAS_FRAIS.test(l.group) && (l.group === "nouveaux" || (!!ms(l.createdAt) && now - ms(l.createdAt) < 21 * J));

/** Les personnes de la colonne « Attribué à ». */
export const equipe = () => (LEAD_COLUMNS.find((c) => c.key === ATTRIBUE_KEY)?.options ?? ATTRIBUE).filter((o) => !o.off && o.label);
export const attribueA = (l: Lead) => {
  const k = String(l.fields[ATTRIBUE_KEY] ?? "");
  return equipe().find((o) => o.key === k)?.label ?? (/^o_/.test(k) ? "" : k);
};
/** Qui doit appeler ce client. */
export function quiAppelle(l: Lead, now = Date.now()): string {
  const a = attribueA(l);
  if (DEMO) return a;
  const t = tagDe(l);
  if (/caro/.test(t)) return "Carole";
  if (/alex/.test(t)) return "Alexis";
  if (AVANCE.test(t) || PROPAL.test(t) || /interess|rdv/.test(t)) return /alex/i.test(a) ? "Alexis" : "Carole";
  if (estFrais(l, now)) return a && !/meba/i.test(a) ? a : "Carole";
  return a || "Mebarek";
}

export type Quand = "retard" | "auj" | "plus" | "libre";
export type Appel = { l: Lead; quand: Quand; ymd: string; heure: string; neuf: boolean };
export type FileAppel = { maintenant: Appel[]; ensuite: Appel[]; plusTard: Appel[] };

const heureDe = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** Le rappel d'un client, tel qu'on l'affiche : en retard, aujourd'hui, plus tard, ou rien. */
export function quandAppeler(l: Lead, now = Date.now()): Appel {
  const ymd = String(l.rappelLe || "").slice(0, 10);
  const heure = l.fields[RAPPEL_HEURE_KEY] ?? "";
  if (!ymd) return { l, quand: "libre", ymd: "", heure: "", neuf: false };
  const d = aParis(now);
  const auj = ymdOf(d);
  const quand: Quand = ymd < auj || (ymd === auj && !!heure && heure <= heureDe(d)) ? "retard" : ymd === auj ? "auj" : "plus";
  return { l, quand, ymd, heure, neuf: false };
}

/** C'est le moment de le rappeler : aujourd'hui, à l'heure prévue (20 min avant, comme la notification ; jamais avant l'heure choisie par le client) ou sans heure. La carte s'allume. */
export function aRappelerLa(l: Lead, now = Date.now()): boolean {
  if (!l.rappelLe || l.deletedAt || estPerdu(l) || pasAvant(l, now)) return false;
  const a = quandAppeler(l, now);
  return a.ymd === ymdOf(aParis(now)) && (!a.heure || a.heure <= heureDe(aParis(now + 20 * 60000)) || a.quand === "retard");
}
/** Rappel promis arrivé à son jour, ou déjà passé : on peut dire que c'est fait. */
export const rappelDu = (l: Lead, now = Date.now()) => /^(auj|retard)$/.test(quandAppeler(l, now).quand);

// Depuis combien de temps l'étiquette est posée.
const depuis = (l: Lead, now: number) => now - (ms(l.statusChangedAt) || ms(l.updatedAt) || ms(l.createdAt));
/** Une note de l'équipe dit de ne plus l'appeler. */
export const neVeutPlus = (l: Lead) => STOP.test(sans((l.notes ?? []).filter((n) => n.kind === "note").map((n) => n.text).join(" \n ")));

/** Demande que personne n'a encore appelée. */
const pasAppele = (l: Lead) => l.status === "nouveau_lead" || (l.group === "nouveaux" && (l.status === "a_appeler" || l.status === "vide"));
const estNouveau = (l: Lead, now: number) => pasAppele(l) && now - ms(l.createdAt) < 21 * J && !neVeutPlus(l);

/**
 * Les nouveaux leads, dans l'ordre où les appeler : l'heure choisie par le client vient de sonner, puis les plus
 * récents, puis ceux qui ont choisi une heure pour plus tard.
 */
export function nouveauxLeads(tous: Lead[], now: number): Appel[] {
  const rang = (a: Appel) => (a.quand === "retard" ? 0 : a.quand === "libre" ? 1 : 2);
  return tous
    // Dans « Nouveaux leads », même après 21 jours : personne ne l'a appelé.
    .filter((l) => !l.deletedAt && !estPerdu(l) && (l.group === "nouveaux" ? pasAppele(l) && !neVeutPlus(l) : estNouveau(l, now)))
    .map((l) => ({ ...quandAppeler(l, now), neuf: true }))
    .sort((a, b) => rang(a) - rang(b) || (rang(a) === 1 ? b.l.createdAt.localeCompare(a.l.createdAt) : (a.ymd + (a.heure || "99")).localeCompare(b.ymd + (b.heure || "99"))));
}

export function fileAppel(tous: Lead[], now: number, qui = ""): FileAppel {
  const maintenant: (Appel & { rang: number })[] = [];
  const ensuite: (Appel & { rang: number; note: number })[] = [];
  const plusTard: Appel[] = [];
  const auj = ymdOf(aParis(now));
  const vieux = ymdOf(aParis(now - 14 * J));
  for (const l of tous) {
    if (l.deletedAt || estPerdu(l) || (qui && quiAppelle(l, now) !== qui)) continue;
    const a = quandAppeler(l, now);
    if (a.quand !== "libre") {
      if (a.quand === "plus") plusTard.push(a);
      // Rappel oublié depuis plus de 14 jours : dans « À ranger », pas ici.
      else if (a.ymd >= vieux) {
        // L'heure promise vient de sonner : avant tout le reste.
        const promis = a.ymd === auj && !!a.heure && a.quand === "retard" && aParis(now).getTime() - Date.parse(`${a.ymd}T${a.heure}:00`) < H;
        maintenant.push({ ...a, rang: promis ? 0 : a.quand === "retard" ? 2 : 4 });
      }
      continue;
    }
    const t = tagDe(l);
    const age = now - ms(l.createdAt);
    const neuf = pasAppele(l);
    if (neuf && age < 21 * J) {
      if (estNouveau(l, now)) maintenant.push({ ...a, neuf: true, rang: age < J ? 1 : 3 });
      continue;
    }
    if (DORT.test(l.group) && !attribueA(l)) continue;
    const d = depuis(l, now);
    let rang = 0;
    if (NRP.test(t)) rang = /rapp?eler/.test(t) || (d > (/2/.test(t) ? 24 : 4) * H && d < 14 * J) ? 4 : 0;
    else if (PROPAL.test(t) && !/praimy|faire/.test(t)) rang = d > 3 * J && d < 30 * J ? 2 : 0;
    else if (DEMANDE.test(t)) rang = 1;
    else if (neuf || l.status === "a_appeler") rang = 3;
    if (rang && l.phone && !neVeutPlus(l)) ensuite.push({ ...a, rang, note: noteLead(l)?.n ?? 0 });
  }
  const heure = (a: Appel) => a.ymd + (a.heure || "99:99");
  maintenant.sort((a, b) => a.rang - b.rang || (a.rang === 1 || a.rang === 3 ? b.l.createdAt.localeCompare(a.l.createdAt) : a.rang === 2 ? heure(b).localeCompare(heure(a)) : heure(a).localeCompare(heure(b))));
  ensuite.sort((a, b) => a.rang - b.rang || b.note - a.note || b.l.createdAt.localeCompare(a.l.createdAt));
  plusTard.sort((a, b) => heure(a).localeCompare(heure(b)));
  return { maintenant, ensuite, plusTard };
}

/** Personne à qui montrer ses propres appels en ouvrant l'appli (sinon : toute l'équipe). */
export const moiDans = (email: string) => equipe().find((o) => email.toLowerCase().includes(sans(o.label).slice(0, 4)))?.label ?? "";
