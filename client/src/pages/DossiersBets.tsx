import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, MessageCircle, Phone, Search } from "lucide-react";
import ArriveeBadge from "@/components/ArriveeBadge";
import { useLeads } from "@/lib/crmStore";
import { crmFirestore } from "@/lib/crmDb";
import { formatPhone, statusInfo, telHref, whatsappHref, type Lead } from "@/lib/crm";

// ─────────────────────────────────────────────────────────────────────────
// « Dossiers BETS » : les clients qu'on ne peut pas prendre chez Praimy (déjà une
// pompe à chaleur, non éligibles…) et qu'on envoie chez Betsalel (BETS), qui s'occupe
// ensuite de tout. Suivi volontairement simple : envoyé → visite faite → installé.
// Un client y apparaît dès que, dans Pac Pac, son statut appel est une étiquette BETS,
// son poseur est « BETS » ou son pipeline est « BETSALEL ».
// ─────────────────────────────────────────────────────────────────────────
const ETAPES = [
  { key: "en_cours_bets", label: "1. Envoyé chez BETS", hex: "#66ccff" },
  { key: "vt_faite_bets", label: "2. Visite faite par BETS", hex: "#216edf" },
  { key: "installer_bets", label: "3. Installé par BETS", hex: "#037f4c" },
];
const estBets = (l: Lead) =>
  !l.deletedAt &&
  (l.board || "leads") === "leads" &&
  (ETAPES.some((e) => e.key === l.status) || l.fields.poseur === "BETS" || l.fields.pipeline === "BETSALEL");

// Présentation refaite le 14/12 comme la Liste de Pac Pac (« comme les tableaux récents », Jonas) :
// une carte, groupes repliables avec titre en couleur et nombre, colonnes alignées avec un en-tête.
const COLS = "52px minmax(180px,1.3fr) 128px 190px minmax(180px,2fr) 84px";
const derniereNote = (l: Lead) => [...l.notes].filter((n) => n.kind === "note" && n.text).sort((a, b) => (a.at < b.at ? 1 : -1))[0]?.text ?? "";

