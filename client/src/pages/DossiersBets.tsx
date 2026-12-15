import LeadsCRM from "./LeadsCRM";
import type { Lead } from "@/lib/crm";

// ─────────────────────────────────────────────────────────────────────────
// « Dossiers BETS » : les clients qu'on ne peut pas prendre chez Praimy (déjà une
// pompe à chaleur, non éligibles…) et qu'on envoie chez Betsalel (BETS), qui s'occupe
// ensuite de tout. Suivi volontairement simple : envoyé → visite faite → installé.
// Un client y apparaît dès que, dans Pac Pac, son statut appel est une étiquette BETS,
// son poseur est « BETS » ou son pipeline est « BETSALEL ».
// ─────────────────────────────────────────────────────────────────────────
const ETAPES_BETS = [
  { key: "en_cours_bets", label: "1. Envoyé chez BETS", hex: "#66ccff" },
  { key: "vt_faite_bets", label: "2. Visite faite par BETS", hex: "#216edf" },
  { key: "installer_bets", label: "3. Installé par BETS", hex: "#037f4c" },
];
const estBets = (l: Lead) =>
  !l.deletedAt &&
  (l.board || "leads") === "leads" &&
  (ETAPES_BETS.some((e) => e.key === l.status) || l.fields.poseur === "BETS" || l.fields.pipeline === "BETSALEL");

// Présentation (15/12, « même format que tableau », Jonas) : le vrai tableau de Pac Pac, limité aux
// clients BETS et groupé par étiquette (une étape BETS = un groupe). Mêmes colonnes, mêmes couleurs,
// étiquettes et fiches modifiables comme dans Pac Pac.
const VUE = { filtre: estBets, groupBy: "status" };

export default function DossiersBets({ email }: { email: string; onOpenLead?: (id: string) => void }) {
  return <LeadsCRM key="bets" email={email} vueFixe={VUE} />;
}
