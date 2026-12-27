import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import { ChevronDown, Phone, Search, X } from "lucide-react";
import { rondTel } from "@/components/Bandeau";
import { telHref } from "@/lib/crm";

// ─────────────────────────────────────────────────────────────────────────
// Tous les tableaux de l'appli se présentent pareil (demandes de Jonas du 27/12) : Pac Pac, PRAIMY,
// BETS, tableaux ajoutés. En haut la recherche (la loupe) et les filtres, puis une carte par client :
// initiales, nom, étiquette en couleur (on la touche pour la changer) et le rond vert pour appeler.
// ─────────────────────────────────────────────────────────────────────────

// Couleur d'une étiquette : fond pâle et texte assez foncé pour se lire, de la même teinte.
const melange = (hex: string, vers: number[], part: number) =>
  `rgb(${[1, 3, 5].map((i, k) => Math.round(parseInt(hex.slice(i, i + 2), 16) * part + vers[k] * (1 - part))).join(",")})`;
/** Part de la couleur gardée dans le texte : les couleurs claires (jaune, vert pomme) sont plus assombries. */
const part = (h: string) => {
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const clair = (0.3 * r + 0.59 * v + 0.11 * b) / 255;
  return clair > 0.62 ? 0.5 : clair > 0.45 ? 0.68 : 0.88;
};
export const doux = (hex?: string) => {
  const h = /^#[0-9a-f]{6}$/i.test(hex ?? "") ? hex! : "#7b8898";
  return { background: melange(h, [255, 255, 255], 0.13), color: melange(h, [13, 27, 46], part(h)) };
};

/** Filtre du haut : un mot, souligné quand il est choisi. */
export const puceTel = (on: boolean) =>
  `tel-puce relative inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap text-[15.5px] font-semibold tracking-[-.01em] ${on ? "tel-puce-on text-[#0b1b2e] after:absolute after:inset-x-0 after:bottom-1 after:mx-auto after:h-[3px] after:w-5 after:rounded-full after:bg-[#1f4b7f]" : "text-[#64768c]"}`;

/** Suite du haut : vues au choix, puis les filtres. La loupe se range à droite du titre et ouvre la recherche. */
export function TeteListe({ vues, aide = "Nom, tél., ville", recherche, onRecherche, droite, children }: { vues?: ReactNode; aide?: string; recherche: string; onRecherche: (q: string) => void; droite?: ReactNode; children?: ReactNode }) {
  const [place, setPlace] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setPlace(document.getElementById("tel-actions")), []);
  const [ouverte, setOuverte] = useState(false);
  const champ = useRef<HTMLInputElement>(null);
  const visible = ouverte || !!recherche;
  return (
    <div className="tel-fond-suite sticky z-10 -mx-4 -mt-2 px-4 pb-1.5" style={{ top: "calc(var(--bandeau) + env(safe-area-inset-top))" }}>
      {place &&
        createPortal(
          <>
            {droite}
            <button
              onClick={() => {
                if (visible) return onRecherche(""), setOuverte(false);
                // Affiché tout de suite : l'iPhone n'ouvre le clavier que pendant le toucher.
                flushSync(() => setOuverte(true));
                champ.current?.focus();
              }}
              aria-label={visible ? "Fermer la recherche" : "Chercher dans ce tableau"}
              className={rondTel}
            >
              {visible ? <X size={21} /> : <Search size={20} />}
            </button>
          </>,
          place,
        )}
      {visible && (
        <div className="tel-fondu relative pb-1.5 pt-1">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#64768c]" />
          <input
            ref={champ}
            value={recherche}
            onChange={(e) => onRecherche(e.target.value)}
            onBlur={() => !recherche && setOuverte(false)}
            placeholder={aide}
            aria-label="Chercher un client dans ce tableau"
            enterKeyHint="search"
            className="h-12 w-full rounded-full border border-transparent bg-white pl-11 pr-4 text-base text-[#0b1b2e] shadow-[0_8px_22px_-18px_rgba(31,75,127,.6)] outline-none placeholder:text-[#7b8898] focus:border-[#9dbbe0]"
          />
        </div>
      )}
      {vues && <div className="pb-1 pt-1">{vues}</div>}
      {children && <div data-glisse="" className="no-scrollbar relative -mx-4 flex gap-[22px] overflow-x-auto px-5">{children}</div>}
    </div>
  );
}

