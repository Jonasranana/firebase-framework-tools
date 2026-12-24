import LeadsCRM from "./LeadsCRM";
import { estBets } from "@/lib/ficheClient";

// ─────────────────────────────────────────────────────────────────────────
// « Dossiers BETS » : les clients qu'on ne peut pas prendre chez Praimy (déjà une
// pompe à chaleur, non éligibles…) et qu'on envoie chez Betsalel (BETS), qui s'occupe
// ensuite de tout. Suivi volontairement simple : envoyé → visite faite → installé.
// Un client y apparaît dès que, dans Pac Pac, son statut appel est une étiquette BETS,
// son poseur est « BETS » ou son pipeline est « BETSALEL ».
// ─────────────────────────────────────────────────────────────────────────
// Présentation (15/12, « même format que tableau », Jonas) : le vrai tableau de Pac Pac, limité aux
// clients BETS et groupé par étiquette (une étape BETS = un groupe). Mêmes colonnes, mêmes couleurs,
// étiquettes et fiches modifiables comme dans Pac Pac.
const VUE = { filtre: estBets, groupBy: "status" };

export default function DossiersBets({ email }: { email: string; onOpenLead?: (id: string) => void }) {
  return <LeadsCRM key="bets" email={email} vueFixe={VUE} />;
}
