// ─────────────────────────────────────────────────────────────────────────
// Note d'un lead (sur 99) : qui appeler en premier, d'après ses réponses au formulaire
// (avant le premier appel). Calcul simple et lisible, sans boîte noire :
//   base 40 ; propriétaire +15 / locataire −30 ; maison +10 / appartement −25 ;
//   chauffage fioul ou gaz +15, électrique +5, déjà une pompe à chaleur −20 ;
//   revenus bleu +15, jaune +12, violet +5, rose −10 ;
//   « dès que possible » +10, « dans les 6 mois » +3, « je me renseigne » −5 ;
//   demande de rappel +5 ; demande incomplète −10.
// Sans aucune réponse (fiche saisie à la main, ancien contact) : pas de note.
// ─────────────────────────────────────────────────────────────────────────
import type { Lead } from "@/lib/crm";

const sans = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export type NoteLead = { n: number; raisons: string[] };

// Formulaire Facebook : les réponses sont rangées sous le texte des questions (« quel est votre logement ? »).
// On les ramène aux mêmes cases que le site. Copie dans functions/prioritesJour.js (mails, brief).
export function reponsesFacebook(l: Lead): Record<string, unknown> {
  const d: Record<string, unknown> = l.details ?? {};
  if (!d["Formulaire Meta"] && !/facebook/i.test(l.source ?? "")) return d;
  const cles = Object.keys(d).map((k) => [sans(k).replace(/_/g, " "), sans(d[k]).replace(/_/g, " ")]);
  const lire = (re: RegExp, sauf?: RegExp) => cles.find(([k]) => re.test(k) && !sauf?.test(k))?.[1] ?? "";
  const logement = lire(/logement|proprietaire|locataire/, /chauff|surface|principale/);
  return {
    "Propriétaire": d["Propriétaire"] || (/locat|loue/.test(logement) ? "locataire" : /propri/.test(logement) ? "proprietaire" : ""),
    "Logement": d["Logement"] || logement,
    "Chauffage": d["Chauffage"] || lire(/chauff/),
    "Revenus": d["Revenus"] || lire(/revenu/),
    "Échéance": d["Échéance"] || lire(/projet|realiser|quand souhait/),
  };
}

export function noteLead(l: Lead): NoteLead | null {
  const d = reponsesFacebook(l);
  const f = l.fields ?? {};
  const proprio = sans(d["Propriétaire"]);
  const logement = sans(d["Logement"]);
  const chauffage = sans(d["Chauffage"] || f.chauffageSite);
  const revenus = sans(d["Revenus"] || f.tranche || f.revenus);
  const echeance = sans(d["Échéance"]);
  if (!proprio && !logement && !chauffage && !revenus && !echeance) return null;
  let n = 40;
  const r: string[] = [];
  const add = (p: number, why: string) => {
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

// Texte de la colonne « ⭐ Note » : le nombre d'abord (le tri du tableau suit la note).
export const noteTexte = (l: Lead) => {
  const x = noteLead(l);
  if (!x) return "";
  return `${String(x.n).padStart(2, "0")} ${x.n >= 70 ? "🔥" : x.n >= 45 ? "🙂" : "❄️"}`;
};
