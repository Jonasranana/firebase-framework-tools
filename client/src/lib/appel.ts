import { useSyncExternalStore } from "react";
import { formatPhone } from "@/lib/crm";
import { ouvrirWhatsApp } from "@/lib/whatsapp";

// ─────────────────────────────────────────────────────────────────────────
// « Appeler avec » (demande de Jonas du 26/12) : chacun choisit ce qu'ouvre le bouton Appeler sur son
// téléphone. Seule règle pour tout le CRM : components/AppelTel.tsx l'applique à tous les liens « tel: ».
// Gardé sur l'appareil : les applis installées ne sont pas les mêmes d'un téléphone à l'autre.
// ─────────────────────────────────────────────────────────────────────────
export type AppelAvec = "phone" | "onoff" | "whatsapp" | "demander";
export const APPELS: { k: AppelAvec; t: string; aide: string }[] = [
  { k: "phone", t: "Mon téléphone", aide: "Avec mon numéro et mon opérateur" },
  { k: "onoff", t: "OnOff Business", aide: "Le numéro est copié, à coller dans OnOff" },
  { k: "whatsapp", t: "WhatsApp", aide: "Ouvre la conversation du client" },
  { k: "demander", t: "Me demander à chaque fois", aide: "Je choisis avant chaque appel" },
];

const CLE = "crm-call-app";
const lire = (): AppelAvec | "" => {
  try {
    const v = localStorage.getItem(CLE) as AppelAvec;
    return APPELS.some((a) => a.k === v) ? v : "";
  } catch {
    return "";
  }
};
// Vide = jamais choisi : la question est posée au premier appel.
let choix = lire();
const abonnes = new Set<() => void>();
export const lireAppel = () => choix;
export const choisirAppel = (v: AppelAvec) => {
  choix = v;
  try {
    localStorage.setItem(CLE, v);
  } catch {
    /* non essentiel */
  }
  abonnes.forEach((f) => f());
};
export const useAppel = () =>
  useSyncExternalStore((f) => {
    abonnes.add(f);
    return () => abonnes.delete(f);
  }, lireAppel);
export const nomAppel = (v: AppelAvec | "") => APPELS.find((a) => a.k === v)?.t ?? "Pas encore choisi";

const android = () => /android/i.test(navigator.userAgent);

/** Appelle ce numéro (« tel:+33… ») avec l'appli choisie ; renvoie le message à afficher, s'il y en a un. */
export async function appelerAvec(v: AppelAvec, tel: string): Promise<string> {
  const chiffres = tel.replace(/\D/g, "");
  if (v === "whatsapp") {
    ouvrirWhatsApp(`https://wa.me/${chiffres}`);
    return "";
  }
  if (v !== "onoff") {
    window.location.href = tel;
    return "";
  }
  // OnOff Business n'a pas de lien connu pour composer un numéro : on le copie, puis on ouvre l'appli (Android).
  const lisible = formatPhone(`+${chiffres}`);
  try {
    await navigator.clipboard.writeText(lisible.replace(/\s/g, ""));
  } catch {
    return `Numéro à composer dans OnOff : ${lisible}`;
  }
  if (!android()) return `${lisible} copié, à coller dans OnOff`;
  window.location.href = `intent://#Intent;package=com.onoffapp.app.b2b;S.browser_fallback_url=${encodeURIComponent("https://play.google.com/store/apps/details?id=com.onoffapp.app.b2b")};end`;
  return `${lisible} copié, à coller dans OnOff`;
}
