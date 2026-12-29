import type { Lead } from "@/lib/crm";
import { estFrais, estPerdu, neVeutPlus, quandAppeler } from "@/lib/fileAppel";
import type { Resultat } from "@/components/appli/actions";

// ─────────────────────────────────────────────────────────────────────────
// « Appeler à la suite » (idée d'Alexis, 29/12) : on choisit un groupe et un nombre, l'appli enchaîne les appels. On ne
// choisit pas ses clients : c'est ce qui fait tenir la série. Gardée sur l'appareil : l'appli peut être fermée pendant un
// appel, on reprend où on en était (12 h au plus).
// ─────────────────────────────────────────────────────────────────────────
export type Reponse = Resultat | "passe";
export type Serie = { titre: string; ids: string[]; i: number; rep: Record<string, Reponse>; le: number };
const CLE = "crm-serie-appels";
export const lireSerie = (): Serie | null => {
  try {
    const s = JSON.parse(localStorage.getItem(CLE) ?? "null") as Serie | null;
    return s?.ids?.length && s.i < s.ids.length && Date.now() - s.le < 12 * 3600000 ? s : null;
  } catch {
    return null;
  }
};
export const garderSerie = (s: Serie | null) => {
  try {
    if (s) localStorage.setItem(CLE, JSON.stringify(s));
    else localStorage.removeItem(CLE);
  } catch {
    /* non essentiel */
  }
};

const H = 3600000;
const NRP = ["nrp", "nrp2", "o_5pmg9", "o_rappel_nrp"];
/** Peut-on l'appeler maintenant ? Jamais un client perdu, sans numéro, qui ne veut plus, ou à rappeler plus tard ; jamais un lead frais pour Mebarek. */
export function appelable(l: Lead, moi: string, now = Date.now()) {
  if (l.deletedAt || !l.phone || l.group === "pas_eligible" || estPerdu(l) || neVeutPlus(l)) return false;
  if (/^meba/i.test(moi) && estFrais(l, now)) return false;
  if (/^(auj|plus)$/.test(quandAppeler(l, now).quand)) return false;
  // Il n'a pas répondu aujourd'hui : on le laisse tranquille jusqu'à demain.
  return !(NRP.includes(l.status) && now - (Date.parse(l.statusChangedAt || "") || 0) < 20 * H);
}
/** Les clients d'un groupe dans l'ordre d'appel : d'abord ceux que personne n'a appelés, puis les autres, les plus récents d'abord. */
export function aAppelerDans(tous: Lead[], groupe: string, moi: string, now = Date.now()) {
  const rang = (l: Lead) => (["nouveau_lead", "a_appeler", "vide", ""].includes(l.status) ? 0 : NRP.includes(l.status) ? 2 : 1);
  return tous.filter((l) => (l.board || "leads") === "leads" && l.group === groupe && appelable(l, moi, now)).sort((a, b) => rang(a) - rang(b) || b.createdAt.localeCompare(a.createdAt));
}
