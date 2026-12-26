// Fausse base de données de la démonstration : même façon de s'en servir que Firestore (la partie utilisée par le CRM),
// mais tout reste dans la mémoire de la page. Recharger la page remet les clients inventés du départ.
import { DEPART } from "./clients";

type Doc = Record<string, any>;
type Ref = { type: "doc"; path: string; id: string };
type Req = { type: "col"; path: string; filtres: [string, string, any][]; tri: [string, string][]; max: number; apres?: string };

const op = (nom: string, v?: any) => ({ __op: nom, v });
const estOp = (x: any): x is { __op: string; v: any } => !!x && typeof x === "object" && "__op" in x;
const estSimple = (x: any) => !!x && typeof x === "object" && Object.getPrototypeOf(x) === Object.prototype && !estOp(x);

export class Timestamp {
  constructor(private ms: number) {}
  static now = () => new Timestamp(Date.now());
  static fromDate = (d: Date) => new Timestamp(+d);
  static fromMillis = (n: number) => new Timestamp(n);
  toMillis = () => this.ms;
  toDate = () => new Date(this.ms);
  get seconds() {
    return Math.floor(this.ms / 1000);
  }
}

const docs = new Map<string, Doc>();
for (const [path, d] of Object.entries(DEPART((ms) => new Timestamp(ms)))) docs.set(path, d);
const ecoutes = new Set<() => void>();
const prevenir = () => queueMicrotask(() => ecoutes.forEach((f) => f()));

const pareil = (a: any, b: any) => a === b || JSON.stringify(a) === JSON.stringify(b);
function valeur(v: any, avant: any): any {
  if (estOp(v)) {
    if (v.__op === "date") return Timestamp.now();
    if (v.__op === "plus") return Number(avant ?? 0) + v.v;
    if (v.__op === "ajouter") return [...(avant ?? []), ...v.v.filter((x: any) => !(avant ?? []).some((y: any) => pareil(x, y)))];
    if (v.__op === "enlever") return (avant ?? []).filter((y: any) => !v.v.some((x: any) => pareil(x, y)));
    return undefined;
  }
  if (Array.isArray(v)) return v.map((x) => valeur(x, undefined));
  if (estSimple(v)) return fusion({}, v);
  return v;
}
// Fusion en profondeur (setDoc … { merge: true }).
function fusion(avant: Doc, patch: Doc): Doc {
  const r = { ...avant };
  for (const [k, v] of Object.entries(patch)) {
    const n = estSimple(v) && estSimple(r[k]) ? fusion(r[k], v) : valeur(v, r[k]);
    if (n === undefined) delete r[k];
    else r[k] = n;
  }
  return r;
}
// updateDoc : « fields.surface » modifie une seule valeur.
function modifier(avant: Doc, patch: Doc): Doc {
  const r = { ...avant };
  for (const [chemin, v] of Object.entries(patch)) {
    const cles = chemin.split(".");
    let o = r;
    for (const k of cles.slice(0, -1)) o = o[k] = { ...(o[k] ?? {}) };
    const k = cles[cles.length - 1]!;
    const n = valeur(v, o[k]);
    if (n === undefined) delete o[k];
    else o[k] = n;
  }
  return r;
}

const lireChamp = (d: Doc, k: string) => k.split(".").reduce((o: any, x) => o?.[x], d);
const nombre = (v: any) => (v instanceof Timestamp ? v.toMillis() : v instanceof Date ? +v : v);
const garde = (d: Doc, [k, o, v]: [string, string, any]) => {
  const a = nombre(lireChamp(d, k));
  const b = nombre(v);
  if (o === "in") return v.includes(a);
  if (o === "array-contains") return Array.isArray(a) && a.includes(b);
  if (o === "==") return a === b;
  if (o === "!=") return a !== undefined && a !== b;
  if (a === undefined || a === null) return false;
  return o === ">=" ? a >= b : o === ">" ? a > b : o === "<=" ? a <= b : o === "<" ? a < b : true;
};

const ref = (path: string): Ref => ({ type: "doc", path, id: path.split("/").pop()! });
const photoDoc = (path: string, d = docs.get(path)) => ({ id: ref(path).id, ref: ref(path), exists: () => !!d, data: () => d, get: (k: string) => lireChamp(d ?? {}, k), metadata: { fromCache: false, hasPendingWrites: false } });

function chercher(q: Req) {
  let l = Array.from(docs).filter(([p, d]) => p.slice(0, p.lastIndexOf("/")) === q.path && q.filtres.every((f) => garde(d, f)));
  for (const [k, sens] of [...q.tri].reverse())
    l = l.filter(([, d]) => lireChamp(d, k) !== undefined).sort(([, a], [, b]) => {
      const x = nombre(lireChamp(a, k));
      const y = nombre(lireChamp(b, k));
      return (x < y ? -1 : x > y ? 1 : 0) * (sens === "desc" ? -1 : 1);
    });
  if (q.apres) l = l.slice(l.findIndex(([p]) => p === q.apres) + 1);
  return l.slice(0, q.max);
}

