import { chargerFonctions } from "@/lib/demo";
import NomClient from "@/components/NomClient";
import { ouvrirClient, useRechercheDemandee } from "@/lib/ficheClient";
import React, { Suspense, useEffect, useState, useMemo, type ReactNode } from "react";
import { aGarde, dateGarde, garder, useGarde } from "@/lib/garde";
import { SuiviPac } from "./pagesAPart";
import { BarrePage, LibelleBarre, ongletClasse } from "@/components/BarrePage";
import {
  ExternalLink,
  Search,
  RefreshCw,
  AlertCircle,
  FileCheck2,
  Calendar,
  Euro,
  MapPin,
  Clock,
  ShieldAlert,
  Flame,
  CheckCircle2,
  Phone,
  Check,
  ChevronDown,
  ChevronRight,
  X,
} from "lucide-react";
import { getEspaceProApp } from "@/lib/espacePro";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Link2 } from "lucide-react";
import FeuilleBas from "@/components/FeuilleBas";
import PagesTel, { type PageTel } from "@/components/appli/Pages";
import { BoutonAppel, EtiquetteTel, LigneTel, ListeTel } from "@/components/appli/Morceaux";
import { BoutonChercher } from "@/components/appli/Chercher";
import { quandAppeler } from "@/lib/fileAppel";
import { retourMenu } from "@/lib/telephone";
import { useIsMobile } from "@/hooks/use-mobile";
import BrandLoader from "@/components/BrandLoader";
import { useLeads } from "@/lib/crmStore";
import { crmFirestore } from "@/lib/crmDb";
import { TOTALS_VIEWERS, formatPhone, type Lead } from "@/lib/crm";
import { SUIVI, SUIVI_KEY, datePoseOf, dateVtOf, makeMatcher, prochainesEtapes, suiviLabel, suiviOf } from "@/lib/suiviPraimy";

interface PraimyDossier {
  id: string;
  reference: string;
  statut: string;
  global_status: string;
  progress: number;
  is_urgent?: boolean;
  company_nom?: string;
  client_nom?: string;
  client_ville?: string;
  ville?: string;
  address_ban_type?: string;
  created_at?: string;
  updated_at?: string;
  reste_a_charge_ttc?: number;
  montant_ttc?: number;
  prime_cee?: number;
  mpr_amount_eur?: number;
  is_blocked?: boolean;
  awaiting_me?: boolean;
  next_action_label?: string;
}

const STATUT_BADGES: Record<string, { label: string; bg: string; text: string }> = {
  devis: { label: "Devis en cours", bg: "bg-blue-50 border-blue-200", text: "text-blue-700" },
  signature: { label: "En signature", bg: "bg-amber-50 border-amber-200", text: "text-amber-700" },
  signe: { label: "Signé", bg: "bg-emerald-50 border-emerald-200", text: "text-emerald-700" },
  visite: { label: "Visite technique", bg: "bg-purple-50 border-purple-200", text: "text-purple-700" },
  pose: { label: "Installation / Pose", bg: "bg-indigo-50 border-indigo-200", text: "text-indigo-700" },
  termine: { label: "Terminé", bg: "bg-green-50 border-green-200", text: "text-green-800" },
  brouillon: { label: "Brouillon", bg: "bg-gray-50 border-gray-200", text: "text-gray-600" },
};

// Ordre de progression d'un dossier Praimy, du début à la fin.
const STEPS: { key: string; color: string }[] = [
  { key: "brouillon", color: "#9ca3af" },
  { key: "devis", color: "#3b82f6" },
  { key: "signature", color: "#f59e0b" },
  { key: "signe", color: "#10b981" },
  { key: "visite", color: "#8b5cf6" },
  { key: "pose", color: "#6366f1" },
  { key: "termine", color: "#16a34a" },
];
const stepIndex = (statut?: string) => {
  const i = STEPS.findIndex((s) => s.key === (statut || "").toLowerCase());
  return i < 0 ? STEPS.length : i;
};

function formatStatus(statut: string, globalStatus?: string) {
  const key = (statut || "").toLowerCase();
  const found = STATUT_BADGES[key];
  if (found) return found;

  const pretty = (statut || globalStatus || "Inconnu")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());

  return { label: pretty, bg: "bg-gray-100 border-gray-200", text: "text-gray-700" };
}

// Dernière action sur le dossier : mise à jour chez Praimy ou dernière ligne de suivi dans le CRM.
const derniereAction = (updatedAt?: string, lead?: Lead | null) => {
  const dates = [updatedAt ?? "", ...(lead?.notes ?? []).filter((n) => /@/.test(n.by)).map((n) => n.at)].filter(Boolean).sort();
  return dates.length ? dates[dates.length - 1] : "";
};
const relance = (iso: string) => {
  if (!iso) return { jours: null as number | null, cls: "text-gray-300" };
  const jours = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return { jours, cls: jours >= 15 ? "bg-red-100 text-red-700" : jours >= 6 ? "bg-orange-100 text-orange-700" : "bg-emerald-100 text-emerald-700" };
};

