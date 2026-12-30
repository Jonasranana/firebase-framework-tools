import { useSyncExternalStore } from "react";

// ─────────────────────────────────────────────────────────────────────────
// « WhatsApp avec » (demande de Jonas du 30/12) : sur Android, un téléphone peut avoir WhatsApp et WhatsApp Business, et il
// garde le premier choisi pour tous les liens. Ici chacun choisit : le lien ouvre directement la bonne appli. Même principe
// que « Appeler avec » (lib/appel.ts), appliqué par components/AppelTel.tsx à tous les liens wa.me du CRM sur téléphone.
// Sur iPhone, rien ne change : pas de lien sûr pour choisir entre les deux.
// ─────────────────────────────────────────────────────────────────────────
export type WhatsAppAvec = "normal" | "business" | "demander";
export const WHATSAPPS: { k: WhatsAppAvec; t: string; aide: string }[] = [
  { k: "normal", t: "WhatsApp", aide: "L'appli normale" },
  { k: "business", t: "WhatsApp Business", aide: "L'appli avec le petit « B »" },
  { k: "demander", t: "Me demander à chaque fois", aide: "Je choisis avant chaque message" },
];
const PAQUETS = { normal: "com.whatsapp", business: "com.whatsapp.w4b" };

/** Le choix n'existe que sur Android. */
export const choixPossible = () => /android/i.test(navigator.userAgent);
const CLE = "crm-whatsapp-app";
const lire = (): WhatsAppAvec | "" => {
  try {
    const v = localStorage.getItem(CLE) as WhatsAppAvec;
    return WHATSAPPS.some((a) => a.k === v) ? v : "";
  } catch {
    return "";
  }
};
// Vide = jamais choisi : la question est posée au premier message.
let choix = lire();
const abonnes = new Set<() => void>();
export const lireWhatsApp = () => choix;
export const choisirWhatsApp = (v: WhatsAppAvec) => {
  choix = v;
  try {
    localStorage.setItem(CLE, v);
  } catch {
    /* non essentiel */
  }
  abonnes.forEach((f) => f());
};
export const useWhatsApp = () =>
  useSyncExternalStore((f) => {
    abonnes.add(f);
    return () => abonnes.delete(f);
  }, lireWhatsApp);
export const nomWhatsApp = (v: WhatsAppAvec | "") => WHATSAPPS.find((a) => a.k === v)?.t ?? "Pas encore choisi";

/** « https://wa.me/336…?text=… » → le même message, dans l'appli voulue (Android). */
export const lienAndroid = (url: string, v: "normal" | "business") => {
  const u = new URL(url);
  const tel = u.pathname.replace(/\D/g, "");
  const texte = u.searchParams.get("text");
  const q = [tel && `phone=${tel}`, texte && `text=${encodeURIComponent(texte)}`].filter(Boolean).join("&");
  return `intent://send/?${q}#Intent;scheme=whatsapp;package=${PAQUETS[v]};end`;
};
export const ouvrirAvec = (url: string, v: "normal" | "business") => {
  window.location.href = lienAndroid(url, v);
};

// Un WhatsApp ouvert est noté dans la fiche du client (components/SuiviWhatsApp.tsx). Les messages déjà écrits se notent
// eux-mêmes avec leur nom : ils le signalent ici, pour ne pas être notés deux fois.
const notes = new Map<string, number>();
export const signalerNote = (id: string) => void notes.set(id, Date.now());
export const vientDEtreNote = (id: string) => Date.now() - (notes.get(id) ?? 0) < 3000;

/** Pour un bouton qui ouvre WhatsApp par le code : passe par un vrai lien, donc par le même choix. */
export const ouvrirWhatsApp = (url: string) => {
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener";
  a.dataset.sansNote = ""; // appel par WhatsApp, ou message que l'écran note lui-même
  document.body.appendChild(a);
  a.click();
  a.remove();
};