/** Deux ou trois vues d'une même page. */
export const VuesTel = ({ vues }: { vues: { t: string; on: boolean; f: () => void }[] }) => (
  <div className="grid auto-cols-fr grid-flow-col rounded-full bg-white/60 p-1 text-[14.5px] font-semibold">
    {vues.map(({ t, on, f }) => (
      <button key={t} onClick={f} aria-pressed={on} className={`h-10 rounded-full ${on ? "bg-white text-[#1f4b7f] shadow-[0_4px_14px_-8px_rgba(31,75,127,.6)]" : "text-[#64768c]"}`}>
        {t}
      </button>
    ))}
  </div>
);

/** Un groupe de clients : titre et nombre, puis une carte par client. */
export const GroupeTel = ({ titre, couleur, nombre, children }: { titre?: string; couleur: string; nombre: number; children: ReactNode }) => (
  <section className="mb-4">
    {titre && (
      <h2 className="flex items-center gap-2 px-2 pb-2.5 pt-1">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: couleur }} />
        <span className="truncate text-[17px] font-semibold tracking-[-.025em] text-[#0b1b2e]">{titre}</span>
        <span className="shrink-0 text-[14.5px] font-medium text-[#64768c]">{nombre}</span>
      </h2>
    )}
    {children}
  </section>
);

const initiales = (nom: string) => {
  const m = nom.replace(/^(m\.?|mr|mme|mlle|monsieur|madame)\s+/i, "").match(/[A-Za-zÀ-ÿ]+/g) ?? [];
  return ((m[0]?.[0] ?? "") + (m.length > 1 ? m[m.length - 1][0] : "")).toUpperCase() || "?";
};
export const Initiales = ({ nom, hex, grand }: { nom: string; hex?: string; grand?: boolean }) => (
  <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${grand ? "h-[84px] w-[84px] text-[27px]" : "h-12 w-12 text-[15px]"}`} style={doux(hex)}>
    {initiales(nom)}
  </span>
);

/** Une carte par client, la même dans tous les tableaux et dans les rappels. */
export const CarteClient = ({ nom, texte, hex, infos, alerte, signal, gauche, phone, onOuvrir, onEtiquette }: { nom: string; texte: string; hex?: string; infos?: ReactNode; alerte?: string; signal?: ReactNode; gauche?: ReactNode; phone?: string; onOuvrir: () => void; onEtiquette: () => void }) => {
  const tel = telHref(phone ?? "");
  const c = doux(hex);
  return (
    <div className="tel-ligne">
      <div className="tel-carte relative flex min-h-[74px] items-center gap-3 py-2 pl-3.5 pr-3">
        {/* Toute la carte ouvre le client ; l'étiquette, l'heure et l'appel sont posés par-dessus. */}
        <button onClick={onOuvrir} aria-label={`Ouvrir ${nom}`} className="absolute inset-0 rounded-[24px] active:bg-[#1f4b7f]/[.06]" />
        {gauche ?? <Initiales nom={nom} hex={hex} />}
        <span className="pointer-events-none relative flex min-w-0 flex-1 flex-col">
          <span className="flex items-center gap-1.5">
            <span className="min-w-0 truncate text-[16.5px] font-semibold leading-tight tracking-[-.02em] text-[#0b1b2e]">{nom}</span>
            {signal}
          </span>
          <span className="flex min-w-0 items-baseline text-[14px] text-[#64768c]">
            <button
              data-etiquette-client=""
              onClick={onEtiquette}
              aria-label={`Étiquette de ${nom} : ${texte || "aucune"}`}
              className="pointer-events-auto -mb-1.5 -ml-1 inline-flex min-w-0 max-w-full items-center gap-0.5 rounded-lg pb-2.5 pl-1 pr-1 pt-1 font-semibold active:opacity-60"
              style={{ color: c.color }}
            >
              <span className="truncate">{texte || "Étiquette"}</span>
              <ChevronDown size={14} strokeWidth={2.5} className="shrink-0 opacity-60" />
            </button>
            {infos && <span className="min-w-[30%] flex-1 truncate">{infos}</span>}
          </span>
          {alerte && <span className="mt-0.5 line-clamp-2 text-[13px] font-medium leading-tight text-[#b91c1c]">{alerte}</span>}
        </span>
        {tel && (
          <a href={tel} aria-label={`Appeler ${nom}`} className="relative inline-flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full bg-[#e5f5ee] text-[#0f8a5f] transition-transform active:scale-95">
            <Phone size={19} fill="currentColor" strokeWidth={0} />
          </a>
        )}
      </div>
    </div>
  );
};
