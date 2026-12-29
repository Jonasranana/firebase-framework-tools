import { createContext, useContext, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSortie } from "@/lib/sortie";
import { useRetour } from "@/lib/telephone";

// Feuille qui monte du bas de l'écran (téléphone). On la ferme en touchant à côté, en la tirant vers le bas,
// ou avec « retour ». Ses boutons la referment avec useFermerFeuille().
const Fermer = createContext<() => void>(() => {});
export const useFermerFeuille = () => useContext(Fermer);

export default function FeuilleBas({ titre, logo, sousTitre, sansTitre, haute, onFermer, children }: { titre: string; /** Logo devant le titre (WhatsApp). */ logo?: ReactNode; sousTitre?: string; /** Titre lu par les lecteurs d'écran seulement. */ sansTitre?: boolean; haute?: boolean; onFermer: () => void; children: ReactNode }) {
  const { part, fermer } = useSortie(onFermer);
  useRetour(true, fermer);
  const feuille = useRef<HTMLDivElement>(null);
  const tire = useRef({ y: -1, d: 0 });
  const bouge = (d: number) => {
    const e = feuille.current;
    if (!e) return;
    e.style.transform = d > 0 ? `translateY(${d}px)` : "";
    e.style.transition = d > 0 ? "none" : "transform .2s";
  };
  return createPortal(
    <Fermer.Provider value={fermer}>
      <button type="button" aria-label="Fermer" onClick={fermer} className={`tel-voile ${part ? "part" : ""}`} />
      <div
        ref={feuille}
        dir="ltr"
        role="dialog"
        aria-modal="true"
        aria-label={titre}
        className={`tel-feuille ${haute ? "haute" : ""} ${part ? "part" : ""}`}
        onTouchStart={(e) => (tire.current = { y: (feuille.current?.scrollTop ?? 0) > 0 || e.touches.length > 1 ? -1 : e.touches[0].clientY, d: 0 })}
        onTouchMove={(e) => {
          const t = tire.current;
          if (t.y < 0) return;
          t.d = e.touches[0].clientY - t.y;
          // On remonte dans la feuille : c'est un défilement, pas une fermeture.
          if (t.d < -6) t.y = -1;
          else if (t.d > 8) bouge(t.d);
        }}
        onTouchEnd={() => {
          const { y, d } = tire.current;
          if (y >= 0 && d > 8) d > 90 ? fermer() : bouge(0);
          tire.current = { y: -1, d: 0 };
        }}
        onTouchCancel={() => bouge(0)}
      >
        <span aria-hidden className="tel-poignee" />
        {!sansTitre && <h2 className={logo ? "logo" : undefined}>{logo}{titre}</h2>}
        {sousTitre && <p>{sousTitre}</p>}
        {children}
      </div>
    </Fermer.Provider>,
    document.body,
  );
}
