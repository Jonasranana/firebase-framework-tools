// ─────────────────────────────────────────────────────────────────────────
// « Terrain » : la rubrique des formulaires de chantier (pré-visite, PV de
// pose…), à part dans le menu. On choisit le formulaire, puis le client :
// suggestions de Pac Pac dès 2 lettres (nom, ville ou téléphone), ou un nom
// tapé librement pour un client qui n'est pas dans le CRM. En bas, les
// derniers formulaires envoyés (PDF rangés dans les Documents).
// ─────────────────────────────────────────────────────────────────────────
import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { ClipboardCheck, ExternalLink, FileText, Search, UserPlus, UserRound } from "lucide-react";
import { useLeads } from "@/lib/crmStore";
import { crmFirestore } from "@/lib/crmDb";
import { CRM_DOCUMENTS_COLLECTION } from "@/lib/crmDocs";
import { CRM_LEADS_COLLECTION, formatPhone, type Lead } from "@/lib/crm";
import { FORMULAIRES, formulaireDe } from "@/lib/formulaires";
import { dateFr } from "@/lib/formTerrain";
import { memberName } from "@/lib/crmTeam";

const FormulaireTerrain = lazy(() => import("@/components/FormulaireTerrain"));

const sansAccent = (s: string) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
const chiffres = (s: string) => String(s ?? "").replace(/\D/g, "");

const AIDE: Record<string, string> = {
  previsite: "Avant le devis : logement, chauffage, emplacement, électricité, photos.",
  pv_pose: "Après la pose : matériel, contrôles, photos et signatures.",
};

