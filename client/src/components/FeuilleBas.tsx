import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useRetour } from "@/lib/telephone";

// Petite feuille qui monte du bas de l'écran (téléphone) ; on touche à côté ou « retour » pour la fermer.
export default function FeuilleBas({ titre, sousTitre, onFermer, children }: { titre: string; sousTitre?: string; onFermer: () => void; children: ReactNode }) {
  useRetour(true, onFermer);
  return createPortal(
    <div className="fixed inset-0 z-[55] flex flex-col justify-end text-gray-900" dir="ltr" role="dialog" aria-label={titre}>
      <button aria-label="Fermer" onClick={onFermer} className="tel-fondu absolute inset-0 bg-black/40" />
      <div className="tel-bas relative max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-3xl bg-white px-4 pt-2.5" style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}>
        <span aria-hidden className="mx-auto mb-3 block h-1 w-10 rounded-full bg-gray-300" />
        <p className="text-[19px] font-extrabold leading-tight">{titre}</p>
        {sousTitre && <p className="mt-0.5 text-[14px] text-gray-500">{sousTitre}</p>}
        <div className="mt-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