function photo(q: Req, avant?: Map<string, Doc>) {
  const l = chercher(q);
  const liste = l.map(([p, d]) => photoDoc(p, d));
  const changes = [
    ...l.filter(([p, d]) => avant?.get(p) !== d).map(([p, d]) => ({ type: avant?.has(p) ? "modified" : "added", doc: photoDoc(p, d) })),
    ...Array.from(avant ?? new Map<string, Doc>()).filter(([p]) => !l.some(([x]) => x === p)).map(([p, d]) => ({ type: "removed", doc: photoDoc(p, d) })),
  ];
  return { docs: liste, size: liste.length, empty: !liste.length, forEach: (f: (d: any) => void) => liste.forEach(f), docChanges: () => changes, metadata: { fromCache: false, hasPendingWrites: false } };
}

const neuf = () => Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12);
const chemin = (a: any, p: string[]) => [a?.path, ...p].filter(Boolean).join("/");
const doc = (a: any, ...p: string[]) => ref(p.length ? chemin(a, p) : `${a.path}/${neuf()}`);
const collection = (a: any, ...p: string[]): Req => ({ type: "col", path: chemin(a, p), filtres: [], tri: [], max: Infinity });

const ecrire = (r: Ref, d: Doc, o?: { merge?: boolean }) => void docs.set(r.path, fusion(o?.merge ? docs.get(r.path) ?? {} : {}, d));
const changer = (r: Ref, d: Doc) => {
  if (!docs.has(r.path)) throw Object.assign(new Error("Fiche introuvable."), { code: "not-found" });
  docs.set(r.path, modifier(docs.get(r.path)!, d));
};

const setDoc = async (r: Ref, d: Doc, o?: { merge?: boolean }) => (ecrire(r, d, o), prevenir());
const updateDoc = async (r: Ref, d: Doc) => (changer(r, d), prevenir());
const deleteDoc = async (r: Ref) => (docs.delete(r.path), prevenir());

const m = {
  doc,
  collection,
  query: (q: Req, ...c: ((q: Req) => Req)[]) => c.reduce((a, f) => f(a), q),
  where: (k: string, o: string, v: any) => (q: Req): Req => ({ ...q, filtres: [...q.filtres, [k, o, v]] }),
  orderBy: (k: string, sens = "asc") => (q: Req): Req => ({ ...q, tri: [...q.tri, [k, sens]] }),
  limit: (max: number) => (q: Req): Req => ({ ...q, max }),
  startAfter: (d: any) => (q: Req): Req => ({ ...q, apres: d.ref.path }),
  getDoc: async (r: Ref) => photoDoc(r.path),
  getDocs: async (q: Req) => photo(q),
  getAggregateFromServer: async (q: Req, quoi: Record<string, any>) => {
    const l = chercher(q);
    return { data: () => Object.fromEntries(Object.entries(quoi).map(([k, x]) => [k, x.v ? l.reduce((n, [, d]) => n + Number(d[x.v] ?? 0), 0) : l.length])) };
  },
  count: () => op("compter"),
  sum: (k: string) => op("somme", k),
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc: async (q: Req, d: Doc) => {
    const r = doc(q);
    await setDoc(r, d);
    return r;
  },
  writeBatch: () => {
    const l: (() => void)[] = [];
    return { set: (...a: Parameters<typeof ecrire>) => l.push(() => ecrire(...a)), update: (...a: Parameters<typeof changer>) => l.push(() => changer(...a)), delete: (r: Ref) => l.push(() => docs.delete(r.path)), commit: async () => (l.forEach((f) => f()), prevenir()) };
  },
  onSnapshot: (q: Ref | Req, ...a: any[]) => {
    const suite = a.find((x) => typeof x === "function") as (s: any) => void;
    let avant: any;
    let fini = false;
    const voir = () => {
      if (fini) return;
      if (q.type === "doc") {
        const d = docs.get(q.path);
        if (avant && avant.d === d) return;
        avant = { d };
        return suite(photoDoc(q.path, d));
      }
      const l = chercher(q);
      if (avant && avant.size === l.length && l.every(([p, d]) => avant.get(p) === d)) return;
      const s = photo(q, avant);
      avant = new Map(l);
      suite(s);
    };
    ecoutes.add(voir);
    queueMicrotask(voir);
    return () => {
      fini = true;
      ecoutes.delete(voir);
    };
  },
  serverTimestamp: () => op("date"),
  increment: (n: number) => op("plus", n),
  arrayUnion: (...v: any[]) => op("ajouter", v),
  arrayRemove: (...v: any[]) => op("enlever", v),
  deleteField: () => op("effacer"),
  Timestamp,
};

export const baseDemo = { m: m as unknown as typeof import("firebase/firestore"), db: {} as any };
export const ajouterNote = (id: string, note: Doc) => updateDoc(ref(`crm_leads/${id}`), { notes: op("ajouter", [{ id: neuf(), at: new Date().toISOString(), ...note }]), updatedAt: op("date") });
