// Copie rapide des fiches sur l'appareil (demande de Jonas du 14/12 : « booster la rapidité du CRM »).
// Le chronomètre montrait que Firebase met de 0,5 à 5 s à relire les fiches déjà gardées sur l'appareil.
// On garde donc, en plus, une copie toute simple (un seul bloc de texte dans IndexedDB), lue en ~0,1 s :
// le tableau s'affiche tout de suite avec elle, puis les fiches à jour de Firebase la remplacent.
// La copie est effacée à la déconnexion. Elle n'est jamais utilisée pour écrire : seulement pour afficher.

const BASE = "ip5-crm-copie";
const MAGASIN = "k";
const VERSION = 1; // à augmenter si la forme d'une fiche change (l'ancienne copie est alors ignorée)

type Copie<T> = { v: number; uid: string; at: number; data: T[] };

function ouvrir(): Promise<IDBDatabase> {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}

// Les dates Firestore (Timestamp) deviennent du texte : une copie ne doit contenir que du simple.
const simple = (_k: string, v: unknown) =>
  v && typeof v === "object" && typeof (v as { toDate?: unknown }).toDate === "function"
    ? (v as { toDate: () => Date }).toDate().toISOString()
    : v;

export async function lireCopie<T>(cle: string, uid: string): Promise<T[] | null> {
  try {
    if (typeof indexedDB === "undefined" || !uid) return null;
    const db = await ouvrir();
    const texte = await new Promise<string | undefined>((ok, ko) => {
      const r = db.transaction(MAGASIN, "readonly").objectStore(MAGASIN).get(cle);
      r.onsuccess = () => ok(r.result as string | undefined);
      r.onerror = () => ko(r.error);
    });
    db.close();
    if (!texte) return null;
    const c = JSON.parse(texte) as Copie<T>;
    // Copie d'un autre compte, trop vieille (7 jours) ou d'une ancienne version : on ne s'en sert pas.
    if (c.v !== VERSION || c.uid !== uid || Date.now() - c.at > 7 * 86400000 || !Array.isArray(c.data)) return null;
    return c.data;
  } catch {
    return null;
  }
}

export async function ecrireCopie<T>(cle: string, uid: string, data: T[]): Promise<void> {
  try {
    if (typeof indexedDB === "undefined" || !uid) return;
    const texte = JSON.stringify({ v: VERSION, uid, at: Date.now(), data } satisfies Copie<T>, simple);
    const db = await ouvrir();
    await new Promise<void>((ok, ko) => {
      const t = db.transaction(MAGASIN, "readwrite");
      t.objectStore(MAGASIN).put(texte, cle);
      t.oncomplete = () => ok();
      t.onerror = () => ko(t.error);
    });
    db.close();
  } catch {
    /* pas grave : la prochaine ouverture passera par Firebase, comme avant */
  }
}

export function effacerCopies(): Promise<void> {
  return new Promise((ok) => {
    try {
      const r = indexedDB.deleteDatabase(BASE);
      r.onsuccess = r.onerror = r.onblocked = () => ok();
    } catch {
      ok();
    }
  });
}
