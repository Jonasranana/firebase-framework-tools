import table from "@/lib/plafonds.json";

// ─────────────────────────────────────────────────────────────────────────
// Plafonds de revenus (revenu fiscal de référence) des profils Bleu, Jaune et Violet : seule règle pour le site et le CRM.
// Les chiffres sont dans plafonds.json, une table par année ; functions/plafonds.json en est la copie exacte pour le
// serveur (vérifié par functions/plafonds.test.js). La table change toute seule au 1er janvier, heure de Paris.
// 2027 : arrêté du 17/12/2026 (JO du 27/12), pour les devis signés à partir du 1er janvier 2027.
// L'année suivante : ajouter sa table dans les deux fichiers ; sans elle, la dernière connue reste.
// ─────────────────────────────────────────────────────────────────────────
export type Region = "idf" | "hors";
export type Seuils = [number, number, number];
type Table = Record<string, Record<Region, { base: number[][]; plus: number[] }>>;
const TABLES = table as Table;
const ANNEES = Object.keys(TABLES).sort();

export const IDF_DEPTS = ["75", "77", "78", "91", "92", "93", "94", "95"];

const PARIS = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" });
let vu = { minute: 0, jour: "" };
/** Le jour qu'il est à Paris (gardé une minute : lu pour chaque ligne du tableau). */
const aujourdhui = () => {
  const minute = Math.floor(Date.now() / 60000);
  if (vu.minute !== minute) vu = { minute, jour: PARIS.format(new Date()) };
  return vu.jour;
};

/** L'année des plafonds à appliquer. `jour` (AAAA-MM-JJ) : date de signature du devis ; sans elle, aujourd'hui. */
export const anneePlafonds = (jour?: string) => {
  const a = (jour || aujourdhui()).slice(0, 4);
  return ANNEES.filter((x) => x <= a).pop() ?? ANNEES[0];
};
export const supplement = (region: Region, jour?: string) => TABLES[anneePlafonds(jour)][region].plus as Seuils;
/** Plafonds [Bleu, Jaune, Violet] d'un foyer ; au-delà de 5 personnes, un supplément par personne. */
export const seuils = (region: Region, foyer: number, jour?: string): Seuils => {
  const n = Math.max(1, Math.round(foyer) || 1);
  const { base, plus } = TABLES[anneePlafonds(jour)][region];
  return base[Math.min(n, 5) - 1].map((v, i) => v + Math.max(0, n - 5) * plus[i]) as Seuils;
};
