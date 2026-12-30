// Vue « 📃 Liste » de Pac Pac (demande de Jonas, 7/12 et 8/12) : une ligne par client, sur toute la largeur,
// sans tableau qui défile de gauche à droite. Colonnes alignées avec un en-tête : arrivée, client (nom + ville),
// téléphone, groupe, suivi par, dernière note, rappel, étiquette, boutons.
// Deux façons de voir : « Toute la liste » (une seule liste) ou « Par groupe » (tous les groupes l'un sous l'autre,
// chacun avec son titre et son nombre, repliable). Le choix est gardé sur l'appareil.
// Un clic sur la ligne ouvre la fiche ; l'étiquette se change dans la liste avec la même case que le tableau.
import { useContext, useEffect, useMemo, useState } from "react";
import { BellRing, CalendarClock, ChevronDown, ChevronRight, List, MessageCircle, MessageSquare, Phone, Rows3 } from "lucide-react";
import ArriveeBadge from "@/components/ArriveeBadge";
import { StatusCell, StatusEditContext, type StatusOption } from "./LeadsTable";
import {
  couleurLigne,
  formatPhone,
  formatYmd,
  groupOf,
  isClosedStatus,
  telHref,
  whatsappHref,
  type Lead,
  type LeadGroup,
  type LeadStatus,
} from "@/lib/crm";
import { ATTRIBUE_KEY, LEAD_COLUMNS } from "@/lib/crmColumns";
import { RAPPEL_HEURE_KEY, pasAvant, rappelEnRetard } from "@/lib/rappel";

const PAR_PAGE = 100;
const PAR_GROUPE = 50;
const CLE_MODE = "crm-liste-par-groupe";

type Opt = { key: string; label: string; hex?: string; off?: boolean };

// Dernière note écrite par quelqu'un (sinon la dernière trace automatique).
function derniereNote(l: Lead) {
  const notes = l.notes ?? [];
  for (let i = notes.length - 1; i >= 0; i--) if (notes[i].kind !== "statut" && notes[i].text?.trim()) return notes[i].text;
  return notes.length ? notes[notes.length - 1].text : "";
}

// Colonnes (même grille pour l'en-tête et les lignes). En mode « Par groupe », la colonne Groupe est retirée.
const COLS_TOUT = "52px minmax(160px,1.2fr) minmax(150px,1fr) minmax(104px,0.8fr) 84px minmax(140px,1.7fr) 76px 150px 108px";
const COLS_GROUPE = "52px minmax(160px,1.2fr) minmax(150px,1fr) 84px minmax(140px,1.9fr) 76px 150px 108px";

function lireMode() {
  try {
    return localStorage.getItem(CLE_MODE) === "1";
  } catch {
    return false;
  }
}

