import { useContext, useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { ChevronDown, ChevronRight, ChevronUp, Maximize2, Minimize2, Minus } from "lucide-react";
import { Dessin, type NomDessin } from "@/components/appli/Dessins";
import { EnRangement } from "@/components/appli/Disposition";
import { useRetour, vibrer } from "@/lib/telephone";

/**
 * LE bloc de l'appli (Jonas, 30/12) : en ligne (toute la largeur) ou en carré (deux côte à côte), tous de la même hauteur,
 * dans une grille « tel-acc ». Un dessin, un nom, ce qu'il faut savoir. Le détail s'ouvre dessous, sur toute la largeur,
 * quand on touche le bloc. Le même à l'accueil, dans le menu et sous le « + ».
 */
type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & {
  dessin: NomDessin | ReactNode;
  t: string;
  sous?: string;
  rouge?: boolean;
  ligne?: boolean;
  /** À faire tout de suite : contour doré. */
  or?: boolean;
  /** Une ligne qui s'ouvre et se ferme. */
  ouvert?: boolean;
  onClick?: () => void;
  cle: string;
  droite?: ReactNode;
};
export default function Bloc({ dessin, t, sous, rouge, ligne, or, ouvert, onClick, cle, droite, ...reste }: Props) {
  // L'accueil qu'on range (appui long) : le bloc ne s'ouvre plus, il se déplace.
  const range = useContext(EnRangement);
  if (!ligne || range) droite = undefined;
  return (
    <div className={`tel-acc-b${ligne ? " ligne" : ""}${or ? " or" : ""}${rouge ? " alerte" : ""}`} data-bloc={cle}>
      <button type="button" data-rang={cle} aria-expanded={ouvert} disabled={!onClick && !range} {...reste} onClick={range ? undefined : () => (vibrer(), onClick?.())}>
        {typeof dessin === "string" ? <Dessin d={dessin as NomDessin} /> : dessin}
        <span>
          <b>{t}</b>
          {sous && <small>{sous}</small>}
        </span>
        {ligne && !range && (!droite || ouvert !== undefined) && onClick && (ouvert === undefined ? <ChevronRight size={21} strokeWidth={2.2} /> : <ChevronDown size={21} strokeWidth={2.2} className={ouvert ? "haut" : ""} />)}
      </button>
      {droite}
      {range && !range.fixe(cle) && (
        <button type="button" className="outil retirer" data-retirer={cle} aria-label={`Retirer « ${t} » de l'accueil`} onClick={() => range.retirer(cle)}>
          <Minus size={17} strokeWidth={3} />
        </button>
      )}
      {range && (
        <button type="button" className="outil forme" data-forme={cle} aria-label={range.forme(cle) === "ligne" ? "Mettre en carré" : "Mettre en ligne"} onClick={() => range.changer(cle)}>
          {range.forme(cle) === "ligne" ? <Minimize2 size={15} strokeWidth={2.6} /> : <Maximize2 size={15} strokeWidth={2.6} />}
        </button>
      )}
    </div>
  );
}

/**
 * Ce qu'un bloc ouvre, dessous, sur toute la largeur. « Fermer » reste en vue en bas de l'écran (Jonas, 30/12) ; toucher de
 * nouveau le bloc ou le bouton retour du téléphone le ferme aussi.
 */
export function Ouvert({ cle, onFermer, children }: { cle: string; onFermer: () => void; children: ReactNode }) {
  const range = !!useContext(EnRangement);
  useRetour(!range, onFermer);
  // Ouvert en bas de l'écran : la page monte pour qu'on voie tout de suite ce qui s'est ouvert.
  const e = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const d = e.current;
    if (d && d.getBoundingClientRect().top > window.innerHeight * 0.55) document.querySelector(`[data-bloc="${cle}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [cle]);
  if (range) return null;
  return (
    <div className="tel-ouvert" ref={e}>
      {children}
      <button type="button" className="fermer" data-fermer={cle} onClick={() => (vibrer(), onFermer())}>
        Fermer
        <ChevronUp size={19} strokeWidth={2.4} aria-hidden />
      </button>
    </div>
  );
}
