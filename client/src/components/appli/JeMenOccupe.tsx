import { useEffect } from "react";
import { Hand } from "lucide-react";
import { type Lead } from "@/lib/crm";
import { quiEcrit } from "@/pages/LeadChat";
import { aPrendre, DEPUIS_NOTIF, prendre, prisPar } from "@/lib/prisEnCharge";
import { dire, vibrer } from "@/lib/telephone";

/** Prend le client, et le dit en bas de l'écran. */
export async function mEnOccuper(l: Lead, email: string) {
  vibrer(14);
  try {
    const autre = await prendre(l.id, email);
    dire(autre ? `${quiEcrit(autre)} s'en occupe déjà` : `C'est noté, vous vous occupez de ${l.name || "ce client"}`);
  } catch (e) {
    console.error(e);
    dire("Pas enregistré. Vérifiez la connexion et réessayez.");
  }
}

/** « Je m'en occupe », ou le nom de la personne qui s'en occupe. Seulement pour un nouveau lead. */
export default function JeMenOccupe({ lead, email }: { lead: Lead; email: string }) {
  // Bouton de la notification du téléphone : la fiche s'ouvre et le client est pris.
  useEffect(() => {
    if (sessionStorage.getItem(DEPUIS_NOTIF) !== lead.id) return;
    sessionStorage.removeItem(DEPUIS_NOTIF);
    if (aPrendre(lead)) void mEnOccuper(lead, email);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead.id]);
  if (!aPrendre(lead)) return null;
  const p = prisPar(lead);
  if (p)
    return (
      <p className="tel-pris" data-pris={p === email ? "moi" : "autre"}>
        <Hand size={17} strokeWidth={2.3} /> {p === email ? "Vous vous en occupez" : `${quiEcrit(p)} s'en occupe`}
      </p>
    );
  return (
    <button type="button" data-prendre="" onClick={() => void mEnOccuper(lead, email)} className="tel-prendre">
      <Hand size={18} strokeWidth={2.3} /> Je m'en occupe
    </button>
  );
}
