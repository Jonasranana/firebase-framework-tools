import { aParis, type Lead } from "@/lib/crm";
import { ymdOf } from "@/lib/rappel";

// ─────────────────────────────────────────────────────────────────────────
// Bilan des appels (Jonas, 29/12). Un appel = une réponse notée après l'appel : l'étiquette changée par une personne
// (« À appeler → NRP ») ou la ligne « 📞 Appel : … ». Tout est lu dans l'historique des fiches, rien n'est écrit : le bilan
// remonte donc aussi dans le passé. Un appel dont personne n'a noté la réponse ne se voit pas.
// ─────────────────────────────────────────────────────────────────────────
export type ReponseAppel = "oui" | "rappeler" | "pasrep" | "non" | "autre";
export type Appel = { lead: Lead; par: string; at: number; jour: string; r: ReponseAppel };

const sans = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** La réponse écrite dans une ligne de l'historique ; vide si la ligne ne parle pas d'un appel. */
export function reponseDe(text: string): ReponseAppel | "" {
  const t = sans(text);
  if (/^\S*\s*appel : /.test(t)) return /pas de reponse/.test(t) ? "pasrep" : /a rappeler/.test(t) ? "rappeler" : /client joint/.test(t) ? "oui" : /client rappele/.test(t) ? "autre" : "";
  if (/rappel fait/.test(t)) return "autre";
  // « Groupe : … → … », « Ville : … → … », et les changements en masse (« Groupe → … », « Statut → … ») : pas un appel.
  const i = t.indexOf(" → ");
  if (i < 0 || t.slice(0, i).includes(" : ") || /^(groupe|statut)$/.test(t.slice(0, i).trim())) return "";
  const e = t.slice(i + 3);
  // Remis dans la file sans appel.
  if (/a rappeler \(nrp\)|^a appeler/.test(e)) return "";
  if (/pas interess|mauvais numero|pas eligible|pas bon|perdu|plus interesse/.test(e)) return "non";
  if (/\bnrp\b|pas de reponse|sans reponse/.test(e)) return "pasrep";
  if (/rapp?el/.test(e)) return "rappeler";
  return /interess|client qualifi/.test(e) ? "oui" : "";
}

const DIX_MIN = 600000;
/** Les appels depuis une date, du plus ancien au plus récent. Deux réponses à moins de 10 minutes pour le même client : la dernière compte. */
export function appelsDepuis(leads: Lead[], depuis: number): Appel[] {
  const tous: Appel[] = [];
  for (const lead of leads) {
    if (lead.deletedAt || lead.group === "test") continue;
    const siens: Appel[] = [];
    for (const n of lead.notes ?? []) {
      if (n.kind !== "statut" || !n.by?.includes("@")) continue;
      const at = Date.parse(n.at);
      if (!(at >= depuis)) continue;
      const r = reponseDe(n.text);
      if (r) siens.push({ lead, par: n.by.toLowerCase(), at, jour: "", r });
    }
    siens.sort((a, b) => a.at - b.at);
    const gardes: Appel[] = [];
    for (const a of siens) {
      const d = gardes[gardes.length - 1];
      if (d && d.par === a.par && a.at - d.at < DIX_MIN) {
        if (a.r !== "autre") d.r = a.r;
      } else gardes.push(a);
    }
    tous.push(...gardes);
  }
  for (const a of tous) a.jour = ymdOf(aParis(a.at));
  return tous.sort((a, b) => a.at - b.at);
}

export const compter = (l: Appel[]) => {
  const c = { oui: 0, rappeler: 0, pasrep: 0, non: 0, autre: 0 };
  for (const a of l) c[a.r]++;
  return { ...c, total: l.length, joints: l.length - c.pasrep };
};
