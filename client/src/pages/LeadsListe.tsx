// Vue « 📃 Liste » de Pac Pac (demande de Jonas, 7/12) : une ligne par client, sur toute la largeur,
// sans tableau qui défile de gauche à droite. Ligne 1 : arrivée, nom, statut, rappel, boutons.
// Ligne 2 (petite) : téléphone, ville, groupe, personne attribuée, dernière note.
// Un clic sur la ligne ouvre la fiche ; le statut se change directement dans la liste.
import { useEffect, useState } from "react";
import { BellRing, MessageCircle, MessageSquare, Phone } from "lucide-react";
import ArriveeBadge from "@/components/ArriveeBadge";
import {
  AGE_COLORS,
  ageLevel,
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
import { RAPPEL_HEURE_KEY, rappelEnRetard } from "@/lib/rappel";

const PAR_PAGE = 100;

type Opt = { key: string; label: string; hex?: string; off?: boolean };

// Dernière note écrite par quelqu'un (sinon la dernière trace automatique).
function derniereNote(l: Lead) {
  const notes = l.notes ?? [];
  for (let i = notes.length - 1; i >= 0; i--) if (notes[i].kind !== "statut" && notes[i].text?.trim()) return notes[i].text;
  return notes.length ? notes[notes.length - 1].text : "";
}

export default function LeadsListe({
  leads,
  groups,
  onOpen,
  onStatus,
  onChat,
}: {
  leads: Lead[];
  groups: LeadGroup[];
  onOpen: (id: string) => void;
  onStatus: (id: string, status: LeadStatus) => void;
  onChat: (id: string) => void;
}) {
  const [limite, setLimite] = useState(PAR_PAGE);
  // Retour aux 100 premières lignes quand la liste change (filtre, recherche, groupe…).
  useEffect(() => setLimite(PAR_PAGE), [leads.length]);

  // Étiquettes et personnes telles qu'elles sont réglées dans le tableau (libellés et couleurs modifiables).
  const statuts = ((LEAD_COLUMNS.find((c) => c.key === "status")?.options ?? []) as Opt[]);
  const personnes = ((LEAD_COLUMNS.find((c) => c.key === ATTRIBUE_KEY)?.options ?? []) as Opt[]);
  const now = Date.now();

  if (!leads.length) return <p className="text-center text-gray-400 text-sm py-10">Aucun client ne correspond aux filtres.</p>;

  return (
    <div className="rounded-xl border border-[#e6eaf2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] overflow-hidden">
      <ul className="divide-y divide-[#eef1f6]">
        {leads.slice(0, limite).map((l) => {
          const st = statuts.find((s) => s.key === l.status) ?? { key: l.status, label: l.status || "—", hex: "#c4c4c4" };
          const age = ageLevel(l, now);
          const g = groups.length ? groupOf(l, groups) : undefined;
          const qui = personnes.find((p) => p.key === l.fields?.[ATTRIBUE_KEY])?.label ?? l.fields?.[ATTRIBUE_KEY] ?? "";
          const heure = l.fields?.[RAPPEL_HEURE_KEY] ?? "";
          const retard = !!l.rappelLe && rappelEnRetard(l.rappelLe, heure) && !isClosedStatus(l.status);
          const note = derniereNote(l);
          const tel = telHref(l.phone);
          const stop = (e: React.SyntheticEvent) => e.stopPropagation();
          return (
            <li
              key={l.id}
              role="button"
              tabIndex={0}
              onClick={() => onOpen(l.id)}
              onKeyDown={(e) => e.key === "Enter" && onOpen(l.id)}
              className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-[#f5f8fd] focus:bg-[#f5f8fd] outline-none"
              style={age ? { boxShadow: `inset 3px 0 0 ${AGE_COLORS[age]}` } : undefined}
            >
              <span className="w-12 shrink-0 flex justify-center">
                <ArriveeBadge createdAt={l.createdAt} compact />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-bold text-[14px] text-gray-900 truncate">{l.name || "Sans nom"}</span>
                  {l.mailNonLu && <span className="shrink-0 rounded-full bg-[#fde68a] px-1.5 text-[10px] font-bold text-[#92400e]">✉ Réponse</span>}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 min-w-0 text-[12px] text-gray-500">
                  {l.phone && <span className="shrink-0 tabular-nums">{formatPhone(l.phone)}</span>}
                  {(l.postalCode || l.city) && <span className="shrink-0">· {[l.postalCode, l.city].filter(Boolean).join(" ")}</span>}
                  {g && (
                    <span className="shrink-0 inline-flex items-center gap-1">
                      · <i className="w-2 h-2 rounded-full" style={{ background: g.color }} />
                      {g.title}
                    </span>
                  )}
                  {qui && <span className="shrink-0">· 👤 {qui}</span>}
                  {note && <span className="truncate text-gray-400">· {note}</span>}
                </div>
              </div>
              {l.rappelLe ? (
                <span
                  title="Rappel prévu"
                  className={`shrink-0 hidden md:inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${retard ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-600"}`}
                >
                  <BellRing size={11} /> {formatYmd(l.rappelLe).slice(0, 5)}
                  {heure ? ` ${heure}` : ""}
                </span>
              ) : null}
              <select
                value={l.status}
                onClick={stop}
                onChange={(e) => onStatus(l.id, e.target.value as LeadStatus)}
                title="Changer le statut"
                className="shrink-0 w-44 cursor-pointer truncate rounded-md border-0 px-2 py-1 text-[12px] font-semibold text-white outline-none"
                style={{ background: st.hex || "#c4c4c4" }}
              >
                {statuts
                  .filter((s) => !s.off || s.key === l.status)
                  .map((s) => (
                    <option key={s.key} value={s.key} style={{ background: "#fff", color: "#1f2430" }}>
                      {s.label || "—"}
                    </option>
                  ))}
                {!statuts.some((s) => s.key === l.status) && <option value={l.status}>{st.label}</option>}
              </select>
              <div className="flex shrink-0 gap-1" onClick={stop}>
                {tel && (
                  <a href={tel} title={`Appeler ${l.name}`} className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-[#2b5a8f] text-white hover:opacity-90">
                    <Phone size={14} />
                  </a>
                )}
                {tel && (
                  <a href={whatsappHref(l.phone)} target="_blank" rel="noreferrer" title={`WhatsApp ${l.name}`} className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-green-500 text-white hover:opacity-90">
                    <MessageCircle size={14} />
                  </a>
                )}
                <button type="button" onClick={() => onChat(l.id)} title="Discussion, mail et SMS" className="w-8 h-8 inline-flex items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 hover:bg-gray-50">
                  <MessageSquare size={14} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {leads.length > limite && (
        <button type="button" onClick={() => setLimite((n) => n + PAR_PAGE)} className="w-full border-t border-[#eef1f6] py-3 text-sm font-bold text-[#2b5a8f] hover:bg-[#f5f8fd]">
          Afficher {Math.min(PAR_PAGE, leads.length - limite)} de plus ({(leads.length - limite).toLocaleString("fr-FR")} restants)
        </button>
      )}
    </div>
  );
}