const frCourt = (iso: string) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "");

// « Avancement » : nos 8 étapes en points reliés. Un clic coche / décoche l'étape (enregistré sur la fiche + trace dans la discussion).
const COURT = ["Propal", "Signée", "MPR à faire", "MPR faite", "VT à caler", "VT calée", "Pose calée", "Installé"];
// Dossier PRAIMY sans fiche Pac Pac trouvée : on choisit la fiche du client dans une petite liste.
function Relier({ d, leads, email, ouvert }: { d: PraimyDossier; leads: Lead[]; email: string; ouvert?: boolean }) {
  const [q, setQ] = useState((d.client_nom || "").split(/\s+/).filter((w) => w.length > 2).slice(-1)[0] ?? "");
  const [busy, setBusy] = useState(false);
  const norm = (v?: string) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const choix = useMemo(() => {
    const t = norm(q).trim();
    if (t.length < 2) return [];
    return leads.filter((l) => !l.deletedAt && (l.board || "leads") === "leads" && (norm(l.name).includes(t) || String(l.phone ?? "").replace(/\s/g, "").includes(t.replace(/\s/g, "")))).slice(0, 8);
  }, [q, leads]);
  const relier = async (l: Lead) => {
    setBusy(true);
    try {
      const { m, db } = await crmFirestore();
      await m.updateDoc(m.doc(db, "crm_leads", l.id), {
        "fields.refPraimy": String(d.reference || ""),
        crmOwned: true,
        updatedAt: m.serverTimestamp(),
        updatedBy: email,
        notes: m.arrayUnion({ id: Math.random().toString(36).slice(2, 12), text: `Relié au dossier PRAIMY ${d.reference || ""}`, by: email, at: new Date().toISOString(), kind: "statut" }),
      });
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  };
  const corps = (
    <>
        <p className="px-1 pb-1.5 text-xs text-gray-600">
          Quel client de Pac Pac correspond à <b>{d.client_nom || "ce dossier"}</b> ?
        </p>
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom ou téléphone…" className="w-full rounded-lg border border-gray-200 px-2.5 py-1.5 text-sm focus:outline-none focus:border-[#1f4b7f]" />
        <div className="mt-1 max-h-60 overflow-auto">
          {choix.map((l) => (
            <button key={l.id} disabled={busy} onClick={() => relier(l)} className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-[#edf2f8] disabled:opacity-50">
              <p className="text-sm font-semibold text-gray-900">{l.name}</p>
              <p className="text-[11px] text-gray-500">{[l.phone, l.fields?.ville || l.fields?.city].filter(Boolean).join(" · ") || "—"}</p>
            </button>
          ))}
          {q.trim().length >= 2 && !choix.length && <p className="px-2 py-2 text-xs text-gray-400">Aucun client trouvé.</p>}
        </div>
    </>
  );
  if (ouvert)
    return (
      <>
        <label className="tel-champ">
          <span>Quel client de Pac Pac est-ce ?</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom ou téléphone" autoComplete="off" />
        </label>
        <ul className="tel-lignes">
          {choix.map((l) => (
            <LigneTel key={l.id} nom={l.name || "Sans nom"} infos={[l.city, l.phone && formatPhone(l.phone)].filter(Boolean).join(", ")} aller="Choisir" onOuvrir={busy ? undefined : () => void relier(l)} />
          ))}
        </ul>
        {q.trim().length >= 2 && !choix.length && <p className="tel-rien">Aucun client à ce nom.</p>}
      </>
    );
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-[#9fb4cf] px-2.5 py-1 text-[11px] font-semibold text-[#1f4b7f] hover:bg-[#edf2f8]" title="Ce dossier PRAIMY n'est rattaché à aucun client de Pac Pac : choisissez le bon client pour suivre son avancement ici">
          <Link2 size={12} /> Choisir le client dans Pac Pac
        </button>
      </PopoverTrigger>
      <PopoverContent dir="ltr" align="start" className="w-72 p-2 bg-white shadow-xl border border-[#e6eaf2]">
        {corps}
      </PopoverContent>
    </Popover>
  );
}

// `ouvert` : le contenu directement dans la page (téléphone), sans petite fenêtre à ouvrir.
function Avancement({ lead, email, dossier, leads, ouvert }: { lead: Lead | null; email: string; dossier: PraimyDossier; leads: Lead[]; ouvert?: boolean }) {
  const [busy, setBusy] = useState("");
  if (!lead) return <Relier d={dossier} leads={leads} email={email} ouvert={ouvert} />;
  const tags = suiviOf(lead);
  const fait = SUIVI.map((o) => tags.includes(o.key));
  const dernier = fait.lastIndexOf(true);
  const toggle = async (key: string) => {
    const on = tags.includes(key);
    const next = SUIVI.map((o) => o.key).filter((k) => (k === key ? !on : tags.includes(k)));
    setBusy(key);
    try {
      const { m, db } = await crmFirestore();
      await m.updateDoc(m.doc(db, "crm_leads", lead.id), {
        [`fields.${SUIVI_KEY}`]: next.join(","),
        crmOwned: true,
        updatedAt: m.serverTimestamp(),
        updatedBy: email,
        notes: m.arrayUnion({
          id: Math.random().toString(36).slice(2, 12),
          text: `Suivi Praimy : ${on ? "retiré" : "fait"} « ${suiviLabel(key)} »`,
          by: email,
          at: new Date().toISOString(),
          kind: "statut",
        }),
      });
    } catch (e) {
      console.error(e);
    } finally {
      setBusy("");
    }
  };
  const nb = fait.filter(Boolean).length;
  const fini = fait[SUIVI.length - 1];
  const corps = (
    <>
        <p className="px-1 pb-1 text-xs font-bold text-gray-700">Cochez ce qui est fait</p>
        {SUIVI.map((o, i) => (
          <button
            key={o.key}
            onClick={() => toggle(o.key)}
            disabled={!!busy}
            className="w-full flex items-center gap-2 rounded-lg px-1.5 py-1.5 text-left text-sm hover:bg-[#edf2f8] disabled:opacity-60"
          >
            <span className={`h-5 w-5 shrink-0 rounded-md flex items-center justify-center ${fait[i] ? "bg-[#1f4b7f] text-white" : "border-2 border-gray-300"} ${busy === o.key ? "animate-pulse" : ""}`}>
              {fait[i] && <Check size={13} strokeWidth={3} />}
            </span>
            <span className={fait[i] ? "text-gray-900 font-semibold" : "text-gray-600"}>{o.label.replace(/^\d+\.\s*/, "")}</span>
          </button>
        ))}
    </>
  );
  if (ouvert)
    return (
      <div>
        <h3 className="tel-section">Ce qui est fait</h3>
        {SUIVI.map((o, i) => (
          <button key={o.key} type="button" aria-pressed={fait[i]} disabled={!!busy} onClick={() => void toggle(o.key)} className="tel-rang coche">
            <i>{fait[i] && <Check size={17} strokeWidth={3} />}</i>
            <span>{o.label.replace(/^\d+\.\s*/, "")}</span>
          </button>
        ))}
      </div>
    );
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="group/av w-[190px] text-left rounded-lg px-1.5 py-1 -mx-1.5 hover:bg-[#edf2f8] transition" title="Voir et cocher les étapes">
          <div className="flex items-center gap-2">
            <div className="h-2 flex-1 rounded-full bg-gray-200 overflow-hidden">
              <div className="h-full rounded-full transition-all" style={{ width: `${(nb / SUIVI.length) * 100}%`, background: fini ? "#059669" : "linear-gradient(90deg,#2b5a8f,#173a5e)" }} />
            </div>
            <span className="text-[11px] font-extrabold text-gray-700 tabular-nums">{nb}/{SUIVI.length}</span>
          </div>
          <p className="mt-0.5 text-[11px] text-gray-500 truncate group-hover/av:text-[#1f4b7f]">
            {dernier < 0 ? "Rien de fait · cliquer pour cocher" : `Fait : ${COURT[dernier]}`}
          </p>
        </button>
      </PopoverTrigger>
      <PopoverContent dir="ltr" align="start" className="w-64 p-2 bg-white shadow-xl border border-[#e6eaf2]">
        {corps}
      </PopoverContent>
    </Popover>
  );
}

// Groupes du tableau : ce qu'il faut faire pour le client (le plus urgent en haut).
// Couleurs : rouge = urgent, bleu = à nous d'agir, ambre = on attend, vert = ok, gris = à ranger.
const A_FAIRE: { k: string; /** Onglet de l'appli. */ court: string; titre: string; couleur: string }[] = [
  { k: "attente", court: "PRAIMY attend", titre: "PRAIMY attend quelque chose de nous", couleur: "#dc2626" },
  { k: "propal", court: "À signer", titre: "Proposition à envoyer ou à faire signer", couleur: "#579bfc" },
  { k: "mpr", court: "MPR à faire", titre: "Demande MaPrimeRénov' à faire", couleur: "#a25ddc" },
  { k: "vt", court: "Pré-visite", titre: "Pré-visite à programmer", couleur: "#ff642e" },
  { k: "pose", court: "Pose à fixer", titre: "Installation à programmer", couleur: "#fdab3d" },
  { k: "attendre", court: "On attend", titre: "On attend l'accord MaPrimeRénov'", couleur: "#d97706" },
  { k: "suivre", court: "Pose calée", titre: "Installation calée : suivre la pose", couleur: "#00c875" },
  { k: "fini", court: "Installés", titre: "Installés", couleur: "#037f4c" },
  { k: "relier", court: "À relier", titre: "Client à choisir dans Pac Pac", couleur: "#7f8794" },
];
function aFaire(d: PraimyDossier, lead: Lead | null): number {
  const k = (() => {
    if (d.awaiting_me) return "attente";
    if (!lead) return "relier";
    const e = prochainesEtapes(lead)[0] ?? "";
    if (e.startsWith("✅")) return "fini";
    if (/proposition|signature/i.test(e)) return "propal";
    if (/demande MaPrimeR/i.test(e)) return "mpr";
    if (/pré-visite/i.test(e)) return "vt";
    if (/^Attendre/i.test(e)) return "attendre";
    if (/installation/i.test(e)) return "pose";
    return "suivre";
  })();
  return A_FAIRE.findIndex((g) => g.k === k);
}

const contient = (d: PraimyDossier, texte: string) => {
  const q = texte.trim().toLowerCase();
  return !q || [d.reference, d.client_nom, d.client_ville, d.ville].some((x) => x?.toLowerCase().includes(q));
};

// Deux vues dans la page (21/12) : les dossiers lus chez PRAIMY, et le suivi des poses
// (fichier Kanban PAC d'Alexis, rangé dans le CRM). Choix gardé sur l'appareil.
export default function PraimyCRM({ email }: { email: string }) {
  const [vue, setVue] = useState<"praimy" | "suivi">(() => {
    try {
      return localStorage.getItem("crm-praimy-vue") === "suivi" ? "suivi" : "praimy";
    } catch {
      return "praimy";
    }
  });
  const choisir = (v: "praimy" | "suivi") => {
    setVue(v);
    try {
      localStorage.setItem("crm-praimy-vue", v);
    } catch {
      /* non essentiel */
    }
  };
  const tel = useIsMobile();
  const entete = tel ? (
    <span className="tel-vues">
      <button type="button" aria-pressed={vue === "praimy"} onClick={() => choisir("praimy")}>
        PRAIMY
      </button>
      <button type="button" aria-pressed={vue === "suivi"} onClick={() => choisir("suivi")}>
        Poses
      </button>
    </span>
  ) : (
    <>
      <LibelleBarre>Vue</LibelleBarre>
      <button onClick={() => choisir("praimy")} className={ongletClasse(vue === "praimy")}>
        Dossiers
      </button>
      <button onClick={() => choisir("suivi")} className={ongletClasse(vue === "suivi")}>
        Suivi des poses
      </button>
      <span className="mx-1 h-5 w-px shrink-0 bg-[#e6eaf2]" />
    </>
  );
  return vue === "suivi" ? (
    <Suspense fallback={<BrandLoader />}>
      <SuiviPac email={email} entete={entete} voirMarges={TOTALS_VIEWERS.includes(email.toLowerCase())} />
    </Suspense>
  ) : (
    <DossiersPraimy email={email} entete={entete} />
  );
}

// Téléphone : le dossier touché s'ouvre en bas de l'écran, avec tout ce que montre le tableau de l'ordinateur.
function DossierTel({ d, lead, leads, email, onFermer }: { d: PraimyDossier; lead: Lead | null; leads: Lead[]; email: string; onFermer: () => void }) {
  const vt = dateVtOf(lead);
  const pose = datePoseOf(lead);
  const lignes = [
    ["Mail", lead?.email],
    ["Chez PRAIMY", formatStatus(d.statut, d.global_status).label],
    [d.awaiting_me ? "PRAIMY attend" : "Prochaine étape PRAIMY", d.next_action_label],
    ["À faire chez nous", prochainesEtapes(lead).filter((e) => !e.startsWith("✅")).join(", ")],
    ["Pré-visite", vt && [frCourt(vt), lead?.fields.heureVt].filter(Boolean).join(" à ")],
    ["Pose", pose && [frCourt(pose), lead?.fields.heurePose].filter(Boolean).join(" à ")],
    ["Reste à charge", typeof d.reste_a_charge_ttc === "number" ? `${d.reste_a_charge_ttc.toLocaleString("fr-FR")} €` : ""],
  ].filter((x): x is [string, string] => !!x[1]);
  return (
    <FeuilleBas titre={d.client_nom || lead?.name || "Client sans nom"} sousTitre={[d.client_ville || d.ville, d.reference].filter(Boolean).join(", ")} onFermer={onFermer}>
      <dl className="tel-infos">
        {lignes.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <Avancement lead={lead} email={email} dossier={d} leads={leads} ouvert />
      {lead && (
        <button type="button" onClick={() => (onFermer(), ouvrirClient(lead.id))} className="tel-gros">
          Ouvrir la fiche
        </button>
      )}
      <a href={`https://portail.praimy.fr/dossiers/${d.id}`} target="_blank" rel="noopener noreferrer" className="tel-lien">
        Voir chez PRAIMY
      </a>
    </FeuilleBas>
  );
}

const lireDossiers = async () => {
  const app = await getEspaceProApp();
  const { getFunctions, httpsCallable } = await chargerFonctions();
  const r = await httpsCallable<void, { items: PraimyDossier[] }>(getFunctions(app, "europe-west9"), "listPraimyDossiers")();
  return r.data?.items ?? [];
};
/** Lus d'avance la première fois : PRAIMY met plusieurs secondes à répondre. */
export const avance = async () => {
  if (!aGarde("praimy")) garder("praimy", await lireDossiers());
};

function DossiersPraimy({ email, entete }: { email: string; entete: ReactNode }) {
  const { data: allLeads } = useLeads();
  const matchLead = useMemo(() => makeMatcher(allLeads ?? []), [allLeads]);
  // PRAIMY met quelques secondes à répondre : on affiche d'abord les dossiers de la dernière fois.
  const [dossiers, setDossiers] = useGarde<PraimyDossier[]>("praimy", []);
  const [loading, setLoading] = useState(!aGarde("praimy"));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  useRechercheDemandee("praimy", setQuery);
  const [filterStatut, setFilterStatut] = useState<string>("all");
  const [fermes, setFermes] = useState<Set<string>>(new Set());
  const basculer = (k: string) =>
    setFermes((f) => {
      const n = new Set(f);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  // « Mettre à jour » : recharge les dossiers PRAIMY et recopie leurs étapes dans Pac Pac, en un seul bouton.
  const mettreAJour = () => {
    loadDossiers(true);
    syncToPacPac();
  };
  const syncToPacPac = async () => {
    try {
      const app = await getEspaceProApp();
      const { getFunctions, httpsCallable } = await chargerFonctions();
      const functions = getFunctions(app, "europe-west9");
      const syncFn = httpsCallable<void, { success: boolean; updatedCount: number }>(
        functions,
        "syncPraimyToPacPac"
      );
      await syncFn();
    } catch (err: any) {
      console.error(err);
    }
  };

  const loadDossiers = async (isManual = false) => {
    if (!isManual && Date.now() - dateGarde("praimy") < 60_000) return;
    if (isManual) setRefreshing(true);
    else if (!aGarde("praimy")) setLoading(true);
    setError(null);

    try {
      setDossiers(await lireDossiers());
    } catch (err: any) {
      setError(err?.message || "Impossible de récupérer les dossiers Praimy.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDossiers();
  }, []);

  const filtered = useMemo(() => {
    return dossiers.filter((d) => {
      const matchQuery = contient(d, query);

      const matchStatut =
        filterStatut === "all" ||
        filterStatut.startsWith("__") ||
        d.statut?.toLowerCase() === filterStatut.toLowerCase() ||
        d.global_status?.toLowerCase() === filterStatut.toLowerCase();

      return matchQuery && matchStatut;
    })
      .map((d) => ({ d, g: aFaire(d, matchLead(d.reference, d.client_nom)) }))
      .sort((a, b) => a.g - b.g || String(b.d.updated_at ?? "").localeCompare(String(a.d.updated_at ?? "")))
      .map((x) => x.d);
  }, [dossiers, query, filterStatut, matchLead]);

  const stats = useMemo(() => {
    const total = dossiers.length;
    const signes = dossiers.filter((d) => d.statut === "signe").length;
    const signatures = dossiers.filter((d) => d.statut === "signature").length;
    const devis = dossiers.filter((d) => d.statut === "devis").length;
    const urgents = dossiers.filter((d) => d.is_urgent).length;
    const bySteps = STEPS.map((st) => ({ ...st, count: dossiers.filter((d) => (d.statut || "").toLowerCase() === st.key).length }));
    const autres = dossiers.filter((d) => stepIndex(d.statut) === STEPS.length).length;
    return { total, signes, signatures, devis, urgents, bySteps, autres };
  }, [dossiers]);

  const attente = dossiers.filter((d) => d.awaiting_me).length;
  const aRelier = dossiers.filter((d) => !matchLead(d.reference, d.client_nom)).length;
  const liste = filterStatut === "__attente" ? filtered.filter((d) => d.awaiting_me) : filterStatut === "__relier" ? filtered.filter((d) => !matchLead(d.reference, d.client_nom)) : filtered;

  const vieux = error && dossiers.length ? `PRAIMY ne répond pas. Voici les dossiers du ${new Date(dateGarde("praimy")).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.` : "";

  // Appli : un onglet par chose à faire, une ligne par dossier.
  const tel = useIsMobile();
  const [ouvertId, setOuvertId] = useState("");
  const [page, setPage] = useState("");
  if (tel) {
    const choisi = dossiers.find((d) => d.id === ouvertId);
    const ligne = (d: PraimyDossier) => {
      const lead = matchLead(d.reference, d.client_nom);
      const j = relance(derniereAction(d.updated_at, lead)).jours;
      return (
        <LigneTel
          key={d.id}
          nom={d.client_nom || lead?.name || "Client sans nom"}
          etiquette={<EtiquetteTel texte={formatStatus(d.statut, d.global_status).label} hex={STEPS[stepIndex(d.statut)]?.color} />}
          infos={[d.client_ville || d.ville, j ? `${j} j` : ""].filter(Boolean).join(", ")}
          texte={d.awaiting_me ? d.next_action_label : undefined}
          rouge
          droite={lead ? <BoutonAppel a={quandAppeler(lead)} /> : undefined}
          aller="Dossier"
          onOuvrir={() => setOuvertId(d.id)}
        />
      );
    };
    const pied = (
      <button type="button" onClick={mettreAJour} disabled={loading || refreshing} className="tel-rang" style={{ marginTop: 14 }}>
        <RefreshCw size={22} strokeWidth={1.9} className={refreshing ? "animate-spin" : ""} />
        <span>{refreshing ? "Mise à jour…" : "Mettre à jour avec PRAIMY"}</span>
      </button>
    );
    const cherche = query.trim();
    const groupes: PageTel[] = A_FAIRE.map((g, gi) => ({ g, rows: filtered.filter((d) => aFaire(d, matchLead(d.reference, d.client_nom)) === gi) }))
      .filter((x) => x.rows.length)
      .map(({ g, rows }) => ({
        k: g.k,
        t: g.court,
        n: rows.length,
        contenu: () => (
          <>
            {vieux && <p className="tel-aide rouge">{vieux}</p>}
            {cherche && (
              <button type="button" onClick={() => setQuery("")} className="tel-filtre">
                {cherche} <X size={16} strokeWidth={2.4} />
              </button>
            )}
            <ListeTel liste={rows} ligne={ligne} />
            {pied}
          </>
        ),
      }));
    const pages: PageTel[] =
      groupes.length
        ? groupes
        : [
            {
              k: "vide",
              t: "Dossiers",
              contenu: () =>
                loading ? (
                  <BrandLoader />
                ) : error ? (
                  <div role="alert" className="tel-alerte" style={{ marginTop: 16 }}>
                    <b>PRAIMY ne répond pas</b>
                    <p>{error}</p>
                    <div>
                      <button type="button" onClick={() => loadDossiers()}>
                        Réessayer
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="tel-rien">Aucun dossier.</p>
                    {pied}
                  </>
                ),
            },
          ];
    const vue = pages.some((p) => p.k === page) ? page : pages[0].k;
    return (
      <>
        <PagesTel
          nom="PRAIMY"
          titre={entete}
          onRetour={retourMenu}
          droite={<BoutonChercher email={email} ici={{ titre: "Dossiers PRAIMY", trouver: (t) => dossiers.filter((d) => contient(d, t)).slice(0, 12).map(ligne) }} />}
          pages={pages}
          page={vue}
          onPage={setPage}
        />
        {choisi && <DossierTel d={choisi} lead={matchLead(choisi.reference, choisi.client_nom)} leads={allLeads ?? []} email={email} onFermer={() => setOuvertId("")} />}
      </>
    );
  }

  return (
    <div className="space-y-2">
      {/* Barre du haut comme Pac Pac (14/12) : filtres à gauche, recherche et actions à droite. */}
      <BarrePage className="!mb-0 flex-nowrap overflow-x-auto no-scrollbar">
        {entete}
        <LibelleBarre>Dossiers</LibelleBarre>
        {(
          [
            ["all", "Tous", stats.total, true, null],
            ["__attente", "PRAIMY attend de nous", attente, attente > 0, AlertCircle],
            ["__relier", "Client à choisir", aRelier, aRelier > 0, Link2],
          ] as [string, string, number, boolean, typeof Link2 | null][]
        )
          .filter(([, , , voir]) => voir)
          .map(([k, l, n, , I]) => {
            const on = filterStatut === k;
            const rouge = k === "__attente";
            return (
              <button
                key={k}
                onClick={() => setFilterStatut(on && k !== "all" ? "all" : k)}
                className={rouge ? `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[13px] font-semibold transition-colors ${on ? "bg-red-50 text-[#b91c1c]" : "text-[#b91c1c] hover:bg-red-50"}` : ongletClasse(on)}
              >
                {I && <I size={14} />}
                {l}
                <span className={`text-[11px] font-bold ${rouge ? "text-[#b91c1c]" : "text-gray-400"}`}>{n}</span>
              </button>
            );
          })}
        <div className="relative ml-auto shrink-0">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Client, ville ou référence…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-64 rounded-full border-2 border-[#e6eaf2] bg-white pl-9 pr-3 py-1.5 text-sm outline-none focus:border-[#1f4b7f]"
          />
        </div>
        <button
          onClick={mettreAJour}
          disabled={loading || refreshing}
          title="Recharger les dossiers depuis PRAIMY et recopier leurs étapes dans Pac Pac"
          className="shrink-0 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-[#1f4b7f] hover:bg-[#edf2f8] disabled:opacity-50"
        >
          <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
          Mettre à jour
        </button>
        <a
          href="https://portail.praimy.fr"
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold text-white shadow-sm bg-[#f97316] hover:bg-[#ea580c]"
        >
          Portail PRAIMY <ExternalLink size={13} />
        </a>
      </BarrePage>

      {vieux && <p className="px-1 text-[13px] font-semibold text-red-700">{vieux}</p>}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center">
          <BrandLoader />
          <p className="text-sm text-gray-500 mt-4">Connexion à PRAIMY…</p>
        </div>
      ) : error && !dossiers.length ? (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 flex items-start gap-3">
          <AlertCircle size={18} className="mt-0.5 flex-shrink-0" />
          <div>
            <p className="font-semibold text-sm">Erreur avec PRAIMY</p>
            <p className="text-xs mt-1 text-red-600">{error}</p>
            <button onClick={() => loadDossiers()} className="mt-2 text-xs font-semibold text-red-800 underline hover:no-underline">
              Réessayer
            </button>
          </div>
        </div>
      ) : liste.length === 0 ? (
        <div className="bg-white border border-dashed border-gray-300 rounded-2xl p-12 text-center text-gray-500">
          <FileCheck2 size={32} className="mx-auto mb-2 text-gray-400" />
          <p className="font-medium text-sm">Aucun dossier</p>
        </div>
      ) : (
        /* Même format que le tableau de Pac Pac (15/12) : un groupe par chose à faire, titre en couleur repliable,
           carte avec en-tête de colonnes, bande de couleur à gauche, cases séparées par un trait. */
        <div className="space-y-5 pb-6">
          {A_FAIRE.map((groupe, gi) => {
            const rows = liste.filter((d) => aFaire(d, matchLead(d.reference, d.client_nom)) === gi);
            if (!rows.length) return null;
            const ferme = fermes.has(groupe.k);
            return (
              <section key={groupe.k}>
                <div className="flex items-center gap-1 h-9 px-1">
                  <button onClick={() => basculer(groupe.k)} className="flex items-center gap-2" style={{ color: groupe.couleur }}>
                    {ferme ? <ChevronRight size={18} /> : <ChevronDown size={18} />}
                    <span className="text-lg font-bold">{groupe.titre}</span>
                    <span className="text-xs font-bold rounded-full px-2.5 py-0.5" style={{ background: `${groupe.couleur}1f`, color: groupe.couleur }}>
                      {rows.length} dossier{rows.length > 1 ? "s" : ""}
                    </span>
                  </button>
                </div>
                {!ferme && (
                  <div className="bg-white rounded-lg border border-[#e6e9f0] overflow-x-auto">
                    <table data-tableau-libre="" className="w-full min-w-[1120px] table-fixed border-separate border-spacing-0 text-sm">
                      <colgroup>
                        <col style={{ width: 210 }} />
                        <col style={{ width: 228 }} />
                        <col />
                        <col style={{ width: 88 }} />
                        <col style={{ width: 88 }} />
                        <col style={{ width: 98 }} />
                        <col style={{ width: 108 }} />
                        <col style={{ width: 168 }} />
                      </colgroup>
                      <thead>
                        <tr className="text-xs font-semibold text-gray-500 [&>th]:h-10 [&>th]:px-3 [&>th]:font-semibold [&>th]:text-center [&>th]:border-b [&>th]:border-r [&>th]:border-[#e6e9f0] [&>th:last-child]:border-r-0">
                          <th className="!text-left" style={{ boxShadow: `inset 6px 0 0 ${groupe.couleur}` }}>
                            <span className="pl-2">Client</span>
                          </th>
                          <th>Avancement</th>
                          <th>À savoir</th>
                          <th>Pré-visite</th>
                          <th>Pose</th>
                          <th>Reste à charge</th>
                          <th title="Vert : moins de 6 jours · orange : 6 à 14 jours · rouge : 15 jours et plus">Dernière action</th>
                          <th>Chez PRAIMY</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((d) => {
                          const badge = formatStatus(d.statut, d.global_status);
                          const color = STEPS[stepIndex(d.statut)]?.color ?? "#9ca3af";
                          const lead = matchLead(d.reference, d.client_nom);
                          const etapes = prochainesEtapes(lead);
                          const vt = dateVtOf(lead);
                          const pose = datePoseOf(lead);
                          const r = relance(derniereAction(d.updated_at, lead));
                          return (
                            <tr key={d.id} className="group hover:bg-[#f5f8fd] [&>td]:border-b [&>td]:border-r [&>td]:border-[#e6e9f0] [&>td:last-child]:border-r-0 [&>td]:px-3 [&>td]:py-2 align-middle">
                              <td style={{ boxShadow: `inset 6px 0 0 ${groupe.couleur}` }}>
                                <div className="pl-2 min-w-0">
                                  <div className="flex items-center gap-1.5 font-semibold text-gray-900 truncate">
                                    {d.is_urgent && <Flame size={14} className="shrink-0 text-[#dc2626] fill-[#dc2626]" />}
                                    {lead ? <NomClient id={lead.id} nom={d.client_nom || lead.name} /> : <span className="truncate">{d.client_nom || "Client sans nom"}</span>}
                                    {lead?.phone && (
                                      <a href={`tel:${lead.phone.replace(/\s/g, "")}`} title={`Appeler ${lead.phone}`} className="ml-auto shrink-0 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#edf2f8] text-[#1f4b7f] hover:bg-[#dde6f1]">
                                        <Phone size={12} />
                                      </a>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-gray-500 flex items-center gap-1 truncate">
                                    <MapPin size={11} className="shrink-0" /> {d.client_ville || d.ville || "—"}
                                  </div>
                                  {lead?.email && <div className="truncate text-[11px] text-gray-500" title={lead.email}>{lead.email}</div>}
                                </div>
                              </td>
                              <td>
                                <Avancement lead={lead} email={email} dossier={d} leads={allLeads ?? []} />
                              </td>
                              <td className="text-xs">
                                {d.next_action_label && (
                                  <p className={d.awaiting_me ? "font-semibold text-[#dc2626]" : "text-gray-600"}>
                                    {d.awaiting_me ? "PRAIMY attend : " : "PRAIMY : "}
                                    {d.next_action_label}
                                  </p>
                                )}
                                {etapes.slice(gi === 0 ? 0 : 1).filter((e) => !e.startsWith("✅")).map((e) => (
                                  <p key={e} className="text-[#1f4b7f]">➜ {e}</p>
                                ))}
                                {!d.next_action_label && etapes.length <= (gi === 0 ? 0 : 1) && <span className="text-gray-300">—</span>}
                              </td>
                              <td className="text-center text-xs whitespace-nowrap">
                                {vt ? <span className="font-semibold text-gray-800">{frCourt(vt)}{lead?.fields.heureVt ? ` · ${lead.fields.heureVt}` : ""}</span> : <span className="text-gray-300">—</span>}
                              </td>
                              <td className="text-center text-xs whitespace-nowrap">
                                {pose ? <span className="font-semibold text-gray-800">{frCourt(pose)}{lead?.fields.heurePose ? ` · ${lead.fields.heurePose}` : ""}</span> : <span className="text-gray-300">—</span>}
                              </td>
                              <td className="text-center text-xs font-semibold text-gray-900 whitespace-nowrap">
                                {typeof d.reste_a_charge_ttc === "number" ? `${d.reste_a_charge_ttc.toLocaleString("fr-FR")} €` : "—"}
                              </td>
                              <td className="text-center text-xs whitespace-nowrap">
                                {r.jours === null ? <span className="text-gray-300">—</span> : <span className={`inline-block rounded-full px-2 py-0.5 font-semibold ${r.cls}`}>{r.jours === 0 ? "aujourd'hui" : `il y a ${r.jours} j`}</span>}
                              </td>
                              <td className="!p-0">
                                <a
                                  href={`https://portail.praimy.fr/dossiers/${d.id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={`Ouvrir le dossier ${d.reference || ""} chez PRAIMY`}
                                  className="mx-1.5 my-1.5 flex min-h-[38px] flex-col items-center justify-center rounded-md px-2 text-white text-[13px] font-semibold hover:brightness-95"
                                  style={{ background: color }}
                                >
                                  <span className="inline-flex items-center gap-1">
                                    {badge.label}
                                    {d.is_blocked && <ShieldAlert size={12} />}
                                    <ExternalLink size={11} className="opacity-80" />
                                  </span>
                                  <span className="font-mono text-[10px] opacity-80">{d.reference || d.id.slice(0, 8)}</span>
                                </a>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