// Client tapé à la main, absent du CRM : ses fichiers sont rangés à part.
function clientLibre(nom: string): Lead {
  return {
    id: `terrain_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name: nom.trim(),
    phone: "",
    email: "",
    postalCode: "",
    city: "",
    fields: {},
    details: {},
    notes: [],
  } as unknown as Lead;
}

type Envoi = { id: string; formulaire: string; client: string; date: string; par: string; url: string; ownerId: string; libre: boolean; at: string };

export default function Terrain({ email, onOpenLead }: { email: string; onOpenLead: (id: string) => void }) {
  const { data: leads } = useLeads();
  const [formId, setFormId] = useState<string>(FORMULAIRES[0].id);
  const [q, setQ] = useState("");
  const [ouvert, setOuvert] = useState<{ lead: Lead; libre: boolean } | null>(null);
  const [envois, setEnvois] = useState<Envoi[] | null>(null);

  // Derniers formulaires envoyés (index des Documents).
  useEffect(() => {
    let unsub: (() => void) | undefined;
    let fini = false;
    (async () => {
      try {
        const { m, db } = await crmFirestore();
        unsub = m.onSnapshot(
          m.query(m.collection(db, CRM_DOCUMENTS_COLLECTION), m.where("formulaire", "in", FORMULAIRES.map((f) => f.id))),
          (snap) => {
            if (fini) return;
            const liste = snap.docs
              .map((d) => {
                const x = d.data() as Record<string, any>;
                const at = typeof x.createdAt?.toDate === "function" ? x.createdAt.toDate().toISOString() : String(x.createdAt ?? "");
                return {
                  id: d.id,
                  formulaire: String(x.formulaire),
                  client: String(x.ownerName ?? ""),
                  date: String(x.formulaireDate ?? ""),
                  par: String(x.formulairePar || memberName(String(x.uploadedBy ?? ""), "")),
                  url: String(x.url ?? ""),
                  ownerId: String(x.ownerId ?? ""),
                  libre: !!x.formulaireLibre,
                  at,
                  supprime: !!x.deletedAt,
                };
              })
              .filter((x) => !x.supprime)
              .sort((a, b) => (a.at < b.at ? 1 : -1))
              .slice(0, 40);
            setEnvois(liste);
          },
          () => setEnvois([]),
        );
      } catch {
        setEnvois([]);
      }
    })();
    return () => {
      fini = true;
      unsub?.();
    };
  }, []);

  const clients = useMemo(() => (leads ?? []).filter((l) => !l.board || l.board === "leads"), [leads]);
  const suggestions = useMemo(() => {
    const t = sansAccent(q.trim());
    if (t.length < 2) return [];
    const tc = chiffres(q);
    const mots = t.split(/\s+/).filter(Boolean);
    const res: { l: Lead; score: number }[] = [];
    for (const l of clients) {
      const nom = sansAccent(l.name);
      const ville = sansAccent(l.city);
      let score = -1;
      if (tc.length >= 4 && chiffres(l.phone).includes(tc)) score = 3;
      else if (mots.every((m) => nom.split(/[\s-]+/).some((w) => w.startsWith(m)))) score = 2;
      else if (mots.every((m) => nom.includes(m) || ville.startsWith(m))) score = 1;
      if (score >= 0) res.push({ l, score });
    }
    return res
      .sort((a, b) => b.score - a.score || (a.l.updatedAt < b.l.updatedAt ? 1 : -1))
      .slice(0, 8)
      .map((x) => x.l);
  }, [q, clients]);

  const def = formulaireDe(formId)!;
  const ouvrir = (lead: Lead, libre: boolean) => setOuvert({ lead, libre });

  // Fiche ouverte depuis la page : mise à jour avec la même fonction que le reste du CRM.
  const enregistrerFiche = (id: string) => async (patch: Record<string, unknown>) => {
    const { m, db } = await crmFirestore();
    await m.updateDoc(m.doc(db, CRM_LEADS_COLLECTION, id), { ...patch, crmOwned: true, updatedAt: m.serverTimestamp(), updatedBy: email });
  };

  return (
    <div className="space-y-4 max-w-3xl">
      <p className="text-sm text-gray-500">Les formulaires de chantier, à remplir sur le téléphone. Le PDF et les photos vont dans les Documents du client.</p>

      <section className="rounded-2xl border border-[#e6eaf2] bg-white p-4 space-y-3">
        <h2 className="text-sm font-bold text-[#1f4b7f]">1. Le formulaire</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {FORMULAIRES.map((f) => (
            <button
              key={f.id}
              onClick={() => setFormId(f.id)}
              className={`text-left rounded-2xl border-2 p-3 transition ${formId === f.id ? "border-[#1f4b7f] bg-[#eef3fa]" : "border-gray-200 bg-white hover:border-[#1f4b7f]/40"}`}
            >
              <span className="flex items-center gap-2 font-bold text-[#1f4b7f]">
                <ClipboardCheck size={17} /> {f.nom}
              </span>
              <span className="block mt-1 text-xs text-gray-500">{AIDE[f.id]}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-[#e6eaf2] bg-white p-4 space-y-3">
        <h2 className="text-sm font-bold text-[#1f4b7f]">2. Le client</h2>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Nom, ville ou téléphone du client"
            className="w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 py-3 text-[15px] focus:outline-none focus:ring-2 focus:ring-[#1f4b7f]/30"
            data-recherche-client
          />
        </div>
        {q.trim().length > 0 && q.trim().length < 2 && <p className="text-xs text-gray-400">Tapez au moins 2 lettres.</p>}
        {q.trim().length >= 2 && (
          <ul className="rounded-xl border border-gray-100 divide-y divide-gray-100 overflow-hidden">
            {suggestions.map((l) => (
              <li key={l.id}>
                <button onClick={() => ouvrir(l, false)} className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-[#eef3fa]" data-suggestion>
                  <UserRound size={16} className="text-[#1f4b7f] shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-gray-800 truncate">{l.name || "Sans nom"}</span>
                    <span className="block text-xs text-gray-500 truncate">{[l.city, l.phone && formatPhone(l.phone)].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="shrink-0 text-xs font-bold text-[#1f4b7f]">{def.nom} →</span>
                </button>
              </li>
            ))}
            <li>
              <button onClick={() => ouvrir(clientLibre(q), true)} className="w-full flex items-center gap-3 px-3 py-2.5 text-left bg-gray-50 hover:bg-orange-50" data-client-libre>
                <UserPlus size={16} className="text-[#f97316] shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-gray-800 truncate">« {q.trim()} »</span>
                  <span className="block text-xs text-gray-500">{suggestions.length ? "Un autre client, pas dans le CRM" : "Pas dans le CRM : remplir quand même"}</span>
                </span>
                <span className="shrink-0 text-xs font-bold text-[#f97316]">{def.nom} →</span>
              </button>
            </li>
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-[#e6eaf2] bg-white p-4">
        <h2 className="text-sm font-bold text-[#1f4b7f] mb-2">Derniers formulaires envoyés</h2>
        {envois === null ? (
          <p className="text-sm text-gray-400">Chargement…</p>
        ) : envois.length === 0 ? (
          <p className="text-sm text-gray-400">Aucun formulaire envoyé pour l'instant.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {envois.map((e) => (
              <li key={e.id} className="flex items-center gap-3 py-2">
                <FileText size={16} className="text-red-500 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-gray-800 truncate">
                    {formulaireDe(e.formulaire)?.nom ?? "Formulaire"} · {e.client}
                    {e.libre && <span className="ml-1.5 text-[11px] font-semibold text-gray-400">hors CRM</span>}
                  </span>
                  <span className="block text-xs text-gray-500">
                    {dateFr(e.date) || dateFr(e.at)}
                    {e.par ? ` · ${e.par}` : ""}
                  </span>
                </span>
                {!e.libre && (
                  <button onClick={() => onOpenLead(e.ownerId)} className="shrink-0 text-xs font-bold text-[#1f4b7f] hover:underline">
                    Fiche
                  </button>
                )}
                {e.url && (
                  <a href={e.url} target="_blank" rel="noreferrer" className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-[#1f4b7f] hover:underline">
                    PDF <ExternalLink size={12} />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {ouvert && (
        <Suspense fallback={null}>
          <FormulaireTerrain
            key={`${formId}-${ouvert.lead.id}`}
            def={def}
            lead={ouvert.lead}
            libre={ouvert.libre}
            email={email}
            onClose={() => {
              setOuvert(null);
              setQ("");
            }}
            enregistrerFiche={ouvert.libre ? undefined : enregistrerFiche(ouvert.lead.id)}
          />
        </Suspense>
      )}
    </div>
  );
}
