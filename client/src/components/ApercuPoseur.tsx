// « Application du poseur » (demande de Jonas du 23/12) : à droite, exactement ce que le poseur voit
// sur son téléphone ; à gauche, son lien personnel à lui envoyer. Rien ne part tout seul.
import { chargerFonctions } from "@/lib/demo";
import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Loader2, MessageCircle, RefreshCw, X } from "lucide-react";
import { getEspaceProApp } from "@/lib/espacePro";
import type { Poseur } from "@/lib/poseurs";

const jeton = async (poseurId: string, changer = false): Promise<{ jeton: string; vuLe: string }> => {
  const app = await getEspaceProApp();
  const { getFunctions, httpsCallable } = await chargerFonctions();
  return (await httpsCallable(getFunctions(app, "europe-west9"), "poseurLien")({ poseurId, changer })).data as any;
};

export default function ApercuPoseur({ poseurs, depart, avantOuverture, onFermer }: { poseurs: Poseur[]; depart?: string; avantOuverture: () => Promise<void>; onFermer: () => void }) {
  const [id, setId] = useState(depart ?? poseurs[0]?.id ?? "");
  const [l, setL] = useState<{ jeton: string; vuLe: string } | null>(null);
  const [err, setErr] = useState("");
  const [copie, setCopie] = useState(false);
  const poseur = poseurs.find((x) => x.id === id);
  const charger = async (changer = false) => {
    setL(null);
    setErr("");
    try {
      await avantOuverture();
      setL(await jeton(id, changer));
    } catch {
      setErr("Impossible de créer le lien. Vérifiez la connexion et réessayez.");
    }
  };
  useEffect(() => {
    setCopie(false);
    if (id) charger();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const lien = l ? `https://ip5energie.fr/poseur#${l.jeton}` : "";
  const message = `Bonjour ${poseur?.nom ?? ""}, voici ton application IP5 Énergie : tes poses, les adresses et la carte. Garde ce lien pour toi : ${lien}`;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 sm:p-4" dir="ltr" onClick={onFermer}>
      <div className="flex h-full w-full max-w-4xl flex-col overflow-y-auto bg-white shadow-2xl sm:h-auto sm:max-h-[94vh] sm:rounded-2xl" onClick={(e) => e.stopPropagation()} data-apercu-poseur="">
        <div className="flex items-center gap-2 border-b border-gray-100 px-5 py-3">
          <h2 className="mr-auto text-base font-extrabold text-gray-900">Application du poseur</h2>
          <button onClick={onFermer} aria-label="Fermer" className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"><X size={18} /></button>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 p-5 md:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            {poseurs.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {poseurs.map((x) => <button key={x.id} onClick={() => setId(x.id)} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold ${x.id === id ? "bg-gray-100 text-gray-900" : "text-gray-500 hover:bg-gray-50"}`}><i className="h-2.5 w-2.5 rounded-full" style={{ background: x.couleur }} />{x.nom}</button>)}
              </div>
            )}
            <div>
              <h3 className="text-[15px] font-bold text-gray-900">Le lien de {poseur?.nom}</h3>
              <p className="mt-1 text-sm text-gray-600">Il l'ouvre sur son téléphone et il est connecté, sans mot de passe. Il ne voit que ses poses, jamais les prix ni les marges.</p>
              {err ? (
                <p className="mt-3 text-sm font-semibold text-red-600">{err} <button onClick={() => charger()} className="underline">Réessayer</button></p>
              ) : !l ? (
                <p className="mt-3 flex items-center gap-2 text-sm text-gray-500"><Loader2 size={15} className="animate-spin" /> Préparation du lien…</p>
              ) : (
                <>
                  <p className="mt-3 truncate rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 font-mono text-[12.5px] text-gray-600" data-lien-poseur="">{lien}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-[#f97316] px-4 py-2 text-sm font-bold text-white hover:bg-[#ea580c]"><MessageCircle size={16} /> Envoyer par WhatsApp</a>
                    <button onClick={() => navigator.clipboard?.writeText(lien).then(() => setCopie(true), () => {})} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-4 py-2 text-sm font-bold text-gray-700 hover:bg-gray-50">{copie ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />} {copie ? "Copié" : "Copier le lien"}</button>
                  </div>
                  <p className="mt-3 text-[13px] text-gray-500">{l.vuLe ? `Ouvert la dernière fois le ${new Date(l.vuLe).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.` : "Pas encore ouvert par le poseur."}</p>
                  <p className="mt-4 text-[13px] text-gray-500">Toute personne qui a ce lien voit le nom, l'adresse et le téléphone des clients. Téléphone perdu ou poseur parti ? <button onClick={() => confirm(`L'ancien lien de ${poseur?.nom} ne marchera plus. Continuer ?`) && charger(true)} className="inline-flex items-center gap-1 font-bold text-[#1f4b7f] hover:underline"><RefreshCw size={12} /> Changer le lien</button></p>
                  <a href={`/poseur?apercu=1#${l.jeton}`} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-bold text-[#1f4b7f] hover:underline"><ExternalLink size={13} /> Ouvrir en grand</a>
                </>
              )}
            </div>
          </div>
          <div className="mx-auto w-full max-w-[340px]">
            <div className="rounded-[38px] border-[9px] border-[#101828] bg-[#101828] shadow-xl">
              <div className="h-[600px] overflow-hidden rounded-[29px] bg-white">{l && <iframe key={l.jeton} src={`/poseur?apercu=1#${l.jeton}`} title={`Application de ${poseur?.nom}`} className="h-full w-full border-0" />}</div>
            </div>
            <p className="mt-2 text-center text-[12.5px] text-gray-500">Ce que voit {poseur?.nom}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
