import { useSyncExternalStore } from "react";
import {
  CRM_ARTISANS_COLLECTION,
  CRM_LEADS_COLLECTION,
  artisanFromDoc,
  leadFromDoc,
  type Artisan,
  type Lead,
} from "@/lib/crm";
import { crmFirestore } from "@/lib/crmDb";
import { chrono } from "@/lib/chrono";
import { ecrireCopie, lireCopie } from "@/lib/copieFiches";
import { getEspaceProApp } from "@/lib/espacePro";

// Compte connecté (pour ne jamais montrer la copie d'un autre compte sur le même ordinateur).
async function uidConnecte(): Promise<string> {
  try {
    const app = await getEspaceProApp();
    const { getAuth } = await import("firebase/auth");
    return getAuth(app as any).currentUser?.uid ?? "";
  } catch {
    return "";
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Magasin de données partagé : une seule écoute Firestore par collection,
// quel que soit le nombre d'onglets du CRM qui l'utilisent (Leads, Stats…).
// L'écoute reste active tant qu'au moins un écran s'en sert, puis s'arrête
// juste après (pas de lecture inutile quand on quitte le CRM).
// ─────────────────────────────────────────────────────────────────────────
// partiel : seules les fiches les plus récentes sont arrivées (premier chargement sans cache), la suite arrive.
type State<T> = { data: T[] | null; error: string; partiel?: boolean };

function createStore<T>(collectionName: string, map: (id: string, d: Record<string, any>) => T, premiers = 0, copieCle = "") {
  let state: State<T> = { data: null, error: "" };
  const listeners = new Set<() => void>();
  let cache = new Map<string, T>();
  let unsub: (() => void) | null = null;
  let stopTimer: ReturnType<typeof setTimeout> | null = null;

  const emit = (next: State<T>) => {
    state = next;
    listeners.forEach((l) => l());
  };

  // Copie rapide sur l'appareil (voir copieFiches.ts) : lue dès le départ, en parallèle de Firebase.
  let uid = "";
  let montreCopie = false;
  let minuterieCopie: ReturnType<typeof setTimeout> | null = null;
  let derniereCopie = 0;
  let completRecu = false;
  const garderCopie = (list: T[]) => {
    if (!copieCle || !uid || minuterieCopie) return;
    // Au plus une fois par minute, quand l'ordinateur est libre : écrire la copie ne doit jamais ralentir l'écran.
    const attente = derniereCopie ? Math.max(5_000, 60_000 - (Date.now() - derniereCopie)) : 5_000;
    minuterieCopie = setTimeout(() => {
      minuterieCopie = null;
      const go = () => {
        derniereCopie = Date.now();
        void ecrireCopie(copieCle, uid, state.data ?? list);
      };
      const ric = (window as any).requestIdleCallback as ((f: () => void, o?: { timeout: number }) => void) | undefined;
      if (ric) ric(go, { timeout: 10_000 });
      else go();
    }, attente);
  };

  const start = async () => {
    if (copieCle) {
      void uidConnecte().then(async (u) => {
        uid = u;
        if (!u) return;
        if (completRecu && state.data) garderCopie(state.data);
        const d = await lireCopie<T>(copieCle, u);
        if (!d || state.data !== null || !listeners.size) return;
        montreCopie = true;
        emit({ data: d, error: "" });
        chrono.depuisOuverture("fiches-copie", d.length);
      });
    }
    try {
      const { m, db } = await crmFirestore();
      if (!listeners.size) return; // plus personne n'écoute entre-temps
      const tEcoute = performance.now();
      let premiereReponse = true;
      // Affichage tout de suite : si la liste complète tarde (téléphone sans cache), on montre d'abord
      // les « premiers » documents les plus récents, puis tout le reste dès qu'il arrive.
      let complet = false;
      let stopPartiel: (() => void) | null = null;
      if (premiers > 0) {
        stopPartiel = m.onSnapshot(
          m.query(m.collection(db, collectionName), m.orderBy("createdAt", "desc"), m.limit(premiers)),
          (snap) => {
            // Déjà affiché avec la copie complète : inutile de la remplacer par une liste plus courte.
            if (complet || snap.empty || montreCopie) return;
            emit({ data: snap.docs.map((d) => map(d.id, d.data())), error: "", partiel: true });
            if (collectionName === CRM_LEADS_COLLECTION) chrono.depuisOuverture("fiches-premieres", snap.size);
          },
          () => {},
        );
      }
      const unsubComplet = m.onSnapshot(
        m.query(m.collection(db, collectionName), m.orderBy("createdAt", "desc")),
        (snap) => {
          // On ne retraduit que les documents modifiés : les autres gardent le même objet,
          // ce qui évite de redessiner des milliers de lignes à chaque modification.
          const changed = new Set(snap.docChanges().map((c) => c.doc.id));
          const next = new Map<string, T>();
          const list = snap.docs.map((d) => {
            const old = cache.get(d.id);
            const item = old !== undefined && !changed.has(d.id) ? old : map(d.id, d.data());
            next.set(d.id, item);
            return item;
          });
          cache = next;
          if (premiereReponse && collectionName === CRM_LEADS_COLLECTION) {
            // Chronomètre : temps entre le début de l'écoute et la 1re réponse (depuis la mémoire de l'appareil ou le serveur).
            premiereReponse = false;
            chrono.noter("ecoute-reponse", performance.now() - tEcoute, snap.metadata.fromCache ? "memoire" : "serveur");
          }
          if (!complet) {
            complet = true;
            stopPartiel?.();
            stopPartiel = null;
          }
          emit({ data: list, error: "" });
          completRecu = true;
          garderCopie(list);
          // Chronomètre invisible : arrivée des fiches (depuis le cache de l'appareil, puis depuis le serveur).
          if (collectionName === CRM_LEADS_COLLECTION) {
            chrono.depuisOuverture("fiches-arrivees", list.length);
            if (!snap.metadata.fromCache) chrono.depuisOuverture("fiches-serveur", list.length);
          }
        },
        (e) => {
          console.error(e);
          emit({ data: state.data, error: "Impossible de charger les données. Vérifiez que vous êtes autorisé, puis rechargez la page." });
        },
      );
      unsub = () => {
        unsubComplet();
        stopPartiel?.();
      };
    } catch (e) {
      console.error(e);
      emit({ data: null, error: "Impossible de se connecter à la base de données." });
    }
  };

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (stopTimer) {
        clearTimeout(stopTimer);
        stopTimer = null;
      }
      if (!unsub && listeners.size === 1) start();
      return () => {
        listeners.delete(listener);
        if (!listeners.size) {
          stopTimer = setTimeout(() => {
            unsub?.();
            unsub = null;
          }, 30_000);
        }
      };
    },
    getSnapshot: () => state,
  };
}

