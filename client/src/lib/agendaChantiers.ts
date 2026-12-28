import { TOTALS_VIEWERS, type Lead } from "@/lib/crm";
import { isSigne, peutPoser } from "@/lib/chantiers";

// Les rendez-vous de chantier d'un client, lus dans sa fiche : pour « Ma journée » du planning de l'appli.
export type Chantier = { l: Lead; type: "vt" | "pose" | "depot" | "paiement"; nom: string; hex: string; ymd: string; heure: string; alerte: boolean };

const TYPES = [
  { type: "vt", nom: "Pré-visite", hex: "#0b78a8", date: "dateVt", heure: "heureVt" },
  { type: "pose", nom: "Pose", hex: "#7c3aed", date: "datePose", heure: "heurePose" },
  { type: "depot", nom: "Dépôt MaPrimeRénov'", hex: "#64748b", date: "dateDepotMpr", heure: "" },
  { type: "paiement", nom: "Paiement prévu", hex: "#64748b", date: "datePaiementPrevue", heure: "" },
] as const;

/** Mêmes clients que le calendrier de l'ordinateur : signés, posés, ou avec une pose programmée. */
export function chantiersDe(tous: Lead[], email: string): Chantier[] {
  const admin = TOTALS_VIEWERS.includes(email.toLowerCase());
  const out: Chantier[] = [];
  for (const l of tous) {
    const fini = l.fields.pipeline === "Installé";
    if (l.deletedAt || !(isSigne(l) || l.fields.datePose || fini || l.fields.pipeline === "Pose programmée")) continue;
    for (const t of TYPES) {
      const ymd = String(l.fields[t.date] ?? "").slice(0, 10);
      if (!ymd || (t.type === "paiement" && !admin)) continue;
      const pose = t.type === "pose";
      out.push({ l, type: t.type, nom: pose && fini ? "Installé" : t.nom, hex: t.hex, ymd, heure: t.heure ? String(l.fields[t.heure] ?? "").trim() : "", alerte: pose && !fini && !peutPoser(l) });
    }
  }
  return out;
}
