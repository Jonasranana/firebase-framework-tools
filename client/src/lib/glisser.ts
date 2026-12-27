import { useEffect } from "react";

// ─────────────────────────────────────────────────────────────────────────
// Appli du téléphone : glisser le doigt à gauche ou à droite passe à l'onglet voisin (demande de Jonas du 27/12).
// Marche tout seul pour chaque rangée d'onglets marquée `data-glisse` dont les boutons viennent de `puceTel` :
// groupes de Pac Pac, BETS, PRAIMY, types de notifications, Rappels / Chantiers.
// Le bord de l'écran reste au téléphone (geste « retour »).
// ─────────────────────────────────────────────────────────────────────────
const BORD = 24;
const animer = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// La rangée d'onglets de l'écran affiché : celle de la page d'abord, sinon celle du bandeau.
const rangee = (zone: HTMLElement) =>
  [zone, zone.tagName === "MAIN" ? zone.closest("[data-appli]")?.querySelector<HTMLElement>("header") : null]
    .flatMap((z) => (z ? Array.from(z.querySelectorAll<HTMLElement>("[data-glisse]")) : []))
    .find((r) => r.querySelector(".tel-puce-on") && r.querySelectorAll(".tel-puce").length > 1);

// Ce qui bouge avec le doigt : tout ce qui est sous les onglets.
const contenu = (zone: HTMLElement, r: HTMLElement) => {
  const tete = r.closest(".tel-fond-suite") ?? r;
  const freres = zone.contains(r) && tete.parentElement ? Array.from(tete.parentElement.children).slice(Array.from(tete.parentElement.children).indexOf(tete) + 1) : Array.from(zone.children);
  return freres.filter((e): e is HTMLElement => e instanceof HTMLElement && getComputedStyle(e).position !== "fixed");
};

export function useGlisser() {
  useEffect(() => {
    let g: { x: number; y: number; t: number; zone: HTMLElement; r: HTMLElement; els: HTMLElement[]; pris: boolean } | null = null;
    const poser = (els: HTMLElement[], x: number | null) =>
      els.forEach((e) => {
        e.style.transform = x === null ? "" : `translateX(${x}px)`;
        e.style.opacity = x === null ? "" : String(1 - Math.min(0.5, Math.abs(x) / 500));
      });
    const voisin = (r: HTMLElement, sens: number) => {
      const p = Array.from(r.querySelectorAll<HTMLButtonElement>(".tel-puce"));
      return p[p.findIndex((b) => b.classList.contains("tel-puce-on")) + sens];
    };
    const debut = (e: TouchEvent) => {
      g = null;
      if (e.touches.length !== 1) return;
      const { clientX: x, clientY: y } = e.touches[0];
      const cible = e.target as HTMLElement;
      const zone = cible.closest?.<HTMLElement>("[data-zone-glisse]");
      if (!zone || x < BORD || x > window.innerWidth - BORD || cible.closest("input, textarea, select, [role=dialog]")) return;
      // Pas dans une fenêtre ouverte par-dessus, ni dans une rangée qui défile déjà de gauche à droite.
      for (let n: HTMLElement | null = cible; n && n !== zone; n = n.parentElement) {
        const s = getComputedStyle(n);
        if (s.position === "fixed" || (/(auto|scroll)/.test(s.overflowX) && n.scrollWidth > n.clientWidth + 4)) return;
      }
      const r = rangee(zone);
      if (r) g = { x, y, t: Date.now(), zone, r, els: [], pris: false };
    };
    const bouge = (e: TouchEvent) => {
      if (!g) return;
      const dx = e.touches[0].clientX - g.x;
      const dy = e.touches[0].clientY - g.y;
      if (!g.pris) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return void (g = null);
        if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
        g.pris = true;
        g.els = contenu(g.zone, g.r);
      }
      // Plus rien de ce côté : la page résiste.
      poser(g.els, voisin(g.r, dx < 0 ? 1 : -1) ? dx * 0.7 : dx * 0.15);
    };
    const fin = (e: TouchEvent) => {
      const f = g;
      g = null;
      if (!f?.pris) return;
      const dx = (e.changedTouches[0]?.clientX ?? f.x) - f.x;
      const sens = dx < 0 ? 1 : -1;
      const b = e.type === "touchcancel" ? undefined : voisin(f.r, sens);
      const assez = Math.abs(dx) > 70 || (Math.abs(dx) > 30 && Date.now() - f.t < 260);
      if (!b || !assez) {
        const de = f.els.map((x) => x.style.transform);
        poser(f.els, null);
        if (animer()) f.els.forEach((x, i) => x.animate([{ transform: de[i] }, { transform: "none" }], { duration: 180, easing: "ease-out" }));
        return;
      }
      b.click();
      // React a affiché l'onglet voisin : il arrive du côté où on glisse, et son nom se place au milieu.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          poser(f.els, null);
          const r = f.zone.isConnected ? rangee(f.zone) : undefined;
          if (!r) return;
          centrer(r);
          if (animer()) contenu(f.zone, r).forEach((x) => x.animate([{ transform: `translateX(${sens * 90}px)`, opacity: 0.3 }, { transform: "none", opacity: 1 }], { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" }));
        }),
      );
    };
    // Toucher un onglet le remet aussi au milieu.
    const touche = (e: MouseEvent) => {
      const r = (e.target as HTMLElement).closest?.(".tel-puce") && (e.target as HTMLElement).closest<HTMLElement>("[data-glisse]");
      if (r) requestAnimationFrame(() => requestAnimationFrame(() => centrer(r)));
    };
    const centrer = (r: HTMLElement) => {
      const b = r.querySelector<HTMLElement>(".tel-puce-on");
      if (b) r.scrollTo({ left: b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2, behavior: animer() ? "smooth" : "auto" });
    };
    const o = { passive: true } as const;
    document.addEventListener("touchstart", debut, o);
    document.addEventListener("touchmove", bouge, o);
    document.addEventListener("touchend", fin, o);
    document.addEventListener("touchcancel", fin, o);
    document.addEventListener("click", touche);
    return () => {
      document.removeEventListener("touchstart", debut);
      document.removeEventListener("touchmove", bouge);
      document.removeEventListener("touchend", fin);
      document.removeEventListener("touchcancel", fin);
      document.removeEventListener("click", touche);
    };
  }, []);
}
