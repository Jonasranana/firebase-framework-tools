import { pageAPart, type PageAPart } from "@/lib/pageAPart";
import { pagesCachees } from "@/lib/pagesCrm";

// ─────────────────────────────────────────────────────────────────────────
// Toutes les pages chargées à part du démarrage. Une seule liste : une page préparée ici est prête partout où elle
// s'affiche (lib/pageAPart.ts). Nouvelle page : une ligne ici, et une dans « A_PREPARER ».
// ─────────────────────────────────────────────────────────────────────────
export const Chantiers = pageAPart(() => import("./Chantiers"));
export const PlanningChantiers = pageAPart(() => import("./PlanningChantiers"));
export const NosPoseurs = pageAPart(() => import("./NosPoseurs"));
export const Terrain = pageAPart(() => import("./Terrain"));
export const FormulaireTerrain = pageAPart(() => import("@/components/FormulaireTerrain"));
export const PraimyCRM = pageAPart(() => import("./PraimyCRM"));
export const SuiviPac = pageAPart(() => import("@/components/SuiviPac"));
export const DossiersBets = pageAPart(() => import("./DossiersBets"));
export const ParrainageCRM = pageAPart(() => import("./ParrainageCRM"));
export const RentaMeta = pageAPart(() => import("./RentaMeta"));
export const StatsCRM = pageAPart(() => import("./StatsCRM"));
export const SimulateurMarge = pageAPart(() => import("./SimulateurMarge"));
export const BaremeCRM = pageAPart(() => import("./BaremeCRM"));
export const DossierRGE = pageAPart(() => import("./DossierRGE"));
export const DocumentsPage = pageAPart(() => import("./DocumentsPage"));
export const ActusCRM = pageAPart(() => import("./ActusCRM"));
export const BilanAppels = pageAPart(() => import("./BilanAppels"));
export const ActiviteEquipe = pageAPart(() => import("./ActiviteEquipe"));
export const Automatismes = pageAPart(() => import("./Automatismes"));
export const Parametres = pageAPart(() => import("./Parametres"));
export const Archives = pageAPart(() => import("./Archives"));
export const TeamPage = pageAPart(() => import("./TeamPage"));
// Retirées du menu (15/12) : chargées seulement si on les ouvre.
export const GonflageCRM = pageAPart(() => import("./GonflageCRM"));
export const ClientsCRM = pageAPart(() => import("./ClientsCRM"));
export const ArtisansCRM = pageAPart(() => import("./ArtisansCRM"));

// Les plus ouvertes d'abord.
const A_PREPARER: [string, ...PageAPart<any>[]][] = [
  ["planning", Chantiers, PlanningChantiers],
  ["loan", NosPoseurs],
  ["terrain", Terrain, FormulaireTerrain],
  ["praimy", PraimyCRM, SuiviPac],
  ["bets", DossiersBets],
  ["parrainage", ParrainageCRM],
  ["renta", RentaMeta, StatsCRM],
  ["appels", BilanAppels],
  ["automatismes", Automatismes],
  ["parametres", Parametres],
  ["archivage", Archives],
  ["rge", DossierRGE],
  ["marges", SimulateurMarge],
  ["documents", DocumentsPage],
  ["actus", ActusCRM],
  ["bareme", BaremeCRM],
  ["activite", ActiviteEquipe],
  ["equipe", TeamPage],
];
/** Les pages que cette personne peut ouvrir, à préparer pendant que l'appareil se repose. */
export const aPreparer = (email: string): PageAPart<any>[] => {
  const cachees = pagesCachees(email) as string[];
  return A_PREPARER.filter(([p]) => !cachees.includes(p)).flatMap(([, ...l]) => l);
};
