// ─────────────────────────────────────────────────────────────────────────
// « Terrain » : la rubrique des formulaires de chantier (pré-visite, PV de
// pose…), à part dans le menu. On choisit le formulaire, puis le client :
// suggestions de Pac Pac dès 2 lettres (nom, ville ou téléphone), ou un nom
// tapé librement pour un client qui n'est pas dans le CRM. En bas, les
// derniers formulaires envoyés (PDF rangés dans les Documents).
// ─────────────────────────────────────────────────────────────────────────
import { BarrePage, LibelleBarre, ongletClasse } from "@/components/BarrePage";
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { ClipboardCheck, ExternalLink, FileText, Link2, Loader2, Pencil, Plus, Search, UserPlus, UserRound, X } from "lucide-react";
import { useLeads } from "@/lib/crmStore";
import { crmFirestore } from "@/lib/crmDb";
import { CRM_DOCUMENTS_COLLECTION } from "@/lib/crmDocs";
import { CRM_LEADS_COLLECTION, formatPhone, type Lead } from "@/lib/crm";
import { FORMULAIRES } from "@/lib/formulaires";
import { dateFr, type FormDef } from "@/lib/formTerrain";
import { formulaireVide, useFormulairesPerso, versFormDef, type FormPerso } from "@/lib/formulairesPerso";
import { memberName } from "@/lib/crmTeam";

const FormulaireTerrain = lazy(() => import("@/components/FormulaireTerrain"));
const ConstructeurFormulaire = lazy(() => import("@/components/ConstructeurFormulaire"));

const sansAccent = (s: string) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
const chiffres = (s: string) => String(s ?? "").replace(/\D/g, "");

// Recherche d'un client de Pac Pac : téléphone (4 chiffres), début des mots du nom, ou ville.
function chercherClients(q: string, clients: Lead[], min = 2): Lead[] {
  const t = sansAccent(q.trim());
  if (t.length < min) return [];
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
}

