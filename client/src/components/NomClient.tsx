import { MapPin, MessageSquare } from "lucide-react";
import { allerPage, lieuxDe, ouvrirClient } from "@/lib/ficheClient";
import type { Lead } from "@/lib/crm";

// Nom d'un client cliquable, le même partout : un clic ouvre sa fiche par-dessus la page,
// la petite bulle ouvre la discussion.
export default function NomClient({ id, nom, className = "", bulle = true }: { id: string; nom: string; className?: string; bulle?: boolean }) {
  return (
    <span className="group/nom inline-flex max-w-full items-center gap-1 align-middle">
      <button
        type="button"
        data-client={id}
        onClick={(e) => {
          e.stopPropagation();
          ouvrirClient(id);
        }}
        title="Ouvrir la fiche"
        className={`min-w-0 truncate text-left underline-offset-2 hover:text-[#1f4b7f] hover:underline ${className}`}
      >
        {nom || "Sans nom"}
      </button>
      {bulle && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            ouvrirClient(id, { bulle: true });
          }}
          title="Ouvrir la bulle"
          aria-label={`Ouvrir la bulle de ${nom}`}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-[#edf2f8] hover:text-[#1f4b7f]"
        >
          <MessageSquare size={13} />
        </button>
      )}
    </span>
  );
}

// « Où est ce client » : ses autres pages dans le CRM, en un clic (fiche et bulle).
export function LieuxClient({ lead, email }: { lead: Lead; email: string }) {
  const lieux = lieuxDe(lead, email);
  if (!lieux.length) return null;
  return (
    <div data-lieux="" className="flex flex-wrap items-center gap-1.5">
      <MapPin size={13} className="shrink-0 text-gray-400" />
      {lieux.map((x) => (
        <button
          key={x.label}
          type="button"
          onClick={() => allerPage(x.page, x.recherche)}
          title="Voir ce client dans cette page"
          className="max-w-[16rem] truncate rounded-full bg-[#edf2f8] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#1f4b7f] hover:bg-[#dde6f1]"
        >
          {x.label}
        </button>
      ))}
    </div>
  );
}
