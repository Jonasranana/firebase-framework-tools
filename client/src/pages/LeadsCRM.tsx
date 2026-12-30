import { Dessin } from "@/components/appli/Dessins";
import { DEMO, chargerFonctions } from "@/lib/demo";
import { MentionPicker, MentionText, TaggedLine } from "@/components/Mentions";
import BrandLoader from "@/components/BrandLoader";
import { Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  Phone,
  MessageCircle,
  MessageSquare,
  Mail,
  Search,
  Plus,
  Loader2,
  BellRing,
  Check,
  X,
  Send,
  Paperclip,
  Trash2,
  Upload,
  FileText,
  ExternalLink,
  SendHorizonal,
  Filter,
  HardDrive,
  ChevronDown,
  ChevronLeft,
  Table2,
  List,
  FolderKanban,
  PhoneCall,
  AlarmClock,
  Brush,
  ListChecks,
  RefreshCw,
  ClipboardCheck } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import MobileLeads from "./MobileLeads";
import { majTel, useTel } from "@/lib/telephone";
import LeadsListe from "./LeadsListe";
import DossiersBoard, { findEtapeColumn, etapeOptions } from "./DossiersBoard";
import ClientSpaceDashboard from "./ClientSpaceDashboard";
import LienSuivi from "@/components/LienSuivi";
import Assistant from "@/components/Assistant";
import { ASSISTANT } from "@/lib/assistant";
import EspaceClientCRM from "@/components/EspaceClientCRM";
import { buildClientView } from "@/lib/clientSpace";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import NouveauLeadDialog, { type NouveauLead } from "@/components/NouveauLeadDialog";
import { chrono } from "@/lib/chrono";
import { appareilLeger } from "@/lib/appareil";
import { RAISONS, RAISON_KEY, aExpliquer } from "@/lib/raisonPerte";
import { lienSms, prenomEquipe, relancesAFaire, smsRelance, type Relance } from "@/lib/relances";
import { Popover as PopRelances, PopoverContent as PopRelancesContent, PopoverTrigger as PopRelancesTrigger } from "@/components/ui/popover";
import { crmFirestore } from "@/lib/crmDb";
import { getEspaceProApp } from "@/lib/espacePro";
import { useLeads } from "@/lib/crmStore";
import { casierDe, familleDe, familleDuGroupe, famillesDe, groupePourAjout, INSTALLES, nomFamille, rangerDans } from "@/lib/familles";
import { ouvrirClient, useRechercheDemandee, useTableauAffiche } from "@/lib/ficheClient";
import { LieuxClient } from "@/components/NomClient";
import { RappelPicker } from "@/components/RappelCell";
import { RAPPEL_HEURE_KEY, rappelEnRetard, rappelPhraseNote } from "@/lib/rappel";
import { ATTRIBUE_KEY, LEAD_COLUMNS, cellValue, formulaValue, type ColType, type LeadColumn } from "@/lib/crmColumns";
import { useColumnsConfig } from "@/lib/crmColumnsConfig";
import ColumnMenu from "./ColumnMenu";
import { PersonBar } from "./LeadsFilter";
import { AddSplit, GroupByMenu, GroupesMenu, MoreMenu, QuickFilter, SearchToggle, SortMenu } from "./LeadsToolbar";
import { applyFilters, groupByColumn, leadMatchesPerson, leadsToCsv, downloadCsvFile, sortLeads, type LeadFilter, type LeadSort, type Person } from "@/lib/crmFilters";
import { ROOT_ADMINS, memberName } from "@/lib/crmTeam";
import LeadsTable, { ColumnsMenu, StatusEditContext, useVisibleColumns } from "./LeadsTable";
import AvisGoogle from "@/components/AvisGoogle";
import { useIsMobile } from "@/hooks/use-mobile";
import DocumentsPanel from "./DocumentsPanel";
import { FORMULAIRES, formulaireDe } from "@/lib/formulaires";
import { FormulaireTerrain } from "./pagesAPart";
import {
  CRM_BOARDS_COLLECTION,
  CRM_LEADS_COLLECTION,
  DEFAULT_LEAD_GROUPS,
  LEADS_BOARD_ID,
  type LeadGroup,
  LEAD_STATUSES,
  LEAD_TYPES,
  TYPE_BADGE,
  formatDateTime,
  formatPhone,
  formatShortDate,
  formatYmd,
  leadFromDoc,
  statusInfo,
  isClosedStatus,
  AGE_COLORS,
  TOTALS_VIEWERS,
  STATS_VIEWERS,
  groupOf,
  telHref,
  todayYmd,
  whatsappHref,
  type Lead,
  type LeadNote,
  type LeadStatus,
  type LeadType,
} from "@/lib/crm";
import { raisonARanger } from "@/lib/aRanger";
import { LISTES_CAROLE, dansListe, type ListeCarole } from "@/lib/listesCarole";
import AlarmePub from "@/components/AlarmePub";
import FeuilleBas from "@/components/FeuilleBas";
import { PAGE_TITLES } from "@/lib/menuCrm";

// ─────────────────────────────────────────────────────────────────────────
// Onglet Leads — CRM maison (étape 1 du remplacement de Monday).
// Données : collection Firestore crm_leads, lue en temps réel avec la session
// Google de l'Espace Pro (règles Firestore : e-mails autorisés uniquement).
// Deux vues (liste / colonnes par statut), recherche, filtres, et une fiche
// avec notes, rappel, boutons appeler / WhatsApp / mail.
// ─────────────────────────────────────────────────────────────────────────

const PAGE_SIZE = 50; // leads affichés par "Afficher plus" (liste)
const COLUMN_SIZE = 30; // leads affichés par colonne (vue colonnes)

export const newId = () => Math.random().toString(36).slice(2, 10);

const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const fs = crmFirestore;

export async function patchLead(
  id: string,
  email: string,
  patch: Record<string, unknown>,
) {
  const { m, db } = await fs();
  // Le compteur « jours depuis le changement » repart à zéro quand le statut appel ou l'étape change.
  const etapeKeys = LEAD_COLUMNS.filter((c) => c.type === "status" && /^[^A-Za-z\u00C0-\u00FF]*[EeÉé]tape/.test(c.title)).map((c) => `fields.${c.key}`);
  const statusTouched = "status" in patch || etapeKeys.some((k) => k in patch);
  const ref = m.doc(db, CRM_LEADS_COLLECTION, id);
  const rappelPose = typeof patch.rappelLe === "string" && patch.rappelLe !== "";
  // Étiquette changée (n'importe où : tableau, fiche, mobile) = le client a été appelé :
  // son rappel quitte « À rappeler », sauf si l'étiquette veut dire « à rappeler encore »
  // ou si un rappel vient d'être posé (moins de 10 minutes).
  let retirerRappel = false;
  if ("status" in patch && !("rappelLe" in patch) && !STATUTS_GARDENT_RAPPEL.has(String(patch.status))) {
    try {
      const snap = await m.getDoc(ref);
      const d = snap.data() as { status?: string; rappelLe?: string; rappelSetAt?: { toMillis?: () => number } } | undefined;
      const poseIlYa = Date.now() - (d?.rappelSetAt?.toMillis?.() ?? 0);
      retirerRappel = !!d?.rappelLe && d.status !== patch.status && poseIlYa > 10 * 60 * 1000;
    } catch {
      /* lecture impossible : on ne touche pas au rappel */
    }
  }
  await m.updateDoc(ref, {
    ...patch,
    crmOwned: true,
    ...(statusTouched ? { statusChangedAt: m.serverTimestamp() } : {}),
    ...(rappelPose ? { rappelSetAt: m.serverTimestamp() } : {}),
    updatedAt: m.serverTimestamp(),
    updatedBy: email,
  });
  if (retirerRappel) {
    await m.updateDoc(ref, {
      rappelLe: "",
      [`fields.${RAPPEL_HEURE_KEY}`]: "",
      notes: m.arrayUnion({
        id: newId(),
        text: "🔕 Rappel retiré de « À rappeler » (étiquette changée)",
        by: email,
        at: new Date().toISOString(),
        kind: "statut",
      } satisfies LeadNote),
    });
  }
}

// Étiquettes qui veulent dire « il faut encore rappeler » : le rappel prévu est gardé.
const STATUTS_GARDENT_RAPPEL = new Set<string>(["rappel_demande", "me_rappelle", "a_rap_carole", "a_relancer", "a_appeler", "nrp", "nrp2"]);

async function addLeadNote(id: string, email: string, note: LeadNote) {
  const { m } = await fs();
  await patchLead(id, email, { notes: m.arrayUnion(note) });
}

// ── Pastilles ──────────────────────────────────────────────────────────────
const StatusBadge = ({ status }: { status: LeadStatus }) => {
  const s = statusInfo(status);
  return (
    <span
      className="text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap text-white"
      style={{ background: s.hex }}
    >
      {s.label || "—"}
    </span>
  );
};

const TypeBadge = ({ type }: { type: LeadType }) => (
  <span
    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${TYPE_BADGE[type] ?? TYPE_BADGE.Autre}`}
  >
    {type}
  </span>
);

export const rappelNote = (d: string, t: string, by: string): LeadNote => ({
  id: newId(),
  text: d ? `🔔 Demande à être rappelé ${rappelPhraseNote(d, t)}` : "🔔 Rappel supprimé",
  by,
  at: new Date().toISOString(),
  kind: "statut",
});

// ── Modifier un client, avec sa trace dans la discussion : mêmes enregistrements pour le tableau et pour l'appli du téléphone. ──
const trace = (text: string, by: string): LeadNote => ({ id: newId(), text, by, at: new Date().toISOString(), kind: "statut" });

export async function changerEtiquette(lead: Lead, status: LeadStatus, email: string) {
  if (lead.status === status) return;
  const { m } = await fs();
  await patchLead(lead.id, email, { status, notes: m.arrayUnion(trace(`${statusInfo(lead.status).label} → ${statusInfo(status).label}`, email)) });
}

// Étape d'un dossier (colonne « 🧭 Étape »).
export async function changerEtape(lead: Lead, col: LeadColumn, etape: string, email: string) {
  const avant = lead.fields[col.key] ?? "";
  if (avant === etape) return;
  const label = (k: string) => etapeOptions(col).find((o) => o.key === k)?.label ?? (k || "vide");
  const { m } = await fs();
  await patchLead(lead.id, email, { [`fields.${col.key}`]: etape, notes: m.arrayUnion(trace(`Étape : ${label(avant)} → ${label(etape)}`, email)) });
}

export async function changerGroupe(lead: Lead, groups: LeadGroup[], groupId: string, email: string) {
  const from = groups.find((g) => g.id === lead.group) ?? groups[0];
  const to = groups.find((g) => g.id === groupId);
  if (!to || from.id === to.id) return;
  const { m } = await fs();
  await patchLead(lead.id, email, { group: groupId, notes: m.arrayUnion(trace(`Groupe : ${from.title} → ${to.title}`, email)) });
}

/** Range le client dans l'un des 6 groupes de Clients (lib/familles.ts). */
export async function changerFamille(lead: Lead, groups: LeadGroup[], famille: string, email: string) {
  const r = rangerDans(lead, famille, groups);
  if (!r) return;
  const { m } = await fs();
  await patchLead(lead.id, email, {
    ...(r.group !== lead.group ? { group: r.group } : {}),
    ...(r.status ? { status: r.status } : {}),
    ...Object.fromEntries(Object.entries(r.fields).map(([k, v]) => [`fields.${k}`, v])),
    notes: m.arrayUnion(trace(`Groupe : ${nomFamille(lead, groups).nom} → ${famillesDe(groups).find((g) => g.id === famille)?.title ?? famille}${r.status ? ` (${statusInfo(lead.status).label} → ${statusInfo(r.status).label})` : ""}`, email)),
  });
}

// Une ou plusieurs cases. `__rappelFait` : le rappel est fait, il disparaît avec une trace.
export async function modifierClient(lead: Lead | undefined, id: string, patch: Record<string, unknown>, email: string) {
  let full = patch;
  if (lead && patch.__rappelFait) {
    const { m } = await fs();
    const prevu = lead.rappelLe ? ` (prévu ${rappelPhraseNote(lead.rappelLe, lead.fields[RAPPEL_HEURE_KEY] ?? "")})` : "";
    return patchLead(id, email, { rappelLe: "", [`fields.${RAPPEL_HEURE_KEY}`]: "", notes: m.arrayUnion(trace(`✅ Rappel fait${prevu}`, email)) });
  }
  const keys = Object.keys(patch);
  // Rappel (jour + heure) : une ligne dans la discussion, ex. « Demande à être rappelé demain à 17h ».
  if (lead && "rappelLe" in patch && `fields.${RAPPEL_HEURE_KEY}` in patch) {
    const d = String(patch.rappelLe ?? "");
    const t = String(patch[`fields.${RAPPEL_HEURE_KEY}`] ?? "");
    if (d !== lead.rappelLe || t !== (lead.fields[RAPPEL_HEURE_KEY] ?? "")) {
      const { m } = await fs();
      full = { ...patch, notes: m.arrayUnion(rappelNote(d, t, email)) };
    }
  } else if (lead && keys.length === 1 && !("notes" in patch)) {
    const k = keys[0];
    const colKey = k.startsWith("fields.") ? k.slice(7) : k;
    const col = LEAD_COLUMNS.find((c) => c.key === colKey);
    if (col && col.type !== "name") {
      const before = cellValue(lead, col);
      const after = String(patch[k] ?? "");
      if (before !== after) {
        const { m } = await fs();
        full = { ...patch, notes: m.arrayUnion(trace(`${col.title.replace(/^[^A-Za-z0-9\u00C0-\u00FF]+/, "")} : ${before || "vide"} → ${after || "vide"}`, email)) };
      }
    }
  }
  const t0 = performance.now();
  await patchLead(id, email, full);
  chrono.noter("enregistrement", performance.now() - t0);
}

const isOverdue = (l: Lead) =>
  !!l.rappelLe && rappelEnRetard(l.rappelLe, l.fields[RAPPEL_HEURE_KEY] ?? "") && !isClosedStatus(l.status);

const RappelTag = ({ lead }: { lead: Lead }) =>
  lead.rappelLe ? (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
        isOverdue(lead) ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-600"
      }`}
    >
      <BellRing size={10} /> {formatYmd(lead.rappelLe).slice(0, 5)}{lead.fields[RAPPEL_HEURE_KEY] ? ` ${lead.fields[RAPPEL_HEURE_KEY]}` : ""}
    </span>
  ) : null;

