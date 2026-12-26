// ─────────────────────────────────────────────────────────────────────────
// Accord du visiteur pour le suivi publicitaire de Meta (Pixel).
// Rien n'est chargé ni envoyé à Meta tant que le visiteur n'a pas touché « Accepter ».
//   • choix gardé 6 mois sur l'appareil (ip5-accord-pub), modifiable à tout moment
//     (« Gérer mes cookies » en bas du site, et page Confidentialité) ;
//   • avant la réponse, les événements attendent en mémoire : envoyés si la personne accepte
//     pendant sa visite, effacés si elle refuse ;
//   • jamais sur le CRM ni sur les pages personnelles (leur adresse contient un lien secret).
// Le serveur respecte aussi ce choix : champ accordPub de la demande (voir functions/metaCapi.js).
// ─────────────────────────────────────────────────────────────────────────
import { garderPub, oublierPub } from "./pubOrigine";

// « IP5 Énergie », puis « IP5 Énergie - site » : chaque événement est envoyé aux deux.
const PIXELS = ["1241790268079116", "2258957188215331"];
const CLE = "ip5-accord-pub";
const DUREE = 182 * 86400000;
const PAGES_SANS_SUIVI = /^\/(admin|outil-devis|espace-pro|poseur|suivi|creneau|mon-espace|gonflage-signature|desinscription|avis|marges-)/;
export const EVT_ACCORD = "ip5:accord-pub";
export const EVT_REGLER = "ip5:regler-accord-pub";

export type Accord = "oui" | "non" | "";
/* eslint-disable @typescript-eslint/no-explicit-any */
let memoire: Accord = "";
let charge = false;
let attente: [string, Record<string, string>][] = [];

// Site ouvert depuis l'appli Apple du CRM (?appli=1, ajouté par ios-crm) : ni Pixel ni question sur les cookies, jusqu'à la fermeture.
const DEPUIS_APPLI = (() => {
  try {
    if (new URLSearchParams(window.location.search).get("appli") === "1") sessionStorage.setItem("ip5-depuis-appli", "1");
    return sessionStorage.getItem("ip5-depuis-appli") === "1";
  } catch {
    return /[?&]appli=1/.test(window.location.search);
  }
})();

export const pageSuivie = (chemin = window.location.pathname) => !DEPUIS_APPLI && !PAGES_SANS_SUIVI.test(chemin);

export function accordPub(): Accord {
  try {
    const a = JSON.parse(localStorage.getItem(CLE) || "null");
    if (a && (a.v === "oui" || a.v === "non") && Date.now() - a.at < DUREE) return a.v;
  } catch {
    /* stockage bloqué : choix gardé le temps de la visite */
  }
  return memoire;
}

function chargerPixel() {
  if (charge || !pageSuivie()) return;
  charge = true;
  const w = window as any;
  const n: any = (w.fbq = function (...args: unknown[]) {
    if (n.callMethod) n.callMethod(...args);
    else n.queue.push(args);
  });
  w._fbq = n;
  n.push = n;
  n.loaded = true;
  n.version = "2.0";
  n.queue = [];
  PIXELS.forEach((id) => n("init", id));
  n("track", "PageView");
  // Script lourd : chargé une fois la page affichée, les événements patientent dans la file.
  const charger = () => {
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(s);
  };
  const plusTard = () => (w.requestIdleCallback ? w.requestIdleCallback(charger, { timeout: 4000 }) : setTimeout(charger, 1500));
  if (document.readyState === "complete") plusTard();
  else window.addEventListener("load", plusTard, { once: true });
}

// Au démarrage du site.
export function demarrerSuivi() {
  if (accordPub() === "oui") chargerPixel();
}

// Prospect, appel… : envoyé, mis en attente ou ignoré selon le choix du visiteur.
export function signalerMeta(evenement: "Lead" | "Contact", source: string) {
  try {
    if (!pageSuivie()) return;
    const a = accordPub();
    const infos = { content_category: source };
    if (a === "oui") {
      chargerPixel();
      (window as any).fbq?.("track", evenement, infos);
    } else if (!a) {
      attente.push([evenement, infos]);
      // Demande envoyée sans avoir répondu : la question revient sur l'écran « Demande envoyée » (accord-pub.css).
      if (evenement === "Lead") document.documentElement.classList.add("ip5-demande-faite");
    }
  } catch {
    /* le suivi ne doit jamais gêner une demande */
  }
}

const effacerCookies = () => {
  const d = window.location.hostname.split(".").slice(-2).join(".");
  for (const nom of ["_fbp", "_fbc"])
    for (const domaine of ["", `; domain=.${d}`]) document.cookie = `${nom}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domaine}`;
};

export function choisirAccord(v: "oui" | "non") {
  memoire = v;
  try {
    localStorage.setItem(CLE, JSON.stringify({ v, at: Date.now() }));
  } catch {
    /* stockage bloqué */
  }
  if (v === "oui") {
    garderPub();
    chargerPixel();
    attente.forEach(([e, infos]) => (window as any).fbq?.("track", e, infos));
  } else {
    oublierPub();
    effacerCookies();
    // Accord retiré alors que le script de Meta tourne déjà : seule une page rechargée l'arrête vraiment.
    if (charge) window.location.reload();
  }
  attente = [];
  window.dispatchEvent(new Event(EVT_ACCORD));
}
