import type { ReactNode } from "react";
import { Phone, Search, X } from "lucide-react";
import { telHref } from "@/lib/crm";

// ─────────────────────────────────────────────────────────────────────────
// Tous les tableaux de l'appli se présentent pareil (demande de Jonas du 27/12) : Pac Pac, PRAIMY,
// BETS, tableaux ajoutés. Le bandeau bleu (recherche), les filtres, puis une ligne par client avec
// un seul bouton en deux zones : l'étiquette à gauche, l'appel à droite.
// ─────────────────────────────────────────────────────────────────────────

// Couleur d'une étiquette adoucie : fond pâle et texte foncé de la même teinte.
const melange = (hex: string, vers: number[], part: number) =>
  `rgb(${[1, 3, 5].map((i, k) => Math.round(parseInt(hex.slice(i, i + 2), 16) * part + vers[k] * (1 - part))).join(",")})`;
export const doux = (hex?: string) => {
  const h = /^#[0-9a-f]{6}$/i.test(hex ?? "") ? hex! : "#9ca3af";
  return { background: melange(h, [255, 255, 255], 0.2), color: melange(h, [13, 27, 46], 0.42) };
};

export const puceTel = (on: boolean) =>
  `inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[14px] font-bold ${on ? "border-[#1f4b7f] bg-[#1f4b7f] text-white" : "border-[#e0e5ec] bg-white text-gray-700"}`;

/** Suite du bandeau : vues au choix, recherche, puis les filtres. Reste en haut quand on descend. */
export function TeteListe({ vues, aide = "Nom, tél., ville", recherche, onRecherche, droite, children }: { vues?: ReactNode; aide?: string; recherche: string; onRecherche: (q: string) => void; droite?: ReactNode; children?: ReactNode }) {
  return (
    <div className="sticky z-10 -mx-2 -mt-2 bg-[#f6f7fb] pb-2.5" style={{ top: "calc(var(--bandeau) + env(safe-area-inset-top))" }}>
      <div data-garder-couleurs="" className="space-y-2.5 rounded-b-[22px] bg-[#173a5e] px-3 pb-3.5 pt-0.5 text-white">
        {vues}
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/70" />
            <input
              value={recherche}
              onChange={(e) => onRecherche(e.target.value)}
              placeholder={aide}
              aria-label="Chercher dans ce tableau"
              enterKeyHint="search"
              className="h-12 w-full rounded-2xl border border-transparent bg-white/[.14] pl-11 pr-10 text-base text-white outline-none placeholder:text-white/70 focus:border-white/60"
            />
            {recherche && (
              <button onClick={() => onRecherche("")} aria-label="Effacer" className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center text-white/80">
                <X size={18} />
              </button>
            )}
          </div>
          {droite}
        </div>
      </div>
      {children && <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto px-2">{children}</div>}
    </div>
  );
}

/** Deux ou trois vues d'une même page, dans le bandeau. */
export const VuesTel = ({ vues }: { vues: { t: string; on: boolean; f: () => void }[] }) => (
  <div className="grid auto-cols-fr grid-flow-col rounded-xl bg-white/[.14] p-1 text-[14px] font-bold">
    {vues.map(({ t, on, f }) => (
      <button key={t} onClick={f} aria-pressed={on} className={`h-9 rounded-lg ${on ? "bg-white text-[#1f4b7f] shadow-sm" : "text-white/85"}`}>
        {t}
      </button>
    ))}
  </div>
);

/** Un groupe de clients : point de couleur, titre, nombre, puis les lignes dans une carte. */
export const GroupeTel = ({ titre, couleur, nombre, children }: { titre?: string; couleur: string; nombre: number; children: ReactNode }) => (
  <section className="mb-5">
    {titre && (
      <h2 className="mb-2 flex items-center gap-2 px-1">
        <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: couleur }} />
        <span className="truncate text-[16px] font-extrabold text-gray-900">{titre}</span>
        <span className="ml-auto shrink-0 text-[14px] font-bold text-gray-400">{nombre}</span>
      </h2>
    )}
    <div className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-[#e6eaf2] bg-white">{children}</div>
  </section>
);

/** Un seul bouton en deux zones : à gauche l'étiquette (on la touche pour la changer), à droite l'appel. */
export const Capsule = ({ texte, hex, nom, phone, onTexte }: { texte: string; hex?: string; nom: string; phone?: string; onTexte: () => void }) => {
  const tel = telHref(phone ?? "");
  const c = hex ? doux(hex) : { background: "#eef2f7", color: "#5b6b80" };
  return (
    <span data-capsule="" className="flex h-11 w-[146px] shrink-0 items-center rounded-full" style={{ background: c.background }}>
      <button
        onClick={onTexte}
        aria-label={`Étiquette de ${nom || "ce client"} : ${texte || "aucune"}`}
        className={`flex h-full min-w-0 flex-1 items-center justify-center rounded-full text-center text-[12.5px] font-bold leading-[1.1] active:opacity-60 ${tel ? "pl-3 pr-2" : "px-3"}`}
        style={{ color: c.color }}
      >
        <span className="line-clamp-2 [overflow-wrap:anywhere]">{texte || "Étiquette"}</span>
      </button>
      {tel && (
        <a href={tel} aria-label={`Appeler ${nom || "ce client"}`} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full active:opacity-70">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#0f8a5f] text-white">
            <Phone size={17} fill="currentColor" strokeWidth={0} />
          </span>
        </a>
      )}
    </span>
  );
};

/** Une ligne simple (PRAIMY, suivi des poses) : nom, une ligne d'infos, le bouton en deux zones. */
export const LigneTel = ({ nom, infos, alerte, onOuvrir, capsule }: { nom: string; infos: ReactNode; alerte?: string; onOuvrir: () => void; capsule: ReactNode }) => (
  <div className="tel-ligne flex items-center gap-2 pr-2.5">
    <button onClick={onOuvrir} className="flex min-h-[68px] min-w-0 flex-1 flex-col justify-center gap-1 py-2 pl-3.5 text-left active:bg-[#f1f5fa]">
      <span className="w-full truncate text-[16px] font-bold leading-tight text-gray-900">{nom}</span>
      <span className="w-full truncate text-[13px] text-gray-500">{infos}</span>
      {alerte && <span className="line-clamp-2 text-[13px] font-semibold leading-tight text-[#b91c1c]">{alerte}</span>}
    </button>
    {capsule}
  </div>
);