// Boutons rapides (appeler / WhatsApp) : ne déclenchent pas l'ouverture de la fiche.
const QuickActions = ({ lead }: { lead: Lead }) => {
  const tel = telHref(lead.phone);
  const wa = whatsappHref(lead.phone);
  if (!tel) return null;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <div className="flex gap-1.5 shrink-0" onClick={stop}>
      <a
        href={tel}
        aria-label={`Appeler ${lead.name}`}
        className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-[#2b5a8f] text-white"
      >
        <Phone size={14} />
      </a>
      <a
        href={wa}
        data-wa-client={lead.id}
        target="_blank"
        rel="noreferrer"
        aria-label={`WhatsApp ${lead.name}`}
        className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-green-500 text-white"
      >
        <MessageCircle size={14} />
      </a>
    </div>
  );
};

// ── Carte (liste et colonnes) ──────────────────────────────────────────────
const LeadCard = ({
  lead,
  onOpen,
  compact,
  draggable,
}: {
  lead: Lead;
  onOpen: () => void;
  compact?: boolean;
  draggable?: boolean;
}) => (
  <div
    role="button"
    tabIndex={0}
    onClick={onOpen}
    onKeyDown={(e) => e.key === "Enter" && onOpen()}
    draggable={draggable}
    onDragStart={(e) => e.dataTransfer.setData("text/lead-id", lead.id)}
    className={`bg-white rounded-2xl border border-gray-100 shadow-sm text-left cursor-pointer hover:border-[#2b5a8f]/40 transition-colors ${
      compact ? "p-3" : "p-4"
    }`}
  >
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="font-bold text-gray-900 truncate">{lead.name || "Sans nom"}</p>
        <p className="text-xs text-gray-500 truncate">
          {[lead.phone && formatPhone(lead.phone), lead.postalCode || lead.city]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <QuickActions lead={lead} />
    </div>
    <div className="flex flex-wrap items-center gap-1.5 mt-2">
      {!compact && <StatusBadge status={lead.status} />}
      <TypeBadge type={lead.type} />
      <RappelTag lead={lead} />
      <span className="ml-auto text-[11px] text-gray-400">
        {formatShortDate(lead.createdAt)}
      </span>
    </div>
  </div>
);

// ── Fiche lead ─────────────────────────────────────────────────────────────
const inputCls =
  "w-full text-base sm:text-sm bg-gray-50 border-2 border-gray-200 rounded-xl px-3 py-2 outline-none focus:border-[#2b5a8f]";

const Field = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <label className="block">
    <span className="block text-xs font-semibold text-gray-600 mb-1">{label}</span>
    {children}
  </label>
);

// ── Envoi de mail / SMS (fonction sendLeadMessage) ─────────────────────────
type MsgTemplate = { key: string; subject: string; sms: string; name?: string };

export async function callFn<T>(name: string, data?: unknown): Promise<T> {
  const app = await getEspaceProApp();
  const { getFunctions, httpsCallable } = await chargerFonctions();
  const fn = httpsCallable(getFunctions(app, "europe-west9"), name);
  return (await fn(data)).data as T;
}

const MessageSender = ({ lead }: { lead: Lead }) => {
  const [templates, setTemplates] = useState<MsgTemplate[] | null>(null);
  const [tplKey, setTplKey] = useState("");
  const [sms, setSms] = useState("");
  const [sending, setSending] = useState<"" | "mail" | "sms">("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    callFn<{ templates: MsgTemplate[] }>("listLeadTemplates")
      .then((r) => setTemplates(r.templates))
      .catch((e) => {
        console.error(e);
        setTemplates([]);
        setFeedback({ ok: false, text: "Modèles indisponibles (fonction non déployée ?)." });
      });
  }, []);

  const pick = (key: string) => {
    setTplKey(key);
    setFeedback(null);
    const t = templates?.find((x) => x.key === key);
    if (t) setSms(t.sms);
  };

  const send = async (channel: "mail" | "sms") => {
    const what = channel === "mail" ? `le mail à ${lead.email}` : `le SMS au ${formatPhone(lead.phone)}`;
    if (!confirm(`Envoyer ${what} ?`)) return;
    setSending(channel);
    setFeedback(null);
    try {
      await callFn("sendLeadMessage", {
        leadId: lead.id,
        channel,
        template: tplKey || undefined,
        text: channel === "sms" ? sms : undefined,
      });
      setFeedback({ ok: true, text: channel === "mail" ? "Mail envoyé." : "SMS envoyé." });
    } catch (e: any) {
      console.error(e);
      setFeedback({ ok: false, text: e?.message || "Échec de l'envoi." });
    } finally {
      setSending("");
    }
  };

  return (
    <div className="pt-3 border-t border-gray-100 space-y-2">
      <span className="block text-xs font-semibold text-gray-600">Envoyer un message</span>
      <select value={tplKey} onChange={(e) => pick(e.target.value)} className={inputCls}>
        <option value="">Modèle…</option>
        {templates?.map((t) => (
          <option key={t.key} value={t.key}>
            {t.name ?? t.key}
          </option>
        ))}
      </select>
      <textarea
        value={sms}
        onChange={(e) => setSms(e.target.value)}
        rows={3}
        maxLength={480}
        placeholder="Texte du SMS (choisissez un modèle ou écrivez un message libre)"
        className={`${inputCls} resize-none`}
      />
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => send("mail")}
          disabled={!tplKey || !lead.email || !!sending}
          title={!lead.email ? "Pas d'adresse e-mail" : undefined}
          className="inline-flex items-center justify-center gap-1.5 text-sm font-bold text-white bg-[#2b5a8f] disabled:bg-gray-300 rounded-xl py-2.5"
        >
          {sending === "mail" ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
          Envoyer le mail
        </button>
        <button
          onClick={() => send("sms")}
          disabled={!sms.trim() || !lead.phone || !!sending}
          title={!lead.phone ? "Pas de téléphone" : undefined}
          className="inline-flex items-center justify-center gap-1.5 text-sm font-bold text-white bg-green-600 disabled:bg-gray-300 rounded-xl py-2.5"
        >
          {sending === "sms" ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
          Envoyer le SMS
        </button>
      </div>
      {feedback && (
        <p className={`text-sm ${feedback.ok ? "text-green-600" : "text-red-600"}`}>
          {feedback.text}
        </p>
      )}
    </div>
  );
};

type Draft = {
  name: string;
  phone: string;
  email: string;
  postalCode: string;
  city: string;
  type: LeadType;
  projet: string;
};

const draftOf = (l?: Lead): Draft => ({
  name: l?.name ?? "",
  phone: l?.phone ?? "",
  email: l?.email ?? "",
  postalCode: l?.postalCode ?? "",
  city: l?.city ?? "",
  type: l?.type ?? "PAC",
  projet: l?.projet ?? "",
});

