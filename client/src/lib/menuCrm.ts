import type { AdminPageKey, MenuGroupe, SideConfig, SideItem } from "@/lib/crmSidebar";
import { DEMO } from "@/lib/demo";

// ─────────────────────────────────────────────────────────────────────────
// Les noms et les rubriques du CRM : LA seule liste, pour l'ordinateur et pour l'appli
// (demande de Jonas du 27/12 : « plus homogène, compréhensible »). Règle : un seul mot par
// page, et une petite explication en gris. Changer un nom ici le change partout.
// ─────────────────────────────────────────────────────────────────────────
export const PAGE_TITLES: Record<AdminPageKey, string> = {
  leads: DEMO ? "Clients" : "Pac Pac",
  praimy: "PRAIMY",
  bets: "BETS",
  parrainage: "Parrainage",
  planning: "Planning",
  loan: "Poseurs",
  terrain: "Formulaires",
  renta: "Publicité",
  appels: "Appels",
  stats: "Statistiques",
  marges: "Marges",
  bareme: "Barème",
  rge: "RGE",
  documents: "Documents",
  actus: "Petit journal",
  activite: "Activité",
  equipe: "Équipe",
  automatismes: "Automatismes",
  archivage: "Archives",
  parametres: "Paramètres",
  corbeille: "Corbeille",
  pacarchive: "Colonnes archivées",
  archives: "Monday",
  clients: "Clients Monday",
  artisans: "Artisans",
  gonflage: "Gonflage",
};

// Petite explication grise : sous le titre de la page, et sous le nom dans le menu du téléphone.
export const PAGE_KINDS: Record<AdminPageKey, string> = {
  leads: "Tous les clients",
  praimy: "Nos dossiers",
  bets: "Nos dossiers",
  parrainage: "Les primes",
  planning: "Visites et poses",
  loan: "Qui pose, et où",
  terrain: "À remplir",
  renta: "Pubs Meta",
  appels: "Qui a appelé",
  stats: "Équipe et leads",
  marges: "Le bénéfice",
  bareme: "Les plafonds",
  rge: "Les pièces",
  documents: "Les fichiers",
  actus: "Les aides",
  activite: "Connexions",
  equipe: "Qui a accès au CRM",
  automatismes: "Ce que le CRM fait seul",
  archivage: "Anciens clients, corbeille",
  parametres: "Les réglages du CRM",
  corbeille: "Supprimés et doublons",
  pacarchive: "Colonnes de Pac Pac",
  archives: "Ancien historique",
  clients: "Ancien historique",
  artisans: "Artisans partenaires",
  gonflage: "Station de gonflage",
};

export const GROUPES: { id: string; titre: string; couleur: string; pages: AdminPageKey[] }[] = [
  { id: "g_clients", titre: "Clients", couleur: "#1f4b7f", pages: ["leads", "praimy", "bets", "parrainage"] },
  { id: "g_chantiers", titre: "Chantiers", couleur: "#0891b2", pages: ["planning", "loan", "terrain"] },
  { id: "g_chiffres", titre: "Chiffres", couleur: "#db2777", pages: ["appels", "renta", "stats", "marges", "bareme"] },
  { id: "g_entreprise", titre: "Entreprise", couleur: "#6366f1", pages: ["rge", "documents", "actus", "activite"] },
  // Tableaux ajoutés par l'équipe (ex. activité LED).
  { id: "g_autres", titre: "Autres tableaux", couleur: "#64748b", pages: [] },
];
export const PAGES_DU_MENU: AdminPageKey[] = GROUPES.flatMap((g) => g.pages);

// Rubriques d'avant le 27/12 : un menu enregistré avec elles repasse sur les nouvelles (les groupes créés par l'équipe restent).
const ANCIENS_GROUPES = ["g_tableau", "g_terrain", "g_bets", "g_praimy", "g_loan", "g_renta", "g_entreprise", "g_led"];
export const MENU_VERSION = 2;
export function menuAJour(menu: MenuGroupe[] | undefined, version: number | undefined): MenuGroupe[] | undefined {
  if (!menu || version === MENU_VERSION) return menu;
  const equipe = menu.filter((g) => !ANCIENS_GROUPES.includes(g.id) && g.items.length);
  return equipe.length ? [...GROUPES.map((g) => ({ id: g.id, titre: g.titre, couleur: g.couleur, items: [] as string[] })), ...equipe] : undefined;
}

// Nom affiché : les pages prennent toujours le nom ci-dessus ; un tableau ajouté garde le sien, sans émoji devant.
export const nom = (i: Pick<SideItem, "kind" | "page" | "title">) =>
  i.kind === "page" ? PAGE_TITLES[i.page] ?? i.title : i.title.replace(/^[^A-Za-zÀ-ÿ0-9]+/, "") || i.title;
export const sousNom = (i: SideItem) => (i.kind === "page" ? PAGE_KINDS[i.page] ?? "" : i.board === "appels_robot" ? "Les leads" : "Tableau");

const visible = (i: SideItem, cachees: string[]) => !i.archived && !i.deletedAt && !cachees.includes(i.page);

// Les rubriques et leur contenu, dans l'ordre : le même menu à l'ordinateur et dans l'appli.
export function rangementMenu(config: SideConfig, cachees: string[]): (MenuGroupe & { liste: SideItem[] })[] {
  const items = config.folders.flatMap((f) => f.items);
  const parId = new Map(items.map((i) => [i.id, i]));
  const page = (p: AdminPageKey) => items.find((i) => i.core && i.page === p && visible(i, cachees));
  const persos = config.folders.filter((f) => f.perso);
  const dansPerso = new Set(persos.flatMap((f) => f.items.map((i) => i.id)));
  // « Appels robot » : juste sous Pac Pac (demande de Jonas du 8/12).
  const robot = items.find((i) => i.board === "appels_robot" && !dansPerso.has(i.id) && visible(i, cachees));
  const ajoutes = items.filter((i) => !i.core && !dansPerso.has(i.id) && i !== robot && visible(i, cachees));
  const defauts: MenuGroupe[] = [
    ...GROUPES.map((g) => ({
      id: g.id,
      titre: g.titre,
      couleur: g.couleur,
      items: [
        ...g.pages.flatMap((p) => (p === "leads" ? [page(p), robot] : [page(p)])).filter((i): i is SideItem => !!i),
        ...(g.id === "g_autres" ? ajoutes : []),
      ].map((i) => i.id),
    })),
    ...persos.map((f) => ({ id: f.id, titre: f.title, couleur: f.color, items: f.items.map((i) => i.id) })),
  ].filter((g) => g.items.length > 0);

  let menu = defauts;
  if (config.menu?.length) {
    // Menu rangé à la souris : complété avec ce qui est arrivé depuis (nouveau tableau, nouvelle page).
    menu = config.menu.map((g) => ({ ...g, items: g.items.filter((id) => parId.has(id)) }));
    const places = new Set(menu.flatMap((g) => g.items));
    for (const d of defauts)
      for (const id of d.items) {
        if (places.has(id)) continue;
        const cible = menu.find((g) => g.id === d.id) ?? (parId.get(id)?.core ? undefined : menu[menu.length - 1]);
        cible?.items.push(id);
        if (cible) places.add(id);
      }
  }
  return menu.map((g) => ({ ...g, liste: g.items.map((id) => parId.get(id)).filter((i): i is SideItem => !!i && visible(i, cachees)) }));
}
