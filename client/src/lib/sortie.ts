import { useCallback, useEffect, useRef, useState } from "react";

// Appli du téléphone : un écran ou une feuille part en glissant avant de disparaître vraiment.
export function useSortie(onFin: () => void, duree = 200) {
  const [part, setPart] = useState(false);
  const fin = useRef(onFin);
  fin.current = onFin;
  const minuterie = useRef<number>();
  useEffect(() => () => clearTimeout(minuterie.current), []);
  const fermer = useCallback(() => {
    if (minuterie.current) return;
    const vite = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPart(true);
    minuterie.current = window.setTimeout(() => fin.current(), vite ? 0 : duree);
  }, [duree]);
  return { part, fermer };
}