export default function LeadsListe({
  leads,
  groups,
  groupKeyOf,
  onOpen,
  onStatus,
  onChat,
}: {
  leads: Lead[];
  groups: LeadGroup[];
  /** Les 6 groupes de Clients (lib/familles.ts). */
  groupKeyOf?: (l: Lead) => string;
  onOpen: (id: string) => void;
  onStatus: (id: string, status: LeadStatus) => void;
  onChat: (id: string) => void;
}) {
  const [parGroupe, setParGroupe] = useState(lireMode);
  const [limite, setLimite] = useState(PAR_PAGE);
  const [limitesGroupe, setLimitesGroupe] = useState<Record<string, number>>({});
  const [fermes, setFermes] = useState<Set<string>>(() => new Set());
  // Retour aux premières lignes quand la liste change (filtre, recherche, groupe…).
  useEffect(() => {
    setLimite(PAR_PAGE);
    setLimitesGroupe({});
  }, [leads.length]);

  const choisirMode = (v: boolean) => {
    setParGroupe(v);
    try {
      localStorage.setItem(CLE_MODE, v ? "1" : "0");
    } catch {
      /* navigateur sans stockage : le choix vaut pour cette page */
    }
  };

  // Étiquettes et personnes telles qu'elles sont réglées dans le tableau (libellés et couleurs modifiables).
  const statuts = (LEAD_COLUMNS.find((c) => c.key === "status")?.options ?? []) as StatusOption[];
  const personnes = (LEAD_COLUMNS.find((c) => c.key === ATTRIBUE_KEY)?.options ?? []) as Opt[];
  const editLabels = useContext(StatusEditContext);
  const now = Date.now();

  const groupeDe = (l: Lead) => (!groups.length ? undefined : groupKeyOf ? groups.find((g) => g.id === groupKeyOf(l)) : groupOf(l, groups));

  // Clients rangés par groupe, dans l'ordre des groupes de Pac Pac ; groupes vides cachés.
  const sections = useMemo(() => {
    if (!parGroupe) return [];
    const par = new Map<string, Lead[]>();
    for (const l of leads) {
      const g = groupeDe(l);
      const id = g?.id ?? "";
      if (!par.has(id)) par.set(id, []);
      par.get(id)!.push(l);
    }
    const ordre = [...groups.filter((g) => !g.archived), ...groups.filter((g) => g.archived)];
    return ordre.filter((g) => par.get(g.id)?.length).map((g) => ({ g, leads: par.get(g.id)! }));
  }, [parGroupe, leads, groups, groupKeyOf]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!leads.length) return <p className="text-center text-gray-400 text-sm py-10">Aucun client ne correspond aux filtres.</p>;

  const cols = parGroupe ? COLS_GROUPE : COLS_TOUT;

  const ligne = (l: Lead) => {
    const couleur = couleurLigne(l, now);
    const g = groupeDe(l);
    const qui = personnes.find((p) => p.key === l.fields?.[ATTRIBUE_KEY])?.label ?? l.fields?.[ATTRIBUE_KEY] ?? "";
    const heure = l.fields?.[RAPPEL_HEURE_KEY] ?? "";
    const retard = !!l.rappelLe && rappelEnRetard(l.rappelLe, heure) && !isClosedStatus(l.status);
    const note = derniereNote(l);
    const tel = telHref(l.phone);
    const ville = [l.postalCode, l.city].filter(Boolean).join(" ");
    const stop = (e: React.SyntheticEvent) => e.stopPropagation();
    return (
      <li
        key={l.id}
        role="button"
        tabIndex={0}
        onClick={() => onOpen(l.id)}
        onKeyDown={(e) => e.key === "Enter" && onOpen(l.id)}
        className="grid items-center gap-2.5 px-3 py-2 cursor-pointer hover:brightness-[0.97] focus:brightness-[0.97] outline-none"
        data-age={couleur?.niveau}
        style={{ gridTemplateColumns: cols, ...(g ? { boxShadow: `inset 6px 0 0 ${g.color}` } : {}), ...(couleur ? { background: couleur.fond } : {}) }}
      >
        {couleur && <span aria-hidden data-fond-ligne={couleur.niveau} data-fond-liste="" className="hidden" />}
        <span className="flex justify-center">
          <ArriveeBadge createdAt={l.createdAt} compact />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-[13.5px] text-gray-900 truncate">{l.name || "Sans nom"}</span>
            {l.mailNonLu && <span className="shrink-0 rounded-full bg-[#fde68a] px-1.5 text-[10px] font-bold text-[#92400e]">✉ Réponse</span>}
          </div>
          {/* Le client a choisi son heure : on ne l'appelle pas avant (Jonas, 28/12). */}
          {pasAvant(l) && (
            <div data-pas-avant="" title="Le client a choisi cette heure lui-même" className="flex items-center gap-1 text-[12px] font-semibold text-[#c0271e] whitespace-nowrap">
              <CalendarClock size={13} strokeWidth={2.3} className="shrink-0" /> {pasAvant(l)}
            </div>
          )}
          <div className="text-[12px] text-gray-500 truncate">{ville || <span className="text-gray-300">Ville non renseignée</span>}</div>
        </div>
        <div className="min-w-0">
          <div className="text-[12.5px] text-gray-700 tabular-nums whitespace-nowrap">{l.phone ? formatPhone(l.phone) : <span className="text-gray-300">—</span>}</div>
          <div className="truncate text-[12px] text-gray-500" title={l.email || undefined}>{l.email || <span className="text-gray-300">Pas de mail</span>}</div>
        </div>
        {!parGroupe && (
          <span className="min-w-0">
            {g ? (
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-md px-2 py-0.5 text-[11.5px] font-semibold text-gray-700" style={{ background: `${g.color}1f` }}>
                <i className="w-2 h-2 shrink-0 rounded-full" style={{ background: g.color }} />
                <span className="truncate">{g.title}</span>
              </span>
            ) : null}
          </span>
        )}
        <span className="text-[12.5px] text-gray-700 truncate">{qui || <span className="text-gray-300">—</span>}</span>
        <span className="min-w-0 text-[12px] leading-snug text-gray-600 line-clamp-2 break-words" title={note || undefined}>
          {note || <span className="text-gray-300">Pas de note</span>}
        </span>
        <span>
          {l.rappelLe ? (
            <span
              title="Rappel prévu"
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${retard ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-600"}`}
            >
              <BellRing size={11} /> {formatYmd(l.rappelLe).slice(0, 5)}
              {heure ? ` ${heure}` : ""}
            </span>
          ) : (
            <span className="text-gray-300 text-[12px]">—</span>
          )}
        </span>
        <div className="h-[30px]" onClick={stop} onKeyDown={stop}>
          <StatusCell
            status={l.status}
            options={statuts}
            onChange={(k) => onStatus(l.id, k as LeadStatus)}
            onEditLabels={editLabels ? (next) => editLabels("status", next) : undefined}
          />
        </div>
        <div className="flex justify-end gap-1" onClick={stop}>
          {tel && (
            <a href={tel} title={`Appeler ${l.name}`} className="w-8 h-8 inline-flex items-center justify-center rounded-full border border-gray-200 bg-white text-[#1f4b7f] hover:bg-[#edf2f8]">
              <Phone size={14} />
            </a>
          )}
          {tel && (
            <a href={whatsappHref(l.phone)} data-wa-client={l.id} target="_blank" rel="noreferrer" title={`WhatsApp ${l.name}`} className="w-8 h-8 inline-flex items-center justify-center rounded-full border border-gray-200 bg-white text-green-600 hover:bg-green-50">
              <MessageCircle size={14} />
            </a>
          )}
          <button type="button" onClick={() => onChat(l.id)} title="Discussion, mail et SMS" className="w-8 h-8 inline-flex items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 hover:bg-gray-50">
            <MessageSquare size={14} />
          </button>
        </div>
      </li>
    );
  };

  const entete = (
    <div
      className="grid gap-2.5 px-3 py-2 bg-[#f6f8fb] border-b border-[#e6eaf2] text-[11px] font-bold uppercase tracking-wide text-gray-500"
      style={{ gridTemplateColumns: cols }}
    >
      <span className="text-center">Arrivée</span>
      <span>Client</span>
      <span>Téléphone, mail</span>
      {!parGroupe && <span>Groupe</span>}
      <span>Suivi par</span>
      <span>Dernière note</span>
      <span>Rappel</span>
      <span>Étiquette</span>
      <span />
    </div>
  );

  const bouton = (actif: boolean, onClick: () => void, icone: React.ReactNode, texte: string, aide: string) => (
    <button
      type="button"
      onClick={onClick}
      title={aide}
      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-bold transition-colors ${
        actif ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:bg-white"
      }`}
    >
      {icone}
      {texte}
    </button>
  );

  const toutFerme = parGroupe && sections.length > 0 && sections.every((s) => fermes.has(s.g.id));

  return (
    <div className="rounded-xl border border-[#e6eaf2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] overflow-x-auto">
      <div className="min-w-[960px]">
        <div className="flex items-center gap-3 px-3 py-2 border-b border-[#e6eaf2]">
          <div className="inline-flex rounded-lg bg-[#eef1f6] p-0.5">
            {bouton(!parGroupe, () => choisirMode(false), <List size={14} />, "Toute la liste", "Tous les clients dans une seule liste")}
            {bouton(parGroupe, () => choisirMode(true), <Rows3 size={14} />, "Par groupe", "Tous les groupes l'un sous l'autre")}
          </div>
          {parGroupe && sections.length > 1 && (
            <button
              type="button"
              onClick={() => setFermes(toutFerme ? new Set() : new Set(sections.map((s) => s.g.id)))}
              className="text-[12.5px] font-semibold text-[#2b5a8f] hover:underline"
            >
              {toutFerme ? "Tout ouvrir" : "Tout replier"}
            </button>
          )}
          <span className="ml-auto text-[12.5px] text-gray-500">
            {leads.length.toLocaleString("fr-FR")} client{leads.length > 1 ? "s" : ""}
            {parGroupe ? ` · ${sections.length} groupe${sections.length > 1 ? "s" : ""}` : ""}
          </span>
        </div>

        {entete}

        {!parGroupe && (
          <>
            <ul className="divide-y divide-[#eef1f6]">{leads.slice(0, limite).map(ligne)}</ul>
            {leads.length > limite && (
              <button type="button" onClick={() => setLimite((n) => n + PAR_PAGE)} className="w-full border-t border-[#eef1f6] py-3 text-sm font-bold text-[#2b5a8f] hover:bg-[#f5f8fd]">
                Afficher {Math.min(PAR_PAGE, leads.length - limite)} de plus ({(leads.length - limite).toLocaleString("fr-FR")} restants)
              </button>
            )}
          </>
        )}

        {parGroupe &&
          sections.map(({ g, leads: ls }) => {
            const ferme = fermes.has(g.id);
            const max = limitesGroupe[g.id] ?? PAR_GROUPE;
            return (
              <section key={g.id} className="border-b border-[#e6eaf2] last:border-b-0">
                <button
                  type="button"
                  onClick={() =>
                    setFermes((s) => {
                      const n = new Set(s);
                      if (n.has(g.id)) n.delete(g.id);
                      else n.add(g.id);
                      return n;
                    })
                  }
                  className="flex w-full items-center gap-2 px-3 py-2 text-left hover:brightness-[0.98]"
                  style={{ background: `${g.color}14`, boxShadow: `inset 4px 0 0 ${g.color}` }}
                >
                  {ferme ? <ChevronRight size={16} className="text-gray-500" /> : <ChevronDown size={16} className="text-gray-500" />}
                  <span className="text-[13.5px] font-bold" style={{ color: g.color }}>
                    {g.title}
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11.5px] font-bold text-gray-600 border border-[#e6eaf2]">{ls.length.toLocaleString("fr-FR")}</span>
                </button>
                {!ferme && (
                  <>
                    <ul className="divide-y divide-[#eef1f6]">{ls.slice(0, max).map(ligne)}</ul>
                    {ls.length > max && (
                      <button
                        type="button"
                        onClick={() => setLimitesGroupe((m) => ({ ...m, [g.id]: max + PAR_GROUPE }))}
                        className="w-full border-t border-[#eef1f6] py-2 text-[13px] font-bold text-[#2b5a8f] hover:bg-[#f5f8fd]"
                      >
                        Afficher {Math.min(PAR_GROUPE, ls.length - max)} de plus dans « {g.title} » ({(ls.length - max).toLocaleString("fr-FR")} restants)
                      </button>
                    )}
                  </>
                )}
              </section>
            );
          })}
      </div>
    </div>
  );
}
