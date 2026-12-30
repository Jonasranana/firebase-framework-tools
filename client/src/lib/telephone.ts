import { useEffect, useRef, useSyncExternalStore } from "react";

// ─────────────────────────────────────────────────────────────────────────
// Le CRM sur téléphone (demande de Jonas du 26/12 : « une vraie appli, ultra simple »).
// Ici : version appli / version ordinateur, onglet affiché, demande « nouveau client »,
// bouton retour du téléphone et place prise par le clavier.
// L'écran lui-même est dans components/AppliTelephone.tsx.
// ─────────────────────────────────────────────────────────────────────────

// ── Version ordinateur (dans « Menu ») : la page s'affiche comme sur un grand écran, on zoome au doigt. ──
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

// ── Petit magasin commun à tous les écrans de l'appli ──
export type OngletTel = "jour" | "liste" | "agenda";
/** Feuille du bas ouverte pour un client : son étiquette, son rappel, son dossier, un mot WhatsApp, ou le résultat d'un appel. */
export type FeuilleTel = { k: "etiquette" | "rappel" | "dossier" | "chantier" | "ecrire" | "apres" | "documents" | "groupe"; id: string; /** Dossier : la partie à montrer (« Maison », « Suivi »…). */ ou?: string; /** Étiquette : le bouton touché, pour ouvrir la petite liste juste dessous. */ ancre?: { left: number; top: number; bottom: number; width: number } };
type Etat = {
  onglet: OngletTel;
  /** « + » → « Un client ». */
  nouveau: number;
  /** Écran à onglets affiché : il a son propre haut (components/appli/Pages.tsx). */
  pages: number;
  /** L'écran affiché n'est pas une des quatre pages de la barre du bas : il a la flèche « retour ». */
  recul: boolean;
  /** On touche l'onglet déjà ouvert dans la barre du bas : l'écran remonte en haut. */
  haut: number;
  /** Groupe demandé depuis la recherche : l'écran des clients s'y place. */
  groupe: string;
  /** Groupes limités aux clients d'une personne (recherche → « Clients de »). */
  clientsDe: string;
  /** Onglet du planning : « Ma journée » (rappels), à relancer, à organiser. */
  planning: string;
  /** Jour demandé au planning (notification « Demain : 2 poses »). */
  jour: string;
  feuille: FeuilleTel | null;
  /** « Appeler à la suite » : on choisit le groupe, puis l'écran des appels. */
  serie: "" | "choisir" | "ouverte";
  /** Clients à appeler tout de suite (« Ma journée ») : le nombre rouge de la barre du bas. */
  urgents: number;
  /** Petit message en bas de l'écran, avec « Annuler » si on peut revenir en arrière. */
  message: { t: string; annuler?: () => void } | null;
};
let etat: Etat = { onglet: "jour", nouveau: 0, pages: 0, recul: false, haut: 0, groupe: "", clientsDe: "", planning: "rappels", jour: "", serie: "", urgents: 0, feuille: null, message: null };
const abonnes = new Set<() => void>();
export const majTel = (p: Partial<Etat>) => {
  if ((Object.keys(p) as (keyof Etat)[]).every((k) => etat[k] === p[k])) return;
  etat = { ...etat, ...p };
  abonnes.forEach((f) => f());
};
export const lireTel = () => etat;
const abonner = (f: () => void) => {
  abonnes.add(f);
  return () => void abonnes.delete(f);
};
/** Une seule valeur de l'appli : l'écran ne se redessine que si elle change (ouvrir une feuille ne redessine plus les listes). */
export const useTel = <T,>(lire: (e: Etat) => T): T => useSyncExternalStore(abonner, () => lire(etat));

export const ouvrirFeuille = (k: FeuilleTel["k"], id: string, bouton?: Element, ou?: string) => {
  const r = bouton?.getBoundingClientRect();
  majTel({ feuille: { k, id, ou, ancre: r && { left: r.left, top: r.top, bottom: r.bottom, width: r.width } }, message: null });
};
export const dire = (t: string, annuler?: () => void) => majTel({ message: { t, annuler } });
/** Petite vibration au toucher (Android ; sans effet sur iPhone). */
export const vibrer = (n = 8) => {
  try {
    navigator.vibrate?.(n);
  } catch {
    /* non essentiel */
  }
};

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
/** La flèche en haut à gauche ramène à l'écran d'avant (Jonas, 30/12) : écouté par AppliTelephone. */
export const RECULER = "crm-reculer";
export const reculer = () => {
  vibrer();
  window.dispatchEvent(new Event(RECULER));
};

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
