// ─────────────────────────────────────────────────────────────────────────
// « Nos poseurs » (demande de Jonas du 23/12) : on ajoute des clients, on choisit quel poseur
// y va et quelle semaine ; le calcul (lib/tourneesLoan.ts) met les jours dans le bon ordre, les
// nuits et le coût. Au départ, rien n'est placé : c'est l'équipe qui décide.
// Données : crm_boards/poseurs_planning (l'ancien plan de Loan reste, intact, dans
// crm_boards/tournees_loan ; il n'est plus lu).
// ─────────────────────────────────────────────────────────────────────────
import { PARAMS_DEFAUT, localiser, simuler, volOiseau, type DossierLoan, type Geo, type LigneDossier, type ParamsLoan, type Point, type PrevuLoan, type Resultat, type Tournee } from "@/lib/tourneesLoan";
import type { SimuParams } from "@/lib/margeSimu";

export type Poseur = { id: string; nom: string; ville: string; lat: number; lng: number; couleur: string; prixPose: number };
export const COULEURS_POSEURS = ["#1f4b7f", "#0f9d74", "#c2410c", "#7c3aed", "#be185d", "#0e7490", "#a16207", "#475569"];
export const LOAN: Poseur = { id: "loan", nom: "Loan", ville: "Aix-en-Provence", lat: 43.5297, lng: 5.4474, couleur: COULEURS_POSEURS[0], prixPose: 1200 };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const midi = (s: string) => new Date(`${s}T12:00:00`);
export const plusJours = (s: string, n: number) => {
  const d = midi(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
export const lundiDe = (s: string) => {
  const d = midi(s);
  return plusJours(s, -((d.getDay() + 6) % 7));
};
export const aujourdhui = () => iso(new Date());
// Première semaine proposée : la prochaine qui commence (jamais un jour déjà passé).
export const premierLundi = (auj = aujourdhui()) => (midi(auj).getDay() === 1 ? auj : plusJours(lundiDe(auj), 7));
export const ecartSemaines = (a: string, b: string) => Math.round((midi(b).getTime() - midi(a).getTime()) / (7 * 86400000));

export const ptDe = (geo: Geo | null, d: DossierLoan): Point | null => (d.pos ? { ...d.pos, approx: false } : geo ? localiser(geo, d.cp, d.ville) : null);
export const kmRoute = (a: { lat: number; lng: number }, b: { lat: number; lng: number }, p: ParamsLoan) => Math.round(volOiseau(a, b) * p.coefRoute);
export const place = (d: DossierLoan, poseurs: Poseur[]) => !!d.lundi && poseurs.some((x) => x.id === d.poseurId);
export function plusProche(pt: { lat: number; lng: number }, poseurs: Poseur[], p: ParamsLoan): { poseur: Poseur; km: number } | null {
  let best: { poseur: Poseur; km: number } | null = null;
  for (const x of poseurs) {
    const km = kmRoute(x, pt, p);
    if (!best || km < best.km) best = { poseur: x, km };
  }
  return best;
}

const paramsDe = (p: ParamsLoan, x: Poseur, debut: string): ParamsLoan => ({ ...p, debut, depart: x.ville, departLat: x.lat, departLng: x.lng, primeParPose: x.prixPose, coutJourPose: 0, coutJourRoute: 0, retourWeekend: true });

export type SemainePoseur = { cle: string; poseur: Poseur; lundi: string; tournee: Tournee; lignes: LigneDossier[]; alertes: string[] };

// Le plan : seulement les clients placés à la main, poseur par poseur.
export function calculerPlan(dossiers: DossierLoan[], poseurs: Poseur[], geo: Geo, params: ParamsLoan, simu?: SimuParams): SemainePoseur[] {
  const out: SemainePoseur[] = [];
  for (const x of poseurs) {
    const siens = dossiers.filter((d) => d.poseurId === x.id && d.lundi);
    if (!siens.length) continue;
    const debut = siens.map((d) => lundiDe(d.lundi!)).sort()[0];
    const res: Resultat = simuler(
      siens.map((d) => ({ ...d, inclus: true, fait: false, semaine: ecartSemaines(debut, lundiDe(d.lundi!)) + 1 })),
      geo,
      paramsDe(params, x, debut),
      "auto",
      simu,
    );
    for (const t of res.tournees) {
      if (!t.refs.length) continue;
      const lignes = t.refs.map((r) => res.lignes.find((l) => l.d.ref === r)!).filter(Boolean);
      const lundi = lundiDe(t.debut);
      const alertes: string[] = [];
      const deplaces = lignes.filter((l) => lundiDe(l.d.lundi!) !== lundi);
      if (deplaces.length) alertes.push(`${deplaces.map((l) => l.d.client).join(", ")} : pas de place la semaine choisie, reporté ici`);
      if (t.jours.some((j) => j.heures >= 5)) alertes.push("une journée avec 5 h de route ou plus");
      out.push({ cle: `${x.id}:${lundi}`, poseur: x, lundi, tournee: t, lignes, alertes });
    }
  }
  return out.sort((a, b) => a.lundi.localeCompare(b.lundi) || a.poseur.nom.localeCompare(b.poseur.nom));
}

// « Organiser pour moi » : chaque client à placer va au poseur le plus proche, dans la première
// semaine où il tient avec ses voisins. Ce qui est déjà placé ne bouge pas.
export function organiser(dossiers: DossierLoan[], poseurs: Poseur[], geo: Geo, params: ParamsLoan, simu?: SimuParams): { dossiers: DossierLoan[]; places: number; restent: number } {
  const debut = premierLundi();
  const choix = new Map<string, { poseurId: string; lundi: string }>();
  const attente = dossiers.filter((d) => !place(d, poseurs));
  for (const x of poseurs) {
    const pour = attente.filter((d) => {
      const pt = ptDe(geo, d);
      return pt && plusProche(pt, poseurs, params)?.poseur.id === x.id;
    });
    if (!pour.length) continue;
    const fixes = dossiers.filter((d) => d.poseurId === x.id && d.lundi && lundiDe(d.lundi) >= debut);
    const res = simuler(
      [...fixes.map((d) => ({ ...d, inclus: true, fait: false, semaine: ecartSemaines(debut, lundiDe(d.lundi!)) + 1 })), ...pour.map((d) => ({ ...d, inclus: true, fait: false, semaine: null }))],
      geo,
      paramsDe(params, x, debut),
      "auto",
      simu,
    );
    for (const d of pour) {
      const l = res.lignes.find((y) => y.d.ref === d.ref);
      if (l?.tournee && l.date) choix.set(d.ref, { poseurId: x.id, lundi: lundiDe(l.date) });
    }
  }
  return { dossiers: dossiers.map((d) => (choix.has(d.ref) ? { ...d, ...choix.get(d.ref)! } : d)), places: choix.size, restent: attente.length - choix.size };
}

export const prevusPoseurs = (plan: SemainePoseur[]): PrevuLoan[] =>
  plan.flatMap((s) => s.lignes.filter((l) => l.date).map((l) => ({ date: l.date!, client: l.d.client, ville: l.d.ville, leadId: l.d.leadId, semaine: s.tournee.n, ref: l.d.ref, poseur: s.poseur.nom })));
export { PARAMS_DEFAUT };

// Ce que l'application du poseur affiche (functions/poseurApp.js) : jamais de marge ni de coût.
export type PoseProgramme = { ref: string; leadId: string; client: string; ville: string; cp: string; adresse: string; lat: number | null; lng: number | null; precis: boolean; date: string; jours: number; note: string };
export type Programme = Record<string, PoseProgramme[]>;
export type Suivi = Record<string, { statut: "route" | "arrive" | "termine"; le: string }>;
export const programmeDe = (plan: SemainePoseur[], poseurs: Poseur[]): Programme =>
  Object.fromEntries(
    poseurs.map((x) => [
      x.id,
      plan
        .filter((s) => s.poseur.id === x.id)
        .flatMap((s) => s.lignes.filter((l) => l.date).map((l) => ({ ref: l.d.ref, leadId: l.d.leadId ?? "", client: l.d.client, ville: l.d.ville, cp: l.d.cp, adresse: l.d.adresse ?? "", lat: l.pt?.lat ?? null, lng: l.pt?.lng ?? null, precis: !!l.d.pos, date: l.date!, jours: l.jours, note: l.d.notePoseur ?? "" }))),
    ]),
  );
