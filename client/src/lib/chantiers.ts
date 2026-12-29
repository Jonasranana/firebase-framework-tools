import { statusInfo, type Lead } from "@/lib/crm";
import { SIMU_DEFAUT, baremeALaDate, calculMarge, type Bareme, type Profil, type Zone } from "@/lib/margeSimu";

// ─────────────────────────────────────────────────────────────────────────
// Barème des clients signés, partagé par « Rentabilité Meta » et « Planning chantiers ».
// ─────────────────────────────────────────────────────────────────────────
// Marge d'un signé — barème donné par Alexis (12/11/2026) :
//   CEE touchée : H1 bleu 8 517 €, H1 jaune/violet 4 580 € ; H2 bleu 7 080 €, H2 jaune/violet 3 822 €.
//   MaPrimeRénov' : bleu 5 000 €, jaune 4 000 €, violet (classique) 3 000 €.
//   Frais Praimy : bleu 600 €, jaune 500 €, violet 400 €.
//   Fourni-posé : Praimy 5 800 €, Georges 5 300 € (colonne « Poseur »).
// Marge = CEE + MaPrimeRénov' − frais Praimy − fourni-posé, au moins 2 500 € (reste à charge client).
// « 💵 Marge nette » saisie sur la fiche prend le pas sur ce calcul.
//
// Devis signés depuis le 11/12/2026 (barème 2027) : plus de MaPrimeRénov', CEE seules. CEE = montant Praimy de
// la fiche s'il existe, sinon ESTIMATION du simulateur « Marges PRAIMY » (réglages d'origine). Les frais Praimy
// sont alors retirés de la CEE, puisqu'il n'y a pas d'autre versement.
export const MARGE_MIN = 2500;
export const num = (v: unknown) => {
  const n = parseFloat(String(v ?? "").replace(/\s/g, "").replace(",", ".").replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : null;
};
export const CEE_IP5: Record<string, number> = {
  "H1 bleu": 8517, "H1 jaune": 4580, "H1 classique": 4580,
  "H2 bleu": 7080, "H2 jaune": 3822, "H2 classique": 3822,
};
export const MPR_PROFIL: Record<string, number> = { bleu: 5000, jaune: 4000, classique: 3000 };
export const FRAIS_PRAIMY: Record<string, number> = { bleu: 600, jaune: 500, classique: 400 };
export const POSE = { praimy: 5800, georges: 5300 };
export const profilOf = (l: Lead) => String(l.fields.zoneProfil ?? "").split(" ")[1] ?? "";
export const estGeorges = (l: Lead) => /georges/i.test(String(l.fields.poseur ?? ""));

// ── Quel barème pour cette fiche ? ─────────────────────────────────────────
// 1. dossier MaPrimeRénov' déjà déposé ou reçu : ancien barème, quelle que soit la date ;
// 2. « Devis signé le » (fields.dateSignature, saisi dans le calendrier) ;
// 3. étiquette « Signé en octobre / novembre… » : ancien ; autre étiquette « Signé » : date où elle a été posée ;
// 4. pas signé : 2027 (il signera au nouveau barème), sauf si le chantier est déjà lancé (date d'arrivée de la fiche).
const jourParis = (iso: string) => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }) : "";
};
export function baremeOf(l: Lead): Bareme {
  if (l.fields.mprRecue === "oui" || l.fields.dateDepotMpr || /mpr_completee/.test(String(l.fields.suiviPraimy ?? ""))) return "2026";
  if (l.fields.dateSignature) return baremeALaDate(String(l.fields.dateSignature));
  if (isSigne(l)) {
    if (/^(ao[uû]t|septembre|octobre|novembre)/i.test(moisSigne(l))) return "2026";
    if (l.statusChangedAt) return baremeALaDate(jourParis(l.statusChangedAt));
  }
  else if (!l.fields.datePose && !/^(Installé|Pose programmée)$/.test(String(l.fields.pipeline ?? "")) && !/propal_signee|installe/.test(String(l.fields.suiviPraimy ?? ""))) return "2027";
  return baremeALaDate(jourParis(l.createdAt));
}
// Jour où le client s'est engagé (AAAA-MM-JJ), qui fixe ses plafonds de revenus ; vide s'il n'a pas encore signé.
export function jourEngagement(l: Lead): string {
  if (l.fields.dateSignature) return String(l.fields.dateSignature).slice(0, 10);
  if (l.fields.mprRecue === "oui" || l.fields.dateDepotMpr || /mpr_completee/.test(String(l.fields.suiviPraimy ?? ""))) return "2026-12-31"; // dossier MaPrimeRénov' de 2026
  if (isSigne(l)) {
    // Étiquettes « Signé en août… décembre » : toutes de 2026 ; sinon, le jour où l'étiquette a été posée.
    if (/^(ao[uû]t|septembre|octobre|novembre|d[ée]cembre)/i.test(moisSigne(l))) return "2026-12-31";
    if (l.statusChangedAt) return jourParis(l.statusChangedAt);
  }
  const lance = l.fields.datePose || /^(Installé|Pose programmée)$/.test(String(l.fields.pipeline ?? "")) || /propal_signee|installe/.test(String(l.fields.suiviPraimy ?? ""));
  return isSigne(l) || lance ? jourParis(l.createdAt) : "";
}
const PROFIL_SIMU: Record<string, Profil> = { bleu: "Bleu", jaune: "Jaune", classique: "Violet", violet: "Violet", rose: "Rose" };
function cee2027(l: Lead): number | null {
  const reel = num(l.fields.primeCee);
  if (reel) return reel;
  const zone = String(l.fields.zoneProfil ?? "").split(" ")[0];
  const profil = PROFIL_SIMU[profilOf(l)];
  if (!/^H[123]$/.test(zone) || !profil) return null;
  return Math.round(calculMarge(SIMU_DEFAUT, zone as Zone, profil, { surface: num(l.fields.surface) || undefined, bareme: "2027" }).ceeTotal);
}
export const ceeIp5 = (l: Lead): number | null => (baremeOf(l) === "2027" ? cee2027(l) : CEE_IP5[String(l.fields.zoneProfil ?? "")] ?? num(l.fields.primeCee));
export const mprOf = (l: Lead): number | null => (baremeOf(l) === "2027" ? 0 : MPR_PROFIL[profilOf(l)] ?? num(l.fields.mprPraimy));
export const fraisOf = (l: Lead): number => (estGeorges(l) ? 0 : FRAIS_PRAIMY[profilOf(l)] ?? 0);
export const poseOf = (l: Lead): number => (estGeorges(l) ? POSE.georges : POSE.praimy);
// Ce qu'on touche avec la CEE seule (versée ~1 semaine après la pose) : CEE − fourni-posé.
// Négatif = la CEE ne couvre pas la pose : on attend l'octroi MaPrimeRénov' avant d'installer (on n'avance rien).
export const mprRecue = (l: Lead) => l.fields.mprRecue === "oui";
export const ceeSeule = (l: Lead): number | null => {
  const cee = ceeIp5(l);
  return cee === null ? null : cee - poseOf(l) - (baremeOf(l) === "2027" ? fraisOf(l) : 0);
};
// Ce qui arrive plus tard : MaPrimeRénov' moins les frais Praimy (rien au barème 2027).
export const mprNette = (l: Lead): number | null => {
  if (baremeOf(l) === "2027") return 0;
  const mpr = mprOf(l);
  return mpr === null ? null : mpr - fraisOf(l);
};
// Peut-on poser ? Au barème 2027, il n'y a pas d'accord MaPrimeRénov' à attendre.
export const peutPoser = (l: Lead) => baremeOf(l) === "2027" || (ceeSeule(l) ?? 0) >= 0 || mprRecue(l);
export function margeOf(l: Lead): { marge: number | null; calc: boolean } {
  const saisie = num(l.fields.margeNette);
  if (saisie !== null) return { marge: saisie, calc: false };
  const cee = ceeIp5(l);
  const mpr = mprOf(l);
  if (cee === null && !mpr) return { marge: null, calc: true };
  return { marge: Math.max(MARGE_MIN, (cee ?? 0) + (mpr ?? 0) - fraisOf(l) - poseOf(l)), calc: true };
}
// Client signé : étiquettes « Signé en octobre / novembre… » (ajoutées dans le CRM, clés o_…).
export const isSigne = (l: Lead) => (l.status as string) === "o_yt99h" || /^sign/i.test(String(statusInfo(l.status).label ?? "").trim());
export const moisSigne = (l: Lead) => String(statusInfo(l.status).label ?? "").match(/sign[ée]\s+en\s+(\S+)/i)?.[1] ?? "—";
