import { useContext } from "react";
import { createPortal } from "react-dom";
import { Attente, EcranVisible } from "@/components/appli/Ecran";
import { LOGO_FULL_D, LOGO_FULL_VIEWBOX } from "@/pages/ip5-logo";

// Écran de chargement : le logo IP5 Énergie, pâle, traversé en boucle par un reflet (aucune barre).
// Toujours au centre exact de l'écran (ordinateur ou téléphone), en petit (demande de Jonas, 6/12).
// full : fond blanc sur tout l'écran (démarrage du site et de l'outil) ; sinon fond transparent, le reste de la page reste visible.
// Dans l'appli du téléphone : des lignes grises à la place du logo (components/appli/Ecran.tsx), sauf au démarrage.
// tone : orange pour le CRM (outil interne), bleu pour le site des clients.
export default function BrandLoader({ full = false, label = "Chargement", tone = "crm" }: { full?: boolean; label?: string; tone?: "crm" | "site" }) {
  const visible = useContext(EcranVisible);
  if (!full && !visible) return null;
  if (!full && typeof document !== "undefined" && document.documentElement.classList.contains("crm-appli")) return <Attente />;
  const color = tone === "site" ? "text-[#173a5e] dark:text-blue-300" : "text-[#173a5e] dark:text-blue-300";
  const logo = (
    <svg viewBox={LOGO_FULL_VIEWBOX} className={`h-10 w-auto ${color} block`} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d={LOGO_FULL_D} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
  const ecran = (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={`ip5-loader-wrap fixed inset-0 z-[60] flex items-center justify-center ${full ? "bg-white dark:bg-slate-950" : "pointer-events-none"}`}
      // Le logo n'apparaît qu'après un court instant : si le contenu arrive tout de suite, aucun écran de chargement n'a clignoté.
      style={{ opacity: 0, animation: `ip5-loader-in 0.25s ease ${full ? 0.12 : 0.22}s forwards` }}
      dir="ltr"
    >
      <div className="ip5-loader">
        <div className="ip5-loader-base">{logo}</div>
        <div className="ip5-loader-shine">{logo}</div>
      </div>
    </div>
  );
  // Rendu directement dans <body> : aucun zoom ni défilement de la page ne peut le décaler.
  if (typeof document === "undefined") return ecran;
  return (
    <>
      {!full && <div className="min-h-[50vh]" aria-hidden />}
      {createPortal(ecran, document.body)}
    </>
  );
}
