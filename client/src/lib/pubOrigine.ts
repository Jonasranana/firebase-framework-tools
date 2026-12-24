// ─────────────────────────────────────────────────────────────────────────
// D'où vient le visiteur ? On lit les paramètres de la pub présents dans le lien
// (utm_source / utm_campaign / utm_content / utm_term, ou fbclid de Facebook)
// pour les joindre à sa demande. Gardés en mémoire le temps de la page ; gardés
// 30 jours sur l'appareil seulement si le visiteur a accepté (voir accordPub.ts).
// Dans Meta (Gestionnaire de publicités → Paramètres d'URL) :
//   utm_source=facebook&utm_medium=paid&utm_campaign={{campaign.name}}&utm_content={{ad.name}}&utm_term={{adset.name}}
// ─────────────────────────────────────────────────────────────────────────
const CLE = "ip5-pub";
const DUREE = 30 * 86400000;
export type PubOrigine = { source: string; campagne: string; annonce: string; ensemble: string; page: string };

const net = (v: string | null) => String(v ?? "").trim().slice(0, 120);
let visite: PubOrigine | null = null;

export function notePub(accepte: boolean) {
  try {
    const q = new URLSearchParams(window.location.search);
    const source = net(q.get("utm_source")) || (q.get("fbclid") ? "facebook" : "");
    const campagne = net(q.get("utm_campaign"));
    const annonce = net(q.get("utm_content"));
    const ensemble = net(q.get("utm_term"));
    if (source || campagne || annonce) visite = { source, campagne, annonce, ensemble, page: window.location.pathname.slice(0, 60) };
    if (accepte) garderPub();
    else localStorage.removeItem(CLE);
  } catch {
    /* jamais bloquant */
  }
}

export function garderPub() {
  try {
    if (visite) localStorage.setItem(CLE, JSON.stringify({ ...visite, at: Date.now() }));
  } catch {
    /* stockage bloqué */
  }
}

export function oublierPub() {
  try {
    localStorage.removeItem(CLE);
  } catch {
    /* stockage bloqué */
  }
}

export function pubOrigine(): PubOrigine | null {
  if (visite) return visite;
  try {
    const p = JSON.parse(localStorage.getItem(CLE) || "null");
    if (!p || typeof p.at !== "number" || Date.now() - p.at > DUREE) return null;
    return { source: net(p.source), campagne: net(p.campagne), annonce: net(p.annonce), ensemble: net(p.ensemble), page: net(p.page) };
  } catch {
    return null;
  }
}
