import FileColCell from "./FileColCell";
import ArriveeBadge from "@/components/ArriveeBadge";
import { type ReactNode, createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import StatusLabelEditor, { ChoixCouleurSens } from "./StatusLabelEditor";
import { couleursPour, familleDuNom } from "@/lib/codeCouleur";
import { startPointerDrag } from "@/lib/pointerDrag";
import {
  Check,
  X,
  Download,
  FolderInput,
  ListChecks,
  Archive,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ChevronsDown,
  ChevronsDownUp,
  ChevronsUp,
  ChevronsUpDown,
  ChevronLeft,
  Columns3,
  Copy,
  EyeOff,
  FolderPlus,
  MessageSquare,
  MoveVertical,
  Palette,
  Pencil,
  GripVertical,
  Mail,
  MessageCircle,
  MoreHorizontal,
  Paperclip,
  Phone,
  Plus,
  Trash2,
  UserPlus,
  CalendarClock,
} from "lucide-react";
import { REQUIRED_LEAD_DOCS } from "@/lib/crmDocs";
import { LEAD_STATUSES, couleurLigne, formatPhone } from "@/lib/crm";
import { useTeam } from "@/lib/crmTeam";
import { AddTypeList } from "./ColumnMenu";
import { useIsMobile } from "@/hooks/use-mobile";
import type { ColType } from "@/lib/crmColumns";
import Avatar from "@/components/Avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RappelPicker } from "@/components/RappelCell";
import { RAPPEL_HEURE_KEY, pasAvant, rappelEnRetard } from "@/lib/rappel";
import { trancheInfo } from "@/lib/tranche";
import {
  GROUP_COLORS,
  groupOf,
  type LeadGroup,
  formatShortDate,
  isClosedStatus,
  telHref,
  todayYmd,
  whatsappHref,
  type Lead,
} from "@/lib/crm";
import {
  APPEL_SLOTS,
  BASE_LEAD_COLUMNS,
  COMMERCIAL,
  DEFAULT_VISIBLE,
  LEAD_COLUMNS,
  cellPatch,
  cellValue,
  columnTotal,
  formulaValue,
  type LeadColumn,
  revenuADemander,
} from "@/lib/crmColumns";

// ─────────────────────────────────────────────────────────────────────────
// Vue « Tableau » façon Monday : mêmes colonnes que le tableau « Pac Pac »
// (voir lib/crmColumns.ts), groupes repliables, cellules modifiables en un
// clic, statuts en pastilles pleines, ligne « + Ajouter un lead », menu
// « Colonnes » pour afficher/masquer. Le nom reste collé à gauche.
// ─────────────────────────────────────────────────────────────────────────

const GROUP_PAGE = 30; // lignes montrées au départ dans chaque groupe
const GROUP_STEP = 40; // lignes ajoutées à chaque « Afficher plus »
const PAGED_MIN = 150; // au-delà, le groupe est découpé en pages (flèches dans l'en-tête)
const PAGE_ROWS = 50; // lignes par page
const COLS_STORAGE = "crm-leads-columns";

// Cellule texte : s'édite au clic, Entrée ou clic ailleurs enregistre, Échap annule.
export const EditableCell = ({
  value,
  onSave,
  type = "text",
  placeholder = "",
  wrap = false,
  display,
}: {
  value: string;
  onSave: (v: string) => void;
  type?: string;
  placeholder?: string;
  wrap?: boolean;
  display?: (v: string) => ReactNode;
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => setDraft(value), [value]);
  useEffect(() => {
    if (editing) ref.current?.focus();
  }, [editing]);
  const commit = () => {
    setEditing(false);
    if (draft.trim() !== value) onSave(draft.trim());
  };
  if (editing) {
    return (
      <input
        ref={ref}
        type={type}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") {
            setDraft(value);
            setEditing(false);
          }
        }}
        className="w-full h-full px-2 text-sm bg-white outline outline-2 outline-[#579bfc] rounded-sm"
      />
    );
  }
  return (
    <button
      onClick={() => setEditing(true)}
      className={`w-full h-full px-1.5 py-0.5 text-left text-xs sm:text-sm text-gray-800 hover:bg-gray-100 font-medium ${wrap ? "whitespace-normal break-words" : "truncate"}`}
      title={value}
    >
      {value ? (display ? display(value) : value) : <span className="text-gray-300">{placeholder}</span>}
    </button>
  );
};

export type StatusOption = { key: string; label: string; hex: string; off?: boolean };

// Permet à la cellule de statut d'ouvrir l'éditeur d'étiquettes de sa colonne
// (fourni par la page Leads ; absent = pas de bouton « Modifier les étiquettes »).
export const StatusEditContext = createContext<((colKey: string, options: StatusOption[]) => void) | null>(null);

export const TableZoomContext = createContext<number>(1);

export const StatusCell = ({
  status,
  options,
  onChange,
  clearable,
  onEditLabels,
}: {
  status: string;
  options: readonly StatusOption[];
  onChange: (s: string) => void;
  clearable?: boolean;
  onEditLabels?: (next: StatusOption[]) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  // Ajout rapide d'une étiquette depuis la liste : nom + couleur (seulement les couleurs libres de la colonne).
  const [adding, setAdding] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newHex, setNewHex] = useState("");
  const prises = options.map((o) => o.hex);
  const createLabel = () => {
    const label = newLabel.trim();
    if (!label || !onEditLabels) return;
    const hex = newHex || couleursPour(familleDuNom(label) ?? "gris", prises)[0];
    const key = `o_${Math.random().toString(36).slice(2, 7)}`;
    const empty = options.filter((o) => o.label === "");
    onEditLabels([...options.filter((o) => o.label !== ""), { key, label, hex }, ...empty]);
    onChange(key);
    setAdding(false);
    setNewLabel("");
    setNewHex("");
    setOpen(false);
  };
  const s = options.find((o) => o.key === status);
  const visibleOptions = options.filter((o) => o.label !== "" && (!o.off || o.key === status));

  // Chaque étiquette de la liste fait EXACTEMENT la taille de l'étiquette dans la colonne (mesurée à l'écran au moment
  // d'ouvrir) : jamais plus grande ni plus petite, quel que soit le zoom du navigateur ou du tableau.
  const pillRef = useRef<HTMLSpanElement>(null);
  const [taille, setTaille] = useState({ w: 150, h: 30, f: 13 });
  const ouvrir = (o: boolean) => {
    if (o && pillRef.current) {
      const r = pillRef.current.getBoundingClientRect();
      if (r.width > 20 && r.height > 10) setTaille({ w: Math.round(r.width), h: Math.round(r.height), f: Math.round(13 * (r.width / (pillRef.current.offsetWidth || r.width)) * 10) / 10 });
    }
    setOpen(o);
  };
  const GAP = 6;
  const ecran = typeof window !== "undefined" ? window.innerWidth - 48 : 800;
  // Autant de colonnes que l'écran le permet (5 au plus), sans jamais réduire les étiquettes.
  const nbCols = Math.max(1, Math.min(visibleOptions.length <= 4 ? 1 : 5, Math.floor((ecran + GAP) / (taille.w + GAP))));
  const fitWidth = nbCols * taille.w + (nbCols - 1) * GAP;

  return (
    <Popover open={open} onOpenChange={ouvrir}>
      <PopoverTrigger asChild>
        <button className="w-full h-full px-1.5 py-[3px] group/pill" title={s?.label}>
          <span
            ref={pillRef}
            data-pill={s?.label ? "" : "vide"}
            data-pill-key={s?.key}
            className={`flex items-center justify-center w-full h-full rounded-md text-[13px] font-semibold text-white px-2 transition ${s?.label ? "shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] group-hover/pill:brightness-95" : "border border-transparent group-hover/pill:border-dashed group-hover/pill:border-[#c5ccd8]"}`}
            // Case vide : rien d'affiché (tableau épuré, demande de Jonas du 6/12) ; un contour au survol pour choisir.
            style={{ background: s?.label ? s.hex : "transparent", ["--pill" as any]: s?.label ? s.hex : "transparent" }}
          >
            <span className="truncate">{s?.label ?? ""}</span>
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        dir="ltr"
        className="p-0 overflow-hidden bg-white text-gray-900 border border-[#e6e9f0] rounded-lg shadow-xl w-auto max-w-[96vw]"
        align="start"
        collisionPadding={12}
      >
        <div className="p-2.5 max-h-[440px] overflow-y-auto">
          <div className="grid" style={{ width: fitWidth, gap: GAP, gridTemplateColumns: `repeat(${nbCols}, ${taille.w}px)` }}>
            {visibleOptions.map((o) => {
              const isSelected = o.key === status;
              return (
                <button
                  key={o.key}
                  onClick={() => {
                    setOpen(false);
                    onChange(o.key);
                  }}
                  className={`px-2 text-[13px] text-center font-semibold text-white rounded-md transition-transform active:scale-95 hover:brightness-95 flex items-center justify-center outline-none overflow-hidden ${
                    isSelected ? "ring-2 ring-gray-900/60 ring-inset font-bold shadow-inner" : ""
                  }`}
                  data-pill-opt=""
                  data-pill-key={o.key}
                  style={{ background: o.hex, ["--pill" as any]: o.hex, width: taille.w, height: taille.h, fontSize: taille.f }}
                  title={o.label}
                >
                  <span className="truncate min-w-0 max-w-full">{o.label}</span>
                </button>
              );
            })}
          </div>

          {onEditLabels && (
            <div className="mt-2" style={{ width: Math.max(fitWidth, 260) }}>
              {!adding ? (
                <button
                  onClick={() => {
                    setAdding(true);
                    setNewHex("");
                  }}
                  className="w-full min-h-9 inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-[#c2410c] border-2 border-dashed border-[#ffb37a] rounded hover:bg-orange-50"
                >
                  <Plus size={15} /> Nouvelle étiquette
                </button>
              ) : (
                <div className="border border-[#ffb37a] rounded-md p-2 space-y-2 bg-orange-50/40">
                  <input
                    autoFocus
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") createLabel();
                      if (e.key === "Escape") setAdding(false);
                    }}
                    placeholder="Nom de l'étiquette"
                    className="w-full text-sm bg-white border border-gray-300 rounded px-2 py-1.5 outline-none focus:border-[#ff6a1a]"
                  />
                  <ChoixCouleurSens nom={newLabel} hex={newHex || couleursPour(familleDuNom(newLabel) ?? "gris", prises)[0]} prises={prises} onChange={setNewHex} />
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="min-h-8 flex-1 inline-flex items-center justify-center rounded text-sm font-semibold text-white px-2 truncate"
                      style={{ background: newHex || couleursPour(familleDuNom(newLabel) ?? "gris", prises)[0] }}
                    >
                      {newLabel.trim() || "Aperçu"}
                    </span>
                    <button onClick={() => setAdding(false)} className="text-xs text-gray-500 px-2 py-1 rounded hover:bg-gray-100">
                      Annuler
                    </button>
                    <button
                      onClick={createLabel}
                      disabled={!newLabel.trim()}
                      className="text-sm font-bold text-white bg-[#ff6a1a] hover:bg-[#e85a0c] disabled:opacity-40 rounded px-3 py-1.5"
                    >
                      Créer
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {(onEditLabels || clearable || options.some((o) => o.label === "")) && (
            <div className="mt-2.5 pt-2 border-t border-[#e6e9f0] flex items-center justify-between gap-2" style={{ width: Math.max(fitWidth, 260) }}>
              {onEditLabels ? (
                <button
                  onClick={() => {
                    setOpen(false);
                    setEditing(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 font-medium py-1 px-2 rounded hover:bg-gray-100 transition"
                >
                  <Pencil size={12} /> Modifier les étiquettes
                </button>
              ) : (
                <div />
              )}

              {(clearable || options.some((o) => o.label === "")) && (
                <button
                  onClick={() => {
                    setOpen(false);
                    onChange(options.find((o) => o.label === "")?.key ?? "");
                  }}
                  className="text-xs text-gray-400 hover:text-gray-700 py-1 px-2 rounded hover:bg-gray-100 transition"
                >
                  Vider
                </button>
              )}
            </div>
          )}
        </div>
      </PopoverContent>
      {editing && onEditLabels && <StatusLabelEditor options={options} onApply={onEditLabels} onClose={() => setEditing(false)} />}
    </Popover>
  );
};

// Texte long (résumé d'appel…) : s'affiche sur une ligne, s'édite dans une fenêtre.
const LongTextCell = ({ value, onSave }: { value: string; onSave: (v: string) => void }) => {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <Popover onOpenChange={(o) => !o && draft.trim() !== value && onSave(draft.trim())}>
      <PopoverTrigger asChild>
        <button className="w-full h-full px-2 text-left text-sm text-gray-700 truncate hover:bg-gray-100" title={value}>
          {value}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-2 bg-white text-gray-900 border border-gray-200 shadow-xl" align="start">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={8}
          className="w-full text-sm bg-white text-gray-900 border-2 border-gray-200 rounded-lg p-2 outline-none focus:border-[#579bfc]"
        />
      </PopoverContent>
    </Popover>
  );
};

const AddRow = ({ color, onAdd, focus, nameWidth = 300 }: { color: string; onAdd: (name: string) => void; focus?: boolean; nameWidth?: number }) => {
  const [v, setV] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <div className="border-t border-[#e6e9f0] h-9 flex">
      <div className="sticky left-0 z-10 bg-white flex items-center gap-2 px-2 border-r border-[#e6e9f0]" style={{ borderLeft: `6px solid ${color}`, width: nameWidth }}>
        <Plus size={14} className="text-gray-400 shrink-0" />
        <input
          ref={ref}
          value={v}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && v.trim()) {
              onAdd(v.trim());
              setV("");
            }
          }}
          placeholder="Ajouter un client (nom + Entrée)"
          className="w-full text-sm bg-transparent outline-none placeholder:text-gray-400"
        />
      </div>
    </div>
  );
};

