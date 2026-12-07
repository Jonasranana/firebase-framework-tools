import { useEffect, useState } from "react";
import { crmFirestore } from "@/lib/crmDb";

// Bandeau rouge en haut de Pac Pac quand l'alarme « pas de lead » est déclenchée
// (functions/alarmeLeads.js écrit crm_boards/alarme_leads toutes les 2 heures).
// « Pub coupée exprès » : plus d'alarme pendant 7 jours.
type Etat = { active?: boolean; raison?: string; heuresSansLead?: number | null; paiementSujet?: string; pauseJusqu?: string };

export default function AlarmePub({ email }: { email: string }) {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [envoi, setEnvoi] = useState(false);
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
  const pause = async () => {
    setEnvoi(true);
    try {
      const { m, db } = await crmFirestore();
      await m.setDoc(
        m.doc(db, "crm_boards", "alarme_leads"),
        { pauseJusqu: new Date(Date.now() + 7 * 86400000).toISOString(), pausePar: email, active: false },
        { merge: true },
      );
    } finally {
      setEnvoi(false);
    }
  };
  const h = etat.heuresSansLead;
  const texte =
    etat.raison === "paiement"
      ? `Paiement refusé (« ${etat.paiementSujet ?? ""} ») : la pub risque de s'arrêter. Vérifiez le moyen de paiement dans Meta et le compte Finom.`
      : `Aucun lead de la pub depuis ${h == null ? "plus de 3 jours" : `${h} heures`}. Vérifiez dans Meta que les pubs sont actives et que le paiement passe.`;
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
    </div>
  );
}
