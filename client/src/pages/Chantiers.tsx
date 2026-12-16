import { lazy, Suspense, useCallback, useMemo, useState } from "react";
import { CalendarDays, Truck } from "lucide-react";
import { useLeads } from "@/lib/crmStore";
import { crmFirestore } from "@/lib/crmDb";
import { TOTALS_VIEWERS } from "@/lib/crm";
import type { PrevuLoan } from "@/lib/tourneesLoan";

// ─────────────────────────────────────────────────────────────────────────
// « Chantiers et tournées » (demande de Jonas du 14/12) : le calendrier des
// chantiers (pré-visites, poses, dépôts MPR) et les tournées de Loan réunis.
// Les poses calculées par la tournée apparaissent dans le calendrier (en
// pointillé) ; un clic les inscrit dans la fiche Pac Pac. Les tournées (avec
// les marges) restent réservées aux administrateurs.
// ─────────────────────────────────────────────────────────────────────────
const PlanningChantiers = lazy(() => import("./PlanningChantiers"));
const TourneesLoan = lazy(() => import("./TourneesLoan"));

type Onglet = "calendrier" | "tournees";
const CLE = "crm-chantiers-onglet";

export default function Chantiers({ email, onOpenLead, ongletDepart }: { email: string; onOpenLead: (id: string) => void; ongletDepart?: Onglet }) {
  const admin = TOTALS_VIEWERS.includes(email.toLowerCase());
  const [onglet, setOngletState] = useState<Onglet>(() => {
    if (!admin) return "calendrier";
    if (ongletDepart) return ongletDepart;
    try {
      return localStorage.getItem(CLE) === "tournees" ? "tournees" : "calendrier";
    } catch {
      return "calendrier";
    }
  });
  const setOnglet = (o: Onglet) => {
    setOngletState(o);
    try {
      localStorage.setItem(CLE, o);
    } catch {}
  };
  const [prevus, setPrevus] = useState<PrevuLoan[]>([]);
  const onPlan = useCallback((p: PrevuLoan[]) => setPrevus(p), []);
  const { data: leads } = useLeads();
  const datesPose = useMemo(() => {
    const m: Record<string, string> = {};
    for (const l of leads ?? []) {
      const d = String(l.fields.datePose ?? "").slice(0, 10);
      if (d) m[l.id] = d;
    }
    return m;
  }, [leads]);
  const [erreur, setErreur] = useState("");

  // Inscrire la date de pose de la tournée dans la fiche Pac Pac (même enregistrement que le calendrier).
  const fixer = useCallback(
    async (leadId: string, date: string) => {
      const l = (leads ?? []).find((x) => x.id === leadId);
      if (!l) return setErreur("Fiche Pac Pac introuvable (supprimée ?).");
      try {
        const { m, db } = await crmFirestore();
        const data: Record<string, any> = { updatedAt: m.serverTimestamp(), updatedBy: email, "fields.datePose": date };
        if (l.fields.pipeline !== "Installé") data["fields.pipeline"] = "Pose programmée";
        await m.updateDoc(m.doc(db, "crm_leads", leadId), data);
        setErreur("");
      } catch {
        setErreur("Modification refusée.");
      }
    },
    [leads, email],
  );

  const nbPrevus = prevus.filter((p) => !p.leadId || datesPose[p.leadId] !== p.date).length;
  const ONGLETS: { k: Onglet; label: string; I: typeof Truck; info?: string }[] = [
    { k: "calendrier", label: "Calendrier", I: CalendarDays },
    ...(admin ? [{ k: "tournees" as Onglet, label: "Tournées de Loan", I: Truck, info: nbPrevus ? `${nbPrevus} prévue${nbPrevus > 1 ? "s" : ""}` : "" }] : []),
  ];

  return (
    <div className="w-full space-y-3">
      {admin && (
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#e6eaf2] bg-white px-2 py-1.5">
          {ONGLETS.map(({ k, label, I, info }) => (
            <button
              key={k}
              onClick={() => setOnglet(k)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold ${onglet === k ? "bg-gray-100 text-gray-900" : "text-gray-500 hover:bg-gray-50 hover:text-gray-800"}`}
            >
              <I size={15} /> {label}
              {info && <span className="text-[12px] font-normal text-gray-400">{info}</span>}
            </button>
          ))}
          {erreur && <span className="w-full text-sm font-semibold text-red-600">{erreur}</span>}
        </div>
      )}
      <Suspense fallback={<p className="py-10 text-center text-sm text-gray-500">Chargement…</p>}>
        {onglet === "calendrier" && <PlanningChantiers email={email} onOpenLead={onOpenLead} prevusLoan={admin ? prevus : undefined} />}
        {/* Les tournées restent chargées (calcul des poses prévues pour le calendrier), cachées sur l'onglet Calendrier. */}
        {admin && (
          <div className={onglet === "tournees" ? "" : "hidden"}>
            <TourneesLoan email={email} onPlan={onPlan} datesPose={datesPose} onFixer={fixer} />
          </div>
        )}
      </Suspense>
    </div>
  );
}
