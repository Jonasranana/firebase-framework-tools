// « Ajouter des clients » dans Tournées Loan (demande de Jonas du 11/12) : choisir des
// clients de Pac Pac ou des Dossiers PRAIMY et les mettre dans le plan. Rien n'est modifié
// dans Pac Pac ni chez PRAIMY : on copie seulement nom, ville, code postal, profil et surface.
import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { useLeads } from "@/lib/crmStore";
import { STATUS_RANK, statusInfo, type Lead } from "@/lib/crm";
import { estSigne } from "@/lib/listesCarole";
import { getEspaceProApp } from "@/lib/espacePro";
import { cpDeVille, type DossierLoan, type Geo } from "@/lib/tourneesLoan";

type Praimy = { id: string; reference: string; statut: string; client_nom?: string; client_ville?: string; ville?: string };
const sans = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const refCle = (r: unknown) => sans(r).replace(/^#/, "").replace(/\s/g, "");

const STATUT_PRAIMY: Record<string, string> = { devis: "Devis", signature: "En signature", signe: "Signé", visite: "Visite technique", pose: "Pose", termine: "Terminé", brouillon: "Brouillon" };

export function dossierDeLead(l: Lead): DossierLoan {
  const surface = Number(String(l.fields?.surface ?? "").replace(",", "."));
  return {
    ref: `pp_${l.id}`,
    client: l.name || "Sans nom",
    ville: l.city || "",
    cp: String(l.postalCode || "").trim(),
    statut: statusInfo(l.status).label || "",
    categorie: String(l.fields?.zoneProfil ?? ""),
    marge: null,
    surface: Number.isFinite(surface) && surface > 0 ? surface : null,
    kw: null,
    inclus: true,
    source: "pacpac",
    leadId: l.id,
    adresse: String(l.fields?.adresse || l.details?.["Adresse"] || ""),
  };
}

export default function AjoutClientsLoan({
  email,
  geo,
  dossiers,
  onAdd,
  onClose,
}: {
  email: string;
  geo: Geo | null;
  dossiers: DossierLoan[];
  onAdd: (nouveaux: DossierLoan[]) => void;
  onClose: () => void;
}) {
  void email;
  const { data: leads } = useLeads();
  const [onglet, setOnglet] = useState<"pacpac" | "praimy">("pacpac");
  const [tous, setTous] = useState(false);
  const [q, setQ] = useState("");
  const [choix, setChoix] = useState<Set<string>>(new Set());
  const [praimy, setPraimy] = useState<Praimy[] | null>(null);
  const [errPraimy, setErrPraimy] = useState("");

  // Déjà dans le plan : même fiche Pac Pac, ou même référence PRAIMY (fichier Excel compris).
  const refsPlan = useMemo(() => new Set(dossiers.map((d) => refCle(d.ref))), [dossiers]);
  const leadsPlan = useMemo(() => new Set(dossiers.map((d) => d.leadId).filter(Boolean) as string[]), [dossiers]);
  const pacPac = useMemo(() => (leads ?? []).filter((l) => !l.deletedAt && (l.board || "leads") === "leads"), [leads]);
  const leadParRef = useMemo(() => {
    const m = new Map<string, Lead>();
    for (const l of pacPac) if (l.fields?.refPraimy) m.set(refCle(l.fields.refPraimy), l);
    return m;
  }, [pacPac]);
  const dejaLead = (l: Lead) => leadsPlan.has(l.id) || (!!l.fields?.refPraimy && refsPlan.has(refCle(l.fields.refPraimy)));

  useEffect(() => {
    if (onglet !== "praimy" || praimy) return;
    (async () => {
      try {
        const app = await getEspaceProApp();
        const { getFunctions, httpsCallable } = await import("firebase/functions");
        const fn = httpsCallable<void, { items: Praimy[] }>(getFunctions(app, "europe-west9"), "listPraimyDossiers");
        const r = await fn();
        setPraimy(r.data?.items ?? []);
      } catch (e: any) {
        setErrPraimy(e?.message || "Impossible de récupérer les dossiers PRAIMY.");
        setPraimy([]);
      }
    })();
  }, [onglet, praimy]);

  const t = sans(q);
  const listePP = useMemo(() => {
    const avance = (l: Lead) => estSigne(l) || (STATUS_RANK[l.status] ?? 0) >= 3;
    return pacPac
      .filter((l) => (tous || avance(l)) && (!t || sans(`${l.name} ${l.city} ${l.postalCode} ${l.phone}`).includes(t)))
      .sort((a, b) => Number(avance(b)) - Number(avance(a)) || a.name.localeCompare(b.name))
      .slice(0, 300);
  }, [pacPac, tous, t]);
  const listePR = useMemo(
    () =>
      (praimy ?? [])
        .filter((d) => (tous || !["brouillon", "devis"].includes(d.statut)) && (!t || sans(`${d.client_nom} ${d.client_ville ?? d.ville} ${d.reference}`).includes(t)))
        .sort((a, b) => String(a.client_nom ?? "").localeCompare(String(b.client_nom ?? ""))),
    [praimy, tous, t],
  );

  const basculer = (id: string) =>
    setChoix((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const ajouter = () => {
    const out: DossierLoan[] = [];
    for (const id of Array.from(choix)) {
      if (id.startsWith("pp:")) {
        const l = pacPac.find((x) => x.id === id.slice(3));
        if (l) out.push(dossierDeLead(l));
      } else if (id.startsWith("pr:")) {
        const d = (praimy ?? []).find((x) => x.id === id.slice(3));
        if (!d) continue;
        const lead = leadParRef.get(refCle(d.reference));
        const ville = d.client_ville || d.ville || lead?.city || "";
        const base = lead ? dossierDeLead(lead) : null;
        out.push({
          ...(base ?? { categorie: "", marge: null, surface: null, kw: null, inclus: true, adresse: "" }),
          ref: String(d.reference || `pr_${d.id}`).replace(/^#/, ""),
          client: d.client_nom || base?.client || "Sans nom",
          ville,
          cp: lead?.postalCode || (geo ? cpDeVille(geo, ville) : ""),
          statut: STATUT_PRAIMY[d.statut] ?? d.statut ?? "",
          source: "praimy",
          leadId: lead?.id,
          inclus: true,
        } as DossierLoan);
      }
    }
    onAdd(out);
  };

  const ligne = (id: string, deja: boolean, titre: string, sous: string) => (
    <label key={id} className={`flex items-center gap-3 px-3 py-2 rounded-xl ${deja ? "opacity-50" : "hover:bg-gray-50 cursor-pointer"}`}>
      <input type="checkbox" className="w-4 h-4" disabled={deja} checked={deja || choix.has(id)} onChange={() => basculer(id)} />
      <span className="min-w-0">
        <span className="block font-semibold text-gray-900 truncate">{titre}</span>
        <span className="block text-xs text-gray-500 truncate">{sous}</span>
      </span>
      {deja && <span className="ml-auto text-[11px] font-semibold text-emerald-700 shrink-0">déjà dans le plan</span>}
    </label>
  );

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-0 sm:p-4" dir="ltr" onClick={onClose}>
      <div className="bg-white w-full max-w-2xl h-full sm:h-[85vh] sm:rounded-2xl shadow-2xl flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
          <h2 className="text-base font-extrabold text-gray-900 mr-auto">Ajouter des clients au plan</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500" aria-label="Fermer">
            <X size={18} />
          </button>
        </div>
        <div className="px-4 pt-3 space-y-2">
          <div className="inline-flex rounded-xl bg-[#edf2f8] p-1 text-sm font-semibold">
            {(
              [
                ["pacpac", "Pac Pac"],
                ["praimy", "Dossiers PRAIMY"],
              ] as const
            ).map(([k, l]) => (
              <button key={k} onClick={() => setOnglet(k)} className={`px-4 py-1.5 rounded-lg ${onglet === k ? "bg-white shadow text-[#1f4b7f]" : "text-gray-600"}`}>
                {l}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, ville, code postal…" className="w-full border border-gray-200 rounded-xl pl-9 pr-3 py-2 text-sm" autoFocus />
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={tous} onChange={(e) => setTous(e.target.checked)} />
              {onglet === "pacpac" ? "Tout Pac Pac (pas seulement les signés et dossiers)" : "Montrer aussi les devis et brouillons"}
            </label>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-2 py-2 text-sm">
          {onglet === "pacpac" ? (
            leads === null ? (
              <p className="text-center text-gray-500 py-10">Chargement de Pac Pac…</p>
            ) : listePP.length ? (
              listePP.map((l) => ligne(`pp:${l.id}`, dejaLead(l), l.name || "Sans nom", `${l.city || "ville ?"} ${l.postalCode ? `(${l.postalCode})` : ""} · ${statusInfo(l.status).label}`))
            ) : (
              <p className="text-center text-gray-500 py-10">Aucun client.</p>
            )
          ) : praimy === null ? (
            <p className="text-center text-gray-500 py-10">Chargement des dossiers PRAIMY…</p>
          ) : errPraimy ? (
            <p className="text-center text-red-600 py-10">{errPraimy}</p>
          ) : listePR.length ? (
            listePR.map((d) => ligne(`pr:${d.id}`, refsPlan.has(refCle(d.reference)), d.client_nom || "Sans nom", `${d.client_ville || d.ville || "ville ?"} · ${STATUT_PRAIMY[d.statut] ?? d.statut} · ${d.reference}`))
          ) : (
            <p className="text-center text-gray-500 py-10">Aucun dossier.</p>
          )}
        </div>
        <div className="flex items-center gap-3 px-4 py-3 border-t border-gray-100">
          <span className="text-sm text-gray-500 mr-auto">{choix.size} choisi{choix.size > 1 ? "s" : ""}</span>
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-100">
            Annuler
          </button>
          <button disabled={!choix.size} onClick={ajouter} className="px-4 py-2 rounded-xl text-sm font-bold text-white bg-[#f97316] hover:bg-[#ea580c] shadow-sm disabled:opacity-40">
            Ajouter au plan
          </button>
        </div>
      </div>
    </div>
  );
}
