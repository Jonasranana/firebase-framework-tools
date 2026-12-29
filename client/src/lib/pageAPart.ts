import { createElement, lazy, type ComponentType } from "react";
import { DEMO } from "@/lib/demo";
import { gardeRelue } from "@/lib/garde";
import { preparation } from "@/lib/preparation";

// ─────────────────────────────────────────────────────────────────────────
// Page chargée à part du reste (le CRM démarre plus vite), mais préparée dès que l'appareil se repose : quand on
// l'ouvre, son code est déjà là et elle s'affiche d'un coup, sans écran de chargement (demande de Jonas du 27/12).
// ─────────────────────────────────────────────────────────────────────────
// Une page qui attend longtemps le serveur exporte aussi « avance » : elle lit ses données une première fois et les
// garde (lib/garde.ts), pour ne jamais s'ouvrir vide.
type Module<T> = { default: T; avance?: () => Promise<unknown> };
export type PageAPart<P> = ComponentType<P> & { preparer: () => Promise<Module<unknown>> };

export function pageAPart<P = Record<string, never>>(charger: () => Promise<Module<ComponentType<P>>>): PageAPart<P> {
  type M = Module<ComponentType<P>>;
  let module: M | undefined;
  const preparer = async () => {
    module ??= await charger();
    // Nouvelle version en ligne : la page se recharge (main.tsx), on garde l'écran d'attente jusque-là.
    if (!module && preparation.recharge) await new Promise(() => {});
    return module;
  };
  // Déjà chargée : la réponse est immédiate, React l'affiche sans passer par l'écran d'attente.
  // Échec (réseau coupé) : « Réessayer » repart d'une page neuve, React garde sinon l'échec en mémoire.
  const creer = () =>
    lazy(() =>
      module
        ? ({ then: (ok: (m: M) => void) => ok(module!) } as unknown as Promise<M>)
        : preparer().catch((e) => {
            Page = creer();
            throw e;
          }),
    );
  let Page = creer();
  return Object.assign((props: P) => createElement(Page as unknown as ComponentType<any>, props as object), { preparer }) as PageAPart<P>;
}

/** Attend que l'appareil n'ait plus rien à faire. */
export const repos = () =>
  new Promise<void>((ok) => {
    const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
    if (ric) ric(() => ok(), { timeout: 3000 });
    else setTimeout(ok, 250);
  });

/** Prépare les pages l'une après l'autre, seulement quand l'appareil n'a rien d'autre à faire. */
export async function preparerPages(pages: PageAPart<any>[]) {
  // « Économie de données » activée sur le téléphone : on ne charge que ce qui est demandé.
  if (!DEMO && (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const lectures: (() => Promise<unknown>)[] = [];
  for (const p of pages) {
    await repos();
    preparation.enCours = true;
    const m = await p.preparer().catch(() => null);
    preparation.enCours = false;
    if (m?.avance) lectures.push(m.avance);
  }
  await gardeRelue();
  for (const lire of lectures) {
    await repos();
    await lire().catch(() => {});
  }
}
