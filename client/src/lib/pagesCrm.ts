import { DEMO } from "@/lib/demo";
import { NEWS_VIEWERS, RENTA_VIEWERS, STATS_VIEWERS, TOTALS_VIEWERS } from "@/lib/crm";
import { ROOT_ADMINS } from "@/lib/crmTeam";
import { allItems, type AdminPageKey, type SideConfig, type SideItem } from "@/lib/crmSidebar";

// Qui voit quelle page dans le menu : une seule règle, utilisée par le menu, « Archives » et « Paramètres ».
export const estJonas = (email: string) => ROOT_ADMINS[email.toLowerCase()] === "Jonas Sitbon";

// Menu allégé pour les personnes qui ne sont pas de la direction (ex. Mebarek, premiers appels) :
// ces pages ne leur servent pas au quotidien. Demande de Jonas du 5/12.
const PAGES_DIRECTION: AdminPageKey[] = ["praimy", "bets", "appels"];
// Pages que personne d'autre n'a ouvertes en 30 jours (audit du 14/12) : visibles pour Jonas seulement.
// « Archives Monday » : tout l'historique Monday copié dans le CRM (Jonas n'a plus accès à Monday, 15/12).
const PAGES_JONAS: AdminPageKey[] = ["stats", "actus", "documents", "pacarchive", "archives", "activite"];
// Retirées du menu pour tout le monde (audit, « go » de Jonas du 15/12) : rien n'est effacé, il suffit de les retirer d'ici.
const PAGES_RETIREES: AdminPageKey[] = ["clients", "gonflage", "artisans"];

// Démonstration : seulement ce qui sert à suivre un client (clients, planning, terrain, parrainage).
const PAGES_DEMO_CACHEES: AdminPageKey[] = [
  "artisans", "stats", "documents", "bareme", "marges", "gonflage", "clients", "praimy", "archives", "actus", "renta",
  "bets", "loan", "pacarchive", "appels", "activite", "rge", "automatismes", "archivage", "corbeille",
];

export function pagesCachees(email: string): AdminPageKey[] {
  const e = email.toLowerCase();
  if (DEMO) return PAGES_DEMO_CACHEES;
  return [
    // Réunie dans « Publicité », onglet Équipe.
    "stats",
    ...PAGES_RETIREES,
    ...(TOTALS_VIEWERS.includes(e) ? [] : (["marges", "loan"] as const)),
    ...(NEWS_VIEWERS.includes(e) ? [] : (["actus", "planning", "rge"] as const)),
    ...(RENTA_VIEWERS.includes(e) ? [] : (["renta"] as const)),
    ...(estJonas(e) ? [] : PAGES_JONAS),
    ...(STATS_VIEWERS.includes(e) ? [] : PAGES_DIRECTION),
  ];
}

// Réunies dans la page « Archives » (demande de Jonas du 24/12).
export const PAGES_ARCHIVES: AdminPageKey[] = ["pacarchive", "archives", "corbeille"];

// Pages hors du menu : ni rangées dans un groupe, ni dans « Archives ». Affichées dans « Paramètres ».
export function pagesHorsMenu(config: SideConfig, email: string, pagesDuMenu: AdminPageKey[]): SideItem[] {
  const cachees = pagesCachees(email);
  const rangees = new Set((config.menu ?? []).flatMap((g) => g.items));
  return allItems(config).filter(
    (i) =>
      i.core &&
      !i.archived &&
      !i.deletedAt &&
      !cachees.includes(i.page) &&
      !PAGES_ARCHIVES.includes(i.page) &&
      !rangees.has(i.id) &&
      !pagesDuMenu.includes(i.page),
  );
}
