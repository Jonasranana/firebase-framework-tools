import { useState } from "react";
import type React from "react";
import {
  Activity,
  ClipboardCheck,
  Handshake,
  Archive,
  BarChart3,
  CalendarDays,
  ChevronDown,
  FileCheck2,
  FolderOpen,
  Gauge,
  MoreHorizontal,
  Newspaper,
  PanelLeft as BoardIcon,
  Pencil,
  Percent,
  PiggyBank,
  Plus,
  Settings,
  Trash2,
  Truck,
  UserPlus,
  Calculator,
  ExternalLink,
  BadgeCheck,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { allItems, newId, type AdminPageKey, type MenuGroupe, type SideConfig, type SideItem } from "@/lib/crmSidebar";

// ─────────────────────────────────────────────────────────────────────────
// Menu de gauche, pensé pour la PAC : des groupes rangés selon l'usage
// (Tableau, BETS, PRAIMY, Loan · Chantiers, Rentabilité, LED), et en bas « Paramètres »
// (documents, corbeille, archives…). Rangement à la souris (Jonas, 8/12) : glisser un tableau
// dans un autre groupe ou à une autre place, glisser un groupe par son titre ; « Nouveau groupe »
// crée un titre de groupe vide ; « ⋯ » d'un groupe : renommer, ajouter un tableau, supprimer.
// La configuration reste partagée (crm_boards/sidebar, champ « menu ») : toute l'équipe voit le même menu.
// ─────────────────────────────────────────────────────────────────────────
const ICONS: Record<AdminPageKey, typeof BoardIcon> = {
  leads: BoardIcon,
  artisans: BoardIcon,
  documents: FolderOpen,
  corbeille: Trash2,
  bareme: Percent,
  stats: BarChart3,
  equipe: UserPlus,
  devis: Calculator,
  marges: Percent,
  gonflage: Gauge,
  clients: Archive,
  praimy: FileCheck2,
  archives: Archive,
  actus: Newspaper,
  renta: PiggyBank,
  planning: CalendarDays,
  bets: FileCheck2,
  loan: Truck,
  pacarchive: Archive,
  activite: Activity,
  parrainage: Handshake,
  rge: BadgeCheck,
  terrain: ClipboardCheck,
};

// Groupes fixes du menu, dans l'ordre d'usage.
const GROUPES: { id: string; titre: string; couleur: string; pages: AdminPageKey[] }[] = [
  { id: "g_tableau", titre: "Tableau", couleur: "#1f4b7f", pages: ["leads", "parrainage"] },
  // Formulaires de chantier (pré-visite, PV de pose) : rubrique à part (demande de Jonas du 15/12).
  { id: "g_terrain", titre: "Terrain", couleur: "#ea580c", pages: ["terrain"] },
  { id: "g_bets", titre: "BETS", couleur: "#4f46e5", pages: ["bets"] },
  { id: "g_praimy", titre: "PRAIMY", couleur: "#7c3aed", pages: ["praimy", "marges", "bareme"] },
  { id: "g_loan", titre: "Loan · Chantiers", couleur: "#0891b2", pages: ["planning", "loan"] },
  { id: "g_renta", titre: "Rentabilité", couleur: "#db2777", pages: ["renta", "stats"] },
  { id: "g_entreprise", titre: "Entreprise", couleur: "#0e7490", pages: ["rge"] },
  // Tableaux de l'activité LED (ex. « Tableau pour Dépôt ») : les tableaux ajoutés avant le nouveau menu.
  { id: "g_led", titre: "LED", couleur: "#eab308", pages: [] },
];
// Rubriques créées après que le menu a été rangé à la souris : elles s'ajoutent seules.
const GROUPES_NOUVEAUX = ["g_terrain"];
// Rangé dans « Paramètres » (en bas à gauche).
const PARAMETRES: AdminPageKey[] = ["activite", "actus", "documents", "corbeille", "pacarchive", "archives", "clients", "gonflage", "artisans"];
const COULEURS_GROUPES = ["#0ea5e9", "#6366f1", "#c026d3", "#0e7490", "#475569"]; // jamais vert, ambre ni rouge (réservés aux statuts)

const POP = "bg-white text-gray-900 border border-gray-200 shadow-xl";
// Planning et Tournées réunis (14/12) : ancien nom enregistré dans le menu → nouveau nom.
const nom = (i: SideItem) => (i.kind === "page" && i.page === "planning" && i.title === "Planning chantiers" ? "Chantiers et tournées" : i.title);
const visible = (i: SideItem, hidden: string[]) => !i.archived && !i.deletedAt && !hidden.includes(i.page);

const replie = (id: string) => {
  try {
    return localStorage.getItem(`menu-replie-${id}`) === "1";
  } catch {
    return false;
  }
};

export default function AdminSidebar({
  config,
  save,
  activeId,
  onSelect,
  onOverlay,
  compact,
  hiddenPages = [],
}: {
  hiddenPages?: string[];
  config: SideConfig;
  save: (c: SideConfig) => void;
  activeId: string;
  onSelect: (item: SideItem) => void;
  onOverlay: (item: SideItem) => void;
  compact: boolean;
  onManage: () => void;
}) {
  const items = allItems(config);
  const parId = new Map(items.map((i) => [i.id, i]));
  const page = (p: AdminPageKey) => items.find((i) => i.core && i.page === p && visible(i, hiddenPages));
  const persos = config.folders.filter((f) => f.perso);
  const dansPerso = new Set(persos.flatMap((f) => f.items.map((i) => i.id)));
  // « 🤖 Appels robot » : rangé dans « Tableau », juste sous Pac Pac (demande de Jonas du 8/12).
  const robot = items.find((i) => i.board === "appels_robot" && !dansPerso.has(i.id) && visible(i, hiddenPages));
  // Tableaux ajoutés avant (ex. « Tableau pour Dépôt », activité LED) : rangés dans le groupe LED.
  const anciensTableaux = items.filter((i) => !i.core && !dansPerso.has(i.id) && i !== robot && visible(i, hiddenPages));

  // Groupes d'origine (tant que personne n'a rangé le menu à la souris).
  const defauts: MenuGroupe[] = [
    ...GROUPES.map((g) => ({
      id: g.id,
      titre: g.titre,
      couleur: g.couleur,
      items: [
        ...g.pages.flatMap((p) => (p === "leads" && g.id === "g_tableau" ? [page(p), robot] : [page(p)])).filter((i): i is SideItem => !!i),
        ...(g.id === "g_led" ? anciensTableaux : []),
      ].map((i) => i.id),
    })),
    ...persos.map((f) => ({ id: f.id, titre: f.title, couleur: f.color, items: f.items.map((i) => i.id) })),
  ].filter((g) => g.items.length > 0);

  // Menu rangé (config.menu) : complété avec ce qui est arrivé depuis (nouveau tableau, nouvelle page).
  const rangement: MenuGroupe[] = (() => {
    if (!config.menu?.length) return defauts;
    const menu = config.menu.map((g) => ({ ...g, items: g.items.filter((id) => parId.has(id)) }));
    const places = new Set(menu.flatMap((g) => g.items));
    // Nouvelle rubrique à part (pas encore dans le menu rangé) : ajoutée en 2e position.
    for (const id of GROUPES_NOUVEAUX) {
      const d = defauts.find((g) => g.id === id);
      if (!d || menu.some((g) => g.id === id) || d.items.every((x) => places.has(x))) continue;
      menu.splice(Math.min(1, menu.length), 0, { ...d, items: [] });
    }
    for (const d of defauts) {
      for (const id of d.items) {
        if (places.has(id)) continue;
        const cible = menu.find((g) => g.id === d.id) ?? (parId.get(id)?.core ? undefined : menu[menu.length - 1]);
        if (cible) {
          cible.items.push(id);
          places.add(id);
        }
      }
    }
    return menu;
  })();

  const groupes = rangement.map((g) => ({
    ...g,
    liste: g.items.map((id) => parId.get(id)).filter((i): i is SideItem => !!i && visible(i, hiddenPages)),
  }));
  const rangees = new Set(groupes.flatMap((g) => g.liste.map((i) => i.id)));
  // Paramètres : la liste prévue, puis toute page d'origine qui n'a pas trouvé de groupe.
  const parametres = [
    ...PARAMETRES.map(page).filter((i) => i && !rangees.has(i.id)),
    ...items.filter((i) => i.core && visible(i, hiddenPages) && !PARAMETRES.includes(i.page) && !rangees.has(i.id)),
  ].filter((i, n, a): i is SideItem => !!i && a.indexOf(i) === n);

  const [ferme, setFerme] = useState<Record<string, boolean>>(() => Object.fromEntries(groupes.map((g) => [g.id, replie(g.id)])));
  const basculer = (id: string) =>
    setFerme((m) => {
      const v = !m[id];
      try {
        localStorage.setItem(`menu-replie-${id}`, v ? "1" : "0");
      } catch {
        /* non essentiel */
      }
      return { ...m, [id]: v };
    });

  // ── Rangement à la souris : déplacer un tableau (dans un groupe ou vers un autre) ou un groupe entier ──
  const ranger = (menu: MenuGroupe[]) => save({ ...config, menu: JSON.parse(JSON.stringify(menu)) });
  const copie = () => rangement.map((g) => ({ ...g, items: [...g.items] }));
  const [glisse, setGlisse] = useState<{ type: "item" | "groupe"; id: string } | null>(null);
  const [vise, setVise] = useState<string | null>(null);
  const deplacerItem = (id: string, versGroupe: string, avant?: string) => {
    if (avant === id) return;
    const menu = copie();
    for (const g of menu) g.items = g.items.filter((x) => x !== id);
    const g = menu.find((x) => x.id === versGroupe);
    if (!g) return;
    const at = avant ? g.items.indexOf(avant) : -1;
    g.items.splice(at >= 0 ? at : g.items.length, 0, id);
    ranger(menu);
  };
  const deplacerGroupe = (id: string, avant: string) => {
    if (id === avant) return;
    const menu = copie();
    const g = menu.find((x) => x.id === id);
    if (!g) return;
    const reste = menu.filter((x) => x.id !== id);
    reste.splice(Math.max(0, reste.findIndex((x) => x.id === avant)), 0, g);
    ranger(reste);
  };
  const lacher = (groupeId: string, avantItem?: string) => {
    if (!glisse) return;
    if (glisse.type === "item") deplacerItem(glisse.id, groupeId, avantItem);
    else deplacerGroupe(glisse.id, groupeId);
    setGlisse(null);
    setVise(null);
  };
  const cible = (cle: string, quand: boolean) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!glisse || !quand) return;
      e.preventDefault();
      e.stopPropagation();
      if (vise !== cle) setVise(cle);
    },
  });

  // ── Groupes : créer (un titre, vide), renommer, ajouter un tableau, supprimer ──
  const creerGroupe = (titre: string) => {
    const menu = copie();
    menu.push({ id: newId("g"), titre, couleur: COULEURS_GROUPES[menu.length % COULEURS_GROUPES.length], items: [] });
    ranger(menu);
  };
  const renommerGroupe = (id: string, titre: string) => ranger(copie().map((g) => (g.id === id ? { ...g, titre } : g)));
  const supprimerGroupe = (id: string) => {
    const menu = copie();
    const g = menu.find((x) => x.id === id);
    const reste = menu.filter((x) => x.id !== id);
    // Ses tableaux ne disparaissent pas : ils vont dans le premier groupe.
    if (g && reste[0]) reste[0].items.push(...g.items);
    ranger(reste);
  };
  const ajouterTableau = (groupeId: string, titre: string) => {
    const id = newId("i");
    const it: SideItem = { id, kind: "view", page: "leads", title: titre, board: `board_${id}`, view: { filters: [], sorts: [], groupBy: "", personKey: "", visible: [] } };
    const folders = config.folders.map((f, n) => (n === 0 ? { ...f, items: [...f.items, it] } : f));
    const menu = copie().map((g) => (g.id === groupeId ? { ...g, items: [...g.items, id] } : g));
    save({ ...config, folders, menu });
    onSelect(it);
  };
  const renommer = (itemId: string, titre: string) =>
    save({ ...config, folders: config.folders.map((f) => ({ ...f, items: f.items.map((i) => (i.id === itemId ? { ...i, title: titre } : i)) })) });
  // Suppression douce : le tableau va dans la Corbeille (30 jours), ses fiches ne sont jamais effacées.
  const supprimer = (itemIds: string[]) =>
    save({
      ...config,
      favorites: config.favorites.filter((x) => !itemIds.includes(x)),
      folders: config.folders.map((f) => ({ ...f, items: f.items.map((i) => (itemIds.includes(i.id) ? { ...i, deletedAt: new Date().toISOString() } : i)) })),
    });

  const url = (it: SideItem) => `${window.location.origin}/admin#${it.kind === "view" ? `view-${it.id}` : it.page}`;
  const Icone = (it: SideItem) => (it.kind === "view" ? BoardIcon : ICONS[it.page] ?? BoardIcon);

  if (compact) {
    return (
      <div className="flex flex-col h-full">
        <nav className="crm-scroll flex-1 py-3 px-2 space-y-0.5 overflow-y-auto">
          {groupes.filter((g) => g.liste.length).map((g, n) => (
            <div key={g.id} className={n ? "pt-2 mt-2 border-t border-gray-100" : ""}>
              {g.liste.map((it) => {
                const Icon = Icone(it);
                return (
                  <button
                    key={it.id}
                    onClick={() => onSelect(it)}
                    title={`${g.titre} · ${nom(it)}`}
                    className={`w-full flex justify-center py-2.5 rounded-md ${it.id === activeId ? "bg-[#fff0e6] text-[#c2410c]" : "text-gray-500 hover:bg-orange-50"}`}
                  >
                    <Icon size={18} />
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="p-2 border-t border-gray-100">
          <Parametres items={parametres} activeId={activeId} onSelect={onSelect} compact />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <nav className="crm-scroll flex-1 min-h-0 overflow-y-auto px-2 pt-3 pb-3 space-y-4" onDragEnd={() => (setGlisse(null), setVise(null))}>
        {groupes.map((g) => (
          <section
            key={g.id}
            {...cible(`g:${g.id}`, true)}
            onDrop={(e) => {
              e.preventDefault();
              lacher(g.id);
            }}
            className={`rounded-lg transition ${glisse && vise === `g:${g.id}` ? "bg-[#edf2f8] ring-1 ring-[#c5d4e6]" : ""} ${glisse?.type === "groupe" && glisse.id === g.id ? "opacity-40" : ""}`}
          >
            <div
              className="group/head flex items-center gap-1 px-1.5 cursor-grab active:cursor-grabbing"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", g.id);
                setGlisse({ type: "groupe", id: g.id });
              }}
              title="Glisser pour déplacer le groupe"
            >
              <button onClick={() => basculer(g.id)} className="flex-1 min-w-0 flex items-center gap-2 py-1 text-left">
                {/* Titre du groupe : petit, gris, avec une pastille de la couleur du groupe (menu épuré, Jonas 6/12). */}
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: g.couleur }} />
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 truncate">{g.titre}</span>
                <ChevronDown size={12} className={`shrink-0 text-gray-300 opacity-0 group-hover/head:opacity-100 transition ${ferme[g.id] ? "-rotate-90 opacity-100" : ""}`} />
              </button>
              <MenuPerso
                titre={g.titre}
                onRename={(t) => renommerGroupe(g.id, t)}
                onAddBoard={(t) => ajouterTableau(g.id, t)}
                onDelete={() => supprimerGroupe(g.id)}
                libelleSupprimer="Supprimer le groupe"
                confirmation={
                  g.liste.length
                    ? `Supprimer le groupe « ${g.titre} » ? Ses tableaux ne sont pas supprimés : ils vont dans le premier groupe du menu.`
                    : `Supprimer le groupe « ${g.titre} » ?`
                }
              />
            </div>
            {!ferme[g.id] && (
              <ul className="mt-0.5 space-y-px min-h-[6px]">
                {g.liste.map((it) => {
                  const Icon = Icone(it);
                  const actif = it.id === activeId;
                  return (
                    <li
                      key={it.id}
                      className={`group/item relative ${glisse?.type === "item" && vise === `i:${it.id}` ? "shadow-[0_-2px_0_#1f4b7f]" : ""} ${glisse?.type === "item" && glisse.id === it.id ? "opacity-40" : ""}`}
                      draggable
                      onDragStart={(e) => {
                        e.stopPropagation();
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", it.id);
                        setGlisse({ type: "item", id: it.id });
                      }}
                      {...cible(`i:${it.id}`, glisse?.type === "item")}
                      onDrop={(e) => {
                        if (glisse?.type !== "item") return;
                        e.preventDefault();
                        e.stopPropagation();
                        lacher(g.id, it.id);
                      }}
                    >
                      <div className={`flex items-center rounded-lg ${actif ? "bg-[#fff0e6] shadow-[inset_3px_0_0_#ff6a1a]" : "hover:bg-orange-50"}`}>
                        <a
                          href={url(it)}
                          draggable={false}
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
                            e.preventDefault();
                            onSelect(it);
                          }}
                          className={`flex-1 min-w-0 flex items-center gap-2.5 text-[13.5px] pl-3 pr-2 py-[6px] cursor-pointer ${actif ? "font-semibold text-[#c2410c]" : "font-medium text-gray-600"}`}
                        >
                          <Icon size={16} strokeWidth={1.75} className={`shrink-0 ${actif ? "" : "text-gray-400"}`} />
                          <span className="truncate">{nom(it)}</span>
                        </a>
                        <MenuPerso
                          titre={it.title}
                          onRename={(t) => renommer(it.id, t)}
                          onDelete={it.core ? undefined : () => supprimer([it.id])}
                          onOverlay={() => onOverlay(it)}
                          confirmation={`Supprimer le tableau « ${it.title} » ? Il va dans la Corbeille (Paramètres) pendant 30 jours ; ses fiches ne sont pas effacées.`}
                        />
                      </div>
                    </li>
                  );
                })}
                {!g.liste.length && (
                  <li className="mx-1 rounded-lg border border-dashed border-gray-200 px-3 py-2 text-[12px] text-gray-400">Glisser un tableau ici</li>
                )}
              </ul>
            )}
          </section>
        ))}
        <div className="px-1">
          <NouveauGroupe onCreate={creerGroupe} />
        </div>
      </nav>
      <div className="px-2 py-1.5 border-t border-gray-100">
        <Parametres items={parametres} activeId={activeId} onSelect={onSelect} />
      </div>
    </div>
  );
}

// Bouton en bas du menu : créer un groupe (un titre dans le menu, où glisser des tableaux).
function NouveauGroupe({ onCreate }: { onCreate: (titre: string) => void }) {
  const [open, setOpen] = useState(false);
  const [titre, setTitre] = useState("");
  const valider = () => {
    const t = titre.trim();
    if (!t) return;
    onCreate(t);
    setTitre("");
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="w-full inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-gray-400 rounded-lg px-2 py-1.5 hover:bg-[#edf2f8] hover:text-[#1f4b7f] transition"
        >
          <Plus size={14} strokeWidth={2.5} /> Nouveau groupe
        </button>
      </PopoverTrigger>
      <PopoverContent dir="ltr" align="start" side="right" className={`w-72 p-3 ${POP}`}>
        <p className="text-sm font-bold text-gray-900">Nouveau groupe</p>
        <input
          autoFocus
          value={titre}
          onChange={(e) => setTitre(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && valider()}
          placeholder="Nom du groupe (ex. Clim, Solaire…)"
          className="mt-2 w-full text-sm bg-white text-gray-900 border border-gray-300 rounded-lg px-2.5 py-2 outline-none focus:border-[#1f4b7f]"
        />
        <p className="mt-2 text-[12px] text-gray-500 leading-snug">
          Le groupe apparaît en bas du menu. Glissez-y des tableaux avec la souris, ou ajoutez-en un nouveau avec « ⋯ » à côté de son nom.
        </p>
        <button
          onClick={valider}
          disabled={!titre.trim()}
          className="mt-3 w-full text-sm font-bold text-white bg-[#1f4b7f] hover:bg-[#173a5e] disabled:opacity-40 rounded-lg py-2"
        >
          Créer le groupe
        </button>
      </PopoverContent>
    </Popover>
  );
}

// « ⋯ » d'un groupe ou d'un tableau ajouté : renommer, ouvrir ailleurs, supprimer (corbeille 30 jours).
function MenuPerso({
  titre,
  onRename,
  onDelete,
  onOverlay,
  onAddBoard,
  libelleSupprimer = "Supprimer",
  confirmation,
}: {
  titre: string;
  onRename: (t: string) => void;
  onDelete?: () => void;
  onOverlay?: () => void;
  onAddBoard?: (t: string) => void;
  libelleSupprimer?: string;
  confirmation: string;
}) {
  const [open, setOpen] = useState(false);
  const [nom, setNom] = useState<string | null>(null);
  // Saisie en cours : « renommer » ou « nouveau tableau ».
  const [mode, setMode] = useState<"renommer" | "tableau">("renommer");
  const fermer = () => {
    setOpen(false);
    setNom(null);
  };
  const L = "w-full flex items-center gap-2.5 text-left text-sm px-2.5 py-1.5 rounded-md";
  return (
    <Popover open={open} onOpenChange={(o) => (o ? setOpen(true) : fermer())}>
      <PopoverTrigger asChild>
        <button
          aria-label={`Options de ${titre}`}
          className="mr-1 p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-200 opacity-0 group-hover/item:opacity-100 group-hover/head:opacity-100 data-[state=open]:opacity-100 focus:opacity-100"
        >
          <MoreHorizontal size={15} />
        </button>
      </PopoverTrigger>
      <PopoverContent dir="ltr" side="right" align="start" className={`w-60 p-1.5 ${POP}`}>
        {nom !== null ? (
          <div className="p-1">
            <input
              autoFocus
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && nom.trim()) {
                  if (mode === "tableau") onAddBoard?.(nom.trim());
                  else onRename(nom.trim());
                  fermer();
                }
                if (e.key === "Escape") fermer();
              }}
              className="w-full text-sm bg-white text-gray-900 border border-gray-300 rounded-md px-2 py-1.5 outline-none focus:border-[#1f4b7f]"
            />
            <p className="mt-1 text-[11px] text-gray-400">{mode === "tableau" ? "Nom du nouveau tableau, puis Entrée" : "Entrée pour enregistrer"}</p>
          </div>
        ) : (
          <>
            <button
              className={`${L} text-gray-700 hover:bg-gray-100`}
              onClick={() => {
                setMode("renommer");
                setNom(titre);
              }}
            >
              <Pencil size={15} /> Renommer
            </button>
            {onAddBoard && (
              <button
                className={`${L} text-gray-700 hover:bg-gray-100`}
                onClick={() => {
                  setMode("tableau");
                  setNom("");
                }}
              >
                <Plus size={15} /> Ajouter un tableau ici
              </button>
            )}
            {onOverlay && (
              <button
                className={`${L} text-gray-700 hover:bg-gray-100`}
                onClick={() => {
                  fermer();
                  onOverlay();
                }}
              >
                <ExternalLink size={15} /> Ouvrir en superposition
              </button>
            )}
            {onDelete && (
              <>
                <div className="my-1 border-t border-gray-100" />
                <button
                  className={`${L} text-red-600 hover:bg-red-50`}
                  onClick={() => {
                    fermer();
                    if (confirm(confirmation)) onDelete();
                  }}
                >
                  <Trash2 size={15} /> {libelleSupprimer}
                </button>
              </>
            )}
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

// « Paramètres » en bas à gauche : documents, corbeille, archives…
function Parametres({
  items,
  activeId,
  onSelect,
  compact,
}: {
  items: SideItem[];
  activeId: string;
  onSelect: (it: SideItem) => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const dedans = items.some((i) => i.id === activeId);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          title="Paramètres"
          className={`w-full flex items-center gap-2.5 rounded-lg text-sm font-semibold ${compact ? "justify-center py-2.5" : "px-3 py-2"} ${
            dedans ? "bg-[#fff0e6] text-[#c2410c]" : "text-gray-600 hover:bg-gray-100"
          }`}
        >
          <Settings size={18} className="shrink-0" />
          {!compact && <span className="flex-1 text-left">Paramètres</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent dir="ltr" side="right" align="end" className={`w-64 p-1.5 ${POP}`}>
        <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-gray-400">Paramètres</p>
        {items.map((it) => {
          const Icon = it.kind === "view" ? BoardIcon : ICONS[it.page] ?? BoardIcon;
          const actif = it.id === activeId;
          return (
            <button
              key={it.id}
              onClick={() => {
                setOpen(false);
                onSelect(it);
              }}
              className={`w-full flex items-center gap-2.5 text-left text-sm font-semibold px-2.5 py-1.5 rounded-md ${actif ? "bg-[#fff0e6] text-[#c2410c]" : "text-gray-700 hover:bg-gray-100"}`}
            >
              <Icon size={16} className="shrink-0 text-gray-400" />
              <span className="truncate">{nom(it)}</span>
            </button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
