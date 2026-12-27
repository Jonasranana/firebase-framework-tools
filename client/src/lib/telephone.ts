import { useEffect, useRef, useSyncExternalStore } from "react";

// ─────────────────────────────────────────────────────────────────────────
// Le CRM sur téléphone (demande de Jonas du 26/12 : « une vraie appli, ultra simple »).
// Ici : version appli / version ordinateur, onglet affiché, demande « nouveau client »,
// bouton retour du téléphone et place prise par le clavier.
// L'écran lui-même est dans components/AppliTelephone.tsx.
// ─────────────────────────────────────────────────────────────────────────

// ── Version ordinateur (dans « Plus ») : la page s'affiche comme sur un grand écran, on zoome au doigt. ──
const CLE_ORDI = "crm-version-ordi";
export const versionOrdi = () => {
  try {
    return localStorage.getItem(CLE_ORDI) === "1";
  } catch {
    return false;
  }
};
// Téléphone ou tablette (un iPad se présente comme un Mac, mais avec un écran tactile).
export const appareilTactile = () =>
  /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const changerVersion = (ordi: boolean) => {
  try {
    localStorage.setItem(CLE_ORDI, ordi ? "1" : "0");
  } catch {
    /* non essentiel */
  }
  window.location.reload();
};
export const poserEcran = (largeur: "ordi" | "appli") => {
  document
    .querySelector('meta[name="viewport"]')
    ?.setAttribute(
      "content",
      largeur === "ordi" ? "width=1180" : "width=device-width, initial-scale=1, maximum-scale=1, minimum-scale=1, user-scalable=no, viewport-fit=cover",
    );
};

// ── Petit magasin commun à la barre du bas et à la page des clients ──
export type OngletTel = "liste" | "agenda";
// `fermer` : on touche la barre du bas, la fiche ouverte par-dessus la liste se ferme.
type Etat = { onglet: OngletTel; retard: number; nouveau: number; fermer: number };
let etat: Etat = { onglet: "liste", retard: 0, nouveau: 0, fermer: 0 };
const abonnes = new Set<() => void>();
export const majTel = (p: Partial<Etat>) => {
  if ((Object.keys(p) as (keyof Etat)[]).every((k) => etat[k] === p[k])) return;
  etat = { ...etat, ...p };
  abonnes.forEach((f) => f());
};
export const lireTel = () => etat;
export const useTel = () =>
  useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    lireTel,
  );

// Fiche simple du téléphone : quand la page des clients est ouverte, c'est elle qui affiche le client.
let ficheSimple: ((id: string) => boolean) | null = null;
export const enregistrerFicheSimple = (f: ((id: string) => boolean) | null) => {
  ficheSimple = f;
};
export const ouvrirFicheSimple = (id: string) => ficheSimple?.(id) ?? false;

// ── Bouton (ou geste) retour du téléphone ──
// Chaque écran ouvert (fiche, bulle, menu…) ajoute un niveau : « retour » ferme le dernier ouvert au lieu
// de quitter l'appli. L'historique du navigateur est remis d'accord juste après chaque changement.
type Niveau = { fermer: () => void };
let niveaux: Niveau[] = [];
let reel = 0;
let enVol = false;
let minuterie: ReturnType<typeof setTimeout> | undefined;
let installe = false;
let adresse: string | null = null;

const niveauDe = () => Number((window.history.state as { niveau?: number } | null)?.niveau ?? 0);
const poserAdresseFinale = () => {
  if (adresse !== null && niveauDe() === 0) {
    window.history.replaceState({ niveau: 0 }, "", adresse);
    adresse = null;
  }
};
function accorder() {
  clearTimeout(minuterie);
  if (enVol) return;
  if (niveaux.length > reel) {
    while (niveaux.length > reel) {
      reel += 1;
      window.history.pushState({ niveau: reel }, "");
    }
    return;
  }
  // Un écran fermé puis un autre ouvert dans la foulée (fiche → bulle) : le niveau sert au suivant.
  if (niveaux.length < reel)
    minuterie = setTimeout(() => {
      const trop = reel - niveaux.length;
      if (trop <= 0) return;
      enVol = true;
      setTimeout(() => (enVol = false), 600);
      window.history.go(-trop);
    }, 80);
}
function installer() {
  if (installe) return;
  installe = true;
  if (!window.history.state) window.history.replaceState({ niveau: 0 }, "");
  reel = niveauDe();
  window.addEventListener("popstate", () => {
    // Adresse changée sans « retour » (notification touchée, appli déjà ouverte : …#planning) : on va à cette page.
    if (!window.history.state) {
      reel = niveaux.length;
      window.history.replaceState({ niveau: reel }, "");
      window.dispatchEvent(new CustomEvent("crm-aller", { detail: { page: window.location.hash.slice(1), board: "" } }));
      return;
    }
    const n = niveauDe();
    reel = n;
    if (enVol) enVol = false;
    else while (niveaux.length > n) niveaux.pop()!.fermer();
    poserAdresseFinale();
    accorder();
  });
}
export function useRetour(actif: boolean, fermer: () => void) {
  const ref = useRef(fermer);
  ref.current = fermer;
  useEffect(() => {
    if (!actif || !document.documentElement.classList.contains("crm-appli")) return;
    installer();
    const n: Niveau = { fermer: () => ref.current() };
    niveaux.push(n);
    accorder();
    return () => {
      const i = niveaux.indexOf(n);
      if (i < 0) return;
      niveaux.splice(i, 1);
      accorder();
    };
  }, [actif]);
}
// Adresse de la page (#planning…) : gardée aussi pour l'entrée du dessous de l'historique.
export function poserAdresse(hash: string) {
  if (niveauDe() > 0) {
    adresse = hash;
    window.history.replaceState(window.history.state, "", hash);
  } else window.history.replaceState({ niveau: 0 }, "", hash);
}

// ── Clavier ouvert : la barre du bas se cache et la bulle tient dans la place qui reste. ──
export function useClavier() {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    if (!vv) return;
    const f = () => {
      const ouvert = window.innerHeight - vv.height > 140;
      root.classList.toggle("crm-clavier", ouvert);
      if (ouvert) {
        root.style.setProperty("--ecran-h", `${Math.round(vv.height)}px`);
        root.style.setProperty("--ecran-y", `${Math.round(vv.offsetTop)}px`);
      } else {
        root.style.removeProperty("--ecran-h");
        root.style.removeProperty("--ecran-y");
      }
    };
    f();
    vv.addEventListener("resize", f);
    vv.addEventListener("scroll", f);
    return () => {
      vv.removeEventListener("resize", f);
      vv.removeEventListener("scroll", f);
      root.classList.remove("crm-clavier");
    };
  }, []);
}

// Pas de zoom au pincement dans l'appli (Safari ignore « user-scalable=no »).
export function useSansZoom() {
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    const deux = (e: TouchEvent) => {
      if (e.touches.length > 1 && !(e.target as Element | null)?.closest?.(".maplibregl-map")) e.preventDefault();
    };
    document.addEventListener("gesturestart", stop);
    document.addEventListener("gesturechange", stop);
    document.addEventListener("touchmove", deux, { passive: false });
    return () => {
      document.removeEventListener("gesturestart", stop);
      document.removeEventListener("gesturechange", stop);
      document.removeEventListener("touchmove", deux);
    };
  }, []);
}
