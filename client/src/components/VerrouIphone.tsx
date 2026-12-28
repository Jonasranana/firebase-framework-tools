import { useEffect, useState } from "react";
import { CARTE, TitreSection } from "@/components/BarrePage";
import { ScanFace } from "lucide-react";
import { BlocReglages, Inter, LigneReglage } from "@/components/appli/Reglages";
import { useIsMobile } from "@/hooks/use-mobile";
import { dansAppliIos, demanderIphone } from "@/lib/appliIos";

// Appli Apple seulement : ouvrir le CRM avec Face ID, Touch ID ou le code de l'appareil (ios-crm/Sources/Verrou.swift).
export default function VerrouIphone() {
  const [etat, setEtat] = useState<{ actif: boolean; moyen: string } | null>(null);
  const [erreur, setErreur] = useState("");
  const appli = useIsMobile();
  const lire = (r: string) => setEtat({ actif: r.startsWith("oui"), moyen: r.split("|")[1] ?? "" });
  useEffect(() => {
    // Ancienne version de l'appli : elle ne connaît pas la demande, rien ne s'affiche.
    if (dansAppliIos()) demanderIphone("verrou-etat").then(lire).catch(() => {});
  }, []);
  if (!etat) return null;
  const changer = async () => {
    setErreur("");
    try {
      lire(await demanderIphone(etat.actif ? "verrou-couper" : "verrou-activer"));
    } catch (e) {
      const m = String((e as Error)?.message ?? e);
      if (!/annule/.test(m)) setErreur("Réglage non enregistré, réessayez.");
    }
  };
  if (appli)
    return (
      <BlocReglages titre="Protection" aide={erreur || undefined}>
        <LigneReglage
          icone={<ScanFace />}
          titre={`Ouvrir avec ${etat.moyen || "Face ID"}`}
          aide={etat.moyen ? "À l'ouverture, et après 2 minutes sans utiliser l'appli" : "Mettez d'abord un code sur cet appareil, dans les Réglages"}
          droite={<Inter nom="Protection de l'appli" actif={etat.actif} busy={!etat.moyen} onChange={() => void changer()} />}
        />
      </BlocReglages>
    );
  return (
    <section className={`${CARTE} p-4`}>
      <TitreSection>Protection de l'appli</TitreSection>
      <div className="mt-2 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-gray-900">{etat.moyen ? `Ouvrir avec ${etat.moyen}` : "Ouvrir avec Face ID"}</p>
          <p className="text-[12.5px] text-gray-500">{etat.moyen ? "Demandé à l'ouverture, et après 2 minutes sans utiliser l'appli." : "Mettez d'abord un code sur cet appareil, dans les Réglages."}</p>
        </div>
        <button type="button" role="switch" aria-checked={etat.actif} aria-label="Protection de l'appli" disabled={!etat.moyen} onClick={changer} className={`relative h-8 w-[52px] shrink-0 rounded-full transition-colors disabled:opacity-40 ${etat.actif ? "bg-[#1f4b7f]" : "bg-gray-300"}`}>
          <span className={`absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${etat.actif ? "translate-x-5" : ""}`} />
        </button>
      </div>
      {erreur && <p role="alert" className="mt-2 text-[13px] text-red-600">{erreur}</p>}
    </section>
  );
}
