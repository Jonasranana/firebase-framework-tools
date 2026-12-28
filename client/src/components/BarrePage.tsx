import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useIsMobile } from "@/hooks/use-mobile";

// Haut commun à toutes les pages du CRM (demande de Jonas du 16/12 : « que les pages se ressemblent »).
// Une seule barre blanche, comme celle de Pac Pac : à gauche les onglets ou filtres, à droite la
// recherche et les actions. Couleur seulement quand elle sert (onglet choisi en gris, pas en bleu foncé).

export const ongletClasse = (actif: boolean) =>
  `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[13px] font-semibold transition-colors ${
    actif ? "bg-gray-100 text-gray-900" : "text-gray-500 hover:bg-gray-50 hover:text-gray-800"
  }`;

export const CARTE = "rounded-xl border border-[#e6eaf2] bg-white";

/** Appli du téléphone : la place des onglets d'une page, dans le haut bleu nuit (posée par AppliTelephone). */
export const PlaceBarre = createContext<HTMLElement | null>(null);

export function BarrePage({ children, className = "" }: { children: ReactNode; className?: string }) {
  const appli = useIsMobile();
  const place = useContext(PlaceBarre);
  if (appli) return place && createPortal(<div className="tel-barre-page">{children}</div>, place);
  return (
    <div
      data-barre-page=""
      className={`mb-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-[#e6eaf2] bg-white px-2 py-1.5 shadow-[0_1px_2px_rgba(16,24,40,0.05)] ${className}`}
    >
      {children}
    </div>
  );
}

// Petit libellé gris en début de barre (« Période », « Vue »…).
export const LibelleBarre = ({ children }: { children: ReactNode }) => (
  <span className="mr-1 shrink-0 text-[11px] font-bold uppercase tracking-wide text-gray-400">{children}</span>
);

// Phrase d'explication de la page : petite, grise, dans la barre (au lieu d'un paragraphe au-dessus).
// Dans l'appli du téléphone, pas de phrase dans le haut : seulement le titre et les onglets.
export const TexteBarre = ({ children }: { children: ReactNode }) =>
  useIsMobile() ? null : (
    <span data-texte-barre="" className="min-w-0 px-1.5 text-[12.5px] text-gray-500">{children}</span>
  );

/** Des filtres qui restent sur une seule ligne dans l'appli (on les fait glisser). Sans effet sur ordinateur. */
export const RangeeBarre = ({ children }: { children: ReactNode }) => <div className="tel-filtres contents">{children}</div>;

export function Onglets<T extends string>({
  items,
  actif,
  onChange,
}: {
  items: { id: T; label: ReactNode; titre?: string }[];
  actif: T;
  onChange: (id: T) => void;
}) {
  return (
    <>
      {items.map((o) => (
        <button key={o.id} type="button" title={o.titre} onClick={() => onChange(o.id)} className={ongletClasse(o.id === actif)}>
          {o.label}
        </button>
      ))}
    </>
  );
}

export const TitreSection = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <h2 className={`text-[15px] font-bold text-gray-900 ${className}`}>{children}</h2>
);