const leadsStore = createStore<Lead>(CRM_LEADS_COLLECTION, leadFromDoc, 300, "fiches");
const artisansStore = createStore<Artisan>(CRM_ARTISANS_COLLECTION, artisanFromDoc);

// Fiches actives / fiches à la corbeille, dérivées du même flux (mises en cache
// tant que le flux ne change pas, pour garder une référence stable).
let lastRaw: State<Lead> | null = null;
let lastActive: State<Lead> = { data: null, error: "" };
let lastTrash: State<Lead> = { data: null, error: "" };
const derive = () => {
  const raw = leadsStore.getSnapshot();
  if (raw !== lastRaw) {
    lastRaw = raw;
    lastActive = { data: raw.data ? raw.data.filter((l) => !l.deletedAt) : null, error: raw.error, partiel: raw.partiel };
    lastTrash = { data: raw.data ? raw.data.filter((l) => !!l.deletedAt) : null, error: raw.error };
  }
};
export const useLeads = () =>
  useSyncExternalStore(leadsStore.subscribe, () => (derive(), lastActive));
/** Les fiches déjà chargées, sans s'abonner (au moment d'un clic). */
export const fichesChargees = () => (derive(), lastActive.data ?? []);
export const useTrashedLeads = () =>
  useSyncExternalStore(leadsStore.subscribe, () => (derive(), lastTrash));
export const useArtisans = () => useSyncExternalStore(artisansStore.subscribe, artisansStore.getSnapshot);