// Bouton « + Ajouter un lead » (en haut et en bas de chaque groupe).
const AjoutManuel = ({ color, onClick, haut }: { color: string; onClick: () => void; haut?: boolean }) => (
  <div className={`sticky left-0 w-fit ${haut ? "mb-1.5" : "border-t border-[#e6e9f0] w-full"}`}>
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 text-[13px] font-bold text-[#1f4b7f] hover:bg-[#edf2f8] ${haut ? "rounded-lg border border-dashed border-[#c5d4e6] bg-white px-3 py-1" : "px-3 h-9"}`}
      style={haut ? undefined : { borderLeft: `6px solid ${color}` }}
    >
      <UserPlus size={15} strokeWidth={2.25} /> Ajouter un client
    </button>
  </div>
);

const newGroupId = () => `g_${Math.random().toString(36).slice(2, 8)}`;

// Menu d'un groupe (les trois petits points), comme dans Monday : ajouter un
// lead, réduire, ajouter/dupliquer/déplacer/renommer/colorer/supprimer/archiver.
const GroupMenu = ({
  group,
  index,
  total,
  count,
  collapsed,
  onToggle,
  onCollapseAll,
  onExpandAll,
  onAddLead,
  onAddGroup,
  onDuplicate,
  onChange,
  onMove,
  onDelete,
  onArchive,
  onExportGroup,
}: {
  onExportGroup?: () => void;
  group: LeadGroup;
  index: number;
  total: number;
  count: number;
  collapsed: boolean;
  onToggle: () => void;
  onCollapseAll: () => void;
  onExpandAll: () => void;
  onAddLead: () => void;
  onAddGroup: () => void;
  onDuplicate: () => void;
  onChange: (patch: Partial<LeadGroup>) => void;
  onMove: (to: "top" | "up" | "down" | "bottom") => void;
  onDelete: () => void;
  onArchive: () => void;
}) => {
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<"" | "rename" | "color" | "move">("");
  const [title, setTitle] = useState(group.title);
  useEffect(() => setTitle(group.title), [group.title]);
  const close = () => {
    setOpen(false);
    setPanel("");
  };
  const Item = ({ icon: Icon, label, onClick, danger, disabled }: { icon: any; label: string; onClick: () => void; danger?: boolean; disabled?: boolean }) => (
    <button
      disabled={disabled}
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 text-left text-sm px-2.5 py-1.5 rounded-md disabled:opacity-30 ${
        danger ? "text-red-600 hover:bg-red-50" : "text-gray-700 hover:bg-gray-100"
      }`}
    >
      <Icon size={15} className="shrink-0" /> {label}
    </button>
  );
  return (
    <Popover open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
      <PopoverTrigger asChild>
        <button
          aria-label="Options du groupe"
          className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-200 opacity-0 group-hover/head:opacity-100 focus:opacity-100 data-[state=open]:opacity-100"
        >
          <MoreHorizontal size={16} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-1.5 bg-white text-gray-900 border border-gray-200 shadow-xl" align="start">
        {panel === "" && (
          <>
            <Item icon={Plus} label="Ajouter un client au groupe" onClick={() => { close(); onAddLead(); }} />
            <Item icon={collapsed ? ChevronDown : ChevronRight} label={collapsed ? "Développer ce groupe" : "Réduire ce groupe"} onClick={() => { close(); onToggle(); }} />
            <Item icon={ChevronsDownUp} label="Réduire tous les groupes" onClick={() => { close(); onCollapseAll(); }} />
            <Item icon={ChevronsUpDown} label="Développer tous les groupes" onClick={() => { close(); onExpandAll(); }} />
            <div className="my-1 border-t border-gray-100" />
            <Item icon={FolderPlus} label="Ajouter un groupe" onClick={() => { close(); onAddGroup(); }} />
            <Item icon={Copy} label="Dupliquer ce groupe" onClick={() => { close(); onDuplicate(); }} />
            <Item icon={MoveVertical} label="Déplacer ce groupe" onClick={() => setPanel("move")} />
            <Item icon={Pencil} label="Renommer ce groupe" onClick={() => setPanel("rename")} />
            <Item icon={Palette} label="Modifier la couleur du groupe" onClick={() => setPanel("color")} />
            <div className="my-1 border-t border-gray-100" />
            <Item icon={Download} label="Exporter le groupe (Drive / Excel)" onClick={() => { close(); onExportGroup?.(); }} />
            <Item icon={Archive} label="Archiver ce groupe" onClick={() => { close(); onArchive(); }} disabled={total <= 1} />
            <Item
              icon={Trash2}
              label="Supprimer ce groupe"
              danger
              disabled={total <= 1}
              onClick={() => {
                const msg = count
                  ? `Supprimer « ${group.title} » ? Ses ${count} lead${count > 1 ? "s" : ""} passeront dans le premier groupe.`
                  : `Supprimer le groupe « ${group.title} » ?`;
                if (confirm(msg)) {
                  close();
                  onDelete();
                }
              }}
            />
          </>
        )}
        {panel === "rename" && (
          <div className="p-1.5">
            <span className="block text-[11px] font-semibold text-gray-500 mb-1">Nom du groupe</span>
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && title.trim()) {
                  onChange({ title: title.trim() });
                  close();
                }
              }}
              className="w-full text-sm bg-white text-gray-900 border-2 border-gray-200 rounded-lg px-2 py-1.5 outline-none focus:border-[#579bfc]"
            />
            <button
              onClick={() => {
                if (title.trim()) onChange({ title: title.trim() });
                close();
              }}
              className="mt-2 w-full text-sm font-bold text-white bg-[#2b5a8f] rounded-lg py-1.5"
            >
              Renommer
            </button>
          </div>
        )}
        {panel === "color" && (
          <div className="p-1.5">
            <span className="block text-[11px] font-semibold text-gray-500 mb-1">Couleur du groupe</span>
            <div className="grid grid-cols-6 gap-1.5">
              {GROUP_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    onChange({ color: c });
                    close();
                  }}
                  aria-label={`Couleur ${c}`}
                  className={`h-6 rounded ${group.color === c ? "ring-2 ring-offset-1 ring-gray-700" : ""}`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
        )}
        {panel === "move" && (
          <div className="p-1">
            <Item icon={ChevronsUp} label="Tout en haut" disabled={index === 0} onClick={() => { close(); onMove("top"); }} />
            <Item icon={ArrowUp} label="Monter d'un cran" disabled={index === 0} onClick={() => { close(); onMove("up"); }} />
            <Item icon={ArrowDown} label="Descendre d'un cran" disabled={index === total - 1} onClick={() => { close(); onMove("down"); }} />
            <Item icon={ChevronsDown} label="Tout en bas" disabled={index === total - 1} onClick={() => { close(); onMove("bottom"); }} />
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};


// Colonne « Appels » : une seule colonne qui montre qui a fait le 1er, le 2e, le 3e appel,
// et où l'on peut choisir ou corriger chaque personne.
const AppelsCell = ({ lead, onPatch }: { lead: Lead; onPatch: (id: string, patch: Record<string, unknown>) => void }) => {
  const filled = APPEL_SLOTS.filter((s) => lead.fields[s.key]);
  const colorOf = (name: string) => COMMERCIAL.find((o) => o.key === name)?.hex ?? "#9aa3b2";
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="w-full h-full px-2 flex items-center gap-1 hover:bg-gray-100 overflow-hidden">
          {filled.length === 0 && <span className="text-gray-300 text-sm">—</span>}
          {filled.map((s) => (
            <span
              key={s.key}
              className="shrink-0 inline-flex items-center gap-0.5 text-[10px] font-semibold text-white rounded-full pl-1 pr-1.5 py-0.5 leading-4"
              style={{ background: colorOf(lead.fields[s.key]) }}
              title={`${s.label} : ${lead.fields[s.key]}`}
            >
              <span className="opacity-80">{s.short}</span>
              {lead.fields[s.key]}
            </span>
          ))}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-3 space-y-2 bg-white text-gray-900 border border-gray-200 shadow-xl">
        <p className="text-xs font-bold text-gray-500">Qui a appelé ce client ?</p>
        {APPEL_SLOTS.map((s) => (
          <label key={s.key} className="flex items-center gap-2 text-sm">
            <span className="w-16 shrink-0 font-semibold text-gray-700">{s.label}</span>
            <select
              value={lead.fields[s.key] ?? ""}
              onChange={(e) => onPatch(lead.id, { [`fields.${s.key}`]: e.target.value })}
              className="flex-1 text-sm bg-white text-gray-900 border border-gray-300 rounded-md px-2 py-1"
            >
              <option value="">—</option>
              {COMMERCIAL.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </PopoverContent>
    </Popover>
  );
};

// ── Types de colonnes ajoutées : Personnes, Échéances, Hashtags ───────────
const PeopleCell = ({ value, onSave }: { value: string; onSave: (v: string) => void }) => {
  const team = useTeam();
  const names = Array.from(new Set([...(team ?? []).map((m) => m.name), "Mebarek", "Julien"]));
  const selected = value ? value.split(",").map((x) => x.trim()).filter(Boolean) : [];
  const toggle = (n: string) =>
    onSave((selected.includes(n) ? selected.filter((x) => x !== n) : [...selected, n]).join(", "));
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="w-full h-full px-2 flex items-center gap-1 hover:bg-gray-100 overflow-hidden">
          {selected.length === 0 && <span className="text-gray-300 text-sm">—</span>}
          {selected.slice(0, 3).map((n) => (
            <Avatar key={n} name={n} photoUrl={team?.find((m) => m.name === n)?.photoUrl} size={22} />
          ))}
          {selected.length > 3 && <span className="text-xs text-gray-500">+{selected.length - 3}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-1.5 bg-white text-gray-900 border border-gray-200 shadow-xl">
        {names.map((n) => (
          <button key={n} onClick={() => toggle(n)} className="w-full flex items-center gap-2 text-sm px-2 py-1.5 rounded-md hover:bg-gray-100">
            <Avatar name={n} photoUrl={team?.find((m) => m.name === n)?.photoUrl} size={22} />
            <span className="flex-1 text-left truncate">{n}</span>
            {selected.includes(n) && <span className="text-[#1f4b7f] text-xs font-bold">✓</span>}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
};

// Échéance : deux dates « du … au … » stockées « AAAA-MM-JJ/AAAA-MM-JJ ».
const TimelineCell = ({ value, onSave }: { value: string; onSave: (v: string) => void }) => {
  const [from = "", to = ""] = value.split("/");
  const set = (f: string, t: string) => onSave(f || t ? `${f}/${t}` : "");
  const label = from || to ? `${formatShortDate(from)}${to ? ` → ${formatShortDate(to)}` : ""}` : "";
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="w-full h-full px-2 text-left text-sm hover:bg-gray-100 truncate">
          {label ? (
            <span className="inline-block bg-[#9d50dd] text-white text-xs font-semibold px-2 py-0.5 rounded-full">{label}</span>
          ) : (
            <span className="text-gray-300">—</span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60 p-3 space-y-2 bg-white text-gray-900 border border-gray-200 shadow-xl">
        <label className="block text-xs font-semibold text-gray-500">
          Début
          <input type="date" value={from} onChange={(e) => set(e.target.value, to)} className="mt-1 w-full text-sm border border-gray-200 rounded-md px-2 py-1" />
        </label>
        <label className="block text-xs font-semibold text-gray-500">
          Fin
          <input type="date" value={to} onChange={(e) => set(from, e.target.value)} className="mt-1 w-full text-sm border border-gray-200 rounded-md px-2 py-1" />
        </label>
        {(from || to) && (
          <button onClick={() => onSave("")} className="text-xs font-semibold text-gray-500 hover:text-red-600">
            Effacer
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
};

// Hashtags : mots séparés par des espaces ou des virgules, affichés en pastilles.
const TagsCell = ({ value, onSave }: { value: string; onSave: (v: string) => void }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const tags = value.split(/[\s,]+/).filter(Boolean);
  if (editing) {
    return (
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          setEditing(false);
          const clean = draft.split(/[\s,]+/).filter(Boolean).map((t) => (t.startsWith("#") ? t : `#${t}`)).join(" ");
          if (clean !== value) onSave(clean);
        }}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        placeholder="#mot #autre"
        className="w-full h-full px-2 text-sm bg-white outline outline-2 outline-[#579bfc] rounded-sm"
      />
    );
  }
  return (
    <button onClick={() => setEditing(true)} className="w-full h-full px-2 flex items-center gap-1 hover:bg-gray-100 overflow-hidden">
      {tags.length === 0 && <span className="text-gray-300 text-sm">—</span>}
      {tags.map((t) => (
        <span key={t} className="shrink-0 bg-[#00c875]/15 text-[#037f4c] text-xs font-semibold px-1.5 py-0.5 rounded">
          {t}
        </span>
      ))}
    </button>
  );
};