const AIDE: Record<string, string> = {
  previsite: "Avant le devis : logement, chauffage, emplacement, électricité, photos.",
  pv_pose: "Après la pose : matériel, contrôles, photos et signatures.",
  entretien: "Visite d'entretien : contrôles, état de la pompe, prochain passage.",
  sav: "Dépannage : panne, code erreur, réparation, ce qu'il reste à faire.",
  rapport_photo: "Juste des photos du chantier, avec un commentaire.",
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
  const [ouvert, setOuvert] = useState<{ lead: Lead; libre: boolean; formId: string } | null>(null);
  const zoneForm = useRef<HTMLDivElement>(null);
  const [envois, setEnvois] = useState<Envoi[] | null>(null);
  const [aRattacher, setARattacher] = useState<string | null>(null);
  // Formulaires créés par l'équipe (constructeur) : à la suite de ceux d'IP5.
  const perso = useFormulairesPerso();
  const [edition, setEdition] = useState<FormPerso | null>(null);
  const zoneEdition = useRef<HTMLDivElement>(null);
  const tous = useMemo<FormDef[]>(() => [...FORMULAIRES, ...(perso ?? []).filter((f) => f.actif).map(versFormDef)], [perso]);
  const formulaireDe = (id: string): FormDef | undefined => tous.find((f) => f.id === id) ?? (perso ?? []).map(versFormDef).find((f) => f.id === id);
  const idsSuivis = useMemo(() => [...FORMULAIRES.map((f) => f.id), ...(perso ?? []).map((f) => f.id)].slice(0, 30), [perso]);
  const cleIds = idsSuivis.join(",");
  const persoChoisi = (perso ?? []).find((f) => f.id === formId);
  const editer = (f: FormPerso) => {
    setEdition(f);
    setOuvert(null);
    setTimeout(() => zoneEdition.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };

  // Derniers formulaires envoyés (index des Documents).
  useEffect(() => {
    let unsub: (() => void) | undefined;
    let fini = false;
    (async () => {
      try {
        const { m, db } = await crmFirestore();
        unsub = m.onSnapshot(
          m.query(m.collection(db, CRM_DOCUMENTS_COLLECTION), m.where("formulaire", "in", cleIds.split(","))),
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
  }, [cleIds]);

  const clients = useMemo(() => (leads ?? []).filter((l) => !l.board || l.board === "leads"), [leads]);
  const suggestions = useMemo(() => chercherClients(q, clients, 1), [q, clients]);

  const def = formulaireDe(formId) ?? FORMULAIRES[0];
  const defOuvert = (ouvert && formulaireDe(ouvert.formId)) || def;
  // Le formulaire s'affiche dans la page, juste sous la recherche.
  const ouvrir = (lead: Lead, libre: boolean) => {
    setOuvert({ lead, libre, formId });
    setQ("");
    setTimeout(() => zoneForm.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };
  // Entrée : la fiche dont le nom correspond exactement, sinon le nom tapé (client hors CRM).
  const valider = () => {
    const nom = q.trim();
    if (!nom) return;
    const exact = suggestions.find((l) => sansAccent(l.name).trim() === sansAccent(nom));
    ouvrir(exact ?? clientLibre(nom), !exact);
  };

  // Fiche ouverte depuis la page : mise à jour avec la même fonction que le reste du CRM.
  const enregistrerFiche = (id: string) => async (patch: Record<string, unknown>) => {
    const { m, db } = await crmFirestore();
    await m.updateDoc(m.doc(db, CRM_LEADS_COLLECTION, id), { ...patch, crmOwned: true, updatedAt: m.serverTimestamp(), updatedBy: email });
  };

  // Rattache un formulaire rempli « hors CRM » à une fiche de Pac Pac : le PDF et
  // ses photos (même ownerId terrain_…) passent dans les Documents de la fiche,
  // une note s'ajoute, et la date de visite est reportée (pré-visite). Le passage
  // en « Installé » du PV de pose n'est fait que si la case est cochée.
  const rattacher = async (e: Envoi, lead: Lead, installe: boolean) => {
    const f = formulaireDe(e.formulaire);
    const { m, db } = await crmFirestore();
    const snap = await m.getDocs(m.query(m.collection(db, CRM_DOCUMENTS_COLLECTION), m.where("ownerId", "==", e.ownerId)));
    for (const d of snap.docs) {
      await m.updateDoc(d.ref, {
        ownerId: lead.id,
        ownerName: lead.name || e.client,
        formulaireLibre: false,
        rattacheDe: e.ownerId,
        rattachePar: email,
        rattacheLe: m.serverTimestamp(),
      });
    }
    const v = { date: e.date };
    const patch: Record<string, unknown> = {
      ...(e.date && f?.patch ? f.patch(v, lead) : {}),
      ...(e.date && installe && f?.caseFinale ? f.caseFinale.patch(v, lead) : {}),
      notes: m.arrayUnion({
        id: Math.random().toString(36).slice(2, 10),
        text: `📎 ${f?.nom ?? "Formulaire"} du ${dateFr(e.date) || dateFr(e.at)} rattaché(e) à la fiche (rempli au nom de « ${e.client} », ${snap.size} fichier${snap.size > 1 ? "s" : ""}).`,
        by: email,
        at: new Date().toISOString(),
        kind: "note",
      }),
    };
    await enregistrerFiche(lead.id)(patch);
    setARattacher(null);
  };

  return (
    <div className="space-y-4 w-full">
      <BarrePage className="!mb-0">
        <LibelleBarre>Formulaire</LibelleBarre>
        {tous.map((f) => (
          <button key={f.id} onClick={() => setFormId(f.id)} title={AIDE[f.id] ?? f.sousTitrePdf} className={ongletClasse(formId === f.id)} data-onglet-formulaire={f.id}>
            <ClipboardCheck size={14} /> {f.nom}
          </button>
        ))}
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {persoChoisi && (
            <button onClick={() => editer(persoChoisi)} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[13px] font-semibold text-gray-600 hover:bg-gray-100" data-modifier-formulaire>
              <Pencil size={13} /> Modifier
            </button>
          )}
          {(perso ?? []).some((f) => !f.actif) && (
            <select
              value=""
              onChange={(e) => {
                const f = (perso ?? []).find((x) => x.id === e.target.value);
                if (f) editer(f);
              }}
              className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-[12.5px] text-gray-600"
              title="Formulaires cachés (brouillons)"
            >
              <option value="">Brouillons…</option>
              {(perso ?? [])
                .filter((f) => !f.actif)
                .map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nom || "Sans nom"}
                  </option>
                ))}
            </select>
          )}
          <button
            onClick={() => editer(formulaireVide(email))}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#f97316] hover:bg-[#ea580c] px-3 py-1.5 text-[13px] font-bold text-white"
            data-creer-formulaire
          >
            <Plus size={14} /> Créer un formulaire
          </button>
        </span>
      </BarrePage>

      {edition && (
        <div ref={zoneEdition} className="scroll-mt-20">
          <Suspense fallback={<p className="text-sm text-gray-400 p-4">Ouverture du constructeur…</p>}>
            <ConstructeurFormulaire
              key={edition.id}
              depart={edition}
              email={email}
              onFermer={() => setEdition(null)}
              onEnregistre={(f) => {
                setEdition(null);
                if (f.actif && !f.supprime) setFormId(f.id);
                else if (formId === f.id) setFormId(FORMULAIRES[0].id);
              }}
            />
          </Suspense>
        </div>
      )}

      <div className={`${edition ? "hidden" : "grid"} gap-4 lg:grid-cols-2 items-start`}>
      <section className="rounded-xl border border-[#e6eaf2] bg-white p-4 space-y-3">
        <h2 className="text-[15px] font-bold text-gray-900">Le client</h2>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                valider();
              }
            }}
            placeholder="Nom, ville ou téléphone (ou un nouveau nom)"
            className="w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 py-3 text-[15px] focus:outline-none focus:ring-2 focus:ring-[#1f4b7f]/30"
            data-recherche-client
          />
        </div>
        {q.trim().length >= 1 && (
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
                  <span className="block text-xs text-gray-500">{suggestions.length ? "Nouveau client, pas dans le CRM (touche Entrée)" : "Pas dans le CRM : commencer avec ce nom (touche Entrée)"}</span>
                </span>
                <span className="shrink-0 text-xs font-bold text-[#f97316]">{def.nom} →</span>
              </button>
            </li>
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-[#e6eaf2] bg-white p-4 lg:max-h-[420px] lg:overflow-y-auto">
        <h2 className="text-[15px] font-bold text-gray-900 mb-2">Derniers formulaires envoyés</h2>
        {envois === null ? (
          <p className="text-sm text-gray-400">Chargement…</p>
        ) : envois.length === 0 ? (
          <p className="text-sm text-gray-400">Aucun formulaire envoyé pour l'instant.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {envois.map((e) => (
              <li key={e.id} className="py-2">
                <div className="flex items-center gap-3">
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
                {e.libre && (
                  <button
                    onClick={() => setARattacher(aRattacher === e.id ? null : e.id)}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#f97316] hover:bg-[#ea580c] text-white px-2.5 py-1 text-xs font-bold"
                    data-rattacher
                  >
                    <Link2 size={13} /> Rattacher à une fiche
                  </button>
                )}
                {e.url && (
                  <a href={e.url} target="_blank" rel="noreferrer" className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-[#1f4b7f] hover:underline">
                    PDF <ExternalLink size={12} />
                  </a>
                )}
                </div>
                {aRattacher === e.id && (
                  <Rattacher envoi={e} f={formulaireDe(e.formulaire)} clients={clients} onFermer={() => setARattacher(null)} onChoisir={(l, inst) => rattacher(e, l, inst)} />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      </div>

      <div ref={zoneForm} className="scroll-mt-20">
        {ouvert && (
          <Suspense fallback={<p className="text-sm text-gray-400 p-4">Ouverture du formulaire…</p>}>
            <FormulaireTerrain
              key={`${ouvert.formId}-${ouvert.lead.id}`}
              def={defOuvert}
              lead={ouvert.lead}
              libre={ouvert.libre}
              email={email}
              dansLaPage
              onClose={() => {
                setOuvert(null);
                setQ("");
              }}
              enregistrerFiche={ouvert.libre ? undefined : enregistrerFiche(ouvert.lead.id)}
            />
          </Suspense>
        )}
      </div>

    </div>
  );
}

// Petit panneau sous la ligne : on cherche la fiche (2 lettres), on la choisit, on valide.
function Rattacher({
  envoi,
  f,
  clients,
  onFermer,
  onChoisir,
}: {
  envoi: Envoi;
  f: FormDef | undefined;
  clients: Lead[];
  onFermer: () => void;
  onChoisir: (l: Lead, installe: boolean) => Promise<void>;
}) {
  const [q, setQ] = useState(envoi.client);
  const [choisi, setChoisi] = useState<Lead | null>(null);
  const [installe, setInstalle] = useState(false);
  const [envoi_, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const res = useMemo(() => chercherClients(q, clients), [q, clients]);

  const valider = async () => {
    if (!choisi) return;
    setEnvoi(true);
    setErreur("");
    try {
      await onChoisir(choisi, installe);
    } catch (err) {
      console.error(err);
      setErreur("Le rattachement n'a pas abouti (réseau ?). Réessayez : ce qui est déjà rattaché reste rattaché.");
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="mt-2 ml-7 rounded-xl border border-orange-200 bg-orange-50/50 p-3 space-y-2" data-panneau-rattacher>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-gray-700">À quelle fiche de Pac Pac rattacher ce {f?.nom ?? "formulaire"} ?</p>
        <button onClick={onFermer} className="text-gray-400 hover:text-gray-600" aria-label="Fermer">
          <X size={15} />
        </button>
      </div>
      {choisi ? (
        <div className="flex items-center gap-2 rounded-lg bg-white border border-gray-200 px-3 py-2">
          <UserRound size={15} className="text-[#1f4b7f] shrink-0" />
          <span className="min-w-0 flex-1 text-sm">
            <span className="font-semibold text-gray-800">{choisi.name || "Sans nom"}</span>
            <span className="text-gray-500">{[choisi.city, choisi.phone && formatPhone(choisi.phone)].filter(Boolean).map((x) => ` · ${x}`).join("")}</span>
          </span>
          <button onClick={() => setChoisi(null)} className="text-xs font-bold text-[#1f4b7f] hover:underline">
            Changer
          </button>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={q}
              onChange={(ev) => setQ(ev.target.value)}
              placeholder="Nom, ville ou téléphone"
              className="w-full rounded-lg border border-gray-200 bg-white pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4b7f]/30"
              data-recherche-rattacher
            />
          </div>
          {q.trim().length < 2 ? (
            <p className="text-xs text-gray-400">Tapez au moins 2 lettres.</p>
          ) : res.length === 0 ? (
            <p className="text-xs text-gray-500">Aucune fiche trouvée. Créez d'abord le client dans Pac Pac, puis revenez ici.</p>
          ) : (
            <ul className="rounded-lg border border-gray-100 bg-white divide-y divide-gray-100 overflow-hidden">
              {res.map((l) => (
                <li key={l.id}>
                  <button onClick={() => setChoisi(l)} className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[#eef3fa]" data-suggestion-rattacher>
                    <UserRound size={15} className="text-[#1f4b7f] shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-gray-800 truncate">{l.name || "Sans nom"}</span>
                      <span className="block text-xs text-gray-500 truncate">{[l.city, l.phone && formatPhone(l.phone)].filter(Boolean).join(" · ")}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {choisi && f?.caseFinale && (
        <label className="flex items-start gap-2 text-xs text-gray-700">
          <input type="checkbox" checked={installe} onChange={(ev) => setInstalle(ev.target.checked)} className="mt-0.5" />
          <span>{f.caseFinale.label}</span>
        </label>
      )}
      {choisi && (
        <button
          onClick={valider}
          disabled={envoi_}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#f97316] hover:bg-[#ea580c] disabled:opacity-60 text-white px-3 py-1.5 text-sm font-bold"
          data-valider-rattacher
        >
          {envoi_ ? <Loader2 size={14} className="animate-spin" /> : <Link2 size={14} />} Rattacher à cette fiche
        </button>
      )}
      {erreur && <p className="text-xs text-red-600">{erreur}</p>}
    </div>
  );
}
