import { useCallback, useEffect, useRef, useState, type SetStateAction } from "react";
import { ecrireCopie, lireCopie } from "@/lib/copieFiches";
import { DEMO } from "@/lib/demo";

// ─────────────────────────────────────────────────────────────────────────
// Ce que chaque page a lu la dernière fois (demande de Jonas du 27/12 : « éviter les chargements quand je passe de
// page en page »). La page s'ouvre tout de suite avec, puis se met à jour derrière.
// Gardé en mémoire, et sur l'appareil pour la prochaine ouverture, avec les règles de la copie des fiches
// (lib/copieFiches.ts) : lié au compte connecté, 7 jours au plus, effacé à la déconnexion, seulement pour afficher.
// Une page qui attend le serveur utilise useGarde à la place de useState : rien d'autre à faire.
// Si la forme de ce qui est gardé change un jour, changer aussi sa clé : l'ancienne copie sera ignorée.
// ─────────────────────────────────────────────────────────────────────────
type Valeur = { v: unknown; le: number };
const memoire = new Map<string, Valeur>();
let uid = "";
let minuterie: ReturnType<typeof setTimeout> | null = null;
let lecture: Promise<void> | null = null;

const noter = () => {
  if (DEMO || !uid || minuterie) return;
  minuterie = setTimeout(() => {
    minuterie = null;
    const go = () => void ecrireCopie("pages", uid, Array.from(memoire));
    const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
    if (ric) ric(go, { timeout: 10_000 });
    else go();
  }, 4000);
};

/** Au démarrage, une fois connecté : relit ce qui était gardé sur l'appareil. */
export function relireGarde(compte: string) {
  if (DEMO || !compte || lecture) return;
  uid = compte;
  lecture = lireCopie<[string, Valeur]>("pages", compte).then((l) => {
    for (const [k, x] of l ?? []) if (!memoire.has(k) && Date.now() - x.le < 7 * 86400000) memoire.set(k, x);
  });
}

/** À la déconnexion : plus rien en mémoire (la copie de l'appareil part avec celle des fiches). */
export function oublierGarde() {
  if (minuterie) clearTimeout(minuterie);
  minuterie = null;
  lecture = null;
  uid = "";
  memoire.clear();
}

export const aGarde = (cle: string) => memoire.has(cle);
/** Range ce qui a été lu d'avance (« avance » d'une page, lib/pageAPart.ts) : la page l'affichera dès sa première ouverture. */
export const garder = (cle: string, v: unknown) => {
  memoire.set(cle, { v, le: Date.now() });
  noter();
};
/** La copie de l'appareil est relue. */
export const gardeRelue = () => lecture ?? Promise.resolve();
/** Quand cette page a été lue pour la dernière fois (0 : jamais). */
export const dateGarde = (cle: string) => memoire.get(cle)?.le ?? 0;

/** Comme useState, mais la dernière valeur connue est là dès l'ouverture de la page. */
export function useGarde<T>(cle: string, depart: T) {
  const [v, setV] = useState<T>(() => (memoire.has(cle) ? (memoire.get(cle)!.v as T) : depart));
  const depuis = useRef(depart);
  // Page ouverte avant que l'appareil ait fini de relire sa copie.
  useEffect(() => {
    if (memoire.has(cle) || !lecture) return;
    let fini = false;
    void lecture.then(() => !fini && memoire.has(cle) && setV(memoire.get(cle)!.v as T));
    return () => {
      fini = true;
    };
  }, [cle]);
  const poser = useCallback(
    (x: SetStateAction<T>) => {
      const avant = memoire.has(cle) ? (memoire.get(cle)!.v as T) : depuis.current;
      const n = typeof x === "function" ? (x as (a: T) => T)(avant) : x;
      memoire.set(cle, { v: n, le: Date.now() });
      noter();
      setV(n);
    },
    [cle],
  );
  return [v, poser] as const;
}
