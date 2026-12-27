import { useEffect, useRef, useState, type RefObject } from "react";
import { Pointer } from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────
// Montrer qu'on peut glisser d'une page à l'autre (demande de Jonas du 27/12 : « il faut qu'ils comprennent »).
// À l'ouverture, la page part un peu sur le côté et revient, avec un doigt et une phrase. Au premier toucher, ça
// s'arrête ; dès que la personne a glissé elle-même, on ne le montre plus jamais. Trois ouvertures au plus.
// ─────────────────────────────────────────────────────────────────────────
const CLE = "crm-tel-glisse-vu";
const COMPRIS = 9;
const lire = () => {
  try {
    return Number(localStorage.getItem(CLE)) || 0;
  } catch {
    return COMPRIS;
  }
};
const noter = (n: number) => {
  try {
    localStorage.setItem(CLE, String(n));
  } catch {
    /* non essentiel */
  }
};
/** La personne vient de glisser toute seule : elle a compris. */
export const aGlisse = () => {
  if (lire() < COMPRIS) noter(COMPRIS);
};

let montre = false; // une fois par ouverture de l'appli
const PART = 92; // de combien la page se décale, en points
const DUREE = 1750;
const COURBE = "cubic-bezier(.5, 0, .2, 1)";

export default function MontreGlisser({ cadre, bande, texte }: { cadre: RefObject<HTMLElement>; bande: RefObject<HTMLElement>; texte: string }) {
  const [visible, setVisible] = useState(false);
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    if (montre || lire() >= 3) return;
    let anims: Animation[] = [];
    let enCours = false;
    let fin: ReturnType<typeof setTimeout> | undefined;
    const pages = () => Array.from(cadre.current?.children ?? []) as HTMLElement[];
    const arreter = () => {
      clearTimeout(depart);
      clearTimeout(fin);
      window.removeEventListener("touchstart", arreter, true);
      window.removeEventListener("pointerdown", arreter, true);
      if (!enCours) return;
      enCours = false;
      // Le doigt se pose en plein mouvement : la page revient à sa place en douceur.
      for (const e of [...pages(), ...(bande.current ? [bande.current] : [])]) {
        const t = getComputedStyle(e).transform;
        e.getAnimations().forEach((a) => a.cancel());
        if (t !== "none") e.animate([{ transform: t }, { transform: "none" }], { duration: 160, easing: "ease-out" });
      }
      anims = [];
      setVisible(false);
    };
    const depart = setTimeout(() => {
      // Une feuille, une fiche ou un autre écran est ouvert : ce sera pour la prochaine fois.
      if (document.visibilityState !== "visible" || document.querySelector('.tel-feuille, .tel-couche, .tel-cadre.couche, [role="dialog"]') || !cadre.current) return arreter();
      montre = enCours = true;
      noter(lire() + 1);
      setVisible(true);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const va = (x: number) => [{ transform: "none", easing: COURBE }, { transform: `translateX(${x}px)`, offset: 0.4, easing: "linear" }, { transform: `translateX(${x}px)`, offset: 0.56, easing: COURBE }, { transform: "none" }];
        const o = { duration: DUREE, iterations: 2, delay: 350 };
        anims = [...pages().map((e) => e.animate(va(-PART), o)), ...(bande.current ? [bande.current.animate(va(-26), o)] : [])];
        requestAnimationFrame(() => main.current?.animate([{ transform: "translateX(13px)", easing: COURBE }, { transform: "translateX(-13px)", offset: 0.4, easing: "linear" }, { transform: "translateX(-13px)", offset: 0.56, easing: COURBE }, { transform: "translateX(13px)" }], o));
      }
      fin = setTimeout(arreter, DUREE * 2 + 1100);
    }, 1300);
    window.addEventListener("touchstart", arreter, { capture: true, passive: true });
    window.addEventListener("pointerdown", arreter, true);
    return arreter;
  }, [cadre, bande]);
  if (!visible) return null;
  return (
    <div role="status" className="tel-message tel-montre">
      <i ref={main} style={{ transform: "translateX(13px)" }}>
        <Pointer size={24} strokeWidth={2} />
      </i>
      <span>{texte}</span>
    </div>
  );
}
