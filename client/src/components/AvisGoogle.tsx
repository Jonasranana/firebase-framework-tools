import { ChevronRight } from "lucide-react";
import { noterMot } from "@/components/appli/actions";
import { avisDemande, lienMot, motsPour, peutDonnerAvis } from "@/lib/motsWhatsApp";
import type { Lead } from "@/lib/crm";

// « Demander un avis Google » (demande de Jonas du 27/12) : un geste, WhatsApp s'ouvre sur le client avec le petit mot
// et le lien de la fiche Google déjà écrits. Sur la fiche des clients signés, posés, et des anciens clients LED.

export const LogoGoogle = ({ taille = 22 }: { taille?: number }) => (
  <svg data-garder-couleurs="" width={taille} height={taille} viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

const quand = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

export default function AvisGoogle({ lead, email, appli }: { lead: Lead; email: string; appli?: boolean }) {
  const mot = peutDonnerAvis(lead) ? motsPour(lead, email).find((m) => m.k === "avis") : undefined;
  if (!mot) return null;
  const deja = avisDemande(lead);
  const lien = { href: lienMot(lead, mot), target: "_blank", rel: "noreferrer", "data-avis-google": "", onClick: () => void noterMot(lead, mot, email) };
  if (appli)
    return (
      <a {...lien} className="tel-avis">
        <i>
          <LogoGoogle taille={24} />
        </i>
        <span>
          {deja ? "Avis Google demandé" : "Demander un avis Google"}
          <small>{deja ? `Le ${quand(deja)}. Redemander ?` : "Message WhatsApp déjà écrit"}</small>
        </span>
        <ChevronRight size={19} strokeWidth={2.2} />
      </a>
    );
  return (
    <a {...lien} title={deja ? `Déjà demandé le ${quand(deja)}` : "WhatsApp s'ouvre avec le message déjà écrit"} className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#dfe5ee] bg-white px-3 py-2.5 text-sm font-bold text-gray-800 hover:bg-[#f6f8fb]">
      <LogoGoogle taille={16} /> {deja ? `Avis demandé le ${new Date(deja).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })}` : "Demander un avis"}
    </a>
  );
}
