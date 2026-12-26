// ─────────────────────────────────────────────────────────────────────────
// Accès de démonstration du CRM (contrôle de l'appli par Apple, captures d'écran).
// Le compte de démo sert seulement à vérifier l'e-mail et le mot de passe : aussitôt après, il est déconnecté
// de Firebase et le CRM travaille sur des clients inventés, gardés dans la mémoire de la page (client/src/demo).
// Il n'a donc aucun droit sur la vraie base, et rien n'y est lu ni écrit. Son mot de passe est créé dans la
// console Firebase : jamais dans ce dépôt, qui est public.
// ─────────────────────────────────────────────────────────────────────────
export const COMPTE_DEMO = "demo@ip5energie.fr";
const CLE = "crm-demo";

const lire = () => {
  try {
    return localStorage.getItem(CLE) === "1";
  } catch {
    return false;
  }
};
// Lu une seule fois : passer d'un mode à l'autre recharge toujours la page.
export const DEMO = lire();

// Copies du menu, des groupes et des colonnes gardées sur l'appareil : jamais mélangées entre la démo et le vrai CRM.
const oublierCopies = () => Object.keys(localStorage).filter((k) => /^crm-(colonnes|groupes|menu|push-token|clients-recents)/.test(k) || /^admin-(page|view)$/.test(k)).forEach((k) => localStorage.removeItem(k));

export function entrerDemo() {
  oublierCopies();
  localStorage.setItem(CLE, "1");
  window.location.reload();
}
export function quitterDemo() {
  oublierCopies();
  localStorage.removeItem(CLE);
  window.location.reload();
}

// Fonctions du serveur et fichiers : les vrais modules Firebase, ou leurs doublures en démonstration.
export const chargerFonctions = async (): Promise<typeof import("firebase/functions")> =>
  DEMO ? ((await import("@/demo/serveur")).fonctions as any) : import("firebase/functions");
export const chargerFichiers = async (): Promise<typeof import("firebase/storage")> =>
  DEMO ? ((await import("@/demo/serveur")).fichiers as any) : import("firebase/storage");
