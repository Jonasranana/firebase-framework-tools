// « 📋 Listes » dans Pac Pac (« go listes » de Jonas, 6/12) : les fiches à traiter en priorité,
// calculées en direct (rien n'est écrit), pour Carole.
//  - propals : proposition envoyée, sans changement depuis plus de 3 jours → relancer ;
//  - signes : client signé, pas encore posé, sans changement depuis plus de 14 jours → faire avancer ;
//  - rappels : rappel prévu il y a plus de 15 jours, jamais fait ni reprogrammé ;
//  - marges : client signé ou posé sans « 💵 Marge nette » → la remplir (coût par signé, Meta).
import { LOST_STATUSES, isClosedStatus, statusInfo, type Lead } from "@/lib/crm";
import { suiviOf } from "@/lib/suiviPraimy";

export type ListeCarole = "propals" | "signes" | "rappels" | "marges";
export const LISTES_CAROLE: { key: ListeCarole; titre: string }[] = [
  { key: "propals", titre: "Propositions à relancer" },
  { key: "signes", titre: "Signés qui n'avancent pas" },
  { key: "rappels", titre: "Rappels en retard de plus de 15 jours" },
  { key: "marges", titre: "Signés sans marge nette" },
];

const J = 86400000;
const sans = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const ymd = (t: number) => new Date(t).toISOString().slice(0, 10);

export function estSigne(l: Lead) {
  return /sign/.test(sans(statusInfo(l.status).label)) || /sign/.test(sans(l.fields?.c_sxgefs));
}
export function estPose(l: Lead) {
  return suiviOf(l).includes("installe") || l.fields?.pipeline === "Installé" || /install/.test(sans(statusInfo(l.status).label));
}

export function dansListe(l: Lead, liste: ListeCarole, now = Date.now()): boolean {
  if (l.deletedAt || LOST_STATUSES.includes(l.status)) return false;
  const label = sans(statusInfo(l.status).label);
  if (/perdu|pas bon|pas eligible|pas interesse/.test(label)) return false;
  const bouge = Date.parse(l.statusChangedAt || l.updatedAt || l.createdAt || "") || 0;
  const signe = estSigne(l);
  const pose = estPose(l);
  if (liste === "propals") return !signe && !pose && (/propal envoy|proposition envoy/.test(label) || l.fields?.c_sxgefs === "e_propal") && !!bouge && now - bouge > 3 * J;
  if (liste === "signes") return signe && !pose && !!bouge && now - bouge > 14 * J;
  if (liste === "rappels") return !!l.rappelLe && !isClosedStatus(l.status) && !signe && !pose && l.rappelLe.slice(0, 10) < ymd(now - 15 * J);
  const m = Number(String(l.fields?.margeNette ?? "").replace(/[^\d,.-]/g, "").replace(",", "."));
  return (signe || pose) && !(m > 0);
}
