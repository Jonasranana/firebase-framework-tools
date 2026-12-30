import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { vibrer } from "@/lib/telephone";

// Appli épurée (Jonas, 30/12 : « qu'on puisse ouvrir, fermer, mais que de base ça soit fermé »). Une ligne avec son nom,
// ce qu'il faut savoir, et une flèche ; on la touche pour voir le reste. Sur ordinateur, le contenu s'affiche tel quel.
// À réutiliser pour tout ce qui n'est pas utile dès l'ouverture d'une page.
export default function Repli({ t, sous, rouge, cle, icone, ouvert = false, children }: { t: ReactNode; sous?: ReactNode; /** Quelque chose à voir vite. */ rouge?: boolean; cle: string; icone?: ReactNode; ouvert?: boolean; children: ReactNode }) {
  const appli = useIsMobile();
  const [o, setO] = useState(ouvert);
  if (!appli) return <>{children}</>;
  return (
    <section className="tel-repli" data-repli={cle}>
      <button type="button" aria-expanded={o} onClick={() => (vibrer(), setO((x) => !x))} className="tel-carte infos">
        {icone}
        <span>
          {t}
          {sous && <small className={rouge ? "rouge" : ""}>{sous}</small>}
        </span>
        <ChevronDown size={20} strokeWidth={2.3} className={o ? "haut" : ""} />
      </button>
      {o && <div className="tel-depli">{children}</div>}
    </section>
  );
}
