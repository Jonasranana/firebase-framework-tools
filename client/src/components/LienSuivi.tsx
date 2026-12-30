import { chargerFonctions } from "@/lib/demo";
import { useState } from "react";
import { ChevronRight, Link2 } from "lucide-react";
import { getEspaceProApp } from "@/lib/espacePro";
import { lienSms, TEL_IP5 } from "@/lib/relances";
import { whatsappHref, type Lead } from "@/lib/crm";

// ─────────────────────────────────────────────────────────────────────────
// Bouton « 📲 Lien de suivi » de la fiche : crée (une fois) le lien personnel du client
// vers ip5energie.fr/suivi/<jeton>, puis propose de le copier ou de l'envoyer par SMS /
// WhatsApp. Le message s'ouvre déjà écrit : c'est le commercial qui l'envoie, jamais le CRM.
// ─────────────────────────────────────────────────────────────────────────
// Aucun prénom de l'équipe dans le message : le client avancé a affaire à « votre conseiller IP5 Énergie ».
export default function LienSuivi({ lead, appli }: { lead: Lead; email?: string; /** Dans l'appli du téléphone : une ligne du dossier. */ appli?: boolean }) {
  const [info, setInfo] = useState<{ url: string; vues: number; vuLe: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const ouvrir = async () => {
    setBusy(true);
    setMsg("");
    try {
      const app = await getEspaceProApp();
      const { getFunctions, httpsCallable } = await chargerFonctions();
      const r: any = await httpsCallable(getFunctions(app, "europe-west9"), "creerLienSuivi")({ leadId: lead.id });
      setInfo({ url: `https://ip5energie.fr/suivi/${r.data.jeton}`, vues: r.data.vues ?? 0, vuLe: r.data.vuLe ?? "" });
    } catch (e: any) {
      setMsg(e?.message || "Lien impossible à créer.");
    } finally {
      setBusy(false);
    }
  };

  const prenom = String(lead.name ?? "").trim().split(/\s+/)[0] ?? "";
  const bonjour = prenom ? `Bonjour ${prenom[0].toUpperCase()}${prenom.slice(1).toLowerCase()}` : "Bonjour";
  const texte = info
    ? `${bonjour}, ici votre conseiller IP5 Énergie. Voici votre lien pour suivre votre dossier de pompe à chaleur à tout moment (étapes, dates, documents) : ${info.url} — Une question ? ${TEL_IP5}`
    : "";
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(info!.url);
      setMsg("✅ Lien copié.");
    } catch {
      setMsg("Copie impossible : sélectionnez le lien.");
    }
  };
  const wa = whatsappHref(lead.phone);
  const btn = "rounded-lg px-3 py-2 text-sm font-bold";

  if (appli)
    return (
      <>
        <button type="button" onClick={ouvrir} disabled={busy || !!info} className="tel-rang">
          <Link2 size={22} strokeWidth={1.9} />
          <span>{busy ? "Création du lien…" : info ? "Lien de suivi prêt" : "Lien de suivi pour le client"}</span>
          {!info && <ChevronRight size={19} strokeWidth={2.2} />}
        </button>
        {info && (
          <div className="tel-choix" style={{ marginTop: 4, marginBottom: 10 }}>
            {lead.phone && (
              <a href={lienSms(lead.phone, texte)} className="tel-case ronde">
                Par SMS
              </a>
            )}
            {wa && (
              <a href={`${wa}?text=${encodeURIComponent(texte)}`} data-wa-client={lead.id} data-wa-titre="Lien de suivi du dossier" target="_blank" rel="noreferrer" className="tel-case ronde">
                Par WhatsApp
              </a>
            )}
            <button type="button" onClick={copier} className="tel-case ronde">
              Copier
            </button>
            <a href={info.url} target="_blank" rel="noreferrer" className="tel-case ronde">
              Voir la page
            </a>
          </div>
        )}
        {(msg || info) && <p className="tel-aide">{msg.replace("✅ ", "") || (info!.vues > 0 ? `Déjà ouvert ${info!.vues} fois par le client.` : "Pas encore ouvert par le client.")}</p>}
      </>
    );

  if (!info)
    return (
      <div>
        <button onClick={ouvrir} disabled={busy} className="w-full text-sm font-bold text-white bg-[#2b5a8f] hover:bg-[#1f4b7f] rounded-xl py-2.5 disabled:opacity-60">
          {busy ? "…" : "📲 Lien de suivi du dossier pour le client"}
        </button>
        {msg && <p className="mt-1 text-xs text-red-600">{msg}</p>}
      </div>
    );
  return (
    <div className="rounded-xl border-2 border-[#2b5a8f]/30 bg-blue-50/50 p-3 space-y-2">
      <p className="text-xs font-bold text-[#1f4b7f]">📲 Lien de suivi de {prenom || "ce client"} (sans mot de passe)</p>
      <input readOnly value={info.url} onFocus={(e) => e.currentTarget.select()} className="w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-800" />
      <div className="flex flex-wrap gap-2">
        <button onClick={copier} className={`${btn} bg-white border border-gray-300 text-gray-800`}>Copier</button>
        {lead.phone && (
          <a href={lienSms(lead.phone, texte)} className={`${btn} bg-[#edf2f8] text-[#1f4b7f]`}>
            SMS
          </a>
        )}
        {wa && (
          <a href={`${wa}?text=${encodeURIComponent(texte)}`} data-wa-client={lead.id} data-wa-titre="Lien de suivi du dossier" target="_blank" rel="noreferrer" className={`${btn} bg-green-500 text-white`}>
            WhatsApp
          </a>
        )}
        <a href={info.url} target="_blank" rel="noreferrer" className={`${btn} text-[#1f4b7f] underline`}>
          Voir
        </a>
      </div>
      <p className="text-[11px] text-gray-500">
        {info.vues > 0
          ? `👀 Ouvert ${info.vues} fois par le client${info.vuLe ? `, la dernière le ${new Date(info.vuLe).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}.`
          : "Pas encore ouvert par le client."}{" "}
        Le message s'ouvre déjà écrit : c'est vous qui l'envoyez.
      </p>
      {msg && <p className="text-xs text-[#1f4b7f]">{msg}</p>}
    </div>
  );
}