const colsTemplate = (cols: LeadColumn[], isMobile = false, nameW?: (c: LeadColumn) => number) =>
  cols.map((c) => `${isMobile && c.type === "name" && nameW ? nameW(c) : c.width}px`).join(" ");

// Colonnes masquées : choix mémorisé sur l'appareil, SÉPARÉMENT pour chaque tableau (avant, un
// seul choix pour tous les tableaux : les colonnes masquées sur un autre tableau, ou une liste
// enregistrée avant l'ajout d'une colonne, masquaient des colonnes de Pac Pac à l'ouverture).
// On retient les colonnes MASQUÉES (et non les affichées) : une colonne ajoutée plus tard apparaît seule.
function readHidden(boardId: string): string[] {
  try {
    // « Email » réaffichée une fois sur chaque appareil (demande de Jonas du 27/12) ; on peut toujours la masquer ensuite.
    const cle = `${COLS_STORAGE}:${boardId}`;
    if (!localStorage.getItem(`crm-mail-affiche:${boardId}`)) {
      const a = JSON.parse(localStorage.getItem(cle) ?? "null");
      if (Array.isArray(a?.hidden)) localStorage.setItem(cle, JSON.stringify({ hidden: a.hidden.filter((k: string) => k !== "email") }));
      localStorage.setItem(`crm-mail-affiche:${boardId}`, "1");
    }
    const v = JSON.parse(localStorage.getItem(`${COLS_STORAGE}:${boardId}`) ?? "null");
    if (v && Array.isArray(v.hidden)) return v.hidden;
  } catch {
    /* préférence non essentielle */
  }
  return [];
}
function useVisibleColumns(version = 0, boardId = "leads") {
  const [hidden, setHidden] = useState<string[]>(() => readHidden(boardId));
  useEffect(() => setHidden(readHidden(boardId)), [boardId]);
  // Recalculé dès que la liste des colonnes change (passage d'un tableau à l'autre) : avant, la valeur
  // mémorisée pouvait garder les colonnes de l'autre tableau et en masquer.
  const keysSig = LEAD_COLUMNS.map((c) => c.key).join("|");
  const visible = useMemo(
    () => LEAD_COLUMNS.map((c) => c.key).filter((k) => k === "name" || !hidden.includes(k)),
    [hidden, version, boardId, keysSig], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const set = (v: string[]) => {
    const h = LEAD_COLUMNS.map((c) => c.key).filter((k) => k !== "name" && !v.includes(k));
    setHidden(h);
    try {
      localStorage.setItem(`${COLS_STORAGE}:${boardId}`, JSON.stringify({ hidden: h }));
    } catch {
      /* non essentiel */
    }
  };
  return [visible, set] as const;
}

export const ColumnsMenu = ({ visible, onChange }: { visible: string[]; onChange: (v: string[]) => void }) => (
  <Popover>
    <PopoverTrigger asChild>
      <button
        className={`inline-flex items-center gap-1.5 text-sm font-semibold px-2.5 py-1.5 rounded-md hover:bg-gray-100 hover:text-gray-900 data-[state=open]:bg-gray-100 ${
          visible.length < LEAD_COLUMNS.length ? "bg-[#edf2f8] text-[#1f4b7f]" : "text-gray-700"
        }`}
      >
        <EyeOff size={15} /> Masquer{visible.length < LEAD_COLUMNS.length ? ` / ${LEAD_COLUMNS.length - visible.length}` : ""}
      </button>
    </PopoverTrigger>
    <PopoverContent className="w-64 p-2 max-h-96 overflow-y-auto bg-white text-gray-900 border border-gray-200 shadow-xl" align="start">
      <div className="flex gap-2 mb-2">
        <button onClick={() => onChange(LEAD_COLUMNS.map((c) => c.key))} className="flex-1 text-xs font-semibold border border-gray-200 rounded py-1">
          Tout afficher
        </button>
        <button
          onClick={() => onChange(["name", "status", "rappel", "commercial", "phone", "email", "cp", "docs"])}
          className="flex-1 text-xs font-semibold border border-gray-200 rounded py-1"
        >
          Essentiel
        </button>
      </div>
      {LEAD_COLUMNS.map((c) => (
        <label key={c.key} className="flex items-center gap-2 text-xs py-1 px-1 hover:bg-gray-50 rounded cursor-pointer">
          <input
            type="checkbox"
            checked={visible.includes(c.key)}
            disabled={c.key === "name"}
            onChange={(e) =>
              onChange(
                e.target.checked
                  ? LEAD_COLUMNS.map((x) => x.key).filter((k) => visible.includes(k) || k === c.key)
                  : visible.filter((k) => k !== c.key),
              )
            }
          />
          {c.title}
        </label>
      ))}
    </PopoverContent>
  </Popover>
);

// Case à cocher moderne (à la place de la case noire du navigateur).
const RowCheck = ({ checked, onChange, label, className = "" }: { checked: boolean; onChange: (v: boolean) => void; label: string; className?: string }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    aria-label={label}
    onClick={(e) => {
      e.stopPropagation();
      onChange(!checked);
    }}
    className={`shrink-0 w-[18px] h-[18px] rounded-[5px] border-2 flex items-center justify-center transition-colors ${
      checked ? "bg-[#1f4b7f] border-[#1f4b7f] text-white" : "bg-white border-gray-300 hover:border-[#1f4b7f]"
    } ${className}`}
  >
    {checked && <Check size={12} strokeWidth={3.5} />}
  </button>
);

// Barre d'actions en bas de l'écran quand des lignes sont cochées.
const BulkBar = ({
  ids,
  groups,
  bulk,
  onClear,
}: {
  ids: string[];
  groups: LeadGroup[];
  bulk: { setStatus: (ids: string[], s: string) => void; moveGroup: (ids: string[], g: string) => void; remove: (ids: string[]) => void; exportCsv: (ids: string[]) => void };
  onClear: () => void;
}) => {
  const [statusOpen, setStatusOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const btn = "inline-flex items-center gap-2 text-sm font-semibold text-gray-700 rounded-lg px-3 py-2 hover:bg-gray-100 transition-colors";
  const pop = "bg-white text-gray-900 border border-gray-200 shadow-xl rounded-xl";
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 rounded-2xl bg-white text-gray-900 border border-gray-200 shadow-[0_12px_40px_rgba(0,0,0,0.22)] pl-1.5 pr-2 py-1.5 max-w-[96vw]">
      <div className="flex items-center gap-2 pl-2 pr-3 mr-1 border-r border-gray-200">
        <span className="min-w-[26px] h-[26px] px-1.5 rounded-full bg-[#1f4b7f] text-white text-sm font-bold flex items-center justify-center">{ids.length}</span>
        <span className="text-sm font-semibold text-gray-700">sélectionné{ids.length > 1 ? "s" : ""}</span>
      </div>

      <Popover open={statusOpen} onOpenChange={setStatusOpen}>
        <PopoverTrigger asChild>
          <button className={btn}>
            <ListChecks size={16} className="text-gray-500" /> Statut
          </button>
        </PopoverTrigger>
        <PopoverContent side="top" align="center" sideOffset={12} className={`${pop} w-[min(640px,92vw)] max-h-80 overflow-y-auto p-3`}>
          <div className="grid gap-1.5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))" }}>
            {LEAD_STATUSES.filter((x) => x.label !== "" && !(x as { off?: boolean }).off).map((x) => (
              <button
                key={x.key}
                onClick={() => {
                  setStatusOpen(false);
                  bulk.setStatus(ids, x.key);
                }}
                className="text-sm font-semibold text-white py-1.5 px-2 rounded truncate hover:brightness-95"
                style={{ background: x.hex }}
                title={x.label}
              >
                {x.label}
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>

      <Popover open={groupOpen} onOpenChange={setGroupOpen}>
        <PopoverTrigger asChild>
          <button className={btn}>
            <FolderInput size={16} className="text-gray-500" /> Déplacer
          </button>
        </PopoverTrigger>
        <PopoverContent side="top" align="center" sideOffset={12} className={`${pop} w-64 max-h-80 overflow-y-auto p-1.5`}>
          {groups.map((g) => (
            <button
              key={g.id}
              onClick={() => {
                setGroupOpen(false);
                bulk.moveGroup(ids, g.id);
              }}
              className="w-full flex items-center gap-2.5 text-sm text-left rounded-lg px-2.5 py-2 hover:bg-gray-100"
            >
              <span className="w-3 h-3 rounded-sm shrink-0" style={{ background: g.color }} />
              <span className="truncate">{g.title}</span>
            </button>
          ))}
        </PopoverContent>
      </Popover>

      <button onClick={() => bulk.exportCsv(ids)} className={btn}>
        <Download size={16} className="text-gray-500" /> Exporter
      </button>
      <button
        onClick={() => {
          if (window.confirm(`Mettre ${ids.length} lead${ids.length > 1 ? "s" : ""} à la corbeille ?\n\nIls restent récupérables pendant 30 jours.`)) {
            bulk.remove(ids);
            onClear();
          }
        }}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#d83a52] rounded-lg px-3 py-2 hover:bg-red-50 transition-colors"
      >
        <Trash2 size={16} /> Corbeille
      </button>
      <button onClick={onClear} aria-label="Tout désélectionner" className="ml-1 p-2 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700">
        <X size={16} />
      </button>
    </div>
  );
};

// Une ligne du tableau : mémorisée, elle ne se redessine que si SA fiche, la sélection
// ou les colonnes changent (au lieu de redessiner des milliers de cellules à chaque action).
// ── Lignes dessinées à la demande ─────────────────────────────────────────
// Un tableau de 10 groupes × 50 lignes × 40 colonnes, c'est des dizaines de milliers d'éléments :
// on ne dessine un paquet de lignes que lorsqu'il arrive près de l'écran (puis il reste dessiné).
// En attendant, un espace vide de la même hauteur garde la barre de défilement juste.
const ROW_H = 36;
const CHUNK = 12;
function scrollParent(el: HTMLElement | null): Element | null {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    // (un défilement horizontal seul donne aussi overflow-y « auto » : on vérifie qu'il défile vraiment en hauteur)
    if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight + 1) return p;
  }
  return null;
}
function LazyChunk({ count, eager, children }: { count: number; eager: boolean; children: () => ReactNode }) {
  const [shown, setShown] = useState(eager);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (shown || !ref.current) return;
    if (typeof IntersectionObserver === "undefined") return setShown(true);
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setShown(true), { root: scrollParent(ref.current), rootMargin: "800px 0px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [shown]);
  if (shown) return <>{children()}</>;
  return <div ref={ref} style={{ height: count * ROW_H }} className="border-b border-[#e6e9f0] bg-[repeating-linear-gradient(180deg,transparent_0,transparent_35px,#eef0f5_35px,#eef0f5_36px)]" />;
}

const LeadRow = memo(function LeadRow({
  lead: l,
  cols,
  template,
  color,
  selected,
  selectable,
  draggable,
  colA,
  colB,
  onToggle,
  onOpen,
  onPatch,
  onStatus,
  onGrip,
}: {
  // Seules les colonnes visibles à l'écran (± une marge) sont dessinées : les autres restent vides.
  colA: number;
  colB: number;
  lead: Lead;
  cols: LeadColumn[];
  template: string;
  color: string;
  selected: boolean;
  selectable: boolean;
  draggable: boolean;
  onToggle: (ids: string[], on: boolean) => void;
  onOpen: (id: string, focus?: "updates") => void;
  onPatch: (id: string, patch: Record<string, unknown>) => void;
  onStatus: (id: string, status: any) => void;
  // Attraper la ligne (poignée ou bande de couleur à gauche) pour la glisser vers un autre groupe.
  onGrip: (e: React.MouseEvent, id: string) => void;
}) {
  const notes = l.notes.reduce((n, x) => n + (x.kind === "note" || x.kind === "mail" ? 1 : 0), 0);
  const couleur = couleurLigne(l);
  const age = couleur?.niveau;
  const ageBg = couleur && !selected ? couleur.fond : undefined;
  return (
    <div
      data-row=""
      data-rowid={l.id}
      data-age={age ?? undefined}
      className={`group grid items-stretch border-b border-[#e6e9f0] h-9 ${selected ? "bg-blue-50" : ageBg ? "hover:brightness-95" : "hover:bg-gray-50"}`}
      style={{ gridTemplateColumns: template, background: ageBg }}
    >
      {ageBg && age && <span aria-hidden data-fond-ligne={age} className="hidden" />}
      {cols.map((c, i) => {
        const horsEcran = (k: number) => k < cols.length && cols[k].type !== "name" && (k < colA || k > colB);
        if (horsEcran(i)) {
          // Colonnes hors de l'écran : une seule case vide qui en couvre plusieurs (au lieu d'une par colonne).
          if (i > 0 && horsEcran(i - 1)) return null;
          let n = 1;
          while (horsEcran(i + n)) n++;
          return <div key={c.key} className={i === 0 ? "" : "border-l border-[#e6e9f0]"} style={{ gridColumn: `span ${n}` }} />;
        }
        return c.type === "name" ? (
          <div
            key={c.key}
            data-namecell=""
            className={`sticky left-0 z-10 group-hover:bg-gray-50 flex items-center gap-1 pr-1 border-r border-[#e6e9f0] ${selected ? "bg-blue-50" : "bg-white"} shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]`}
            style={{ borderLeft: `6px solid ${color}`, background: ageBg }}
          >
            {ageBg && age && <span aria-hidden data-fond-ligne={age} className="hidden" />}
            {draggable && (
              // Bande de couleur du groupe, tout à gauche : la main apparaît ici, on attrape la ligne.
              <span
                onMouseDown={(e) => onGrip(e, l.id)}
                title="Attrapez ici pour déplacer le client vers un autre groupe"
                className="absolute -left-[6px] top-0 bottom-0 w-[10px] cursor-grab hover:w-[12px] hover:brightness-90 transition-all z-[1]"
                style={{ background: color }}
              />
            )}
            {/* Colonne « Arrivée » : date d'arrivée du lead, toute petite, en tout premier (demande de Jonas, 1/12). */}
            <span
              className="w-[54px] shrink-0 self-stretch flex items-center justify-center border-r border-[#eceef5]"
            >
              <ArriveeBadge createdAt={l.createdAt} compact />
            </span>
            {selectable && (
              <RowCheck
                label="Sélectionner"
                className={`ml-2.5 mr-0.5 ${selected ? "" : "opacity-0 group-hover:opacity-100 focus:opacity-100"}`}
                checked={selected}
                onChange={(v) => onToggle([l.id], v)}
              />
            )}
            <span
              onMouseDown={(e) => draggable && onGrip(e, l.id)}
              title="Glisser vers un autre groupe"
              data-grip=""
              className="shrink-0 cursor-grab text-gray-300 hover:text-gray-500 pl-0.5"
            >
              <GripVertical size={14} />
            </span>
            <div className="flex-1 min-w-0 h-full overflow-hidden">
              {/* Le client a choisi son heure : on ne l'appelle pas avant (Jonas, 28/12). En petit sous le nom. */}
              {pasAvant(l) ? (
                <div className="h-full flex flex-col justify-center" title="Le client a choisi cette heure lui-même">
                  <div className="h-[19px] overflow-hidden">
                    <EditableCell value={l.name} placeholder="Sans nom" onSave={(v) => onPatch(l.id, { name: v })} />
                  </div>
                  <span data-pas-avant="" className="flex items-center gap-1 pl-2 text-[10.5px] leading-[13px] font-semibold whitespace-nowrap text-[#c0271e]">
                    <CalendarClock size={11} strokeWidth={2.4} className="shrink-0" /> {pasAvant(l).replace(" à ", " ")}
                  </span>
                </div>
              ) : (
                <EditableCell value={l.name} placeholder="Sans nom" onSave={(v) => onPatch(l.id, { name: v })} />
              )}
            </div>
            {revenuADemander(l) && (
              <span
                title="Prospect Facebook : demandez son revenu fiscal au téléphone et tapez-le dans « 💰 Revenu fiscal (Calcul) »"
                aria-label="Revenu à demander"
                className="shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-full text-[12px] bg-[#e8f0fe]"
              >
                💰
              </span>
            )}
            {/* Le client a répondu par mail et personne n'a encore ouvert la fiche. */}
            {l.mailNonLu && (
              <button
                onClick={() => onOpen(l.id, "updates")}
                title="Le client a répondu par mail : cliquez pour lire sa réponse"
                className="shrink-0 inline-flex items-center gap-1 h-6 rounded-full px-1.5 text-[10px] font-bold bg-[#fff1d6] text-[#a35b00] hover:bg-[#ffe6b3]"
              >
                <Mail size={11} /> Réponse
              </button>
            )}
            {/* Mises à jour (commentaires de l'équipe) : pastille discrète, bleue quand il y en a. */}
            <button
              onClick={() => onOpen(l.id, "updates")}
              title={notes ? `${notes} mise${notes > 1 ? "s" : ""} à jour : cliquez pour lire ou écrire` : "Ajouter une mise à jour"}
              className={`shrink-0 ml-auto mr-0.5 inline-flex items-center justify-center gap-0.5 h-6 rounded-full px-1.5 text-xs font-semibold transition-colors ${
                notes ? "bg-[#e6f0ff] text-[#0b63ce] hover:bg-[#d3e5ff]" : "text-gray-300 hover:bg-gray-100 hover:text-gray-500"
              }`}
            >
              <MessageSquare size={12} />
              {notes > 0 && <span className="text-[10px]">{notes > 99 ? "99+" : notes}</span>}
            </button>
          </div>
        ) : c.type === "phone" ? (
          <div key={c.key} data-cell={c.key} className="border-l border-[#e6e9f0] flex items-center min-w-0">
            <div className="flex-1 min-w-0 h-full">
              <EditableCell value={l.phone} type="tel" display={formatPhone} onSave={(v) => onPatch(l.id, { phone: v })} />
            </div>
            {telHref(l.phone) && (
              <span className="flex gap-1 pr-1 shrink-0 opacity-0 group-hover:opacity-100">
                <a href={telHref(l.phone)} aria-label="Appeler" className="text-[#2b5a8f]">
                  <Phone size={14} />
                </a>
                <a href={whatsappHref(l.phone)} data-wa-client={l.id} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="text-green-600">
                  <MessageCircle size={14} />
                </a>
              </span>
            )}
          </div>
        ) : (
          <div key={c.key} data-cell={c.key} className={`${i === 0 ? "" : "border-l"} border-[#e6e9f0] min-w-0`}>
            <Cell lead={l} col={c} onPatch={onPatch} onStatus={onStatus} />
          </div>
        );
      })}
      <div className="border-l border-[#e6e9f0]" />
    </div>
  );
});

// Résumé sous chaque groupe, comme dans Monday : barre de répartition des étiquettes pour les colonnes
// d'étiquettes ; somme (ou moyenne pour les %) pour les colonnes de chiffres, réservée aux administrateurs.
const GroupSummary = memo(function GroupSummary({ cols, template, rows, showTotals }: { cols: LeadColumn[]; template: string; rows: Lead[]; showTotals: boolean }) {
  if (!rows.length) return null;
  return (
    <div className="grid items-stretch h-8 text-[12px]" style={{ gridTemplateColumns: template }}>
      {cols.map((c, i) => {
        if (i === 0) return <div key={c.key} className="sticky left-0 z-10 bg-gray-50" />;
        if (c.type === "status") {
          const counts = new Map<string, number>();
          for (const l of rows) {
            const v = cellValue(l, c);
            counts.set(v, (counts.get(v) ?? 0) + 1);
          }
          const segs = Array.from(counts.entries())
            .map(([k, n]) => {
              const o = (c.options ?? []).find((x) => x.key === k);
              return { k, label: o?.label || "Vide", hex: o && o.label ? o.hex : "#c4c4c4", n };
            })
            .sort((a, b) => b.n - a.n);
          return (
            <div key={c.key} className="bg-white flex items-center px-2">
              <div className="flex w-full h-1.5 rounded-full overflow-hidden">
                {segs.map((g) => (
                  <span
                    key={g.k}
                    title={`${g.label} : ${g.n} (${Math.round((g.n / rows.length) * 100)} %)`}
                    style={{ background: g.hex, width: `${(g.n / rows.length) * 100}%` }}
                  />
                ))}
              </div>
            </div>
          );
        }
        const isNumber = c.type === "number" || c.key === "montantPondere";
        if (isNumber && showTotals) {
          const t = columnTotal(c, rows);
          return (
            <div key={c.key} className="bg-white flex flex-col items-center justify-center leading-tight">
              <span className="font-bold text-gray-800 truncate max-w-full px-1">{t ? t.replace(/^moy\. /, "") : "0"}</span>
              <span className="text-[10px] text-gray-400">{c.unit === "%" ? "Moyenne" : "Somme"}</span>
            </div>
          );
        }
        return <div key={c.key} className="bg-white" />;
      })}
    </div>
  );
});

// Ligne discrète sous les lignes d'un petit groupe : il reste des clients à afficher (clic = la suite).
const MoreRows = ({
  shown,
  total,
  color,
  onMore,
  onAll,
}: {
  shown: number;
  total: number;
  color: string;
  onMore: () => void;
  onAll: () => void;
}) => {
  const left = total - shown;
  // La ligne occupe toute la largeur, mais le texte reste visible quand on fait défiler à droite.
  return (
    <div className="border-b border-[#e6e9f0]" style={{ background: `${color}12` }}>
      <div className="sticky left-0 flex w-max max-w-[100vw] items-center justify-center gap-4 h-9 px-3">
        <button
          onClick={onMore}
          className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
          style={{ color }}
        >
          <ChevronDown size={15} /> {Math.min(GROUP_STEP, left)} clients de plus
          {left > GROUP_STEP ? <span className="font-normal text-gray-400">· {left} restants</span> : null}
        </button>
        <button onClick={onAll} className="text-xs text-gray-500 hover:text-gray-800 hover:underline">
          Tout voir ({total})
        </button>
      </div>
    </div>
  );
};

// Pages d'un très gros groupe : « 1–50 sur 730 » avec flèches (dans l'en-tête du groupe et sous la liste).
const GroupPager = ({
  page,
  pages,
  total,
  color,
  onPage,
  compact = false,
  parPage = PAGE_ROWS,
}: {
  page: number;
  pages: number;
  total: number;
  color: string;
  onPage: (p: number) => void;
  compact?: boolean;
  parPage?: number;
}) => {
  const from = page * parPage + 1;
  const to = Math.min(total, (page + 1) * parPage);
  const arrow = "w-7 h-7 inline-flex items-center justify-center rounded-md border border-gray-200 bg-white text-gray-600 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-30 disabled:hover:bg-white disabled:hover:text-gray-600";
  return (
    <span
      className={`inline-flex items-center gap-1.5 ${compact ? "" : "ml-2"}`}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <button onClick={() => onPage(page - 1)} disabled={page <= 0} aria-label="Page précédente" className={arrow}>
        <ChevronLeft size={15} />
      </button>
      <span className="text-xs font-semibold text-gray-600 min-w-[7.5rem] text-center" style={{ color }}>
        {from}–{to} sur {total}
      </span>
      <button onClick={() => onPage(page + 1)} disabled={page >= pages - 1} aria-label="Page suivante" className={arrow}>
        <ChevronRight size={15} />
      </button>
    </span>
  );
};

// Tranche de revenus : un rond de la couleur du profil (bleu, jaune, violet, rose) au lieu du texte ; le texte reste au survol.
const trancheDot = (v: string): ReactNode => {
  const c = trancheInfo(v);
  return c ? (
    <span className="inline-flex items-center gap-1.5 h-full" title={v}>
      <span className="inline-block w-4 h-4 rounded-full border border-black/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] shrink-0" style={{ background: c.color }} />
      <span className="text-xs font-semibold text-gray-700">{c.name}</span>
    </span>
  ) : (
    v
  );
};

const today = todayYmd();

// Cellule date : un clic ouvre le calendrier (un champ date natif ne s'ouvrait pas au clic), × pour effacer.
const DateCell = ({ value, overdue, onSave }: { value: string; overdue: boolean; onSave: (v: string) => void }) => {
  const ref = useRef<HTMLInputElement>(null);
  const open = () => {
    const el = ref.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
      el.click();
    }
  };
  const label = value ? new Date(value + "T12:00:00").toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" }) : "";
  return (
    <div className="relative group/date w-full h-full flex items-center">
      <button
        onClick={open}
        className={`relative z-[5] flex-1 h-full px-2 text-left text-xs hover:bg-gray-100 ${
          !value ? "text-gray-300" : overdue ? "text-red-600 font-semibold" : "text-gray-600"
        }`}
        title="Choisir une date de rappel"
      >
        {label || "—"}
      </button>
      {value && (
        <button
          onClick={() => onSave("")}
          aria-label="Effacer la date"
          className="absolute right-1 z-10 text-gray-300 hover:text-red-500 opacity-0 group-hover/date:opacity-100 px-1"
        >
          ×
        </button>
      )}
      <input
        ref={ref}
        type="date"
        value={value}
        onChange={(e) => onSave(e.target.value)}
        tabIndex={-1}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full opacity-0 pointer-events-none"
      />
    </div>
  );
};

