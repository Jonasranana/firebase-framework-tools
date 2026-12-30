import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Dessin, type NomDessin } from "@/components/appli/Dessins";
import { vibrer } from "@/lib/telephone";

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
  return (
    <div className={`tel-acc-b${ligne ? " ligne" : ""}${or ? " or" : ""}${rouge ? " alerte" : ""}`} data-bloc={cle}>
      <button type="button" data-rang={cle} aria-expanded={ouvert} disabled={!onClick} {...reste} onClick={() => (vibrer(), onClick?.())}>
        {typeof dessin === "string" ? <Dessin d={dessin as NomDessin} /> : dessin}
        <span>
          <b>{t}</b>
          {sous && <small>{sous}</small>}
        </span>
        {ligne && !droite && onClick && (ouvert === undefined ? <ChevronRight size={21} strokeWidth={2.2} /> : <ChevronDown size={21} strokeWidth={2.2} className={ouvert ? "haut" : ""} />)}
      </button>
      {droite}
    </div>
  );
}
