import { useRef, type ReactNode } from "react";
import { Bell, CalendarDays, Menu, Users, X } from "lucide-react";
import type { EcranTel } from "@/components/appli/Barre";
import { useMenu, type MenuProps } from "@/components/appli/Menu";
import { iconeDe } from "@/pages/AdminSidebar";
import { nom, sousNom } from "@/lib/menuCrm";
import { useSortie } from "@/lib/sortie";
import { majTel, useRetour } from "@/lib/telephone";

// Le menu tout en haut à gauche de chaque écran (demande de Jonas, 28/12), en plus de l'onglet « Menu » du bas : il glisse
// depuis la gauche, une ligne par page, avec les mêmes rubriques et les mêmes noms (lib/menuCrm.ts).
// On le ferme en touchant à côté, avec la croix, en le poussant vers la gauche ou avec le bouton retour du téléphone.
export const BoutonMenu = () => (
  <button type="button" data-ouvre-menu="" aria-label="Ouvrir le menu" onClick={() => majTel({ tiroir: true })} className="tel-trois">
    <Menu size={26} strokeWidth={2.1} />
  </button>
);

const ECRANS = [
  ["clients", "Clients", Users],
  ["planning", "Planning", CalendarDays],
  ["notifs", "Notifications", Bell],
] as const;

export default function TiroirTel({ nonLues, onEcran, ...menu }: MenuProps & { nonLues: number; onEcran: (e: EcranTel) => void }) {
  const { part, fermer } = useSortie(() => majTel({ tiroir: false }));
  useRetour(true, fermer);
  const { rubriques, rapides, reglages, feuilles, prenom } = useMenu({ ...menu, aller: (p, i) => (menu.aller(p, i), fermer()) });
  const boite = useRef<HTMLDivElement>(null);
  const doigt = useRef({ x: 0, y: 0, d: 0, sens: "" });
  const pousser = (d: number) => {
    const e = boite.current;
    if (!e) return;
    e.style.transform = d < 0 ? `translateX(${d}px)` : "";
    e.style.transition = d < 0 ? "none" : "transform .2s";
  };
  const { actif } = menu;
  const ligne = (k: string, t: string, icone: ReactNode, f: () => void, plus?: ReactNode, rouge = false) => (
    <button key={k} type="button" data-ligne={k} onClick={f} aria-current={actif === k ? "page" : undefined} className={rouge ? "rouge" : undefined}>
      {icone}
      {t}
      {plus}
    </button>
  );
  return (
    <>
      <button type="button" aria-label="Fermer le menu" onClick={fermer} className={`tel-voile ${part ? "part" : ""}`} />
      <div
        ref={boite}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className={`tel-tiroir ${part ? "part" : ""}`}
        onTouchStart={(e) => (doigt.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, d: 0, sens: "" })}
        onTouchMove={(e) => {
          const g = doigt.current;
          const x = e.touches[0].clientX - g.x;
          const y = e.touches[0].clientY - g.y;
          if (!g.sens && Math.max(Math.abs(x), Math.abs(y)) > 8) g.sens = Math.abs(x) > Math.abs(y) ? "x" : "y";
          if (g.sens === "x") pousser((g.d = Math.min(0, x)));
        }}
        onTouchEnd={() => (doigt.current.d < -70 ? fermer() : pousser(0))}
        onTouchCancel={() => pousser(0)}
      >
        <header>
          <b>{prenom}</b>
          <button type="button" aria-label="Fermer" onClick={fermer} className="tel-trois">
            <X size={25} strokeWidth={2.1} />
          </button>
        </header>
        <div>
          <section>
            {ECRANS.map(([k, t, I]) => ligne(k, t, <I strokeWidth={1.9} />, () => (k !== actif && onEcran(k), fermer()), k === "notifs" && nonLues > 0 ? <em>{nonLues > 99 ? "99+" : nonLues}</em> : undefined))}
          </section>
          {rubriques.map((r) => (
            <section key={r.id}>
              <h2>{r.titre === "Clients" ? "Dossiers" : r.titre}</h2>
              {r.liste.map((it) => {
                const I = iconeDe(it);
                return ligne(it.id, nom(it), <I strokeWidth={1.9} />, () => (menu.aller(it.page, it), fermer()), <small>{sousNom(it)}</small>);
              })}
            </section>
          ))}
          <section>
            <h2>Réglages</h2>
            {rapides.map((r) => ligne(r.k, NOMS_LONGS[r.k] ?? `Mode ${r.t.toLowerCase()}`, r.icone, r.f, undefined))}
            {reglages.map((r) => ligne(r.k, r.t, r.icone, r.f, undefined, r.rouge))}
          </section>
        </div>
      </div>
      {feuilles}
    </>
  );
}
// Une ligne a la place d'un nom entier, un petit bouton rond non.
const NOMS_LONGS: Record<string, string> = { appel: "Appeler avec…", ordi: "Version ordinateur", parametres: "Paramètres" };
