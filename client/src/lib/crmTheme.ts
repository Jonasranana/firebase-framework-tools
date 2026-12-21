import { useCallback, useEffect, useState } from "react";

// Mode sombre du CRM (/admin), demande de Jonas du 14/12. Choix gardé sur l'appareil.
// Méthode : on inverse les couleurs de toute la page (classe `crm-sombre` sur <html>, règles dans index.css),
// puis on remet les photos, vidéos et cartes dans leurs vraies couleurs. Ainsi toutes les pages,
// fenêtres et menus du CRM passent en sombre sans recopier chaque couleur une par une.
// (L'ancien mode sombre « crm-dark », retiré le 3/11, recopiait les couleurs une par une et en oubliait.)
export type Theme = "clair" | "sombre";
const CLE = "crm-sombre";

const lire = (): Theme => {
  try {
    return localStorage.getItem(CLE) === "1" ? "sombre" : "clair";
  } catch {
    return "clair";
  }
};

export function useAdminTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(lire);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("crm-dark", "dark");
    root.classList.toggle("crm-sombre", theme === "sombre");
    return () => root.classList.remove("crm-sombre");
  }, [theme]);
  const basculer = useCallback(() => {
    setTheme((t) => {
      const n: Theme = t === "sombre" ? "clair" : "sombre";
      try {
        localStorage.setItem(CLE, n === "sombre" ? "1" : "0");
      } catch {
        /* non essentiel */
      }
      return n;
    });
  }, []);
  return [theme, basculer];
}
