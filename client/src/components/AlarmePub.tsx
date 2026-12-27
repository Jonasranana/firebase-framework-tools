import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { crmFirestore } from "@/lib/crmDb";

// Bandeau rouge en haut de Pac Pac quand l'alarme « pas de lead » est déclenchée
// (functions/alarmeLeads.js écrit crm_boards/alarme_leads toutes les 2 heures).
// « Pub coupée exprès » : plus d'alarme pendant 7 jours.
type Etat = { active?: boolean; raison?: string; heuresSansLead?: number | null; paiementSujet?: string; pauseJusqu?: string; depuis?: string; fermeCle?: string };

// « ✕ » ferme l'alerte en cours pour toute l'équipe ; une nouvelle alerte (autre paiement
// refusé, nouvelle période sans lead) la fait revenir. Copie sur l'appareil si l'écriture échoue.
const cleAlerte = (e: Etat) => `${e.raison ?? ""}|${e.depuis ?? ""}|${e.raison === "paiement" ? e.paiementSujet ?? "" : ""}`;
const LS = "crm-alarme-fermee";
const lireLocal = () => {
  try {
    return localStorage.getItem(LS) ?? "";
  } catch {
    return "";
  }
};

export default function AlarmePub({ email }: { email: string }) {
  const [etat, setEtat] = useState<Etat | null>(null);
  const appli = useIsMobile();
  const [envoi, setEnvoi] = useState(false);
  const [fermeLocal, setFermeLocal] = useState(lireLocal);
  useEffect(() => {
    let stop: (() => void) | undefined;
    (async () => {
      try {
        const { m, db } = await crmFirestore();
        stop = m.onSnapshot(m.doc(db, "crm_boards", "alarme_leads"), (s: any) => setEtat((s.data() as Etat) ?? null), () => {});
      } catch {
        /* le bandeau ne doit jamais gêner Pac Pac */
      }
    })();
    return () => stop?.();
  }, []);
  if (!etat?.active || Date.parse(etat.pauseJusqu || "") > Date.now()) return null;
  const cle = cleAlerte(etat);
  if (etat.fermeCle === cle || fermeLocal === cle) return null;
  const ecrire = async (data: Record<string, unknown>) => {
    setEnvoi(true);
    try {
      const { m, db } = await crmFirestore();
      await m.setDoc(m.doc(db, "crm_boards", "alarme_leads"), data, { merge: true });
    } catch {
      /* hors ligne ou refus : le bandeau reste fermé sur cet appareil */
    } finally {
      setEnvoi(false);
    }
  };
  const fermer = () => {
    try {
      localStorage.setItem(LS, cle);
    } catch {
      /* rien */
    }
    setFermeLocal(cle);
    void ecrire({ fermeCle: cle, fermePar: email, fermeLe: new Date().toISOString() });
  };
  const pause = () => {
    fermer();
    void ecrire({ pauseJusqu: new Date(Date.now() + 7 * 86400000).toISOString(), pausePar: email, active: false });
  };
  const h = etat.heuresSansLead;
  const texte =
    etat.raison === "paiement"
      ? `Paiement refusé (« ${etat.paiementSujet ?? ""} ») : la pub risque de s'arrêter. Vérifiez le moyen de paiement dans Meta et le compte Finom.`
      : `Aucun lead de la pub depuis ${h == null ? "plus de 3 jours" : `${h} heures`}. Vérifiez dans Meta que les pubs sont actives et que le paiement passe.`;
  if (appli)
    return (
      <div role="alert" className="tel-alerte">
        <b>{etat.raison === "paiement" ? "Paiement de la pub refusé" : "Plus de lead de la pub"}</b>
        <p>{texte.replace(/^Aucun lead de la pub/, "Rien reçu")}</p>
        <div>
          <a href="https://adsmanager.facebook.com/" target="_blank" rel="noreferrer">
            Ouvrir Meta
          </a>
          <button type="button" disabled={envoi} onClick={pause}>
            Pub coupée exprès
          </button>
        </div>
        <button type="button" onClick={fermer} aria-label="Fermer l'alerte" className="fermer">
          <X size={20} strokeWidth={2.2} />
        </button>
      </div>
    );
  return (
    <div className="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-[13px] text-red-800">
      <span className="font-extrabold">🚨 Alarme pub</span>
      <span className="flex-1 min-w-[12rem]">{texte}</span>
      <a href="https://adsmanager.facebook.com/" target="_blank" rel="noreferrer" className="rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white">
        Ouvrir Meta
      </a>
      <button type="button" disabled={envoi} onClick={pause} className="rounded-full border border-red-300 bg-white px-3 py-1 text-xs font-bold text-red-700" title="Plus d'alarme pendant 7 jours">
        Pub coupée exprès
      </button>
      <button type="button" onClick={fermer} aria-label="Fermer l'alerte" title="Fermer cette alerte (elle revient s'il y a une nouvelle alerte)" className="rounded-full p-1 text-red-700 hover:bg-red-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