export default function DossiersBets({ email, onOpenLead }: { email: string; onOpenLead: (id: string) => void }) {
  const { data: allLeads } = useLeads();
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const [etapeChoisie, setEtapeChoisie] = useState("");
  const [fermes, setFermes] = useState<Set<string>>(new Set());
  const leads = useMemo(() => (allLeads ?? []).filter(estBets), [allLeads]);
  const shown = leads.filter((l) => {
    const s = q.trim().toLowerCase();
    return !s || `${l.name} ${l.phone} ${l.city} ${l.postalCode}`.toLowerCase().includes(s);
  });

  const setEtape = async (l: Lead, key: string) => {
    if (!key || key === l.status) return;
    setErr("");
    try {
      const { m, db } = await crmFirestore();
      await m.updateDoc(m.doc(db, "crm_leads", l.id), {
        status: key,
        statusChangedAt: m.serverTimestamp(),
        crmOwned: true,
        updatedAt: m.serverTimestamp(),
        updatedBy: email,
        notes: m.arrayUnion({
          id: Math.random().toString(36).slice(2, 12),
          text: `${statusInfo(l.status).label} → ${statusInfo(key).label}`,
          by: email,
          at: new Date().toISOString(),
          kind: "statut",
        }),
      });
    } catch (e) {
      console.error(e);
      setErr("Impossible d'enregistrer le changement. Réessayez.");
    }
  };

  const groupes = [
    ...ETAPES.map((e) => ({ ...e, rows: shown.filter((l) => l.status === e.key) })),
    { key: "autre", label: "À classer (sans étape BETS)", hex: "#9ca3af", rows: shown.filter((l) => !ETAPES.some((e) => e.key === l.status)) },
  ].filter((g) => g.rows.length && (!etapeChoisie || g.key === etapeChoisie));
  const basculer = (k: string) =>
    setFermes((f) => {
      const n = new Set(f);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const ligne = (l: Lead, couleur: string) => {
    const etape = ETAPES.find((e) => e.key === l.status);
    const tel = telHref(l.phone);
    const note = derniereNote(l);
    const ville = [l.postalCode, l.city].filter(Boolean).join(" ");
    const stop = (e: React.SyntheticEvent) => e.stopPropagation();
    return (
      <li
        key={l.id}
        role="button"
        tabIndex={0}
        onClick={() => onOpenLead(l.id)}
        onKeyDown={(e) => e.key === "Enter" && onOpenLead(l.id)}
        title="Ouvrir la fiche"
        className="grid items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-[#f7f9fc] outline-none focus:bg-[#f7f9fc]"
        style={{ gridTemplateColumns: COLS, boxShadow: `inset 6px 0 0 ${couleur}` }}
      >
        <span className="flex justify-center">
          <ArriveeBadge createdAt={l.createdAt} compact />
        </span>
        <div className="min-w-0">
          <div className="font-bold text-[13.5px] text-gray-900 truncate">{l.name || "Sans nom"}</div>
          <div className="text-[12px] text-gray-500 truncate">{ville || <span className="text-gray-300">Ville non renseignée</span>}</div>
        </div>
        <span className="text-[12.5px] text-gray-700 tabular-nums whitespace-nowrap">{l.phone ? formatPhone(l.phone) : <span className="text-gray-300">—</span>}</span>
        <div onClick={stop} onKeyDown={stop}>
          <select
            value={etape ? l.status : ""}
            onChange={(e) => setEtape(l, e.target.value)}
            title="Changer l'étape BETS"
            className={`w-full cursor-pointer rounded-md border-0 px-2 py-1 text-[12px] font-bold ${etape ? "text-white" : "text-gray-600 bg-gray-100"}`}
            style={etape ? { background: etape.hex } : undefined}
          >
            {!etape && <option value="">Choisir l'étape…</option>}
            {ETAPES.map((e) => (
              <option key={e.key} value={e.key} className="bg-white text-gray-900">
                {e.label}
              </option>
            ))}
          </select>
        </div>
        <span className="min-w-0 text-[12px] leading-snug text-gray-600 line-clamp-2 break-words" title={note || undefined}>
          {note || <span className="text-gray-300">Pas de note</span>}
        </span>
        <div className="flex justify-end gap-1" onClick={stop}>
          {tel && (
            <a href={tel} title={`Appeler ${l.name}`} className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-[#2b5a8f] text-white hover:opacity-90">
              <Phone size={14} />
            </a>
          )}
          {l.phone && (
            <a href={whatsappHref(l.phone)} target="_blank" rel="noreferrer" title={`WhatsApp ${l.name}`} className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-green-500 text-white hover:opacity-90">
              <MessageCircle size={14} />
            </a>
          )}
        </div>
      </li>
    );
  };

  const filtre = (key: string, label: string, n: number, hex?: string) => {
    const on = etapeChoisie === key;
    return (
      <button
        key={key || "tous"}
        onClick={() => setEtapeChoisie(on && key ? "" : key)}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[13px] font-semibold transition-colors ${on ? "bg-[#173a5e] text-white shadow-sm" : "text-gray-600 hover:bg-gray-100"}`}
      >
        {hex && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: hex }} />}
        {label}
        <span className={`text-[11px] font-bold rounded-full px-1.5 ${on ? "bg-white/20 text-white" : "bg-gray-100 text-gray-500"}`}>{n}</span>
      </button>
    );
  };

  return (
    <div className="space-y-2">
      <p className="text-[13px] text-gray-500">
        Clients qu'on ne prend pas chez Praimy (déjà équipés d'une pompe à chaleur, non éligibles…) et qu'on envoie chez <b>Betsalel</b>, qui s'occupe ensuite de tout. Pour en
        ajouter un : dans Pac Pac, mettez son statut appel sur « En cours chez BETS ».
      </p>

      <div className="flex items-center gap-1 rounded-xl border border-[#e6eaf2] bg-white px-2 py-1.5 shadow-[0_1px_2px_rgba(16,24,40,0.05)] overflow-x-auto no-scrollbar">
        <span className="mr-1 shrink-0 text-[11px] font-bold uppercase tracking-wide text-gray-400">Étape</span>
        {filtre("", "Toutes", leads.length)}
        {ETAPES.map((e) => filtre(e.key, e.label.replace(/^\d\.\s*/, ""), leads.filter((l) => l.status === e.key).length, e.hex))}
        <div className="relative ml-auto shrink-0">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher : nom, téléphone, ville…"
            className="w-64 rounded-full border-2 border-[#e6eaf2] bg-white pl-9 pr-3 py-1.5 text-sm outline-none focus:border-[#1f4b7f]"
          />
        </div>
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}

      {!allLeads ? (
        <p className="text-sm text-gray-500 py-10 text-center">Chargement…</p>
      ) : leads.length === 0 ? (
        <p className="text-sm text-gray-500 py-10 text-center">Aucun client envoyé chez BETS pour l'instant.</p>
      ) : groupes.length === 0 ? (
        <p className="text-sm text-gray-500 py-10 text-center">Aucun client ne correspond à la recherche.</p>
      ) : (
        <div className="rounded-xl border border-[#e6eaf2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] overflow-x-auto">
          <div className="min-w-[860px]">
            <div className="grid gap-2.5 px-3 py-2 bg-[#f6f8fb] border-b border-[#e6eaf2] text-[11px] font-bold uppercase tracking-wide text-gray-500" style={{ gridTemplateColumns: COLS }}>
              <span className="text-center">Arrivée</span>
              <span>Client</span>
              <span>Téléphone</span>
              <span>Étape BETS</span>
              <span>Dernière note</span>
              <span className="text-right">Contact</span>
            </div>
            {groupes.map((g) => {
              const ferme = fermes.has(g.key);
              return (
                <section key={g.key} className="border-b border-[#e6eaf2] last:border-b-0">
                  <button type="button" onClick={() => basculer(g.key)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[#f7f9fc]" style={{ background: `${g.hex}14` }}>
                    {ferme ? <ChevronRight size={16} className="text-gray-500" /> : <ChevronDown size={16} className="text-gray-500" />}
                    <span className="text-[13.5px] font-bold" style={{ color: g.hex === "#66ccff" ? "#1f8fc7" : g.hex }}>
                      {g.label}
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11.5px] font-bold text-gray-600 border border-[#e6eaf2]">{g.rows.length}</span>
                  </button>
                  {!ferme && <ul className="divide-y divide-[#eef1f6]">{g.rows.map((l) => ligne(l, g.hex))}</ul>}
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