function Cell({
  lead,
  col,
  onPatch,
  onStatus,
}: {
  lead: Lead;
  col: LeadColumn;
  onPatch: (id: string, patch: Record<string, unknown>) => void;
  onStatus: (id: string, status: string) => void;
}) {
  const v = cellValue(lead, col);
  const editLabels = useContext(StatusEditContext);
  const save = (val: string) => onPatch(lead.id, cellPatch(col, val));
  switch (col.type) {
    case "status":
      return (
        <StatusCell
          onEditLabels={editLabels ? (next) => editLabels(col.key, next) : undefined}
          status={v}
          options={col.options ?? []}
          clearable={col.key !== "status"}
          onChange={(k) => (col.key === "status" ? onStatus(lead.id, k) : save(k))}
        />
      );
    case "text":
      return <EditableCell value={v} onSave={save} wrap={col.wrap} display={col.key === "tranche" ? trancheDot : undefined} />;
    case "longtext":
      return <LongTextCell value={v} onSave={save} />;
    case "link":
      return v ? (
        <div className="flex items-center h-full px-2">
          <a
            href={v}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 rounded-full bg-[#225091] px-3 py-1 text-xs font-semibold text-white hover:bg-[#1a3f73]"
          >
            ▶ Écouter
          </a>
        </div>
      ) : (
        <span className="px-2 text-gray-300">—</span>
      );
    case "people":
      return <PeopleCell value={v} onSave={save} />;
    case "timeline":
      return <TimelineCell value={v} onSave={save} />;
    case "tags":
      return <TagsCell value={v} onSave={save} />;
    case "appels":
      return <AppelsCell lead={lead} onPatch={onPatch} />;
    case "email":
      return <EditableCell value={v} type="email" onSave={(x) => save(x.toLowerCase())} />;
    case "number":
      return (
        <div className="flex items-center h-full">
          <div className="flex-1 min-w-0 h-full">
            <EditableCell value={v} type="number" onSave={save} />
          </div>
          {v && col.unit && <span className="pr-2 text-xs text-gray-400">{col.unit}</span>}
        </div>
      );
    case "rappel": {
      const time = lead.fields[RAPPEL_HEURE_KEY] ?? "";
      return (
        <RappelPicker
          date={lead.rappelLe}
          time={time}
          overdue={!!lead.rappelLe && rappelEnRetard(lead.rappelLe, time) && !isClosedStatus(lead.status)}
          onSave={(d, t) => onPatch(lead.id, { rappelLe: d, [`fields.${RAPPEL_HEURE_KEY}`]: d ? t : "" })}
          onDone={() => onPatch(lead.id, { __rappelFait: true })}
        />
      );
    }
    case "date": {
      const overdue = col.key === "rappel" && v && v <= today && !isClosedStatus(lead.status);
      return <DateCell value={v} overdue={!!overdue} onSave={save} />;
    }
    case "formula": {
      const f = formulaValue(lead, col);
      return (
        <div className={`flex items-center h-full px-2 text-sm truncate ${f.startsWith("🔥") ? "font-bold text-orange-600" : "text-gray-700"}`} title={f}>
          {f}
        </div>
      );
    }
    case "filecol":
      return <FileColCell lead={lead} col={col} />;
    case "files":
      return (
        <div className="flex items-center h-full px-2 text-xs" title={lead.docCats.join(", ") || "Aucun document"}>
          {lead.docCount > 0 ? (
            <span
              className={`inline-flex items-center gap-1 font-semibold px-1.5 py-0.5 rounded-full ${
                REQUIRED_LEAD_DOCS.every((c) => lead.docCats.includes(c)) ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"
              }`}
            >
              <Paperclip size={11} /> {lead.docCount}
            </span>
          ) : (
            <span className="text-gray-300">—</span>
          )}
        </div>
      );
    case "autodate":
      return (
        <div className="flex items-center h-full px-2 text-xs text-gray-500">
          {formatShortDate(col.key === "creation" ? lead.createdAt : lead.updatedAt)}
        </div>
      );
    default:
      return null;
  }
}

export default function LeadsTable({
  leads,
  groups,
  onGroupsChange,
  onOpen,
  onStatus,
  onGroup,
  onPatch,
  onCreate,
  onAddManual,
  onDuplicateLeads,
  groupKeyOf,
  readOnlyGroups,
  rangeable,
  columnMenu,
  onAddColumn,
  columnsVersion,
  visible,
  setVisible,
  bulk,
  fitZoom,
  onChangeZoom,
  onZoomLive,
  onMoveColumn,
  onRenameColumn,
  onResizeColumn,
  showTotals,
  ouverts,
  onExportGroup,
}: {
  // Ligne « Total » en bas de chaque groupe (administrateurs seulement).
  showTotals?: boolean;
  // Mode léger (petit ordinateur) : seuls ces groupes sont ouverts au départ, et moins de lignes par groupe.
  ouverts?: string[];
  // Glisser-déposer d'une colonne et renommage en cliquant sur son titre.
  onMoveColumn?: (key: string, targetKey: string) => void;
  onRenameColumn?: (key: string, title: string) => void;
  onResizeColumn?: (key: string, width: number) => void;
  // Le tableau descend jusqu'en bas de la fenêtre : la barre de défilement horizontale est collée au bas de l'écran.
  fitZoom?: number;
  // Actions groupées sur les lignes cochées (barre en bas).
  bulk?: {
    setStatus: (ids: string[], status: string) => void;
    moveGroup: (ids: string[], groupId: string) => void;
    remove: (ids: string[]) => void;
    exportCsv: (ids: string[]) => void;
  };
  // Menu « ⋯ » du titre de chaque colonne, et ajout d'une colonne à droite.
  columnMenu?: (col: LeadColumn) => React.ReactNode;
  onAddColumn?: (type: ColType) => void;
  columnsVersion?: number;
  // Groupement automatique par une colonne (sinon : groupes personnalisés).
  groupKeyOf?: (l: Lead) => string;
  readOnlyGroups?: boolean;
  /** Groupes fixes (les 6 de Clients), mais on peut y glisser et y ajouter un client. */
  rangeable?: boolean;
  leads: Lead[];
  groups: LeadGroup[];
  onGroupsChange: (groups: LeadGroup[]) => void;
  onOpen: (id: string, focus?: "updates") => void;
  onStatus: (id: string, status: any) => void;
  onGroup: (id: string, groupId: string) => void;
  onPatch: (id: string, patch: Record<string, unknown>) => void;
  onCreate: (groupId: string, name: string) => void;
  // « + Ajouter un lead » : ouvre la fenêtre de saisie (si absent, ligne de saisie rapide).
  onAddManual?: (groupId: string) => void;
  // Copie les leads d'un groupe dans un autre (duplication d'un groupe).
  onDuplicateLeads: (fromGroupId: string, toGroupId: string) => void;
  onExportGroup?: (groupId: string, groupTitle: string, rows: Lead[]) => void;
  visible: string[];
  setVisible: (v: string[]) => void;
  // Zoom enregistré (appelé à la fin du pincement) et zoom « en direct » pendant le pincement (sans redessiner le tableau).
  onChangeZoom?: (z: number) => void;
  onZoomLive?: (z: number) => void;
}) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() =>
    ouverts ? Object.fromEntries(groups.filter((g) => !ouverts.includes(g.id)).map((g) => [g.id, true])) : {},
  );
  const [limits, setLimits] = useState<Record<string, number>>({});
  const parGroupe = ouverts ? 15 : GROUP_PAGE;
  const parPage = ouverts ? 25 : PAGE_ROWS;
  const [pageOf, setPageOf] = useState<Record<string, number>>({});
  const [dropOver, setDropOver] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [maxH, setMaxH] = useState<number | null>(null);
  const isMobile = useIsMobile();
  useEffect(() => {
    if (!fitZoom || isMobile) {
      setMaxH(null);
      return;
    }
    const fit = () => {
      const el = scrollRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      setMaxH(Math.max(240, Math.floor((window.innerHeight - top) / fitZoom)));
    };
    fit();
    window.addEventListener("resize", fit);
    const t = setTimeout(fit, 300); // après la mise en place de la barre d'outils
    return () => {
      window.removeEventListener("resize", fit);
      clearTimeout(t);
    };
  }, [fitZoom, leads.length, isMobile]);
  const [dragGroup, setDragGroup] = useState<string | null>(null);
  const [dropGroup, setDropGroup] = useState<string | null>(null);
  const collapsedBeforeDrag = useRef<Record<string, boolean> | null>(null);
  const [dragCol, setDragCol] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const toggleSel = useCallback(
    (ids: string[], on: boolean) =>
      setSel((prev) => {
        const n = new Set(prev);
        ids.forEach((id) => (on ? n.add(id) : n.delete(id)));
        return n;
      }),
    [],
  );
  // Rappels stables pour les lignes mémorisées (ils lisent toujours les dernières versions).
  const cbRef = useRef({ onOpen, onPatch, onStatus });
  cbRef.current = { onOpen, onPatch, onStatus };
  const stableCb = useMemo(
    () => ({
      open: (id: string, focus?: "updates") => cbRef.current.onOpen(id, focus),
      patch: (id: string, patch: Record<string, unknown>) => cbRef.current.onPatch(id, patch),
      status: (id: string, status: any) => cbRef.current.onStatus(id, status),
      grip: (e: React.MouseEvent, id: string) => gripRef.current(e, id),
    }),
    [],
  );
  // Ligne attrapée : la ligne elle-même suit la souris (de haut en bas) et le groupe visé s'éclaire.
  const [dragLead, setDragLead] = useState<string | null>(null);
  const gripRef = useRef<(e: React.MouseEvent, id: string) => void>(() => {});
  gripRef.current = (e, id) => {
    const rowEl = (e.target as HTMLElement).closest("[data-row]") as HTMLElement | null;
    if (!rowEl) return;
    const fromGroup = rowEl.closest("[data-groupid]")?.getAttribute("data-groupid") ?? null;
    const lead = leads.find((x) => x.id === id);
    startPointerDrag(e, {
      label: lead?.name || "Client",
      axis: "y",
      scrollEl: scrollRef.current,
      ghost: () => {
        const r = rowEl.getBoundingClientRect();
        const view = scrollRef.current?.getBoundingClientRect();
        const w = Math.max(320, Math.min(r.width, (view ? view.right : window.innerWidth) - r.left));
        const clone = rowEl.cloneNode(true) as HTMLElement;
        clone.removeAttribute("data-rowid");
        clone.style.width = `${r.width}px`;
        clone.style.background = "#fff";
        clone.querySelectorAll<HTMLElement>(".sticky").forEach((x) => (x.style.position = "relative"));
        return { el: clone, rect: new DOMRect(r.left, r.top, w, r.height) };
      },
      hit: (el) => el?.closest("[data-groupid]")?.getAttribute("data-groupid") ?? null,
      onStart: () => setDragLead(id),
      onHover: setDropOver,
      onDrop: (k) => {
        if (k !== fromGroup) onGroup(id, k);
      },
      onEnd: () => {
        setDragLead(null);
        setDropOver(null);
      },
    });
  };
  const selIds = Array.from(sel).filter((id) => leads.some((l) => l.id === id));

  // Largeur d'une colonne pendant qu'on la tire à la souris (enregistrée au relâchement).
  const [liveW, setLiveW] = useState<Record<string, number>>({});
  const baseCols = useMemo(() => LEAD_COLUMNS.filter((c) => visible.includes(c.key)), [visible, columnsVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const cols = useMemo(() => (Object.keys(liveW).length ? baseCols.map((c) => (liveW[c.key] ? { ...c, width: liveW[c.key] } : c)) : baseCols), [baseCols, liveW]);
  const startResize = (e: React.PointerEvent, c: LeadColumn) => {
    e.preventDefault();
    e.stopPropagation();
    const z = fitZoom || 1;
    const x0 = e.clientX;
    const w0 = c.width;
    let w = w0;
    const move = (ev: PointerEvent) => {
      w = Math.max(60, Math.min(900, Math.round(w0 + (ev.clientX - x0) / z)));
      setLiveW({ [c.key]: w });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.style.cursor = "";
      if (w !== w0) onResizeColumn?.(c.key, w);
      setLiveW({});
    };
    document.body.style.cursor = "col-resize";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  // Colonnes à dessiner : sur mobile, on affiche toujours toutes les colonnes pour une fluidité totale sans disparition
  const [colRange, setColRange] = useState<[number, number]>([0, 30]);
  const [viewW, setViewW] = useState(0);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (isMobile) {
      setColRange([0, Math.max(0, cols.length - 1)]);
      setViewW(el.clientWidth || (typeof window !== "undefined" ? window.innerWidth : 400));
      return;
    }
    let raf = 0;
    // Zone déjà dessinée (en pixels). Tant que l'écran reste dedans (avec 150 px de marge), on ne redessine rien :
    // défilement horizontal fluide même sur un ordinateur lent. Sinon, on redessine large (1 000 px de chaque côté).
    let zone: [number, number] | null = null;
    const compute = () => {
      raf = 0;
      const vueG = el.scrollLeft;
      const vueD = el.scrollLeft + el.clientWidth;
      if (zone && vueG >= zone[0] + 150 && vueD <= zone[1] - 150) {
        setViewW((w) => (Math.abs(w - el.clientWidth) > 1 ? el.clientWidth : w));
        return;
      }
      const left = vueG - 1000;
      const right = vueD + 1000;
      let x = 0;
      let a = 0;
      let b = cols.length - 1;
      let foundA = false;
      let xa = 0;
      let xb = Infinity;
      for (let i = 0; i < cols.length; i++) {
        const w = cols[i].width;
        if (!foundA && x + w > left) {
          a = i;
          xa = x;
          foundA = true;
        }
        if (x > right) {
          b = i;
          xb = x + w;
          break;
        }
        x += w;
      }
      zone = [a === 0 ? -Infinity : xa, xb];
      setColRange((prev) => (prev[0] === a && prev[1] === b ? prev : [a, b]));
      setViewW((w) => (Math.abs(w - el.clientWidth) > 1 ? el.clientWidth : w));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(compute);
    };
    compute();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [cols, maxH, isMobile]);
  // Téléphone : la colonne des noms garde environ 165 px À L'ÉCRAN quel que soit le zoom (elle s'élargit quand on
  // dézoome), pour que les noms restent lisibles ; limitée à sa largeur d'origine.
  const mobileNameW = (c: LeadColumn) => Math.round(Math.min(c.width, Math.max(150, 165 / (fitZoom || 1))));
  const template = `${colsTemplate(cols, isMobile, mobileNameW)} 44px`;
  const totalWidth = cols.reduce((n, c) => n + (isMobile && c.type === "name" ? mobileNameW(c) : c.width), 0) + 52;

  const [focusAdd, setFocusAdd] = useState<string | null>(null);
  const visibleGroups = groups.filter((g) => !g.archived);
  const archived = groups.filter((g) => g.archived);

  const patchGroup = (id: string, patch: Partial<LeadGroup>) =>
    onGroupsChange(groups.map((g) => (g.id === id ? { ...g, ...patch } : g)));

  const moveGroup = (id: string, to: "top" | "up" | "down" | "bottom") => {
    const vis = groups.filter((g) => !g.archived).map((g) => g.id);
    const pos = vis.indexOf(id);
    if (pos < 0) return;
    const rest = vis.filter((x) => x !== id);
    const dest = to === "top" ? 0 : to === "bottom" ? rest.length : to === "up" ? Math.max(0, pos - 1) : Math.min(rest.length, pos + 1);
    rest.splice(dest, 0, id);
    const byId = Object.fromEntries(groups.map((g) => [g.id, g]));
    onGroupsChange([...rest.map((x) => byId[x]), ...groups.filter((g) => g.archived)]);
  };

  // Un groupe attrapé par sa ligne de titre prend la place de celui sur lequel on le lâche.
  const reorderGroups = (dragId: string, targetId: string) => {
    if (dragId === targetId) return;
    const arr = [...groups];
    const from = arr.findIndex((g) => g.id === dragId);
    const to = arr.findIndex((g) => g.id === targetId);
    if (from < 0 || to < 0) return;
    const [g] = arr.splice(from, 1);
    arr.splice(to, 0, g);
    onGroupsChange(arr);
  };

  const endGroupDrag = () => {
    if (collapsedBeforeDrag.current) setCollapsed(collapsedBeforeDrag.current);
    collapsedBeforeDrag.current = null;
    setDragGroup(null);
    setDropGroup(null);
  };

  // Attraper la ligne du groupe (titre ou barre colorée) pour le déplacer.
  const onGroupMouseDown = (e: React.MouseEvent, st: LeadGroup) => {
    if (readOnlyGroups) return;
    if ((e.target as HTMLElement).closest("button,input,[data-nodrag]")) return;
    startPointerDrag(e, {
      label: st.title,
      color: st.color,
      scrollEl: scrollRef.current,
      hit: (el) => el?.closest("[data-groupid]")?.getAttribute("data-groupid") ?? null,
      onStart: () => {
        // Comme sur Monday : on replie tous les groupes pendant le déplacement.
        collapsedBeforeDrag.current = collapsed;
        setCollapsed(Object.fromEntries(groups.map((g) => [g.id, true])));
        setDragGroup(st.id);
      },
      onHover: setDropGroup,
      onDrop: (k) => reorderGroups(st.id, k),
      onEnd: endGroupDrag,
    });
  };

  const addGroupAfter = (id: string) => {
    const i = groups.findIndex((g) => g.id === id);
    const g: LeadGroup = { id: newGroupId(), title: "Nouveau groupe", color: GROUP_COLORS[groups.length % GROUP_COLORS.length] };
    const next = [...groups];
    next.splice(i + 1, 0, g);
    onGroupsChange(next);
  };

  const duplicateGroup = (src: LeadGroup, count: number) => {
    const copyLeads = count > 0 && confirm(`Dupliquer aussi les ${count} lead${count > 1 ? "s" : ""} de « ${src.title} » ?\n\nOK = avec les leads, Annuler = groupe vide.`);
    const copy: LeadGroup = { id: newGroupId(), title: `${src.title} (copie)`, color: src.color };
    const i = groups.findIndex((g) => g.id === src.id);
    const next = [...groups];
    next.splice(i + 1, 0, copy);
    onGroupsChange(next);
    if (copyLeads) onDuplicateLeads(src.id, copy.id);
  };

  // Pincement à deux doigts (écarter = agrandir, pincer = rapetisser), façon appli Monday.
  // Pendant le geste, le zoom est appliqué directement à l'élément (onZoomLive) : aucun redessin du tableau,
  // donc fluide même avec des centaines de lignes. Le zoom n'est enregistré qu'à la fin du geste.
  // iPhone / iPad : événements « gesture » de Safari ; Android et autres : événements tactiles standards.
  const zoomRef = useRef(fitZoom || 1);
  zoomRef.current = fitZoom || 1;
  const liveRef = useRef(onZoomLive);
  liveRef.current = onZoomLive;
  const commitRef = useRef(onChangeZoom);
  commitRef.current = onChangeZoom;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !isMobile) return;
    const MIN = 0.45;
    const MAX = 1.4;
    const clamp = (z: number) => Math.min(MAX, Math.max(MIN, Math.round(z * 100) / 100));
    let startZoom = 1;
    let startDist = 0;
    let current = 1;
    let active = false;
    let raf = 0;

    const apply = (z: number) => {
      current = z;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        // Garde le centre de l'écran en place pendant le zoom (défilement horizontal).
        const center = el.scrollLeft + el.clientWidth / 2;
        liveRef.current?.(current);
        el.scrollLeft = Math.max(0, center - el.clientWidth / 2);
      });
    };
    const begin = () => {
      startZoom = zoomRef.current;
      current = startZoom;
      active = true;
    };
    const finish = () => {
      if (!active) return;
      active = false;
      startDist = 0;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        liveRef.current?.(current);
      }
      commitRef.current?.(current);
    };
    const dist = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);

    const hasGestureEvents = typeof window !== "undefined" && "ongesturestart" in window;
    const cleanup: (() => void)[] = [];
    const on = (type: string, fn: (e: any) => void, passive: boolean) => {
      el.addEventListener(type, fn, { passive });
      cleanup.push(() => el.removeEventListener(type, fn));
    };

    if (hasGestureEvents) {
      on("gesturestart", (e) => { e.preventDefault(); begin(); }, false);
      on("gesturechange", (e) => { e.preventDefault(); if (active && typeof e.scale === "number") apply(clamp(startZoom * e.scale)); }, false);
      on("gestureend", (e) => { e.preventDefault(); finish(); }, false);
    } else {
      on("touchstart", (e) => { if (e.touches.length === 2) { startDist = dist(e); begin(); } }, true);
      on("touchmove", (e) => {
        if (active && e.touches.length === 2 && startDist > 0) {
          if (e.cancelable) e.preventDefault();
          apply(clamp(startZoom * (dist(e) / startDist)));
        }
      }, false);
      on("touchend", (e) => { if (e.touches.length < 2) finish(); }, true);
      on("touchcancel", () => finish(), true);
    }
    return () => {
      cleanup.forEach((f) => f());
      if (raf) cancelAnimationFrame(raf);
    };
  }, [isMobile]);

  return (
    <TableZoomContext.Provider value={fitZoom || 1}>
      {/* Pendant un glisser : la colonne ou la ligne attrapée s'efface sur place, l'endroit visé s'éclaire en bleu. */}
      {(dragCol || dragLead) && (
        <style>{[
          dragCol ? `[data-cell="${dragCol}"]{opacity:.3}` : "",
          dragCol && overCol && overCol !== dragCol ? `[data-cell="${overCol}"]{box-shadow:inset 3px 0 0 #1f4b7f;background:#eef5ff}` : "",
          dragLead ? `[data-rowid="${dragLead}"]{opacity:.3}` : "",
        ].join("")}</style>
      )}
      <div
        ref={scrollRef}
        className="crm-scroll overflow-auto touch-pan-x touch-pan-y overscroll-x-contain pb-28 md:pb-4"
        style={!isMobile && maxH ? { maxHeight: maxH, marginBottom: -((typeof window !== "undefined" && window.innerWidth >= 768 ? 24 : 16) / (fitZoom || 1)) } : undefined}
      >
      <div style={{ minWidth: totalWidth }} className="space-y-6">
        <div className="sticky left-0 flex flex-wrap items-center gap-1.5 -mb-3">
          {archived.length > 0 && (
            <Popover>
              <PopoverTrigger asChild>
                <button className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full border bg-white text-gray-600 border-gray-200">
                  <Archive size={13} /> Groupes archivés ({archived.length})
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-64 p-2 bg-white text-gray-900 border border-gray-200 shadow-xl">
                {archived.map((g) => (
                  <div key={g.id} className="flex items-center gap-2 px-1.5 py-1.5">
                    <span className="w-3 h-3 rounded-sm shrink-0" style={{ background: g.color }} />
                    <span className="flex-1 text-sm truncate">{g.title}</span>
                    <button
                      onClick={() => patchGroup(g.id, { archived: false })}
                      className="text-xs font-bold text-[#2b5a8f]"
                    >
                      Restaurer
                    </button>
                  </div>
                ))}
              </PopoverContent>
            </Popover>
          )}
        </div>
        {visibleGroups.map((st, gi) => {
          const rows = leads.filter((l) => (groupKeyOf ? groupKeyOf(l) : groupOf(l, groups).id) === st.id);
          const isCollapsed = collapsed[st.id];
          const limit = limits[st.id] ?? parGroupe;
          const paged = rows.length > PAGED_MIN;
          const pages = Math.max(1, Math.ceil(rows.length / parPage));
          const page = Math.min(pageOf[st.id] ?? 0, pages - 1);
          const shownRows = paged ? rows.slice(page * parPage, (page + 1) * parPage) : rows.slice(0, limit);
          const goPage = (p: number) => setPageOf((m) => ({ ...m, [st.id]: Math.max(0, Math.min(pages - 1, p)) }));
          return (
            <section
              key={st.id}
              data-groupid={st.id}
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes("text/lead-id")) return;
                e.preventDefault();
                setDropOver(st.id);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropOver(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDropOver(null);
                const id = e.dataTransfer.getData("text/lead-id");
                if (id) onGroup(id, st.id);
              }}
              className={`rounded-lg transition-colors ${dropOver === st.id ? "bg-blue-50 ring-2 ring-[#579bfc]" : ""} ${dropGroup === st.id && dragGroup !== st.id ? "ring-2 ring-[#1f4b7f] bg-blue-50/60" : ""} ${dragGroup === st.id ? "opacity-50" : ""}`}
            >
              <div
                className={`group/head flex items-center gap-1 h-9 px-1 sticky left-0 top-0 z-30 bg-gray-50 ${readOnlyGroups ? "" : "cursor-grab"}`}
                style={viewW ? { width: viewW } : undefined}
                onMouseDown={(e) => onGroupMouseDown(e, st)}
              >
                <button
                  onClick={() => setCollapsed((c) => ({ ...c, [st.id]: !c[st.id] }))}
                  className="flex items-center gap-2"
                  style={{ color: st.color }}
                >
                  {isCollapsed ? <ChevronRight size={18} /> : <ChevronDown size={18} />}
                  <span className="text-[15px] font-bold">{st.title}</span>
                  <span className="text-xs font-semibold text-gray-400">
                    {rows.length}
                  </span>
                </button>
                {onAddManual && !isCollapsed && (
                  <button
                    onClick={() => onAddManual(readOnlyGroups && !rangeable ? "" : st.id)}
                    title="Ajouter un client dans ce groupe"
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-semibold text-gray-500 hover:bg-[#edf2f8] hover:text-[#1f4b7f]"
                  >
                    <UserPlus size={14} strokeWidth={2.25} /> Ajouter
                  </button>
                )}
                {paged && !isCollapsed && <GroupPager page={page} pages={pages} total={rows.length} color={st.color} onPage={goPage} parPage={parPage} />}
                {!readOnlyGroups && (
                <GroupMenu
                  group={st}
                  index={gi}
                  total={visibleGroups.length}
                  count={rows.length}
                  collapsed={!!isCollapsed}
                  onToggle={() => setCollapsed((c) => ({ ...c, [st.id]: !c[st.id] }))}
                  onCollapseAll={() => setCollapsed(Object.fromEntries(groups.map((g) => [g.id, true])))}
                  onExpandAll={() => setCollapsed({})}
                  onAddLead={() => {
                    if (onAddManual) return onAddManual(readOnlyGroups && !rangeable ? "" : st.id);
                    setCollapsed((c) => ({ ...c, [st.id]: false }));
                    setFocusAdd(null);
                    setTimeout(() => setFocusAdd(st.id), 50);
                  }}
                  onAddGroup={() => addGroupAfter(st.id)}
                  onDuplicate={() => duplicateGroup(st, rows.length)}
                  onChange={(patch) => patchGroup(st.id, patch)}
                  onMove={(to) => moveGroup(st.id, to)}
                  onDelete={() => onGroupsChange(groups.filter((g) => g.id !== st.id))}
                  onArchive={() => patchGroup(st.id, { archived: true })}
                  onExportGroup={() => onExportGroup?.(st.id, st.title, rows)}
                />
                )}
              </div>

              {!isCollapsed && (
                <div>
                <div data-groupcard="" className="bg-white rounded-lg border border-[#e6e9f0] overflow-clip">
                  <div
                    className="grid text-xs font-semibold text-gray-500 bg-white border-b border-[#e6e9f0] h-10 items-center sticky top-9 z-20"
                    style={{ gridTemplateColumns: template }}
                  >
                    {cols.map((c, i) => {
                      const movable = !!onMoveColumn && c.type !== "name";
                      return (
                        <div
                          key={c.key}
                          data-colkey={c.key}
                          onMouseDown={(e) => {
                            if (!movable || renaming === `${st.id}|${c.key}`) return;
                            if ((e.target as HTMLElement).closest("button,input,[data-nodrag]")) return;
                            const headEl = e.currentTarget as HTMLElement;
                            startPointerDrag(e, {
                              label: c.title,
                              color: st.color,
                              axis: "x",
                              // La colonne entière (en-tête + cases visibles) suit la souris de gauche à droite.
                              ghost: () => {
                                const r = headEl.getBoundingClientRect();
                                const wrap = document.createElement("div");
                                const h = headEl.cloneNode(true) as HTMLElement;
                                h.removeAttribute("data-colkey");
                                h.classList.remove("opacity-40");
                                h.style.cssText += `;position:relative;width:${r.width}px;height:${r.height}px;background:#eef5ff;opacity:1;border:none`;
                                wrap.appendChild(h);
                                const section = headEl.closest("section");
                                const cells = section ? Array.from(section.querySelectorAll<HTMLElement>(`[data-cell="${c.key}"]`)) : [];
                                let n = 0;
                                for (const cell of cells) {
                                  const cr = cell.getBoundingClientRect();
                                  if (cr.top < r.bottom - 1 || cr.top > window.innerHeight || n >= 14) continue;
                                  const k = cell.cloneNode(true) as HTMLElement;
                                  k.removeAttribute("data-cell");
                                  k.style.cssText += `;height:${cr.height}px;background:#fff;border-bottom:1px solid #e6e9f0;border-left:none`;
                                  wrap.appendChild(k);
                                  n++;
                                }
                                return { el: wrap, rect: r };
                              },
                              scrollEl: scrollRef.current,
                              leftInset: () => scrollRef.current?.querySelector('[data-colkey="name"]')?.getBoundingClientRect().width ?? 0,
                              hit: (el) => {
                                const k = el?.closest("[data-colkey]")?.getAttribute("data-colkey") ?? null;
                                return k && k !== "name" ? k : null;
                              },
                              onStart: () => setDragCol(c.key),
                              onHover: setOverCol,
                              onDrop: (k) => onMoveColumn?.(c.key, k),
                              onEnd: () => {
                                setDragCol(null);
                                setOverCol(null);
                              },
                            });
                          }}
                          className={`group/col relative h-full pt-2 px-2 border-l border-[#e6e9f0] flex items-center gap-1 min-w-0 ${i === 0 ? "sticky left-0 z-10 bg-white border-r border-[#e6e9f0]" : ""} ${movable ? "cursor-grab" : ""} ${dragCol === c.key ? "opacity-40" : ""}`}
                          style={{
                            ...(i === 0 ? { borderLeft: `6px solid ${st.color}` } : {}),
                            ...(overCol === c.key && dragCol !== c.key ? { boxShadow: "inset 3px 0 0 #1f4b7f", background: "#eef5ff" } : {}),
                          }}
                          title={movable ? `${c.title} — glisser pour déplacer la colonne` : c.title}
                        >
                          {i === 0 && (
                            <span className="-ml-2 w-[54px] shrink-0 self-stretch flex items-center justify-center border-r border-[#eceef5] text-[11px] font-semibold text-gray-500" title="Date d'arrivée du lead">
                              Arrivée
                            </span>
                          )}
                          {i === 0 && bulk && (
                            <RowCheck
                              label="Tout sélectionner dans ce groupe"
                              checked={rows.length > 0 && rows.every((r) => sel.has(r.id))}
                              onChange={(v) => toggleSel(rows.map((r) => r.id), v)}
                            />
                          )}
                          {movable && (
                            <>
                              {/* Bande d'attrape tout en haut de l'en-tête, à la couleur du groupe : la main apparaît ici. */}
                              <div
                                className="absolute inset-x-0 top-0 h-2 cursor-grab opacity-45 group-hover/col:opacity-100 hover:!opacity-100 transition-opacity rounded-b-sm"
                                style={{ background: st.color }}
                                title="Attrapez ici pour déplacer la colonne"
                              />
                              <GripVertical size={12} className="shrink-0 -ml-1 text-gray-300 opacity-0 group-hover/col:opacity-100 pointer-events-none" />
                            </>
                          )}
                          {renaming === `${st.id}|${c.key}` ? (
                            <input
                              autoFocus
                              defaultValue={c.title}
                              onFocus={(e) => e.currentTarget.select()}
                              onBlur={(e) => {
                                const v = e.currentTarget.value.trim();
                                if (v && v !== c.title) onRenameColumn?.(c.key, v);
                                setRenaming(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") e.currentTarget.blur();
                                if (e.key === "Escape") setRenaming(null);
                              }}
                              className="flex-1 min-w-0 h-6 px-1.5 text-xs font-semibold bg-white text-gray-900 rounded outline outline-2 outline-[#579bfc]"
                            />
                          ) : (
                            <span
                              className={`truncate flex-1 ${onRenameColumn ? "cursor-text hover:text-gray-900" : ""}`}
                              onClick={() => onRenameColumn && setRenaming(`${st.id}|${c.key}`)}
                            >
                              {c.title}
                            </span>
                          )}
                          {renaming !== `${st.id}|${c.key}` && columnMenu?.(c)}
                          {/* Poignée entre deux colonnes : tirer pour élargir ou rétrécir (double-clic : largeur d'origine). */}
                          {onResizeColumn && (
                            <div
                              data-nodrag
                              onPointerDown={(e) => startResize(e, c)}
                              onDoubleClick={() => onResizeColumn(c.key, BASE_LEAD_COLUMNS.find((b) => b.key === c.key)?.width ?? 150)}
                              title="Tirez pour changer la largeur de la colonne"
                              className={`group/poignee absolute right-0 top-0 z-20 h-full cursor-col-resize hover:bg-[#579bfc]/60 active:bg-[#579bfc] ${i === 0 ? "w-3 -mr-1.5 flex items-center justify-center" : "w-2 -mr-1"}`}
                            >
                              {/* Colonne du nom : poignée toujours visible (deux traits) pour la régler facilement. */}
                              {i === 0 && <span className="flex gap-[2px] pointer-events-none"><span className="w-[2px] h-4 rounded bg-[#9aa3b2] group-hover/poignee:bg-white" /><span className="w-[2px] h-4 rounded bg-[#9aa3b2] group-hover/poignee:bg-white" /></span>}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <div className="border-l border-[#e6e9f0] flex items-center justify-center">
                      {onAddColumn && (
                        <Popover>
                          <PopoverTrigger asChild>
                            <button aria-label="Ajouter une colonne" className="p-1 rounded text-gray-400 hover:text-gray-800 hover:bg-gray-100">
                              <Plus size={15} />
                            </button>
                          </PopoverTrigger>
                          <PopoverContent align="end" className="w-56 p-1.5 bg-white text-gray-900 border border-gray-200 shadow-xl">
                            <p className="text-[11px] font-semibold text-gray-400 px-2.5 py-1">Ajout de colonnes</p>
                            <AddTypeList onPick={onAddColumn} />
                          </PopoverContent>
                        </Popover>
                      )}
                    </div>
                  </div>

                  {Array.from({ length: Math.ceil(shownRows.length / CHUNK) }, (_, ci) => {
                    const part = shownRows.slice(ci * CHUNK, (ci + 1) * CHUNK);
                    return (
                      <LazyChunk key={`${page}-${ci}`} count={part.length} eager={gi === 0 && ci < 2}>
                        {() => part.map((l) => (
                    <LeadRow
                      key={l.id}
                      lead={l}
                      cols={cols}
                      template={template}
                      color={st.color}
                      selected={sel.has(l.id)}
                      selectable={!!bulk}
                      draggable={!readOnlyGroups || !!rangeable}
                      colA={colRange[0]}
                      colB={colRange[1]}
                      onToggle={toggleSel}
                      onOpen={stableCb.open}
                      onPatch={stableCb.patch}
                      onStatus={stableCb.status}
                      onGrip={stableCb.grip}
                    />
                        ))}
                      </LazyChunk>
                    );
                  })}

                  {paged && (
                    <div className="h-10 border-b border-[#e6e9f0]" style={{ background: `${st.color}10` }}>
                      <div className="sticky left-0 w-max max-w-[100vw] h-10 flex items-center gap-3 px-3">
                        <GroupPager page={page} pages={pages} total={rows.length} color={st.color} onPage={goPage} parPage={parPage} compact />
                        <span className="text-xs text-gray-500">Page {page + 1} sur {pages} · il reste {Math.max(0, rows.length - (page + 1) * parPage)} clients après cette page</span>
                      </div>
                    </div>
                  )}

                  {!paged && rows.length > limit && (
                    <MoreRows
                      shown={limit}
                      total={rows.length}
                      color={st.color}
                      onMore={() => setLimits((m) => ({ ...m, [st.id]: limit + GROUP_STEP }))}
                      onAll={() => setLimits((m) => ({ ...m, [st.id]: rows.length }))}
                    />
                  )}

                  {/* Tableau groupé par une colonne : les « groupes » affichés ne sont pas de vrais
                      groupes, le lead ajouté part dans le premier groupe (« Nouveaux leads »). */}
                  {onAddManual ? (
                    <AjoutManuel color={st.color} onClick={() => onAddManual(readOnlyGroups && !rangeable ? "" : st.id)} />
                  ) : (
                    <AddRow
                      color={st.color}
                      focus={focusAdd === st.id}
                      onAdd={(name) => onCreate(readOnlyGroups && !rangeable ? "" : st.id, name)}
                      nameWidth={isMobile && cols[0] ? mobileNameW(cols[0]) : (cols[0]?.width ?? 300)}
                    />
                  )}
                </div>
                <LazyChunk count={1} eager={gi === 0}>
                  {() => <GroupSummary cols={cols} template={template} rows={rows} showTotals={!!showTotals} />}
                </LazyChunk>
                </div>
              )}
            </section>
          );
        })}

        {!readOnlyGroups && (
        <button
          onClick={() =>
            onGroupsChange([
              ...groups,
              { id: newGroupId(), title: "Nouveau groupe", color: GROUP_COLORS[groups.length % GROUP_COLORS.length] },
            ])
          }
          className="sticky left-0 inline-flex items-center gap-1.5 text-sm font-bold text-[#579bfc] border-2 border-dashed border-[#579bfc]/40 rounded-lg px-4 py-2 hover:bg-blue-50"
        >
          <Plus size={16} /> Ajouter un groupe
        </button>
        )}
      </div>
      {bulk && selIds.length > 0 && <BulkBar ids={selIds} groups={visibleGroups} bulk={bulk} onClear={() => setSel(new Set())} />}
    </div>
    </TableZoomContext.Provider>
  );
}

export { useVisibleColumns };
