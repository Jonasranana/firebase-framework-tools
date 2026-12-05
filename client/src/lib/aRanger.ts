// « 🧹 À ranger » (demande de Jonas du 5/12) : fiches dont l'état n'est plus à jour,
// ce qui fausse les statistiques (coût par pose, dossiers en cours, rappels).
// Trois cas, une raison courte par fiche :
//  1. rappel prévu il y a plus de 14 jours, jamais fait ni reprogrammé ;
//  2. date de pose passée, mais le client n'est pas marqué « Installé » ;
//  3. dossier avancé (RDV, documents, BETS) sans aucun changement depuis 14 jours.
import { LOST_STATUSES, STATUS_RANK, isClosedStatus, type Lead } from "@/lib/crm";
import { datePoseOf, suiviOf } from "@/lib/suiviPraimy";

const J = 86400000;
const ymd = (t: number) => new Date(t).toISOString().slice(0, 10);

export function raisonARanger(l: Lead, now = Date.now()): string {
  if (l.deletedAt || LOST_STATUSES.includes(l.status)) return "";
  const installe = suiviOf(l).includes("installe") || l.fields.pipeline === "Installé";
  const aujourdhui = ymd(now);
  const pose = datePoseOf(l);
  if (pose && pose < aujourdhui && !installe) return "Posé ? À passer en « Installé »";
  if (l.rappelLe && !isClosedStatus(l.status) && l.rappelLe.slice(0, 10) < ymd(now - 14 * J))
    return "Rappel oublié depuis plus de 14 jours";
  const rang = STATUS_RANK[l.status] ?? 0;
  const bouge = Date.parse(l.statusChangedAt || l.updatedAt || l.createdAt || "") || 0;
  if (!installe && (rang === 3 || rang === 4) && bouge && now - bouge > 14 * J)
    return "Dossier sans nouvelle depuis plus de 14 jours";
  return "";
}
