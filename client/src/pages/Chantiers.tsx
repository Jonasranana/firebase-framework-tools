import { Suspense, useCallback, useMemo, useState } from "react";
import { ongletClasse } from "@/components/BarrePage";
import { CalendarDays, HardHat } from "lucide-react";
import { useLeads } from "@/lib/crmStore";
import { useIsMobile } from "@/hooks/use-mobile";
import { crmFirestore } from "@/lib/crmDb";
import { TOTALS_VIEWERS } from "@/lib/crm";
import { baremeOf } from "@/lib/chantiers";
import type { Bareme } from "@/lib/margeSimu";
import type { PrevuLoan } from "@/lib/tourneesLoan";
import BrandLoader from "@/components/BrandLoader";
import { NosPoseurs, PlanningChantiers } from "./pagesAPart";

// ─────────────────────────────────────────────────────────────────────────
// « Chantiers et tournées » : le calendrier des chantiers (pré-visites, poses, dépôts MPR) et
// « Nos poseurs » (23/12, avant : tournées de Loan) réunis. Les poses placées chez un poseur
// apparaissent dans le calendrier (en pointillé) ; un clic les inscrit dans la fiche Pac Pac.
// « Nos poseurs » (avec les marges) reste réservé aux administrateurs.
// ─────────────────────────────────────────────────────────────────────────
type Onglet = "calendrier" | "tournees";
const CLE = "crm-chantiers-onglet";

export default function Chantiers({ email, onOpenLead, ongletDepart, onPrevus }: { email: string; onOpenLead: (id: string) => void; ongletDepart?: Onglet; /** Appli : rien à l'écran, donne seulement les poses placées dans « Poseurs ». */ onPrevus?: (p: PrevuLoan[]) => void }) {
  const admin = TOTALS_VIEWERS.includes(email.toLowerCase());
  // Téléphone : une page par sujet (« Planning » et « Nos poseurs » dans « Menu »), pas d'onglets en plus.
  const tel = useIsMobile();
  const [ongletOrdi, setOngletState] = useState<Onglet>(() => {
    if (!admin) return "calendrier";
    if (ongletDepart) return ongletDepart;
    try {
      return localStorage.getItem(CLE) === "tournees" ? "tournees" : "calendrier";
    } catch {
      return "calendrier";
    }
  });
  const onglet: Onglet = tel ? (admin && ongletDepart) || "calendrier" : ongletOrdi;
  const setOnglet = (o: Onglet) => {
    setOngletState(o);
    try {
      localStorage.setItem(CLE, o);
    } catch {}
  };
  const [prevus, setPrevus] = useState<PrevuLoan[]>([]);
  const onPlan = useCallback((p: PrevuLoan[]) => (setPrevus(p), onPrevus?.(p)), [onPrevus]);
  const { data: leads } = useLeads();
  const datesPose = useMemo(() => {
    const m: Record<string, string> = {};
    for (const l of leads ?? []) {
      const d = String(l.fields.datePose ?? "").slice(0, 10);
      if (d) m[l.id] = d;
    }
    return m;
  }, [leads]);
  // Barème de chaque client (devis signé avant ou depuis le 11/12/2026), pour la marge de « Nos poseurs ».
  const baremes = useMemo(() => Object.fromEntries((leads ?? []).map((l) => [l.id, baremeOf(l)])) as Record<string, Bareme>, [leads]);
  const installes = useMemo(() => new Set((leads ?? []).filter((l) => l.fields.pipeline === "Installé").map((l) => l.id)), [leads]);
  const [erreur, setErreur] = useState("");

  // Inscrire la date de pose de la tournée dans la fiche Pac Pac (même enregistrement que le calendrier).
  const fixer = useCallback(
    async (leadId: string, date: string, poseur = "") => {
      const l = (leads ?? []).find((x) => x.id === leadId);
      if (!l) return setErreur("Fiche Pac Pac introuvable (supprimée ?).");
      try {
        const { m, db } = await crmFirestore();
        const data: Record<string, any> = { updatedAt: m.serverTimestamp(), updatedBy: email, "fields.datePose": date };
        if (l.fields.pipeline !== "Installé") data["fields.pipeline"] = "Pose programmée";
        if (poseur && !l.fields.poseur) data["fields.poseur"] = poseur;
        await m.updateDoc(m.doc(db, "crm_leads", leadId), data);
        setErreur("");
      } catch {
        setErreur("Modification refusée.");
      }
    },
    [leads, email],
  );

  const nbPrevus = prevus.filter((p) => !p.leadId || datesPose[p.leadId] !== p.date).length;
  const ONGLETS: { k: Onglet; label: string; I: typeof HardHat; info?: string }[] = [
    { k: "calendrier", label: "Calendrier", I: CalendarDays },
    ...(admin ? [{ k: "tournees" as Onglet, label: "Poseurs", I: HardHat, info: nbPrevus ? `${nbPrevus} prévue${nbPrevus > 1 ? "s" : ""}` : "" }] : []),
  ];

  const poseurs = (
    <NosPoseurs visible={onglet === "tournees" && !onPrevus} email={email} onPlan={onPlan} datesPose={datesPose} baremes={baremes} installes={installes} onFixer={fixer} onOpenLead={onOpenLead} />
  );
  if (onPrevus)
    return admin ? (
      <div hidden>
        <Suspense fallback={null}>{poseurs}</Suspense>
      </div>
    ) : null;
  return (
    <div className={tel ? "" : "w-full space-y-3"}>
      {tel && erreur && <p className="tel-alerte rouge">{erreur}</p>}
      {admin && !tel && (
        <div data-barre-page="" className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#e6eaf2] bg-white px-2 py-1.5 shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
          {ONGLETS.map(({ k, label, I, info }) => (
            <button
              key={k}
              onClick={() => setOnglet(k)}
              className={ongletClasse(onglet === k)}
            >
              <I size={15} /> {label}
              {info && <span className="text-[12px] font-normal text-gray-400">{info}</span>}
            </button>
          ))}
          {erreur && <span className="w-full text-sm font-semibold text-red-600">{erreur}</span>}
        </div>
      )}
      <Suspense fallback={<BrandLoader />}>
        {onglet === "calendrier" && <PlanningChantiers email={email} onOpenLead={onOpenLead} prevusLoan={admin ? prevus : undefined} />}
        {/* « Nos poseurs » reste chargé (calcul des poses prévues pour le calendrier), cachées sur l'onglet Calendrier. */}
        {admin && (
          <div className={onglet === "tournees" ? "" : "hidden"}>
            {poseurs}
          </div>
        )}
      </Suspense>
    </div>
  );
}
