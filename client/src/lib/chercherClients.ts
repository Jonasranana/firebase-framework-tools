import type { Lead } from "@/lib/crm";

// Recherche d'un client, la même partout dans le CRM (barre du haut, Terrain) :
// téléphone (4 chiffres), début des mots du nom, ville, code postal ou e-mail.
export const sansAccent = (s: string) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const chiffres = (s: string) => String(s ?? "").replace(/\D/g, "");

// Texte préparé une seule fois par fiche : la frappe reste fluide avec 2 500 clients.
type Prepare = { nom: string; mots: string[]; ville: string; cp: string; tel: string; mail: string };
const prepares = new WeakMap<Lead, Prepare>();
const preparer = (l: Lead): Prepare => {
  let p = prepares.get(l);
  if (!p) {
    const nom = sansAccent(l.name);
    p = { nom, mots: nom.split(/[\s-]+/), ville: sansAccent(l.city), cp: String(l.postalCode ?? ""), tel: chiffres(l.phone), mail: sansAccent(l.email) };
    prepares.set(l, p);
  }
  return p;
};

export function chercherClients(q: string, clients: Lead[], min = 2, max = 8): Lead[] {
  const t = sansAccent(q.trim());
  if (t.length < min) return [];
  const tc = chiffres(q);
  const mots = t.split(/\s+/).filter(Boolean);
  const res: { l: Lead; score: number }[] = [];
  for (const l of clients) {
    const p = preparer(l);
    let score = -1;
    if (tc.length >= 4 && p.tel.includes(tc)) score = 3;
    else if (mots.every((m) => p.mots.some((w) => w.startsWith(m)))) score = 2;
    else if (mots.every((m) => p.nom.includes(m) || p.ville.startsWith(m) || p.cp.startsWith(m))) score = 1;
    else if (t.length >= 3 && p.mail.includes(t)) score = 0;
    if (score >= 0) res.push({ l, score });
  }
  return res
    .sort((a, b) => b.score - a.score || (a.l.updatedAt < b.l.updatedAt ? 1 : -1))
    .slice(0, max)
    .map((x) => x.l);
}