export const LeadSheet = ({
  lead,
  creating,
  email,
  onClose,
  onCreated,
  focusUpdates,
  boardId = LEADS_BOARD_ID,
}: {
  boardId?: string;
  focusUpdates?: boolean;
  lead: Lead | null;
  creating: boolean;
  email: string;
  onClose: () => void;
  onCreated?: (id: string) => void;
}) => {
  const open = creating || !!lead;
  const [draft, setDraft] = useState<Draft>(draftOf(lead ?? undefined));
  const [noteText, setNoteText] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [previewSpace, setPreviewSpace] = useState(false);
  const [formOuvert, setFormOuvert] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [praimyBusy, setPraimyBusy] = useState(false);
  const [praimySuccess, setPraimySuccess] = useState(false);

  const sendToPraimy = async () => {
    if (!lead) return;
    setPraimyBusy(true);
    setError("");
    try {
      const app = await getEspaceProApp();
      const { getFunctions, httpsCallable } = await chargerFonctions();
      const functions = getFunctions(app, "europe-west9");
      const exportFn = httpsCallable<{ leadId: string }, { success: boolean; clientId: string }>(
        functions,
        "exportLeadToPraimy"
      );
      await exportFn({ leadId: lead.id });
      setPraimySuccess(true);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Erreur lors du transfert à PRAIMY.");
    } finally {
      setPraimyBusy(false);
    }
  };

  // Ouverte depuis la bulle de la ligne : on descend directement aux mises à jour.
  useEffect(() => {
    if (!focusUpdates || !lead) return;
    const t = setTimeout(() => document.getElementById("updates-section")?.scrollIntoView({ block: "start" }), 450);
    return () => clearTimeout(t);
  }, [lead?.id, focusUpdates]);

  // Ouvrir la fiche = lire le mail reçu : le repère disparaît du tableau.
  useEffect(() => {
    if (lead?.mailNonLu) patchLead(lead.id, email, { mailNonLu: false }).catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead?.id, lead?.mailNonLu]);

  // Recharge le brouillon quand on ouvre une autre fiche.
  const leadId = lead?.id;
  useEffect(() => {
    setDraft(draftOf(lead ?? undefined));
    setNoteText("");
    setError("");
    setSaved(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadId, creating]);

  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setDraft((d) => ({ ...d, [k]: e.target.value }) as Draft);

  const dirty = creating
    ? true
    : lead
      ? (Object.keys(draft) as (keyof Draft)[]).some((k) => draft[k] !== draftOf(lead)[k])
      : false;

  const run = async (fn: () => Promise<void>, fail: string) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      console.error(e);
      setError(fail);
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = () =>
    run(async () => {
      if (!draft.name.trim() && !draft.phone.trim()) {
        throw new Error("nom ou téléphone requis");
      }
      const clean = {
        ...draft,
        name: draft.name.trim(),
        phone: draft.phone.trim(),
        email: draft.email.trim().toLowerCase(),
        postalCode: draft.postalCode.trim(),
        city: draft.city.trim(),
        projet: draft.projet.trim(),
      };
      if (creating) {
        const { m, db } = await fs();
        const ref = await m.addDoc(m.collection(db, CRM_LEADS_COLLECTION), {
          ...clean,
          board: boardId,
          source: "saisie-manuelle",
          status: "nouveau_lead",
          group: DEFAULT_LEAD_GROUPS[0].id,
          rappelLe: "",
          details: {},
          notes: [],
          createdAt: m.serverTimestamp(),
          updatedAt: m.serverTimestamp(),
          updatedBy: email,
        });
        // On ouvre tout de suite la fiche créée : on voit qu'elle existe, même si un filtre la cache du tableau.
        if (onCreated) onCreated(ref.id);
        else onClose();
      } else if (lead) {
        const { m } = await fs();
        const before = draftOf(lead);
        const labels: Record<string, string> = { name: "Nom", phone: "Téléphone", email: "E-mail", postalCode: "Code postal", city: "Ville", type: "Type", projet: "Projet" };
        const traces = (Object.keys(labels) as (keyof Draft)[])
          .filter((k) => String(before[k] ?? "") !== String(clean[k] ?? ""))
          .map((k) => ({
            id: newId(),
            text: `${labels[k]} : ${before[k] || "vide"} → ${clean[k] || "vide"}`,
            by: email,
            at: new Date().toISOString(),
            kind: "statut" as const,
          }));
        await patchLead(lead.id, email, traces.length ? { ...clean, notes: m.arrayUnion(...traces) } : clean);
        setSaved(true);
        setTimeout(() => setSaved(false), 1500);
      }
    }, "Échec de l'enregistrement (nom ou téléphone requis). Réessayez.");

  const changeStatus = (status: LeadStatus) => {
    if (!lead || status === lead.status) return;
    const trace: LeadNote = {
      id: newId(),
      text: `${statusInfo(lead.status).label} → ${statusInfo(status).label}`,
      by: email,
      at: new Date().toISOString(),
      kind: "statut",
    };
    run(async () => {
      const { m } = await fs();
      await patchLead(lead.id, email, { status, notes: m.arrayUnion(trace) });
    }, "Impossible de changer le statut.");
  };

  const changeRappel = (rappelLe: string, heure: string) =>
    lead &&
    run(async () => {
      const { m } = await fs();
      await patchLead(lead.id, email, {
        rappelLe,
        [`fields.${RAPPEL_HEURE_KEY}`]: rappelLe ? heure : "",
        notes: m.arrayUnion(rappelNote(rappelLe, heure, email)),
      });
    }, "Impossible d'enregistrer le rappel.");

  const addNote = () => {
    const text = noteText.trim();
    if (!lead || !text) return;
    // La mise à jour est enregistrée par la fonction postUpdate, qui prévient
    // aussi toute l'équipe par e-mail.
    run(async () => {
      await callFn("postUpdate", { kind: "lead", id: lead.id, text });
      setNoteText("");
    }, "Impossible d'ajouter la mise à jour.");
  };

  const appli = useIsMobile();
  const tel = lead ? telHref(lead.phone) : "";
  const detailEntries = lead ? Object.entries(lead.details).filter(([, v]) => v) : [];
  const notes = lead ? [...lead.notes].sort((a, b) => (a.at < b.at ? 1 : -1)) : [];

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" data-plein-ecran={appli ? "fiche" : undefined} overlayClassName="bg-black/40" className="w-full sm:max-w-md overflow-y-auto data-[state=open]:duration-200 data-[state=closed]:duration-150" dir="ltr" onOpenAutoFocus={(e) => !creating && e.preventDefault()}>
        {appli && (
          <header className="tel-haut fiche">
            <div className="tel-titre">
              <button type="button" onClick={onClose} aria-label="Retour" className="tel-rond">
                <ChevronLeft size={27} strokeWidth={2.2} />
              </button>
              <div aria-hidden>{lead?.name || "Fiche"}</div>
              <span className="tel-rond" />
            </div>
          </header>
        )}
        <SheetHeader className={appli ? "sr-only" : "text-left"}>
          <SheetTitle>{creating ? "Nouveau lead" : lead?.name || "Fiche lead"}</SheetTitle>
          <SheetDescription>
            {creating
              ? "Saisie manuelle d'un contact."
              : lead
                ? `Reçu le ${formatDateTime(lead.createdAt)}${lead.source ? ` · ${lead.source}` : ""}`
                : ""}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 space-y-4">
          {lead && !appli && <LieuxClient lead={lead} email={email} />}
          {lead && (
            <div className={appli ? "grid" : "grid grid-cols-2 sm:flex sm:flex-wrap gap-2"}>
              {tel && !appli && (
                <a
                  href={tel}
                  className="inline-flex items-center justify-center gap-1.5 bg-[#2b5a8f] text-white text-sm font-bold px-3 py-2.5 rounded-xl shadow-sm active:scale-95 transition"
                >
                  <Phone size={15} /> Appeler
                </a>
              )}
              {tel && !appli && (
                <a
                  href={whatsappHref(lead.phone)}
                  data-wa-client={lead.id}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 bg-[#25D366] text-white text-sm font-bold px-3 py-2.5 rounded-xl shadow-sm active:scale-95 transition"
                >
                  <MessageCircle size={15} /> WhatsApp
                </a>
              )}
              {lead.email && (
                <a
                  href={`mailto:${lead.email}`}
                  className="inline-flex items-center justify-center gap-1.5 bg-gray-100 text-gray-800 text-sm font-bold px-3 py-2.5 rounded-xl hover:bg-gray-200 transition"
                >
                  <Mail size={15} /> Mail
                </a>
              )}
              {!appli && <button
                type="button"
                onClick={() => ouvrirClient(lead.id, { bulle: true })}
                className="inline-flex items-center justify-center gap-1.5 bg-gray-100 text-gray-800 text-sm font-bold px-3 py-2.5 rounded-xl hover:bg-gray-200 transition"
              >
                <MessageSquare size={15} /> Bulle
              </button>}
              {!appli && <AvisGoogle lead={lead} email={email} />}
              <button
                type="button"
                onClick={sendToPraimy}
                disabled={praimyBusy || praimySuccess || !!lead.praimyClientId}
                className={`inline-flex items-center justify-center gap-1.5 text-sm font-bold px-3 py-2.5 rounded-xl transition ${
                  praimySuccess || lead.praimyClientId
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default"
                    : "bg-[#0f2b4a] text-white hover:bg-[#1a3d66] disabled:opacity-50"
                }`}
              >
                {praimyBusy ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : praimySuccess || lead.praimyClientId ? (
                  <Check size={15} className="text-emerald-600" />
                ) : (
                  <SendHorizonal size={15} />
                )}
                {praimySuccess || lead.praimyClientId ? "Envoyé à PRAIMY" : "Envoyer à PRAIMY"}
              </button>
            </div>
          )}

          {/* Appli : l'étiquette, le rappel et les appels sont sur la fiche simple, juste avant. */}
          {lead && !appli && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Statut">
                <select
                  value={lead.status}
                  disabled={busy}
                  onChange={(e) => changeStatus(e.target.value as LeadStatus)}
                  className={inputCls}
                >
                  {LEAD_STATUSES.filter((s) => !(s as { off?: boolean }).off || s.key === lead.status).map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label || "(vide)"}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="À rappeler le">
                <RappelPicker
                  trigger="field"
                  date={lead.rappelLe}
                  time={lead.fields[RAPPEL_HEURE_KEY] ?? ""}
                  disabled={busy}
                  onSave={changeRappel}
                />
              </Field>
            </div>
          )}

          <div className="space-y-3">
            <Field label="Nom">
              <input value={draft.name} onChange={set("name")} className={inputCls} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Téléphone">
                <input
                  type="tel"
                  value={draft.phone}
                  onChange={set("phone")}
                  className={inputCls}
                />
              </Field>
              <Field label="E-mail">
                <input
                  type="email"
                  value={draft.email}
                  onChange={set("email")}
                  className={inputCls}
                />
              </Field>
              <Field label="Code postal">
                <input
                  value={draft.postalCode}
                  onChange={set("postalCode")}
                  className={inputCls}
                />
              </Field>
              <Field label="Ville">
                <input value={draft.city} onChange={set("city")} className={inputCls} />
              </Field>
              <Field label="Type de lead">
                <select value={draft.type} onChange={set("type")} className={inputCls}>
                  {LEAD_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </Field>
              <Field label="Projet">
                <input value={draft.projet} onChange={set("projet")} className={inputCls} />
              </Field>
            </div>
            <button
              onClick={saveDraft}
              disabled={!dirty || busy}
              className="w-full inline-flex items-center justify-center gap-1.5 text-sm font-bold text-white bg-[#2b5a8f] disabled:bg-gray-300 rounded-xl py-2.5"
            >
              {busy ? (
                <Loader2 size={14} className="animate-spin" />
              ) : saved ? (
                <Check size={14} />
              ) : null}
              {creating ? "Créer le lead" : saved ? "Enregistré" : "Enregistrer les infos"}
            </button>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          {lead && (
            <details className="bg-gray-50 rounded-xl p-3 text-xs">
              <summary className="font-semibold text-gray-600 cursor-pointer">Toutes les colonnes</summary>
              <dl className="mt-2 space-y-1">
                {LEAD_COLUMNS.filter((c) => !["name", "files", "autodate"].includes(c.type)).map((c) => {
                  const v = c.type === "formula" ? formulaValue(lead, c) : c.key === "status" ? statusInfo(lead.status).label : cellValue(lead, c);
                  return v ? (
                    <div key={c.key} className="flex justify-between gap-3">
                      <dt className="text-gray-400">{c.title}</dt>
                      <dd className="font-semibold text-gray-700 text-right">{v}</dd>
                    </div>
                  ) : null;
                })}
              </dl>
            </details>
          )}

          {detailEntries.length > 0 && (
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs bg-gray-50 rounded-xl p-3">
              {detailEntries.map(([k, v]) => (
                <div key={k}>
                  <dt className="inline text-gray-400">{k} : </dt>
                  <dd className="inline font-semibold text-gray-700">{v}</dd>
                </div>
              ))}
            </dl>
          )}

          {lead && (
            <div className="pt-3 border-t border-gray-100 space-y-2">
              {!appli && (
                <div className="assist-ordi" data-aide="">
                  <h3>
                    <Dessin d="claudio" size={26} /> Demander à {ASSISTANT}
                  </h3>
                  <Assistant key={lead.id} lead={lead} />
                </div>
              )}
              <EspaceClientCRM lead={lead} onLien={(url) => patchLead(lead.id, email, { "fields.lienSuiviPraimy": url })} />
              <LienSuivi lead={lead} email={email} appli={appli} />
              <button
                onClick={() => setPreviewSpace(true)}
                className="w-full text-sm font-bold text-[#2b5a8f] border-2 border-[#2b5a8f]/40 hover:bg-blue-50 rounded-xl py-2"
              >
                {!appli && "👁 "}Aperçu de ce que voit le client avec son lien
              </button>
              {previewSpace && (
                <Dialog open onOpenChange={(o) => !o && setPreviewSpace(false)}>
                  <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-slate-50 text-slate-900">
                    <DialogTitle className="sr-only">Aperçu de l'espace client</DialogTitle>
                    <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-1.5">
                      Aperçu : c'est ce que voit le client en ouvrant son lien de suivi.
                    </p>
                    <ClientSpaceDashboard view={buildClientView(lead)} />
                  </DialogContent>
                </Dialog>
              )}
            </div>
          )}

          {lead && !appli && <MessageSender key={`envoi-${lead.id}`} lead={lead} />}

          {lead && (
            <div className="grid grid-cols-2 gap-2">
              {FORMULAIRES.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFormOuvert(f.id)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold bg-[#f97316] hover:bg-[#ea580c] text-white"
                >
                  <ClipboardCheck size={16} /> {f.nom}
                </button>
              ))}
            </div>
          )}
          {lead && formOuvert && formulaireDe(formOuvert) && (
            <Suspense fallback={null}>
              <FormulaireTerrain
                key={`${formOuvert}-${lead.id}`}
                def={formulaireDe(formOuvert)!}
                lead={lead}
                email={email}
                onClose={() => setFormOuvert(null)}
                enregistrerFiche={(patch) => patchLead(lead.id, email, patch)}
              />
            </Suspense>
          )}

          {lead && (
            <DocumentsPanel
              key={lead.id}
              ownerType="lead"
              ownerId={lead.id}
              ownerName={lead.name}
              email={email}
              stored={{ docCount: lead.docCount, docCats: lead.docCats }}
              onSummary={(sm) => patchLead(lead.id, email, sm).catch(console.error)}
            />
          )}

          {lead && !appli && (
            <div id="updates-section" className="pt-3 border-t border-gray-100">
              <span className="block text-xs font-semibold text-gray-600 mb-2">
                Mises à jour et historique (toute l'équipe est prévenue par e-mail · tapez @ pour taguer quelqu'un sur son mail perso)
              </span>
              <MentionPicker text={noteText} onPick={setNoteText} />
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                rows={3}
                placeholder="Résumé de l'appel, prochaine étape…"
                className={`${inputCls} resize-none`}
              />
              <button
                onClick={addNote}
                disabled={!noteText.trim() || busy}
                className="mt-2 w-full text-sm font-bold text-[#2b5a8f] border-2 border-[#2b5a8f] disabled:opacity-40 rounded-xl py-2"
              >
                Ajouter la note
              </button>
              <ul className="mt-3 space-y-2">
                {notes.length === 0 && (
                  <li className="text-xs text-gray-400">Aucune note pour l'instant.</li>
                )}
                {notes.map((n) => (
                  <li
                    key={n.id}
                    className={`rounded-xl px-3 py-2 text-sm ${
                      n.kind === "statut"
                        ? "bg-gray-50 text-gray-500 text-xs"
                        : n.kind === "message"
                          ? "bg-sky-50 text-gray-700"
                          : n.kind === "mail"
                            ? "bg-indigo-50 text-gray-800 border-l-4 border-indigo-300"
                            : "bg-blue-50 text-gray-800"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">
                      <MentionText text={n.text} />
                    </p>
                    <TaggedLine note={n} />
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      {formatDateTime(n.at)} · {n.by}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};

// « Relances à faire » : NRP à rappeler et propositions sans nouvelles (voir lib/relances.ts).
// Appeler, ou préparer le SMS dans l'application Messages (rien n'est envoyé sans vous) ; une trace est laissée sur la fiche.
function RelancesBouton({ leads, email, onOpen }: { leads: Lead[]; email: string; onOpen: (id: string) => void }) {
  const [tic, setTic] = useState(0);
  const [copie, setCopie] = useState("");
  useEffect(() => {
    const t = setInterval(() => setTic((x) => x + 1), 300_000);
    return () => clearInterval(t);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const toutes = useMemo(() => relancesAFaire(leads), [leads, tic]);
  const moi = prenomEquipe(memberName(email, email));
  // « Mes relances » : les fiches attribuées à soi (colonne Attribué à), s'il y en a.
  const miennes = toutes.filter((r) => moi && String(r.lead.fields?.attribue ?? "").toLowerCase() === moi.toLowerCase());
  const [voirToutes, setVoirToutes] = useState(false);
  const liste = miennes.length && !voirToutes ? miennes : toutes;
  if (!toutes.length) return null;
  const trace = (r: Relance, comment: string) =>
    addLeadNote(r.lead.id, email, { id: Math.random().toString(36).slice(2, 12), text: `🔁 Relance (${r.type === "nrp" ? "NRP" : "proposition"}) : ${comment}`, by: email, at: new Date().toISOString(), kind: "note" } as LeadNote).catch(() => {});
  const propal = liste.filter((r) => r.type === "propal").length;
  return (
    <PopRelances>
      <PopRelancesTrigger asChild>
        <button
          title={`${liste.length} relance${liste.length > 1 ? "s" : ""} à faire${propal ? `, dont ${propal} proposition${propal > 1 ? "s" : ""}` : ""}`}
          className="shrink-0 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[13px] font-semibold text-gray-500 hover:bg-gray-50 hover:text-gray-800"
        >
          <RefreshCw size={13} strokeWidth={2.25} /> <b className="text-[#b45309]">{liste.length}</b> relance{liste.length > 1 ? "s" : ""}
        </button>
      </PopRelancesTrigger>
      <PopRelancesContent dir="ltr" align="start" className="w-[440px] max-w-[94vw] p-0 bg-white shadow-xl border border-[#e6eaf2]">
        <div className="px-3 py-2 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <p className="mr-auto text-sm font-black text-gray-900">Relances à faire</p>
            {miennes.length > 0 && (
              <button onClick={() => setVoirToutes((v) => !v)} className="rounded-full border border-gray-200 px-2 py-0.5 text-[11px] font-bold text-[#1f4b7f] hover:bg-[#edf2f8]">
                {voirToutes ? `Mes relances (${miennes.length})` : `Voir toutes (${toutes.length})`}
              </button>
            )}
          </div>
          <p className="text-[11px] text-gray-500">NRP : 4 h après (24 h pour un NRP 2). Proposition : 3 jours sans nouvelles. La fiche sort de la liste dès qu'on note quelque chose ou change son statut.</p>
        </div>
        <div className="max-h-[60vh] overflow-auto divide-y divide-gray-100">
          {liste.slice(0, 40).map((r) => {
            const texte = smsRelance(r);
            return (
              <div key={r.lead.id} className="px-3 py-2">
                <div className="flex items-center gap-2">
                  <button onClick={() => onOpen(r.lead.id)} className="mr-auto text-left min-w-0">
                    <p className="text-sm font-bold text-gray-900 truncate hover:text-[#1f4b7f]">{r.lead.name || "Sans nom"}</p>
                    <p className={`text-[11px] font-semibold truncate ${r.type === "propal" ? "text-[#1f4b7f]" : "text-[#b45309]"}`}>{r.motif}</p>
                  </button>
                  {r.lead.phone && (
                    <a href={`tel:${r.lead.phone.replace(/\s/g, "")}`} onClick={() => trace(r, "appel")} className="shrink-0 whitespace-nowrap rounded-lg bg-[#edf2f8] px-2 py-1 text-xs font-bold text-[#1f4b7f] hover:bg-[#dde6f1]" title={`Appeler ${r.lead.phone}`}>
                      📞 Appeler
                    </a>
                  )}
                  {r.lead.phone && (
                    <a href={lienSms(r.lead.phone, texte)} onClick={() => trace(r, "SMS préparé")} className="shrink-0 whitespace-nowrap rounded-lg bg-[#edf2f8] px-2 py-1 text-xs font-bold text-[#1f4b7f] hover:bg-[#dde6f1] md:hidden">
                      💬 SMS
                    </a>
                  )}
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(texte).catch(() => {});
                      setCopie(r.lead.id);
                      trace(r, "SMS copié");
                    }}
                    className="hidden md:inline shrink-0 whitespace-nowrap rounded-lg bg-[#edf2f8] px-2 py-1 text-xs font-bold text-[#1f4b7f] hover:bg-[#dde6f1]"
                    title={texte}
                  >
                    {copie === r.lead.id ? "✓ Copié" : "💬 Copier le SMS"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </PopRelancesContent>
    </PopRelances>
  );
}

// « Pourquoi ce lead est perdu ? » : s'ouvre pour la personne qui vient de passer un lead en « perdu »
// (tableau, fiche ou téléphone). Un clic suffit ; « Plus tard » le laisse de côté pour cette session.
function RaisonPerteFenetre({ leads, email }: { leads: Lead[]; email: string }) {
  const [plusTard, setPlusTard] = useState<string[]>([]);
  const appli = useIsMobile();
  const [autre, setAutre] = useState("");
  const [saisieAutre, setSaisieAutre] = useState(false);
  const file = useMemo(() => aExpliquer(leads, email).filter((l) => !plusTard.includes(l.id)), [leads, email, plusTard]);
  // Pendant des appels à la suite, ou un message à écrire après l'appel, on ne coupe pas : la question vient après.
  const enSerie = useTel((e) => e.serie !== "" || !!e.feuille);
  const l = file[0];
  if (!l || enSerie) return null;
  const choisir = async (label: string) => {
    setSaisieAutre(false);
    setAutre("");
    try {
      const { m } = await fs();
      await patchLead(l.id, email, {
        [`fields.${RAISON_KEY}`]: label,
        notes: m.arrayUnion({ id: newId(), text: `❌ Raison de la perte : ${label}`, by: email, at: new Date().toISOString(), kind: "statut" } satisfies LeadNote),
      });
    } catch {
      setPlusTard((x) => [...x, l.id]);
    }
  };
  if (appli)
    return (
      <FeuilleBas key={l.id} titre="Pourquoi ce client est perdu ?" sousTitre={[l.name || "Sans nom", file.length > 1 && `1 sur ${file.length}`].filter(Boolean).join(", ")} onFermer={() => setPlusTard((x) => [...x, l.id])}>
        <div className="tel-choix">
          {RAISONS.map((r) => (
            <button key={r.k} type="button" aria-pressed={r.k === "autre" && saisieAutre} onClick={() => (r.k === "autre" ? setSaisieAutre(true) : void choisir(r.label))} className="tel-case" style={{ minHeight: 58 }}>
              {r.label}
            </button>
          ))}
        </div>
        {saisieAutre && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (autre.trim()) void choisir(`Autre : ${autre.trim().slice(0, 80)}`);
            }}
          >
            <label className="tel-champ">
              <span>Quelle raison ?</span>
              <input autoFocus value={autre} onChange={(e) => setAutre(e.target.value)} enterKeyHint="done" />
            </label>
            <button disabled={!autre.trim()} className="tel-gros">
              Enregistrer
            </button>
          </form>
        )}
        <button type="button" onClick={() => setPlusTard((x) => [...x, l.id])} className="tel-lien">
          Plus tard
        </button>
      </FeuilleBas>
    );
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/40 p-3">
      <div className="w-full max-w-md rounded-2xl bg-white p-4 shadow-2xl">
        <p className="text-xs font-semibold text-gray-500">{file.length > 1 ? `1 sur ${file.length} · ` : ""}{statusInfo(l.status).label}</p>
        <p className="mt-0.5 text-lg font-extrabold text-gray-900">Pourquoi {l.name || "ce lead"} est perdu ?</p>
        <p className="text-xs text-gray-500">Un clic suffit : ça nous dit quoi corriger dans les pubs et le formulaire.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {RAISONS.map((r) =>
            r.k === "autre" ? (
              <button key={r.k} onClick={() => setSaisieAutre(true)} className="rounded-xl border-2 border-gray-200 bg-gray-50 px-2 py-2.5 text-sm font-bold text-gray-800 hover:border-[#1f4b7f] active:scale-[0.98]">
                {r.emoji} {r.label}
              </button>
            ) : (
              <button key={r.k} onClick={() => choisir(r.label)} className="rounded-xl border-2 border-gray-200 bg-gray-50 px-2 py-2.5 text-sm font-bold text-gray-800 hover:border-[#1f4b7f] active:scale-[0.98]">
                {r.emoji} {r.label}
              </button>
            ),
          )}
        </div>
        {saisieAutre && (
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (autre.trim()) choisir(`Autre : ${autre.trim().slice(0, 80)}`);
            }}
          >
            <input autoFocus value={autre} onChange={(e) => setAutre(e.target.value)} placeholder="Quelle raison ?" className="flex-1 rounded-xl border-2 border-gray-200 px-3 py-2 text-base outline-none focus:border-[#1f4b7f]" />
            <button className="rounded-xl px-3 text-sm font-bold text-white" style={{ background: "var(--brand-grad-120)" }}>OK</button>
          </form>
        )}
        <button onClick={() => setPlusTard((x) => [...x, l.id])} className="mt-3 w-full text-xs font-semibold text-gray-400">
          Plus tard
        </button>
      </div>
    </div>
  );
}


// Barre d'outils flottante en bas façon Monday mobile app
const MobileBottomBar = ({
  query,
  onQueryChange,
  zoom,
  onChangeZoom,
  onAddLead,
  filters,
  onFilters,
  leads,
  saveView,
}: {
  query: string;
  onQueryChange: (q: string) => void;
  zoom: number;
  onChangeZoom: (z: number) => void;
  onAddLead: () => void;
  filters: LeadFilter[];
  onFilters: (f: LeadFilter[]) => void;
  leads: Lead[];
  saveView: (name: string) => void;
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) inputRef.current?.focus();
  }, [searchOpen]);

  return (
    <div className="md:hidden fixed bottom-3 inset-x-0 z-40 flex justify-center px-3 pointer-events-none">
      <div className="pointer-events-auto w-full max-w-sm bg-white/95 backdrop-blur-md rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.15)] border border-gray-200/90 p-1.5 flex items-center gap-1.5 transition-all">
        {searchOpen ? (
          <div className="flex-1 flex items-center gap-1.5 bg-gray-100 rounded-xl px-2.5 py-1.5">
            <Search size={15} className="text-[#1f4b7f] shrink-0" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Rechercher nom, tél, ville…"
              className="w-full text-base bg-transparent outline-none placeholder:text-gray-400"
            />
            {query && (
              <button onClick={() => onQueryChange("")} className="text-gray-400 hover:text-gray-700 p-0.5">
                <X size={14} />
              </button>
            )}
            <button
              onClick={() => setSearchOpen(false)}
              className="text-xs font-bold text-[#1f4b7f] px-1"
            >
              OK
            </button>
          </div>
        ) : (
          <>
            {/* Bouton recherche façon Monday */}
            <button
              onClick={() => setSearchOpen(true)}
              className={`flex-1 flex items-center gap-2 rounded-xl px-2.5 py-1.5 transition text-left min-w-0 ${
                query ? "bg-blue-50 text-[#1f4b7f] font-semibold" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-[#1f4b7f] text-white flex items-center justify-center shrink-0 shadow-sm">
                <Search size={12} strokeWidth={2.5} />
              </span>
              <span className="text-xs truncate">{query ? query : "Recherche…"}</span>
            </button>

            {/* Contrôle de zoom immédiat (+ / -) */}
            <div className="flex items-center rounded-xl bg-gray-100 border border-gray-200/70 p-0.5 shrink-0">
              <button
                onClick={() => onChangeZoom(zoom - 0.08)}
                title="Dézoomer"
                className="w-7 h-7 flex items-center justify-center text-gray-700 active:scale-95 text-base font-bold hover:bg-gray-200 rounded-lg"
              >
                −
              </button>
              <button
                onClick={() => onChangeZoom(0.75)}
                title="Taille optimale (75%)"
                className="px-1 text-[11px] font-bold text-gray-700 min-w-[2.4rem] text-center active:scale-95"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                onClick={() => onChangeZoom(zoom + 0.08)}
                title="Zoomer"
                className="w-7 h-7 flex items-center justify-center text-gray-700 active:scale-95 text-base font-bold hover:bg-gray-200 rounded-lg"
              >
                +
              </button>
            </div>

            {/* Filtres rapides */}
            <QuickFilter
              leads={leads}
              filters={filters}
              onFilters={onFilters}
              onSaveView={saveView}
              trigger={
                <button
                  title="Filtres"
                  className={`relative w-8 h-8 rounded-xl flex items-center justify-center transition shrink-0 ${
                    filters.length > 0 ? "bg-[#1f4b7f] text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  <Filter size={15} />
                  {filters.length > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center shadow-sm">
                      {filters.length}
                    </span>
                  )}
                </button>
              }
            />

            {/* Bouton Nouveau Lead (+) */}
            <button
              onClick={onAddLead}
              title="Ajouter un lead"
              className="w-8 h-8 rounded-xl bg-[#1f4b7f] hover:bg-[#173a5e] text-white flex items-center justify-center shrink-0 shadow-sm active:scale-95 transition"
            >
              <Plus size={18} strokeWidth={2.5} />
            </button>
          </>
        )}
      </div>
    </div>
  );
};

// ── Boîte de dialogue d'export Google Drive avec choix de dossier existant ────────
function ExportDriveModal({
  data,
  email,
  visibleCols,
  onClose,
  onSuccess,
}: {
  data: { groupId: string; groupTitle: string; leads: Lead[] };
  email: string;
  visibleCols: string[];
  onClose: () => void;
  onSuccess: (count: number, url?: string, folder?: string) => void;
}) {
  const [knownFolders, setKnownFolders] = useState<string[]>([
    "Pas éligible PAC / Pas intéressé PAC",
    "Fichiers clients",
  ]);
  const [selectedFolder, setSelectedFolder] = useState<string>("Pas éligible PAC / Pas intéressé PAC");
  const [customFolder, setCustomFolder] = useState<string>(data.groupTitle);
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [archiveAfter, setArchiveAfter] = useState<boolean>(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { m, db } = await fs();
        const snap = await m.getDoc(m.doc(db, CRM_BOARDS_COLLECTION, "drive_folders"));
        if (snap.exists()) {
          const list = snap.data()?.folders;
          if (Array.isArray(list) && list.length) {
            setKnownFolders(Array.from(new Set([
              "Pas éligible PAC / Pas intéressé PAC",
              "Fichiers clients",
              ...list.filter(Boolean),
            ])));
          }
        }
      } catch (e) {
        console.error("Erreur lecture drive_folders:", e);
      }
    })();
  }, []);

  const handleExport = async () => {
    const targetFolder = (mode === "existing" ? selectedFolder : customFolder).trim() || data.groupTitle;
    const ok = window.confirm(
      `Êtes-vous sûr de vouloir envoyer les ${data.leads.length} client(s) directement dans le tableau Google Drive (dossier « ${targetFolder} »)${archiveAfter ? " et les sortir du CRM actif" : ""} ?`
    );
    if (!ok) return;
    setBusy(true);

    try {
      const app = await getEspaceProApp();
      const { getFunctions, httpsCallable } = await chargerFonctions();
      const functions = getFunctions(app, "europe-west9");
      const exportDriveFn = httpsCallable<
        { folderName: string; leadIds: string[]; archiveAfter: boolean },
        { success: boolean; count: number; folderName: string; spreadsheetUrl: string; spreadsheetName: string }
      >(functions, "exportLeadsToGoogleDrive");

      const res = await exportDriveFn({
        folderName: targetFolder,
        leadIds: data.leads.map((l) => l.id),
        archiveAfter,
      });

      // Télécharger également une copie locale de secours
      try {
        const cols = LEAD_COLUMNS.filter((col) => visibleCols.includes(col.key));
        const today = new Date().toISOString().slice(0, 10);
        const fileName = `Export_${targetFolder.replace(/[\\/:*?"<>|\s]+/g, "_")}_${today}.csv`;
        downloadCsvFile(leadsToCsv(data.leads, cols), fileName);
      } catch (e) {
        console.warn("Erreur téléchargement CSV local", e);
      }

      // Mémoriser le dossier dans Firestore pour toute l'équipe
      const { m, db } = await fs();
      await m.setDoc(
        m.doc(db, CRM_BOARDS_COLLECTION, "drive_folders"),
        { folders: m.arrayUnion(targetFolder), updatedAt: m.serverTimestamp() },
        { merge: true },
      ).catch(console.error);

      onSuccess(res.data.count, res.data.spreadsheetUrl, targetFolder);
      onClose();
    } catch (err: any) {
      console.error("Erreur export Google Drive", err);
      alert(`Une erreur est survenue lors de l'envoi direct vers Google Drive : ${err?.message || err}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg bg-white text-gray-900 p-6 rounded-2xl shadow-2xl">
        <DialogTitle className="flex items-center gap-2.5 text-lg font-bold text-gray-900 mb-1">
          <HardDrive className="text-[#1f4b7f]" size={22} /> Exporter vers Google Drive
        </DialogTitle>
        <p className="text-xs text-gray-500 mb-4">
          Groupe ciblé : <strong className="text-gray-800">{data.groupTitle}</strong> ({data.leads.length} client{data.leads.length > 1 ? "s" : ""})
        </p>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
              Dossier de destination (Sauvegardes CRM IP5)
            </label>

            {/* Choix 1 : Dossier existant */}
            <div
              onClick={() => setMode("existing")}
              className={`p-3 rounded-xl border-2 cursor-pointer transition-all mb-2 ${
                mode === "existing" ? "border-[#1f4b7f] bg-blue-50/50" : "border-gray-200 hover:border-gray-300"
              }`}
            >
              <div className="flex items-center gap-2 mb-2 font-semibold text-sm text-gray-800">
                <input
                  type="radio"
                  name="driveMode"
                  checked={mode === "existing"}
                  onChange={() => setMode("existing")}
                  className="w-4 h-4 text-[#1f4b7f]"
                />
                Dossier existant dans Google Drive :
              </div>
              <select
                disabled={mode !== "existing"}
                value={selectedFolder}
                onChange={(e) => setSelectedFolder(e.target.value)}
                className="w-full text-sm bg-white border border-gray-300 rounded-lg p-2 font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#1f4b7f]"
              >
                {knownFolders.map((f) => (
                  <option key={f} value={f}>
                    📁 {f}
                  </option>
                ))}
              </select>
            </div>

            {/* Choix 2 : Nouveau dossier */}
            <div
              onClick={() => setMode("new")}
              className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
                mode === "new" ? "border-[#1f4b7f] bg-blue-50/50" : "border-gray-200 hover:border-gray-300"
              }`}
            >
              <div className="flex items-center gap-2 mb-2 font-semibold text-sm text-gray-800">
                <input
                  type="radio"
                  name="driveMode"
                  checked={mode === "new"}
                  onChange={() => setMode("new")}
                  className="w-4 h-4 text-[#1f4b7f]"
                />
                Créer un nouveau dossier spécifique :
              </div>
              <input
                disabled={mode !== "new"}
                type="text"
                value={customFolder}
                onChange={(e) => setCustomFolder(e.target.value)}
                placeholder="Nom du nouveau dossier Drive..."
                className="w-full text-sm bg-white border border-gray-300 rounded-lg p-2 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#1f4b7f]"
              />
            </div>
          </div>

          {/* Option Alléger le CRM */}
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 flex items-start gap-3">
            <input
              type="checkbox"
              id="archiveAfterCheck"
              checked={archiveAfter}
              onChange={(e) => setArchiveAfter(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#1f4b7f] rounded"
            />
            <label htmlFor="archiveAfterCheck" className="text-xs text-amber-900 cursor-pointer">
              <strong className="block font-bold">Sortir ces fiches du CRM actif pour l'alléger</strong>
              Les clients sont retirés de la liste active pour alléger le site et réduire la mémoire, tout en restant sauvegardés dans le fichier Drive et réintégrables à tout moment.
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 mt-6 pt-3 border-t border-gray-100">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleExport}
            className="px-5 py-2 text-sm font-bold text-white bg-[#1f4b7f] hover:bg-[#0060c4] rounded-lg shadow transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {busy ? "Export en cours..." : "Exporter vers Google Drive"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────
export default function LeadsCRM({
  email,
  boardView,
  boardId = LEADS_BOARD_ID,
  onBoardViewChange,
  vueFixe,
  titre,
}: {
  /** Nom du tableau ouvert depuis le menu (appli du téléphone). */
  titre?: string;
  // Page qui montre une partie de Pac Pac dans le même tableau (Dossiers BETS, 15/12) : fiches filtrées, groupées par une colonne.
  vueFixe?: { filtre: (l: Lead) => boolean; groupBy: string };
  // Tableau de leads à part (créé depuis le menu) ; par défaut Pac Pac.
  boardId?: string;
  email: string;
  // Tableau « vue » ouvert depuis le menu : filtres, tri, groupement et colonnes enregistrés.
  boardView?: { filters: LeadFilter[]; sorts: LeadSort[]; groupBy: string; personKey: string; visible: string[] };
  onBoardViewChange?: (v: { filters: LeadFilter[]; sorts: LeadSort[]; groupBy: string; personKey: string; visible: string[] }) => void;
}) {
  useTableauAffiche(boardId);
  const { data: allLeads, error: storeError, partiel } = useLeads();
  const leads = useMemo(
    () => (allLeads ? allLeads.filter((l) => (l.board || LEADS_BOARD_ID) === boardId && (!vueFixe || vueFixe.filtre(l))) : allLeads),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allLeads, boardId],
  );
  const [localError, setError] = useState("");
  const error = localError || storeError;
  // Présentations sur ordinateur : Tableau, Liste (une ligne par client, 7/12) et Suivi des dossiers.
  const isMobile = useIsMobile();
  // Sur téléphone, la version simple (liste de cartes) s'ouvre par défaut ; « Voir en tableau » garde le tableau (choix mémorisé).
  const [view, setView] = useState<"tableau" | "liste" | "colonnes" | "mobile" | "dossiers">(() => {
    try {
      if (isMobile) return "mobile";
      if (vueFixe) return "tableau";
      return localStorage.getItem("crm-leads-view") === "liste" ? "liste" : "tableau";
    } catch {
      return isMobile ? "mobile" : "tableau";
    }
  });
  const [query, setQuery] = useState("");
  useRechercheDemandee(boardId !== LEADS_BOARD_ID ? null : vueFixe ? "bets" : "leads", setQuery);
  // La recherche filtre 2 500 fiches : on garde la frappe fluide, le tableau suit juste derrière.
  const searchQuery = useDeferredValue(query);
  const [statusFilter, setStatusFilter] = useState<"" | LeadStatus>("");
  // Personnes proposées dans le filtre « Personne » : l'équipe + les commerciaux de Monday.
  const people: Person[] = useMemo(() => {
    const team = Object.entries(ROOT_ADMINS).map(([mail, name]) => ({ key: mail, label: name, emails: [mail] }));
    const extra = (DEMO ? ["Camille", "Nadia", "Thomas"] : ["Mebarek", "Julien"]).map((n) => ({ key: n.toLowerCase(), label: n, emails: [] as string[] }));
    return [...team, ...extra];
  }, []);
  const [filters, setFilters] = useState<LeadFilter[]>(boardView?.filters ?? []);
  const [personKey, setPersonKey] = useState(boardView?.personKey ?? "");
  // Onglets « Mes clients — … » : clients attribués à quelqu'un (colonne « Attribué à »), tableau Pac Pac seulement.
  const [attribTab, setAttribTab] = useState("");
  const [sorts, setSorts] = useState<LeadSort[]>(boardView?.sorts ?? []);
  const [groupBy, setGroupBy] = useState(boardView?.groupBy ?? vueFixe?.groupBy ?? "");
  const [rappelsOnly, setRappelsOnly] = useState(false);
  const [rangerOnly, setRangerOnly] = useState(false);
  const [liste, setListe] = useState<ListeCarole | "">("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  // « + Ajouter un lead » : groupe où la fenêtre de saisie ajoute la fiche (null = fermée).
  const [ajoutDans, setAjoutDans] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [dropOver, setDropOver] = useState<string | null>(null);
  const { version: columnsVersion, api: columnsApi, error: columnsError, ready: columnsReady } = useColumnsConfig(email, boardId);
  // Valeur stable pour le contexte des étiquettes (sinon toutes les lignes se redessinent à chaque rendu).
  const columnsApiRef = useRef(columnsApi);
  columnsApiRef.current = columnsApi;
  const editLabels = useCallback((key: string, opts: any[]) => columnsApiRef.current.setOptions(key, opts), []);
  const [visibleCols, setVisibleCols] = useVisibleColumns(columnsVersion, boardId);
  // Colonnes presque toujours vides cachées une seule fois par appareil (« go cache les colonnes vides »,
  // Jonas, 6/12) : remplies sur moins de 3 % des fiches. « Masquer » → « Tout afficher » les remet,
  // et ce choix est gardé (le repère empêche de les recacher).
  useEffect(() => {
    if (!leads || leads.length < 50 || vueFixe) return;
    const repere = `crm-cols-vides-cachees:${boardId}`;
    try {
      if (localStorage.getItem(repere)) return;
    } catch {
      return;
    }
    const garder = new Set(["name", "status", "phone", "email", "rappel"]);
    const vides = LEAD_COLUMNS.filter((c) => {
      if (garder.has(c.key) || ["formula", "files", "autodate", "appels"].includes(c.type) || !visibleCols.includes(c.key)) return false;
      const remplies = leads.reduce((n, l) => n + (String(cellValue(l, c) ?? "").trim() ? 1 : 0), 0);
      return remplies / leads.length < 0.03;
    }).map((c) => c.key);
    if (vides.length) setVisibleCols(visibleCols.filter((k) => !vides.includes(k)));
    try {
      localStorage.setItem(repere, new Date().toISOString());
    } catch {
      /* non essentiel */
    }
  }, [leads, boardId]); // eslint-disable-line react-hooks/exhaustive-deps
    // Zoom du tableau : STRICTEMENT DISSOCIÉ entre smartphone et ordinateur.
  const [zoom, setZoom] = useState(() => {
    try {
      const isMob = typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
      if (isMob) {
        const saved = localStorage.getItem("crm-table-zoom-mobile");
        if (saved) {
          const z = parseFloat(saved);
          if (z >= 0.5 && z <= 1.5) return z;
        }
        return 0.75; // 75% par défaut sur smartphone
      } else {
        const saved = localStorage.getItem("crm-table-zoom-desktop-v2");
        if (saved) {
          const z = parseFloat(saved);
          if (z >= 0.6 && z <= 1.5) return z;
        }
        return 1; // 100% par défaut sur ordinateur
      }
    } catch {
      return 1;
    }
  });

  // Élément qui porte le zoom : modifié directement pendant le pincement à deux doigts (fluide, sans redessiner le tableau).
  const zoomWrapRef = useRef<HTMLDivElement>(null);
  const changeZoom = useCallback((z: number) => {
    const minZ = isMobile ? 0.45 : 0.6;
    const v = Math.min(1.4, Math.max(minZ, Math.round(z * 100) / 100));
    setZoom(v);
    try {
      if (isMobile) {
        localStorage.setItem("crm-table-zoom-mobile", String(v));
      } else {
        localStorage.setItem("crm-table-zoom-desktop-v2", String(v));
      }
    } catch {
      /* non essentiel */
    }
  }, [isMobile]);

  const setViewPersist = (v: "tableau" | "liste" | "colonnes" | "mobile" | "dossiers") => {
    setView(v);
    try {
      localStorage.setItem("crm-leads-view", v);
    } catch {
      /* préférence non essentielle */
    }
  };

  const sources = useMemo(
    () => Array.from(new Set((leads ?? []).map((l) => l.source).filter(Boolean))).sort(),
    [leads],
  );

  // Filtres hors statut : le décompte par statut en dépend.
  const baseFiltered = useMemo(() => {
    if (!leads) return [];
    const q = normalize(searchQuery.trim());
    const qDigits = phoneDigitsOf(q);
    const person = personKey ? people.find((x) => x.key === personKey) : undefined;
    return leads.filter((l) => {
      if (filters.length && !applyFilters(l, filters)) return false;
      if (attribTab && l.fields[ATTRIBUE_KEY] !== attribTab) return false;
      if (person && !leadMatchesPerson(l, person)) return false;
      if (rappelsOnly && !isOverdue(l)) return false;
      if (rangerOnly && !raisonARanger(l)) return false;
      if (liste && !dansListe(l, liste)) return false;
      if (!q) return true;
      const phoneDigits = phoneDigitsOf(l.phone);
      if (qDigits.length >= 3 && phoneDigits.includes(qDigits)) return true;
      const hay = normalize(
        [l.name, l.phone, phoneDigits, l.email, l.postalCode, l.city, l.projet, l.source]
          .join(" "),
      );
      return hay.includes(q);
    });
  }, [leads, searchQuery, filters, personKey, people, rappelsOnly, rangerOnly, liste, attribTab]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const l of baseFiltered) c[l.status] = (c[l.status] ?? 0) + 1;
    return c;
  }, [baseFiltered]);

  // Sans tri choisi : toujours les leads les plus récents en haut (date d'arrivée), dans chaque groupe,
  // sur l'ordinateur comme sur le téléphone (demande de Jonas, 30/11).
  const filtered = useMemo(() => {
    const base = statusFilter ? baseFiltered.filter((l) => l.status === statusFilter) : baseFiltered;
    if (sorts.length) return sortLeads(base, sorts);
    return [...base].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  }, [baseFiltered, statusFilter, sorts]);

  // Groupement automatique par une colonne (sinon : groupes personnalisés).
  // (une colonne archivée ne sert plus à grouper : on retombe sur les groupes du tableau)
  const grouping = useMemo(() => (groupBy && LEAD_COLUMNS.some((c) => c.key === groupBy) ? groupByColumn(filtered, groupBy) : null), [groupBy, filtered]);

  // Retour en haut de liste quand un filtre change.
  useEffect(() => setLimit(PAGE_SIZE), [query, statusFilter, filters, personKey, rappelsOnly, rangerOnly, liste, attribTab]);

  const rappelsCount = useMemo(() => (leads ?? []).filter(isOverdue).length, [leads]);
  const rangerCount = useMemo(() => (leads ?? []).filter((l) => raisonARanger(l)).length, [leads]);
  const listesCount = useMemo(() => {
    const now = Date.now();
    return Object.fromEntries(LISTES_CAROLE.map((x) => [x.key, (leads ?? []).filter((l) => dansListe(l, x.key, now)).length])) as Record<ListeCarole, number>;
  }, [leads]);
  // Chiffres du bandeau (nouveau design) : sur tout le tableau Pac Pac.
  const kpis = useMemo(() => {
    const semaine = Date.now() - 7 * 86400000;
    let aAppeler = 0,
      interesses = 0,
      nouveaux = 0;
    for (const l of leads ?? []) {
      if ((l.board || "leads") !== "leads") continue;
      if (l.status === "a_appeler") aAppeler++;
      if (l.status === "interesse" && Date.parse(l.statusChangedAt || "") >= semaine) interesses++;
      if (Date.parse(l.createdAt) >= semaine) nouveaux++;
    }
    return { aAppeler, interesses, nouveaux };
  }, [leads]);
  const moveLead = async (id: string, status: LeadStatus) => {
    const lead = leads?.find((l) => l.id === id);
    if (!lead) return;
    try {
      await changerEtiquette(lead, status, email);
    } catch (e) {
      console.error(e);
      setError("Impossible de déplacer le lead. Réessayez.");
    }
  };

  // Colonne « 🧭 Étape » (suivi des dossiers) : lue dans les colonnes affichées.
  const etapeCol = findEtapeColumn(LEAD_COLUMNS);

  // Change l'étape d'un dossier (colonne « Étape ») avec une trace dans la discussion.
  const moveEtape = async (id: string, etape: string) => {
    const lead = leads?.find((l) => l.id === id);
    if (!lead || !etapeCol) return;
    try {
      await changerEtape(lead, etapeCol, etape, email);
    } catch (e) {
      console.error(e);
      setError("Impossible de changer l'étape. Réessayez.");
    }
  };

  // Groupes du tableau : lus en direct dans crm_boards/leads ; valeurs par
  // défaut tant que la liste n'a jamais été modifiée (ou illisible).
  // Copie locale des groupes lue dès le premier affichage (le serveur confirme ensuite).
  const [groupesCopie] = useState<LeadGroup[] | null>(() => {
    try {
      const c = JSON.parse(localStorage.getItem(`crm-groupes-${boardId}`) ?? "null");
      return Array.isArray(c) && c.length ? (c as LeadGroup[]) : null;
    } catch {
      return null;
    }
  });
  const [groupsReady, setGroupsReady] = useState(!!groupesCopie);
  const [groups, setGroups] = useState<LeadGroup[]>(
    groupesCopie ?? (boardId === LEADS_BOARD_ID ? DEFAULT_LEAD_GROUPS : [{ id: "nouveaux", title: "Nouveau groupe", color: "#579bfc" }]),
  );
  useEffect(() => {
    let unsub: (() => void) | undefined;
    let cancelled = false;
    // Copie locale des groupes : le tableau s'affiche sans attendre le serveur (voir colonnes).
    const cleLocale = `crm-groupes-${boardId}`;
    try {
      const copie = JSON.parse(localStorage.getItem(cleLocale) ?? "null");
      if (Array.isArray(copie) && copie.length) {
        setGroups(copie as LeadGroup[]);
        setGroupsReady(true);
        if (boardId === LEADS_BOARD_ID) chrono.depuisOuverture("groupes-prets", "copie");
      }
    } catch {
      /* pas de copie */
    }
    (async () => {
      try {
        const { m, db } = await fs();
        unsub = m.onSnapshot(
          m.doc(db, CRM_BOARDS_COLLECTION, boardId),
          (snap) => {
            const g = snap.data()?.groups;
            if (!cancelled && Array.isArray(g) && g.length) {
              setGroups(g as LeadGroup[]);
              try {
                localStorage.setItem(cleLocale, JSON.stringify(g));
              } catch {
                /* stockage plein ou bloqué */
              }
            }
            if (!cancelled) setGroupsReady(true);
            if (boardId === LEADS_BOARD_ID) chrono.depuisOuverture("groupes-prets", snap.metadata.fromCache ? "memoire" : "serveur");
          },
          (e) => {
            console.error("Groupes non lisibles (règle crm_boards ?)", e);
            if (!cancelled) setGroupsReady(true);
          },
        );
      } catch (e) {
        console.error(e);
        if (!cancelled) setGroupsReady(true);
      }
    })();
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  // Affichages enregistrés (filtres + tri + groupement + colonnes), partagés.
  type SavedView = { id: string; name: string; filters: LeadFilter[]; sorts: LeadSort[]; groupBy: string; personKey: string; visible: string[] };
  const [views, setViews] = useState<SavedView[]>([]);
  useEffect(() => {
    let unsub: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      try {
        const { m, db } = await fs();
        unsub = m.onSnapshot(
          m.doc(db, CRM_BOARDS_COLLECTION, "leads_views"),
          (snap) => !cancelled && setViews((snap.data()?.views as SavedView[]) ?? []),
          () => {},
        );
      } catch {
        /* affichages indisponibles : le reste fonctionne */
      }
    })();
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);
  // Tableau « vue » : colonnes de départ, et enregistrement automatique (après une
  // courte pause) des filtres, du tri, du groupement et des colonnes choisis.
  // (Les colonnes affichées ne sont plus imposées par la vue enregistrée à l'ouverture : chaque
  // appareil garde son propre choix par tableau, bouton « Masquer ».)
  useEffect(() => {
    if (!boardView || !onBoardViewChange) return;
    const current = { filters, sorts, groupBy, personKey, visible: visibleCols };
    const stored = { ...boardView, visible: boardView.visible?.length ? boardView.visible : visibleCols };
    if (JSON.stringify(current) === JSON.stringify(stored)) return;
    const t = setTimeout(() => onBoardViewChange(current), 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, sorts, groupBy, personKey, visibleCols]);

  const persistViews = async (next: SavedView[]) => {
    setViews(next);
    try {
      const { m, db } = await fs();
      await m.setDoc(m.doc(db, CRM_BOARDS_COLLECTION, "leads_views"), { views: next, updatedAt: m.serverTimestamp(), updatedBy: email });
    } catch (e) {
      console.error(e);
      setError("Impossible d'enregistrer l'affichage (règle Firestore crm_boards ?).");
    }
  };
  const saveView = (name: string) =>
    persistViews([...views, { id: newId(), name, filters, sorts, groupBy, personKey, visible: visibleCols }]);
  const applyView = (v: SavedView) => {
    setFilters(v.filters ?? []);
    setSorts(v.sorts ?? []);
    setGroupBy(v.groupBy ?? "");
    setPersonKey(v.personKey ?? "");
    if (v.visible?.length) setVisibleCols(v.visible);
  };

  // Actions groupées sur les lignes cochées du tableau.
  const bulkWrite = async (ids: string[], patchOf: Record<string, unknown> | ((id: string, m: any) => Record<string, unknown>), trace?: string) => {
    try {
      const { m, db } = await fs();
      for (let i = 0; i < ids.length; i += 400) {
        const batch = m.writeBatch(db);
        for (const id of ids.slice(i, i + 400)) {
          batch.update(m.doc(db, CRM_LEADS_COLLECTION, id), {
            ...(typeof patchOf === "function" ? patchOf(id, m) : patchOf),
            ...(trace
              ? { notes: m.arrayUnion({ id: newId(), text: trace, by: email, at: new Date().toISOString(), kind: "statut" }) }
              : {}),
            updatedAt: m.serverTimestamp(),
            updatedBy: email,
          });
        }
        await batch.commit();
      }
    } catch (e) {
      console.error(e);
      setError("L'action groupée a échoué. Réessayez.");
    }
  };
  const bulk = {
    setStatus: (ids: string[], status: string) => bulkWrite(ids, { status }, `Statut → ${statusInfo(status).label}`),
    moveGroup: async (ids: string[], groupId: string) => {
      if (six) {
        // Chaque fiche va dans le groupe d'origine qui lui correspond.
        const lots = new Map<string, { ids: string[]; patch: Record<string, unknown> }>();
        for (const l of (leads ?? []).filter((x) => ids.includes(x.id))) {
          const r = rangerDans(l, groupId, groups);
          if (!r) continue;
          const patch = { group: r.group, ...(r.status ? { status: r.status } : {}), ...Object.fromEntries(Object.entries(r.fields).map(([k, v]) => [`fields.${k}`, v])) };
          const cle = JSON.stringify(patch);
          lots.set(cle, { patch, ids: [...(lots.get(cle)?.ids ?? []), l.id] });
        }
        for (const x of Array.from(lots.values())) await bulkWrite(x.ids, x.patch, `Groupe → ${familles.find((g) => g.id === groupId)?.title ?? groupId}`);
        return;
      }
      return bulkWrite(ids, { group: groupId }, `Groupe → ${groups.find((g) => g.id === groupId)?.title ?? groupId}`);
    },
    // Jamais de suppression directe : les fiches vont à la corbeille (30 jours).
    remove: (ids: string[]) => bulkWrite(ids, { deletedAt: new Date(), deletedBy: email }),
    exportCsv: (ids: string[]) => {
      const set = new Set(ids);
      const rows = (leads ?? []).filter((l) => set.has(l.id));
      if (!rows.length) {
        alert("Aucun client sélectionné.");
        return;
      }
      const ok = window.confirm(
        `Êtes-vous sûr de vouloir exporter les ${rows.length} client(s) sélectionné(s) vers Excel / CSV ?`
      );
      if (!ok) return;
      const cols = LEAD_COLUMNS.filter((c) => visibleCols.includes(c.key));
      const fileName = `leads-selection-${new Date().toISOString().slice(0, 10)}.csv`;
      downloadCsvFile(leadsToCsv(rows, cols), fileName);
      alert(`✅ Export lancé : ${rows.length} client(s) téléchargés dans "${fileName}".`);
    },
  };

  const [exportDriveModal, setExportDriveModal] = useState<{
    groupId: string;
    groupTitle: string;
    leads: Lead[];
  } | null>(null);

  const onExportGroup = (groupId: string, groupTitle: string, groupRows: Lead[]) => {
    if (!groupRows.length) {
      alert("Ce groupe ne contient aucun client à exporter.");
      return;
    }
    setExportDriveModal({
      groupId,
      groupTitle,
      leads: groupRows,
    });
  };

  const exportCsv = () => {
    if (!filtered.length) {
      alert("Aucun client à exporter dans la vue actuelle.");
      return;
    }
    const ok = window.confirm(
      `Êtes-vous sûr de vouloir exporter les ${filtered.length} client(s) affichés vers Excel / CSV ?`
    );
    if (!ok) return;
    const cols = LEAD_COLUMNS.filter((c) => visibleCols.includes(c.key));
    const fileName = `leads-ip5-${new Date().toISOString().slice(0, 10)}.csv`;
    downloadCsvFile(leadsToCsv(filtered, cols), fileName);
    alert(`✅ Export lancé : ${filtered.length} client(s) exportés dans "${fileName}".`);
  };

  const saveGroups = async (next: LeadGroup[]) => {
    const previous = groups;
    setGroups(next); // affichage immédiat, annulé si l'enregistrement échoue
    try {
      const { m, db } = await fs();
      await m.setDoc(m.doc(db, CRM_BOARDS_COLLECTION, boardId), {
        groups: next,
        updatedAt: m.serverTimestamp(),
        updatedBy: email,
      });
    } catch (e) {
      console.error(e);
      setGroups(previous);
      setError(
        "Impossible d'enregistrer les groupes : la règle Firestore « crm_boards » n'est probablement pas encore publiée.",
      );
    }
  };

  // Pac Pac en 6 groupes (lib/familles.ts) ; « tous les groupes » reste possible, choix gardé sur l'appareil.
  const [detail, setDetailEtat] = useState(() => {
    try {
      return localStorage.getItem("crm-groupes-detail") === "1";
    } catch {
      return false;
    }
  });
  const setSix = (v: boolean) => {
    setDetailEtat(!v);
    try {
      localStorage.setItem("crm-groupes-detail", v ? "0" : "1");
    } catch {
      /* le choix vaut pour cette visite */
    }
  };
  const peutSix = boardId === LEADS_BOARD_ID && !boardView && !vueFixe;
  const six = peutSix && !detail && !grouping;
  const familles = useMemo(() => famillesDe(groups), [groups]);
  const familleDeLead = useCallback((l: Lead) => familleDe(l, groups), [groups]);
  const casier = (l: Lead) => (six ? casierDe(l, groups) : groupOf(l, groups).id);

  const moveToGroup = async (id: string, groupId: string) => {
    const lead = leads?.find((l) => l.id === id);
    if (!lead) return;
    try {
      if (six) return await changerFamille(lead, groups, groupId, email);
      await changerGroupe(lead, groups, groupId, email);
    } catch (e) {
      console.error(e);
      setError("Impossible de changer le groupe. Réessayez.");
    }
  };

  // Duplication d'un groupe avec ses leads : copie des fiches (sans notes ni
  // documents) dans le nouveau groupe, par lots.
  const duplicateLeads = async (fromGroupId: string, toGroupId: string) => {
    try {
      const { m, db } = await fs();
      const src = (leads ?? []).filter((l) => groupOf(l, groups).id === fromGroupId).slice(0, 2000);
      for (let i = 0; i < src.length; i += 400) {
        const batch = m.writeBatch(db);
        for (const l of src.slice(i, i + 400)) {
          batch.set(m.doc(m.collection(db, CRM_LEADS_COLLECTION)), {
            name: l.name,
            phone: l.phone,
            email: l.email,
            postalCode: l.postalCode,
            city: l.city,
            type: l.type,
            source: l.source,
            projet: l.projet,
            status: l.status,
            group: toGroupId,
            board: boardId,
            rappelLe: l.rappelLe,
            fields: l.fields,
            details: l.details,
            notes: [],
            mailNonLu: false,
            docCount: 0,
            docCats: [],
            createdAt: m.serverTimestamp(),
            updatedAt: m.serverTimestamp(),
            updatedBy: email,
          });
        }
        await batch.commit();
      }
    } catch (e) {
      console.error(e);
      setError("La duplication des leads a échoué. Réessayez.");
    }
  };

  // Dupliquer une colonne : nouvelle colonne ajoutée à droite, avec les mêmes valeurs.
  const duplicateColumn = async (col: LeadColumn) => {
    const type: ColType =
      col.type === "status" ? "status" : col.type === "number" ? "number" : col.type === "date" ? "date" : col.type === "people" || col.type === "timeline" || col.type === "tags" ? col.type : "text";
    const created = columnsApi.addAfter(col.key, type, `${col.title} (copie)`);
    if (col.options) columnsApi.setOptions(created.key, col.options.map((o) => ({ ...o })));
    try {
      const { m, db } = await fs();
      const src = (leads ?? []).map((l) => ({ id: l.id, v: col.type === "formula" ? formulaValue(l, col) : cellValue(l, col) })).filter((x) => x.v);
      for (let i = 0; i < src.length; i += 400) {
        const batch = m.writeBatch(db);
        for (const x of src.slice(i, i + 400)) batch.update(m.doc(db, CRM_LEADS_COLLECTION, x.id), { [`fields.${created.key}`]: x.v });
        await batch.commit();
      }
    } catch (e) {
      console.error(e);
      setError("La copie des valeurs a échoué (la colonne a bien été créée).");
    }
  };

  // Groupes « à moi » : 4 premières lettres du prénom (ou de l'adresse : « mebarouk2012 » → « meba » retrouve « 1/Leads Mebarek »).
  const mesGroupes = useMemo(() => {
    const sans = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const racine = sans(memberName(email, email.split("@")[0]).split(/\s+/)[0] ?? "").replace(/[^a-z]/g, "").slice(0, 4);
    return racine.length === 4 ? groups.filter((g) => sans(g.title).includes(racine) || sans(g.id).includes(racine)).map((g) => g.id) : [];
  }, [groups, email]);
  // Mode léger (petit ordinateur) : au départ, seuls « Nouveaux leads » et les groupes à son nom sont ouverts.
  const groupesOuvertsLeger = useMemo(() => {
    if (!appareilLeger || grouping) return undefined;
    // Autres tableaux (ex. « 🤖 Appels robot ») : tout ouvert sauf « ❌ Pas bons ».
    if (DEMO) return groups.map((g) => g.id);
    if (boardId !== LEADS_BOARD_ID) return groups.filter((g) => !/pas_bons/.test(g.id)).map((g) => g.id);
    return groups.filter((g) => g.id === "nouveaux" || mesGroupes.includes(g.id)).map((g) => (six ? familleDuGroupe(g.id) : g.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupsReady]);
  // Bouton « Groupes » : groupes affichés dans le tableau (vide = tous), gardé sur l'appareil.
  const cleGroupesChoisis = `crm-groupes-choisis-${boardId}`;
  const [groupesChoisis, setGroupesChoisisEtat] = useState<string[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(cleGroupesChoisis) || "[]");
      return Array.isArray(v) ? v.map(String) : [];
    } catch {
      return [];
    }
  });
  const setGroupesChoisis = (ids: string[]) => {
    setGroupesChoisisEtat(ids);
    try {
      localStorage.setItem(cleGroupesChoisis, JSON.stringify(ids));
    } catch {
      /* stockage bloqué : le choix vaut pour cette visite */
    }
  };
  const choixGroupes = useMemo(() => {
    if (grouping) return null;
    const ids = new Set(groupesChoisis.filter((id) => (six && id === INSTALLES) || groups.some((g) => g.id === id && !g.archived)));
    if (!ids.size) return null;
    for (const g of groups) if (g.archived) ids.add(g.id);
    return ids;
  }, [groupesChoisis, groups, grouping, six]);
  const comptesGroupes = useMemo(() => {
    const c: Record<string, number> = {};
    for (const l of filtered) {
      const id = casier(l);
      c[id] = (c[id] ?? 0) + 1;
    }
    return c;
  }, [filtered, groups, six]); // eslint-disable-line react-hooks/exhaustive-deps
  const leadsTableau = useMemo(() => (choixGroupes ? filtered.filter((l) => choixGroupes.has(casier(l))) : filtered), [filtered, choixGroupes, groups, six]); // eslint-disable-line react-hooks/exhaustive-deps
  const famillesTableau = choixGroupes ? familles.filter((f) => Array.from(choixGroupes).some((id) => familleDuGroupe(id) === f.id)) : familles;
  // Le menu « Groupes » : les groupes d'origine, rangés dans l'ordre des 6, avec « Installés ».
  const groupesMenu = six ? familles.flatMap((f) => (f.id === INSTALLES ? [f] : groups.filter((g) => familleDuGroupe(g.id) === f.id))) : groups;
  const groupesTableau = choixGroupes ? groups.filter((g) => choixGroupes.has(g.id)) : groups;
  // Modification des groupes (renommer, déplacer, ajouter…) faite sur la liste réduite : remise dans la liste complète.
  const saveGroupesTableau = (part: LeadGroup[]) => {
    if (!choixGroupes) return saveGroups(part);
    const fullIds = new Set(groups.map((g) => g.id));
    const queue = part.filter((g) => choixGroupes.has(g.id) || !fullIds.has(g.id));
    const merged: LeadGroup[] = [];
    let i = 0;
    for (const g of groups) {
      if (!choixGroupes.has(g.id)) merged.push(g);
      else if (i < queue.length) merged.push(queue[i++]);
    }
    while (i < queue.length) merged.push(queue[i++]);
    saveGroups(merged);
  };
  // Chaque modification d'une cellule laisse une petite ligne dans la bulle de commentaires.
  // Chronomètre invisible : tableau affiché, recherche, ouverture d'une fiche.
  const pret = !!leads && columnsReady && groupsReady;
  useEffect(() => {
    if (pret) requestAnimationFrame(() => setTimeout(() => chrono.depuisOuverture("tableau-affiche", leads?.length ?? 0), 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pret]);
  useEffect(() => {
    chrono.fin("recherche", filtered.length);
  }, [filtered]);

  const patchFromTable = async (id: string, patch: Record<string, unknown>) => {
    try {
      await modifierClient(leads?.find((l) => l.id === id), id, patch, email);
    } catch (e) {
      console.error(e);
      setError("Modification non enregistrée. Réessayez.");
    }
  };

  const createFromTable = async (ou: string, name: string) => {
    const groupId = six ? groupePourAjout(ou, groups) : ou;
    try {
      const { m, db } = await fs();
      await m.addDoc(m.collection(db, CRM_LEADS_COLLECTION), {
        name,
        phone: "",
        email: "",
        postalCode: "",
        city: "",
        type: "PAC",
        board: boardId,
        source: "saisie-manuelle",
        projet: "",
        status: "nouveau_lead",
        group: groupId || DEFAULT_LEAD_GROUPS[0].id,
        rappelLe: "",
        details: {},
        notes: [],
        createdAt: m.serverTimestamp(),
        updatedAt: m.serverTimestamp(),
        updatedBy: email,
      });
    } catch (e) {
      console.error(e);
      setError("Impossible d'ajouter le lead. Réessayez.");
    }
  };

  const createManual = async (groupId: string, d: NouveauLead): Promise<string> => {
    const { m, db } = await fs();
    const ref = await m.addDoc(m.collection(db, CRM_LEADS_COLLECTION), {
      name: d.name,
      phone: d.phone,
      email: "",
      postalCode: d.postalCode,
      city: d.city,
      type: "PAC",
      board: boardId,
      source: d.source,
      projet: "",
      status: d.status,
      group: groupId || DEFAULT_LEAD_GROUPS[0].id,
      rappelLe: "",
      details: {},
      fields: d.attribue ? { [ATTRIBUE_KEY]: d.attribue } : {},
      notes: [],
      createdAt: m.serverTimestamp(),
      updatedAt: m.serverTimestamp(),
      updatedBy: email,
    });
    return ref.id;
  };

  const total = leads?.length ?? 0;

  // Téléphone : « + » de la barre du bas → « Un client ».
  const nouveau = useTel((e) => e.nouveau);
  useEffect(() => {
    if (!nouveau || boardId !== LEADS_BOARD_ID) return;
    setAjoutDans("");
    majTel({ nouveau: 0 });
  }, [nouveau]); // eslint-disable-line react-hooks/exhaustive-deps

  const attribCol = boardId === LEADS_BOARD_ID ? LEAD_COLUMNS.find((c) => c.key === ATTRIBUE_KEY) : undefined;
  const attribCount = (name: string) => (leads ?? []).filter((l) => l.fields[ATTRIBUE_KEY] === name).length;
  // Menu « À traiter » (barre d'outils) : à appeler, rappels en retard, à ranger, listes, chiffres de la semaine.
    const pacpac = boardId === LEADS_BOARD_ID;
    const filtresTraiter = [
      { k: "appeler", t: "À appeler", I: PhoneCall, v: kpis.aAppeler, c: "#1f2430", on: statusFilter === "a_appeler", f: () => setStatusFilter(statusFilter === "a_appeler" ? "" : "a_appeler"), aide: "Les fiches avec l'étiquette « À appeler »." },
      { k: "rappels", t: "Rappels en retard", I: AlarmClock, v: rappelsCount, c: rappelsCount ? "#dc2626" : "#1f2430", on: rappelsOnly, f: () => setRappelsOnly(!rappelsOnly), aide: "Rappels prévus à une date déjà passée." },
      { k: "ranger", t: "À ranger", I: Brush, v: rangerCount, c: rangerCount ? "#b45309" : "#1f2430", on: rangerOnly, f: () => setRangerOnly(!rangerOnly), aide: "Fiches pas à jour : rappel oublié depuis plus de 14 jours, client posé pas encore marqué « Installé », dossier avancé sans nouvelle depuis 14 jours." },
    ];
    const actifTraiter = filtresTraiter.find((x) => x.on);
    const listeActive = liste ? LISTES_CAROLE.find((x) => x.key === liste) : undefined;
    const libelleTraiter = actifTraiter?.t ?? listeActive?.titre;
  return (
    <div>
      {/* Haut de Pac Pac (refait le 14/12 à la demande de Jonas : « trop fourni ») : une seule ligne.
          Personnes, alertes (seulement s'il y en a), menu « À traiter », vue et nombre de fiches.
          Les groupes sont dans le menu « Groupes » de la barre d'outils. */}
      {(() => {
        const ordi = !isMobile && (view === "tableau" || view === "dossiers" || view === "liste");
        // Téléphone : personnes et filtres sont dans l'appli (MobileLeads).
        if (!ordi) return null;
        const onglet = (actif: boolean) =>
          `inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[13px] font-semibold transition-colors ${actif ? "bg-gray-100 text-gray-900" : "text-gray-500 hover:bg-gray-50 hover:text-gray-800"}`;
        const compte = (actif: boolean) => `text-[11px] font-bold rounded-full px-1.5 ${actif ? "text-gray-500" : "text-gray-400"}`;
        return (
          <div data-haut-pacpac="" className="mb-2 flex items-center gap-1 rounded-xl border border-[#e6eaf2] bg-white px-2 py-1.5 shadow-[0_1px_2px_rgba(16,24,40,0.05)] overflow-x-auto no-scrollbar">
            {ordi && attribCol && <span className="mr-1 shrink-0 text-[11px] font-bold uppercase tracking-wide text-gray-400">Personne</span>}
            {attribCol &&
              [{ key: "", label: "Tout le monde" }, ...(attribCol.options ?? []).filter((x) => !x.off).map((x) => ({ key: x.key, label: x.label }))].map((t) => {
                const actif = attribTab === t.key;
                return (
                  <button key={t.key || "all"} onClick={() => setAttribTab(t.key)} className={`shrink-0 ${onglet(actif)}`} title={t.key ? `Les clients attribués à ${t.label}` : "Tous les clients du tableau"}>
                    {t.label}
                    {t.key ? <span className={compte(actif)}>{attribCount(t.key)}</span> : null}
                  </button>
                );
              })}
            {ordi && (
              <>
                <span className="ml-1.5" />
                {pacpac && (
                  <>
                  <PopRelances>
                    <PopRelancesTrigger asChild>
                      <button
                        className={`shrink-0 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[13px] font-semibold ${
                          libelleTraiter ? "bg-[#edf2f8] text-[#1f4b7f]" : "text-gray-500 hover:bg-gray-50 hover:text-gray-800"
                        }`}
                        title="Filtrer les fiches à traiter : à appeler, rappels en retard, à ranger, listes"
                      >
                        <ListChecks size={14} strokeWidth={2.25} />
                        {libelleTraiter ? `À traiter : ${libelleTraiter}` : "À traiter"}
                        {!libelleTraiter && rappelsCount > 0 && <span className="rounded-full bg-red-100 px-1.5 text-[11px] font-bold text-[#dc2626]">{rappelsCount}</span>}
                        <ChevronDown size={13} className="opacity-60" />
                      </button>
                    </PopRelancesTrigger>
                    <PopRelancesContent dir="ltr" align="start" className="w-[320px] max-w-[94vw] p-1.5 bg-white shadow-xl border border-[#e6eaf2]">
                      {filtresTraiter.map((x) => (
                        <button
                          key={x.k}
                          onClick={() => {
                            if (!x.on) { setStatusFilter(""); setRappelsOnly(false); setRangerOnly(false); setListe(""); }
                            x.f();
                          }}
                          title={x.aide}
                          className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] ${x.on ? "bg-[#edf2f8]" : "hover:bg-gray-50"}`}
                        >
                          <x.I size={15} strokeWidth={2.25} className="text-[#1f4b7f]" />
                          <span className="mr-auto font-semibold text-gray-700">{x.t}</span>
                          <span className="font-extrabold" style={{ color: x.c }}>{x.v.toLocaleString("fr-FR")}</span>
                          {x.on && <Check size={14} className="text-[#173a5e]" />}
                        </button>
                      ))}
                      <div className="mt-1 border-t border-gray-100 pt-1.5 px-1">
                        <p className="px-1.5 pb-1 text-[11px] font-bold uppercase tracking-wide text-gray-400">Listes</p>
                        {LISTES_CAROLE.map((x) => {
                          const on = liste === x.key;
                          return (
                            <button
                              key={x.key}
                              onClick={() => { setStatusFilter(""); setRappelsOnly(false); setRangerOnly(false); setListe(on ? "" : x.key); }}
                              className={`flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-left text-[12.5px] ${on ? "bg-[#edf2f8]" : "hover:bg-gray-50"}`}
                            >
                              <span className="mr-auto text-gray-700">{x.titre}</span>
                              <span className="font-bold text-gray-500">{listesCount[x.key]}</span>
                              {on && <Check size={14} className="text-[#173a5e]" />}
                            </button>
                          );
                        })}
                      </div>
                      <div className="mt-1 border-t border-gray-100 px-2.5 pt-2 pb-1 text-[12px] text-gray-500 space-y-1.5">
                        <p>7 derniers jours : <b className="text-[#1f4b7f]">{kpis.nouveaux}</b> nouveaux · <b className="text-[#059669]">{kpis.interesses}</b> intéressés</p>
                        <p className="flex items-center gap-1.5">
                          <i data-age-legend="vert" className="w-2.5 h-2.5 rounded-sm" style={{ background: AGE_COLORS.vert }} /> moins de 6 j
                          <i data-age-legend="orange" className="ml-1.5 w-2.5 h-2.5 rounded-sm" style={{ background: AGE_COLORS.orange }} /> 6 à 14 j
                          <i data-age-legend="rouge" className="ml-1.5 w-2.5 h-2.5 rounded-sm" style={{ background: AGE_COLORS.rouge }} /> 15 j et plus
                        </p>
                        <p className="text-[11px] text-gray-400">Couleur de la ligne : temps depuis le dernier changement d'étiquette ou d'étape.</p>
                      </div>
                      {libelleTraiter && (
                        <button
                          onClick={() => { setStatusFilter(""); setRappelsOnly(false); setRangerOnly(false); setListe(""); }}
                          className="mt-1 w-full rounded-md border border-gray-200 py-1.5 text-[12px] font-bold text-[#1f4b7f] hover:bg-[#edf2f8]"
                        >
                          Tout enlever
                        </button>
                      )}
                    </PopRelancesContent>
                  </PopRelances>
                  <RelancesBouton leads={leads ?? []} email={email} onOpen={(id) => ouvrirClient(id)} />
                  </>
                )}
                <div className="ml-auto inline-flex shrink-0 rounded-lg bg-gray-100 p-0.5 text-[12px]">
                  {([["tableau", "Tableau", "Toutes les colonnes, comme dans Monday", Table2], ["liste", "Liste", "Une ligne par client, sans défiler de gauche à droite", List], ["dossiers", "Dossiers", "Suivi des dossiers : les dossiers par étape", FolderKanban]] as const).map(([k, label, aide, Icone]) => (
                    <button key={k} title={aide} onClick={() => setViewPersist(k)} className={`inline-flex items-center gap-1.5 font-bold px-2.5 py-1 rounded-md ${view === k ? "bg-white text-[#173a5e] shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                      <Icone size={14} strokeWidth={2.25} />
                      {label}
                    </button>
                  ))}
                </div>
                <span className="ml-1 shrink-0 text-[12px] font-semibold text-gray-400 whitespace-nowrap">
                  {filtered.length === (leads?.length ?? 0) ? `${filtered.length.toLocaleString("fr-FR")} fiches` : `${filtered.length.toLocaleString("fr-FR")} sur ${(leads?.length ?? 0).toLocaleString("fr-FR")} fiches`}
                </span>
              </>
            )}
          </div>
        );
      })()}
      {/* Raison de perte : fenêtre affichée partout (tableau, fiche, téléphone). */}
      {view !== "mobile" && boardId === LEADS_BOARD_ID && STATS_VIEWERS.includes(email.toLowerCase()) && <AlarmePub email={email} />}
      {boardId === LEADS_BOARD_ID && <RaisonPerteFenetre leads={leads ?? []} email={email} />}
      {/* Barre d'outils façon Monday */}
      <div className={`${view === "mobile" ? "hidden" : "flex"} items-center gap-1.5 mb-2 overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible rounded-xl border border-gray-200 bg-white shadow-sm px-2 py-1`}>
        {isMobile && (
          <button
            onClick={() => setViewPersist("mobile")}
            className="shrink-0 text-xs font-bold text-white px-3 py-1.5 rounded-md"
            style={{ background: "var(--brand-grad-2)" }}
          >
            📱 Version simple
          </button>
        )}
        <AddSplit
          onAddLead={() => setAjoutDans("")}
          onAddGroup={() => saveGroups([...groups, { id: `g_${newId()}`, title: "Nouveau groupe", color: "#579bfc" }])}
        />
        <span aria-hidden className="hidden sm:block w-px h-5 bg-gray-200 mx-1 shrink-0" />
        <SearchToggle value={query} onChange={(v: string) => { chrono.debut("recherche"); setQuery(v); }} />
        <PersonBar people={people} selected={personKey} onSelect={setPersonKey} meKey={email.toLowerCase()} />
        <QuickFilter leads={leads ?? []} filters={filters} onFilters={setFilters} onSaveView={saveView} />
        <span aria-hidden className="hidden sm:block w-px h-5 bg-gray-200 mx-1 shrink-0" />
        <SortMenu sorts={sorts} onChange={setSorts} />
        {view === "tableau" && <ColumnsMenu visible={visibleCols} onChange={setVisibleCols} />}
        <GroupByMenu value={groupBy} onChange={setGroupBy} />
        {/* Groupes : dans ce menu (la ligne « Groupe » du haut est retirée le 14/12). */}
        {(view === "tableau" || view === "liste") && !grouping && (
          <GroupesMenu six={six} onSix={peutSix ? setSix : undefined} groups={groupesMenu} counts={comptesGroupes} choisis={groupesChoisis} onChange={setGroupesChoisis} mesGroupes={mesGroupes} />
        )}
        {/* « Exporter en Excel » est dans « … » (plus de bouton en double). */}
        <MoreMenu onExport={exportCsv} count={filtered.length} zoom={zoom} onZoom={changeZoom} />
        {views.length > 0 && (
          <select
            value=""
            onChange={(e) => {
              const v = views.find((x) => x.id === e.target.value);
              if (v) applyView(v);
            }}
            className="text-sm font-semibold text-gray-700 bg-transparent border border-gray-200 hover:border-[#ff9a5a] rounded-md px-2 py-1.5"
          >
            <option value="">Affichages…</option>
            {views.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        )}
        {(query || statusFilter || filters.length > 0 || personKey || rappelsOnly || rangerOnly || liste || sorts.length > 0 || groupBy) && (
          <button
            onClick={() => {
              setQuery("");
              setStatusFilter("");
              setFilters([]);
              setPersonKey("");
              setRappelsOnly(false);
              setRangerOnly(false);
              setListe("");
              setSorts([]);
              setGroupBy("");
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 px-2"
          >
            <X size={12} /> Tout enlever
          </button>
        )}
      </div>
      <div className={`${view === "mobile" || (!isMobile && (view === "tableau" || view === "dossiers" || view === "liste")) ? "hidden" : "flex"} items-center gap-2 mb-2`}>
        <span className="text-xs text-gray-400">
          {filtered.length} sur {leads?.length ?? 0} noms sociétés
        </span>
        <span className="hidden sm:inline-flex items-center gap-2 text-[11px] text-gray-500 ml-2" title="Couleur de la ligne : temps écoulé depuis le dernier changement de statut ou d'étape (contacts froids et dossiers terminés : pas de couleur)">
          <span className="inline-flex items-center gap-1"><i data-age-legend="vert" className="w-2.5 h-2.5 rounded-sm" style={{ background: AGE_COLORS.vert }} />moins de 6 j</span>
          <span className="inline-flex items-center gap-1"><i data-age-legend="orange" className="w-2.5 h-2.5 rounded-sm" style={{ background: AGE_COLORS.orange }} />6 à 14 j</span>
          <span className="inline-flex items-center gap-1"><i data-age-legend="rouge" className="w-2.5 h-2.5 rounded-sm" style={{ background: AGE_COLORS.rouge }} />15 j et plus</span>
        </span>
      </div>

      {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
      {partiel && (
        <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-[#edf2f8] px-3 py-1 text-xs font-semibold text-[#1f4b7f]">
          <span className="w-3 h-3 rounded-full border-2 border-[#1f4b7f] border-t-transparent animate-spin" />
          Les fiches les plus récentes sont affichées, les autres arrivent…
        </p>
      )}
      {ajoutDans !== null && (
        <NouveauLeadDialog
          groupe={groups.find((g) => g.id === (ajoutDans || DEFAULT_LEAD_GROUPS[0].id))?.title ?? "Nouveaux leads"}
          leads={leads ?? []}
          attribues={attribCol?.options ?? []}
          statuts={LEAD_STATUSES}
          onCreate={(d) => createManual(ajoutDans, d)}
          onOpen={(id) => ouvrirClient(id)}
          onClose={() => setAjoutDans(null)}
        />
      )}

      {(!leads || !columnsReady || !groupsReady) && !error && <BrandLoader />}

      {leads && columnsReady && groupsReady && total === 0 && view !== "tableau" && view !== "mobile" && (
        <p className="text-center text-gray-400 text-sm py-10">
          Aucun lead pour l'instant. Les demandes du site arrivent ici automatiquement ;
          vous pouvez aussi en ajouter un avec « Nouveau ».
        </p>
      )}

      {/* Vue tableau façon Monday */}
      {leads && columnsReady && groupsReady && view === "tableau" && (
        <StatusEditContext.Provider value={editLabels}>
        <div ref={zoomWrapRef} style={{ zoom: Number.isFinite(zoom) && zoom >= 0.45 && zoom <= 1.5 ? zoom : 1 }}>
        <LeadsTable
          showTotals={TOTALS_VIEWERS.includes(email.toLowerCase())}
          ouverts={groupesOuvertsLeger}
          leads={leadsTableau}
          groups={grouping ? grouping.groups : six ? famillesTableau : groupesTableau}
          groupKeyOf={grouping?.keyOf ?? (six ? familleDeLead : undefined)}
          readOnlyGroups={!!grouping || six}
          rangeable={six}
          columnsVersion={columnsVersion}
          columnMenu={(c) => (
            <ColumnMenu
              col={c}
              leads={leads ?? []}
              filters={filters}
              onFilters={setFilters}
              sorts={sorts}
              onSorts={setSorts}
              groupBy={groupBy}
              onGroupBy={setGroupBy}
              api={columnsApi}
              onDuplicate={duplicateColumn}
            />
          )}
          onAddColumn={(t) => {
            const last = LEAD_COLUMNS.filter((c) => visibleCols.includes(c.key)).slice(-1)[0];
            columnsApi.addAfter(last?.key ?? "name", t);
          }}
          visible={visibleCols}
          setVisible={setVisibleCols}
          onGroupsChange={saveGroupesTableau}
          onGroup={moveToGroup}
          onDuplicateLeads={duplicateLeads}
          onExportGroup={onExportGroup}
          bulk={bulk}
          fitZoom={zoom}
          onChangeZoom={changeZoom}
          onZoomLive={(z) => {
            if (zoomWrapRef.current) zoomWrapRef.current.style.zoom = String(z);
          }}
          onMoveColumn={(k, t) => columnsApi.move(k, t)}
          onRenameColumn={(k, title) => columnsApi.rename(k, title)}
          onResizeColumn={(k, w) => {
            if (isMobile) return;
            columnsApi.setWidth(k, w);
          }}
          onOpen={(id, focus) => {
            if (focus === "updates") {
              ouvrirClient(id, { bulle: true });
              return;
            }
            ouvrirClient(id);
          }}
          onStatus={moveLead}
          onPatch={patchFromTable}
          onCreate={createFromTable}
          onAddManual={(g) => setAjoutDans(six ? groupePourAjout(g, groups) : g)}
        />
        </div>
        </StatusEditContext.Provider>
      )}

      {/* Appli du téléphone : ses écrans sont dans MobileLeads. */}
      {leads && groupsReady && view === "mobile" && (
        <MobileLeads
          email={email}
          pacpac={pacpac && !vueFixe && !boardView}
          titre={vueFixe ? PAGE_TITLES.bets : titre}
          groups={grouping ? grouping.groups : groups}
          groupIdOf={grouping ? grouping.keyOf : (l) => groupOf(l, groups).id}
          all={boardView ? filtered : leads}
          query={query}
          trouves={filtered}
          onQuery={setQuery}
          alerte={
            <>
              {pacpac && STATS_VIEWERS.includes(email.toLowerCase()) && <AlarmePub email={email} />}
              {error && <p className="tel-alerte rouge">{error}</p>}
            </>
          }
        />
      )}

      {/* Suivi des dossiers (ordinateur) */}
      {leads && view === "dossiers" && (
        <DossiersBoard
          leads={baseFiltered}
          etapeCol={etapeCol}
          onOpen={(id) => {
            ouvrirClient(id);
          }}
          onMove={moveEtape}
        />
      )}

      {/* Vue « 📃 Liste » (ordinateur) : une ligne par client, sans défilement horizontal. */}
      {leads && columnsReady && groupsReady && !isMobile && view === "liste" && (
        <StatusEditContext.Provider value={editLabels}>
        <LeadsListe
          leads={leadsTableau}
          groups={six ? familles : groups}
          groupKeyOf={six ? familleDeLead : undefined}
          onOpen={(id) => {
            ouvrirClient(id);
          }}
          onStatus={moveLead}
          onChat={(id) => ouvrirClient(id, { bulle: true })}
        />
        </StatusEditContext.Provider>
      )}

      {/* Ancienne vue liste (cartes) : seulement sur téléphone si elle est choisie */}
      {leads && total > 0 && isMobile && view === "liste" && (
        <>
          <p className="text-xs text-gray-400 mb-2">
            {filtered.length} lead{filtered.length > 1 ? "s" : ""}
          </p>
          <div className="space-y-2.5">
            {filtered.slice(0, limit).map((l) => (
              <LeadCard key={l.id} lead={l} onOpen={() => ouvrirClient(l.id)} />
            ))}
            {filtered.length === 0 && (
              <p className="text-center text-gray-400 text-sm py-8">
                Aucun lead ne correspond aux filtres.
              </p>
            )}
            {filtered.length > limit && (
              <button
                onClick={() => setLimit((n) => n + PAGE_SIZE)}
                className="w-full text-sm font-bold text-[#2b5a8f] py-3"
              >
                Afficher plus ({filtered.length - limit} restants)
              </button>
            )}
          </div>
        </>
      )}

      {/* Vue colonnes : glisser-déposer pour changer de statut (ordinateur) */}
      {leads && total > 0 && view === "colonnes" && (
        <div className="flex gap-3 overflow-x-auto pb-4 -mx-4 px-4 items-start snap-x">
          {LEAD_STATUSES.filter((s) => !(s as { off?: boolean }).off || baseFiltered.some((l) => l.status === s.key)).map((s) => {
            const col = baseFiltered.filter((l) => l.status === s.key);
            return (
              <div
                key={s.key}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropOver(s.key);
                }}
                onDragLeave={() => setDropOver((d) => (d === s.key ? null : d))}
                onDrop={(e) => {
                  e.preventDefault();
                  setDropOver(null);
                  const id = e.dataTransfer.getData("text/lead-id");
                  if (id) moveLead(id, s.key);
                }}
                className={`w-72 shrink-0 snap-start rounded-2xl p-2 ${
                  dropOver === s.key ? "bg-blue-100" : "bg-gray-100"
                }`}
              >
                <div className="flex items-center gap-2 px-2 py-1.5 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.hex }} />
                  <span className="text-sm font-bold text-gray-800">{s.label}</span>
                  <span className="ml-auto text-xs font-semibold text-gray-500">
                    {col.length}
                  </span>
                </div>
                <div className="space-y-2 max-h-[70vh] overflow-y-auto">
                  {col.slice(0, COLUMN_SIZE).map((l) => (
                    <LeadCard
                      key={l.id}
                      lead={l}
                      compact
                      draggable
                      onOpen={() => ouvrirClient(l.id)}
                    />
                  ))}
                  {col.length > COLUMN_SIZE && (
                    <button
                      onClick={() => {
                        setStatusFilter(s.key);
                        setViewPersist("liste");
                      }}
                      className="w-full text-xs font-bold text-[#2b5a8f] py-2"
                    >
                      Voir les {col.length - COLUMN_SIZE} autres
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Barre d'outils flottante en bas sur mobile (façon Monday mobile app) */}
      {view !== "mobile" && <MobileBottomBar
        query={query}
        onQueryChange={(v: string) => { chrono.debut("recherche"); setQuery(v); }}
        zoom={zoom}
        onChangeZoom={changeZoom}
        onAddLead={() => setCreating(true)}
        filters={filters}
        onFilters={setFilters}
        leads={leads ?? []}
        saveView={saveView}
      />}

      {exportDriveModal && (
        <ExportDriveModal
          data={exportDriveModal}
          email={email}
          visibleCols={visibleCols}
          onClose={() => setExportDriveModal(null)}
          onSuccess={(cnt, url, folder) => {
            const openNow = window.confirm(
              `✅ ${cnt} client(s) ont été envoyés directement dans le tableau Google Drive (dossier « ${folder} ») !\n\nVoulez-vous ouvrir le tableau Google Drive maintenant ?`
            );
            if (openNow && url) {
              window.open(url, "_blank");
            }
          }}
        />
      )}

      <LeadSheet
        boardId={boardId}
        lead={null}
        creating={creating}
        email={email}
        onClose={() => setCreating(false)}
        onCreated={(id) => {
          setCreating(false);
          ouvrirClient(id);
        }}
      />
    </div>
  );
}

// Chiffres seuls du téléphone, pour retrouver « 0612… » en tapant « 06 12… ».
function phoneDigitsOf(p: string) {
  return p.replace(/\D/g, "");
}
