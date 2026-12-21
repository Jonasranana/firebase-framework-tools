import { useState } from "react";
import type { Lead } from "@/lib/crm";

// Bloc de la fiche Pac Pac : ce que le client a fait dans son espace client (/mon-espace).
// Lit seulement la fiche (champs écrits par functions/espaceClient.js et creneauAppel.js).
const date = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).replace(" ", " à ");
};

export default function EspaceClientCRM({ lead, onLien }: { lead: Lead; onLien?: (url: string) => Promise<void> }) {
  const [saisie, setSaisie] = useState("");
  const [busy, setBusy] = useState(false);
  const l = lead as any;
  const e = l.espaceClient as { premiere?: string; derniere?: string; visites?: number; moyen?: string } | undefined;
  const avis = l.espaceAvis as { le?: string; profil?: { nom: string; couleur: string } | null; rfr?: string; foyer?: number } | undefined;
  const creneau = String(l.fields?.creneauAppel ?? "").trim();
  const lien = String(l.fields?.lienSuiviPraimy ?? "").trim();
  const valide = /^https:\/\/[^\s"<>]+$/i.test(saisie.trim());
  const ouvert = !!e?.premiere || (l.espaceUids?.length ?? 0) > 0;
  const lignes: [string, React.ReactNode, boolean][] = [
    ["Espace ouvert", ouvert ? `Oui${e?.premiere ? `, le ${date(e.premiere)}` : ""}${e?.moyen ? ` (${e.moyen})` : ""}` : "Pas encore", ouvert],
    ["Dernière visite", e?.derniere ? `${date(e.derniere)}${e.visites ? ` · ${e.visites} visite${e.visites > 1 ? "s" : ""}` : ""}` : "—", !!e?.derniere],
    [
      "Avis d'imposition",
      avis ? (
        <>
          Reçu le {date(avis.le)}
          {avis.profil && (
            <span className="ml-1.5 inline-flex items-center gap-1 font-semibold" style={{ color: avis.profil.couleur }}>
              <span className="w-2 h-2 rounded-full" style={{ background: avis.profil.couleur }} /> {avis.profil.nom}
            </span>
          )}
        </>
      ) : (
        "Pas encore envoyé"
      ),
      !!avis,
    ],
    ["Heure d'appel choisie", creneau || "—", !!creneau],
    [
      "Lien de suivi Praimy",
      lien ? (
        <a href={lien} target="_blank" rel="noopener noreferrer" className="text-[#1f4b7f] underline break-all">Affiché au client</a>
      ) : (
        "Pas encore (repris de Praimy dès qu'il existe)"
      ),
      !!lien,
    ],
  ];
  return (
    <div className="rounded-xl border border-[#e6eaf2] bg-white p-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-2">Espace client du site</p>
      <dl className="space-y-1.5 text-sm">
        {lignes.map(([k, v, ok]) => (
          <div key={k} className="flex items-baseline gap-2">
            <span className={`w-2 h-2 rounded-full shrink-0 translate-y-[-1px] ${ok ? "bg-emerald-500" : "bg-gray-300"}`} />
            <dt className="text-gray-500 w-36 shrink-0">{k}</dt>
            <dd className="text-gray-900 min-w-0">{v}</dd>
          </div>
        ))}
      </dl>
      {onLien && (
        <div className="mt-2.5 flex gap-2">
          <input value={saisie} onChange={(e) => setSaisie(e.target.value)} placeholder={lien ? "Remplacer le lien de suivi…" : "Coller le lien de suivi Praimy du client"} className="flex-1 min-w-0 rounded-md border border-[#e6eaf2] px-2 py-1.5 text-sm outline-none focus:border-[#1f4b7f]" />
          <button
            disabled={!valide || busy}
            onClick={async () => { setBusy(true); try { await onLien(saisie.trim()); setSaisie(""); } finally { setBusy(false); } }}
            className="rounded-md bg-[#1f4b7f] px-3 text-sm font-semibold text-white disabled:opacity-40"
          >
            OK
          </button>
        </div>
      )}
    </div>
  );
}
