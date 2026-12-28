import { useEffect } from "react";
import { majTel } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// « Alors, avec Martine ? » : quand on revient dans l'appli après avoir appelé un client, on lui demande comment ça
// s'est passé. On sait qu'un appel a eu lieu quand un bouton d'appel a été touché (data-client) et que l'appli est
// passée derrière le téléphone, OnOff ou WhatsApp. Gardé sur l'appareil : l'appli peut être fermée pendant l'appel.
// ─────────────────────────────────────────────────────────────────────────
const CLE = "crm-appel-en-cours";
type Appel = { id: string; a: number; parti?: number };
const lire = (): Appel | null => {
  try {
    return JSON.parse(localStorage.getItem(CLE) ?? "null");
  } catch {
    return null;
  }
};
const garder = (x: Appel | null) => {
  try {
    if (x) localStorage.setItem(CLE, JSON.stringify(x));
    else localStorage.removeItem(CLE);
  } catch {
    /* non essentiel */
  }
};

export function useApresAppel() {
  useEffect(() => {
    const touche = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href^="tel:"][data-client]');
      if (a?.dataset.client) garder({ id: a.dataset.client, a: Date.now() });
    };
    const revenir = () => {
      const x = lire();
      if (!x) return;
      const t = Date.now();
      // Revenu tout de suite (touché par erreur) ou des heures après : on ne demande rien.
      if (t - x.a > 3 * 3600000) return garder(null);
      if (!x.parti || t - x.parti < 4000) return;
      garder(null);
      majTel({ feuille: { k: "apres", id: x.id } });
    };
    const change = () => {
      if (document.visibilityState === "visible") return revenir();
      const x = lire();
      // Le téléphone s'ouvre juste après le toucher ; plus tard, on a quitté l'appli pour autre chose.
      if (x && !x.parti) garder(Date.now() - x.a < 60000 ? { ...x, parti: Date.now() } : null);
    };
    revenir();
    document.addEventListener("click", touche, true);
    document.addEventListener("visibilitychange", change);
    return () => {
      document.removeEventListener("click", touche, true);
      document.removeEventListener("visibilitychange", change);
    };
  }, []);
}
