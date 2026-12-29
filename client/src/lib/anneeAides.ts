// L'année écrite sur le site (« Aides 2027 », « Simulateur d'aides 2027 »…) : celle du jour, à l'heure de Paris.
// Elle change donc toute seule le 1er janvier. Les plafonds de revenus aussi, quand la table
// de l'année est dans lib/plafonds.json (et sa copie functions/plafonds.json).
export const ANNEE_AIDES = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric" }).format(new Date());
