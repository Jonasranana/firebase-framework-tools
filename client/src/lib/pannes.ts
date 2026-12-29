import { chargerFonctions, DEMO } from "@/lib/demo";
import { getEspaceProApp } from "@/lib/espacePro";
import { PAGE_TITLES } from "@/lib/menuCrm";

// ─────────────────────────────────────────────────────────────────────────
// Une page du CRM plante chez quelqu'un : le serveur est prévenu tout seul, et Jonas reçoit un mail (functions/pannes.js,
// demande du 29/12). Seulement les vraies pannes d'affichage (ErrorBoundary), jamais une coupure de réseau. Rien pour le
// site public ni pour la démo. Ne bloque jamais le CRM.
// ─────────────────────────────────────────────────────────────────────────
export type Panne = { message: string; page: string; pile: string; appareil: string; navigateur: string; le: number };
const ATTENTE = "crm-pannes";
/** Réseau coupé, ou page d'avant une mise en ligne : ce n'est pas une panne. */
const RESEAU = /dynamically imported module|Importing a module script failed|error loading dynamically|Failed to fetch|NetworkError|Load failed|ChunkLoad|network connection|client is offline/i;
const vues = new Set<string>();

const lire = (): Panne[] => {
  try {
    return (JSON.parse(localStorage.getItem(ATTENTE) ?? "[]") as Panne[]).filter((p) => Date.now() - p.le < 7 * 86400000);
  } catch {
    return [];
  }
};
const garder = (l: Panne[]) => {
  try {
    if (l.length) localStorage.setItem(ATTENTE, JSON.stringify(l.slice(-5)));
    else localStorage.removeItem(ATTENTE);
  } catch {
    /* non essentiel */
  }
};

// La page affichée, avec le nom du menu. Sans adresse dans la barre : la liste des clients.
const nomPage = () => {
  let h = location.hash.replace("#", "").split(/[?/]/)[0];
  try { h ||= localStorage.getItem("admin-page") ?? ""; } catch { /* stockage indisponible */ }
  return (PAGE_TITLES as Record<string, string>)[h] ?? (h ? "Un tableau" : "Clients");
};

/** Vrai si la panne est signalée (ou le sera à la prochaine ouverture, sans réseau). */
export function signalerPanne(e: unknown, pile = ""): boolean {
  const message = String((e as Error)?.message ?? e ?? "").slice(0, 300);
  if (DEMO || !location.pathname.startsWith("/admin") || !message || RESEAU.test(message)) return false;
  const page = nomPage();
  // La même page qui replante dans la minute (« Réessayer ») : déjà dit.
  if (vues.has(page + message)) return true;
  vues.add(page + message);
  const html = document.documentElement.classList;
  const panne: Panne = {
    message, page, pile: `${String((e as Error)?.stack ?? "").slice(0, 900)}\n${pile.slice(0, 500)}`, le: Date.now(),
    appareil: /IP5CRM-iOS/.test(navigator.userAgent) ? "iphone" : html.contains("crm-appli") ? "telephone" : "ordinateur",
    navigateur: navigator.userAgent.slice(0, 200),
  };
  garder([...lire(), panne]);
  void envoyerPannes();
  return true;
}

/** Au démarrage du CRM et à chaque panne : envoie ce qui attend. */
export async function envoyerPannes() {
  const l = lire();
  if (DEMO || !l.length || !navigator.onLine) return;
  garder([]);
  try {
    const app = await getEspaceProApp();
    const { getFunctions, httpsCallable } = await chargerFonctions();
    const appel = httpsCallable(getFunctions(app, "europe-west9"), "signalerPanne");
    while (l.length) {
      const { le: _, ...p } = l[0];
      await appel(p);
      l.shift();
    }
  } catch {
    garder([...l, ...lire()]);
  }
}
