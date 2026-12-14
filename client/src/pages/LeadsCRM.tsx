import { MentionPicker, MentionText, TaggedLine } from "@/components/Mentions";
import BrandLoader from "@/components/BrandLoader";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  Phone,
  MessageCircle,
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
  ChevronsUp,
  ChevronsDown,
  Table2,
  List,
  FolderKanban,
  PhoneCall,
  AlarmClock,
  Brush,
  ListChecks,
  RefreshCw,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import MobileLeads from "./MobileLeads";
import LeadsListe from "./LeadsListe";
import DossiersBoard, { findEtapeColumn, etapeOptions } from "./DossiersBoard";
import LeadChat, { type MailPreview } from "./LeadChat";
import ClientSpaceDashboard from "./ClientSpaceDashboard";
import LienSuivi from "@/components/LienSuivi";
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
import { useIsMobile } from "@/hooks/use-mobile";
import DocumentsPanel from "./DocumentsPanel";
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

// ─────────────────────────────────────────────────────────────────────────
// Onglet Leads — CRM maison (étape 1 du remplacement de Monday).
// Données : collection Firestore crm_leads, lue en temps réel avec la session
// Google de l'Espace Pro (règles Firestore : e-mails autorisés uniquement).
// Deux vues (liste / colonnes par statut), recherche, filtres, et une fiche
// avec notes, rappel, boutons appeler / WhatsApp / mail.
// ─────────────────────────────────────────────────────────────────────────

const PAGE_SIZE = 50; // leads affichés par "Afficher plus" (liste)
const COLUMN_SIZE = 30; // leads affichés par colonne (vue colonnes)

const newId = () => Math.random().toString(36).slice(2, 10);

const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const fs = crmFirestore;

async function patchLead(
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

const rappelNote = (d: string, t: string, by: string): LeadNote => ({
  id: newId(),
  text: d ? `🔔 Demande à être rappelé ${rappelPhraseNote(d, t)}` : "🔔 Rappel supprimé",
  by,
  at: new Date().toISOString(),
  kind: "statut",
});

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

async function callFn<T>(name: string, data?: unknown): Promise<T> {
  const app = await getEspaceProApp();
  const { getFunctions, httpsCallable } = await import("firebase/functions");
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

const LeadSheet = ({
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
  const [error, setError] = useState("");
  const [praimyBusy, setPraimyBusy] = useState(false);
  const [praimySuccess, setPraimySuccess] = useState(false);

  const sendToPraimy = async () => {
    if (!lead) return;
    setPraimyBusy(true);
    setError("");
    try {
      const app = await getEspaceProApp();
      const { getFunctions, httpsCallable } = await import("firebase/functions");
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

  const tel = lead ? telHref(lead.phone) : "";
  const detailEntries = lead ? Object.entries(lead.details).filter(([, v]) => v) : [];
  const notes = lead ? [...lead.notes].sort((a, b) => (a.at < b.at ? 1 : -1)) : [];

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto" dir="ltr">
        <SheetHeader className="text-left">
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
          {lead && (
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
              {tel && (
                <a
                  href={tel}
                  className="inline-flex items-center justify-center gap-1.5 bg-[#2b5a8f] text-white text-sm font-bold px-3 py-2.5 rounded-xl shadow-sm active:scale-95 transition"
                >
                  <Phone size={15} /> Appeler
                </a>
              )}
              {tel && (
                <a
                  href={whatsappHref(lead.phone)}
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

          {lead && (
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
              <summary className="font-semibold text-gray-600 cursor-pointer">Toutes les colonnes (comme Monday)</summary>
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
              <LienSuivi lead={lead} email={email} />
              <button
                onClick={() => setPreviewSpace(true)}
                className="w-full text-sm font-bold text-[#2b5a8f] border-2 border-[#2b5a8f]/40 hover:bg-blue-50 rounded-xl py-2"
              >
                👁 Aperçu de ce que voit le client avec son lien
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

          {lead && <MessageSender key={lead.id} lead={lead} />}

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

          {lead && (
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
        <button className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-bold text-[#b45309] hover:bg-amber-100">
          <RefreshCw size={13} strokeWidth={2.5} /> {liste.length} relance{liste.length > 1 ? "s" : ""} à faire{propal ? ` · dont ${propal} propal${propal > 1 ? "s" : ""}` : ""}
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
            const texte = smsRelance(r, moi);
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
  const [autre, setAutre] = useState("");
  const [saisieAutre, setSaisieAutre] = useState(false);
  const file = useMemo(() => aExpliquer(leads, email).filter((l) => !plusTard.includes(l.id)), [leads, email, plusTard]);
  const l = file[0];
  if (!l) return null;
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

// Pastille rouge « pas encore appelés » : sa propre minuterie (mise à jour chaque minute) pour ne pas redessiner tout Pac Pac.
const depuisQuand = (iso: string) => {
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  return min < 60 ? `${min} min` : min < 1440 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}` : `${Math.floor(min / 1440)} j`;
};
function AlerteAppels({ leads, onOpen }: { leads: Lead[]; onOpen: (id: string) => void }) {
  const [, setTic] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTic((x) => x + 1), 60_000);
    return () => clearInterval(t);
  }, []);
  if (!leads.length) return null;
  return (
    <button
      onClick={() => onOpen(leads[0].id)}
      title={`Pas encore appelés : ${leads.map((l) => `${l.name} (${depuisQuand(l.createdAt)})`).join(", ")}. Cliquez pour ouvrir le plus ancien.`}
      className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-2.5 py-0.5 font-bold text-[#b91c1c] hover:bg-red-100"
    >
      <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" /><span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" /></span>
      📞 {leads.length} pas encore appelé{leads.length > 1 ? "s" : ""} · le plus ancien depuis {depuisQuand(leads[0].createdAt)}
    </button>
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
            <Search size={15} className="text-[#0073ea] shrink-0" />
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
              className="text-xs font-bold text-[#0073ea] px-1"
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
                query ? "bg-blue-50 text-[#0073ea] font-semibold" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-[#0073ea] text-white flex items-center justify-center shrink-0 shadow-sm">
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
                    filters.length > 0 ? "bg-[#0073ea] text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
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
              className="w-8 h-8 rounded-xl bg-[#0073ea] hover:bg-[#0060c2] text-white flex items-center justify-center shrink-0 shadow-sm active:scale-95 transition"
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
      const { getFunctions, httpsCallable } = await import("firebase/functions");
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
          <HardDrive className="text-[#0073ea]" size={22} /> Exporter vers Google Drive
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
                mode === "existing" ? "border-[#0073ea] bg-blue-50/50" : "border-gray-200 hover:border-gray-300"
              }`}
            >
              <div className="flex items-center gap-2 mb-2 font-semibold text-sm text-gray-800">
                <input
                  type="radio"
                  name="driveMode"
                  checked={mode === "existing"}
                  onChange={() => setMode("existing")}
                  className="w-4 h-4 text-[#0073ea]"
                />
                Dossier existant dans Google Drive :
              </div>
              <select
                disabled={mode !== "existing"}
                value={selectedFolder}
                onChange={(e) => setSelectedFolder(e.target.value)}
                className="w-full text-sm bg-white border border-gray-300 rounded-lg p-2 font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#0073ea]"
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
                mode === "new" ? "border-[#0073ea] bg-blue-50/50" : "border-gray-200 hover:border-gray-300"
              }`}
            >
              <div className="flex items-center gap-2 mb-2 font-semibold text-sm text-gray-800">
                <input
                  type="radio"
                  name="driveMode"
                  checked={mode === "new"}
                  onChange={() => setMode("new")}
                  className="w-4 h-4 text-[#0073ea]"
                />
                Créer un nouveau dossier spécifique :
              </div>
              <input
                disabled={mode !== "new"}
                type="text"
                value={customFolder}
                onChange={(e) => setCustomFolder(e.target.value)}
                placeholder="Nom du nouveau dossier Drive..."
                className="w-full text-sm bg-white border border-gray-300 rounded-lg p-2 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#0073ea]"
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
            className="px-5 py-2 text-sm font-bold text-white bg-[#0073ea] hover:bg-[#0060c4] rounded-lg shadow transition-colors flex items-center gap-2 disabled:opacity-50"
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
}: {
  // Tableau de leads à part (créé depuis le menu) ; par défaut Pac Pac.
  boardId?: string;
  email: string;
  // Tableau « vue » ouvert depuis le menu : filtres, tri, groupement et colonnes enregistrés.
  boardView?: { filters: LeadFilter[]; sorts: LeadSort[]; groupBy: string; personKey: string; visible: string[] };
  onBoardViewChange?: (v: { filters: LeadFilter[]; sorts: LeadSort[]; groupBy: string; personKey: string; visible: string[] }) => void;
}) {
  const { data: allLeads, error: storeError, partiel } = useLeads();
  const leads = useMemo(
    () => (allLeads ? allLeads.filter((l) => (l.board || LEADS_BOARD_ID) === boardId) : allLeads),
    [allLeads, boardId],
  );
  // Ouverture d'une fiche depuis une notification (liste « 🔔 Notifs ») quand Pac Pac est déjà affiché.
  useEffect(() => {
    const onOpen = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; updates?: boolean }>).detail;
      if (!d?.id) return;
      try {
        sessionStorage.removeItem("crm-open-lead");
      } catch {}
      setOpenId(d.id);
      setFocusUpdates(!!d.updates);
    };
    window.addEventListener("crm-open-lead", onOpen);
    return () => window.removeEventListener("crm-open-lead", onOpen);
  }, []);
  // Ouverture d'une fiche demandée depuis l'Accueil.
  useEffect(() => {
    try {
      const id = sessionStorage.getItem("crm-open-lead");
      if (id) {
        sessionStorage.removeItem("crm-open-lead");
        setTimeout(() => setOpenId(id), 0);
      }
    } catch {}
  }, []);
  const [localError, setError] = useState("");
  const error = localError || storeError;
  // Présentations sur ordinateur : Tableau, Liste (une ligne par client, 7/12) et Suivi des dossiers.
  const isMobile = useIsMobile();
  // Sur téléphone, la version simple (liste de cartes) s'ouvre par défaut ; « Voir en tableau » garde le tableau (choix mémorisé).
  const [view, setView] = useState<"tableau" | "liste" | "colonnes" | "mobile" | "dossiers">(() => {
    try {
      if (isMobile) return localStorage.getItem("crm-mobile-simple") !== "0" ? "mobile" : "tableau";
      return localStorage.getItem("crm-leads-view") === "liste" ? "liste" : "tableau";
    } catch {
      return isMobile ? "mobile" : "tableau";
    }
  });
  const [query, setQuery] = useState("");
  // La recherche filtre 2 500 fiches : on garde la frappe fluide, le tableau suit juste derrière.
  const searchQuery = useDeferredValue(query);
  const [statusFilter, setStatusFilter] = useState<"" | LeadStatus>("");
  // Personnes proposées dans le filtre « Personne » : l'équipe + les commerciaux de Monday.
  const people: Person[] = useMemo(() => {
    const team = Object.entries(ROOT_ADMINS).map(([mail, name]) => ({ key: mail, label: name, emails: [mail] }));
    const extra = ["Mebarek", "Julien"].map((n) => ({ key: n.toLowerCase(), label: n, emails: [] as string[] }));
    return [...team, ...extra];
  }, []);
  const [filters, setFilters] = useState<LeadFilter[]>(boardView?.filters ?? []);
  const [personKey, setPersonKey] = useState(boardView?.personKey ?? "");
  // Onglets « Mes clients — … » : clients attribués à quelqu'un (colonne « Attribué à »), tableau Pac Pac seulement.
  const [attribTab, setAttribTab] = useState("");
  const [sorts, setSorts] = useState<LeadSort[]>(boardView?.sorts ?? []);
  const [groupBy, setGroupBy] = useState(boardView?.groupBy ?? "");
  const [rappelsOnly, setRappelsOnly] = useState(false);
  const [rangerOnly, setRangerOnly] = useState(false);
  const [liste, setListe] = useState<ListeCarole | "">("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  // « Réduire le haut » (remis à la demande de Jonas, 7/12 ; d'abord demandé par Mebarek) : cache les lignes
  // « Groupe » et « À traiter » pour laisser plus de place aux fiches. Mémorisé sur l'appareil.
  const [hautReduit, setHautReduit] = useState(() => {
    try {
      return localStorage.getItem("crm-haut-reduit") === "1";
    } catch {
      return false;
    }
  });
  const basculerHaut = () =>
    setHautReduit((v) => {
      try {
        localStorage.setItem("crm-haut-reduit", v ? "0" : "1");
      } catch {
        /* non essentiel */
      }
      // Le tableau recalcule sa hauteur (il prend la place libérée).
      setTimeout(() => window.dispatchEvent(new Event("resize")), 60);
      return !v;
    });
  const [openId, setOpenId] = useState<string | null>(null);
  // « + Ajouter un lead » : groupe où la fenêtre de saisie ajoute la fiche (null = fermée).
  const [ajoutDans, setAjoutDans] = useState<string | null>(null);
  const [focusUpdates, setFocusUpdates] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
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
    if (!leads || leads.length < 50) return;
    const repere = `crm-cols-vides-cachees:${boardId}`;
    try {
      if (localStorage.getItem(repere)) return;
    } catch {
      return;
    }
    const garder = new Set(["name", "status", "phone", "rappel"]);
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
      localStorage.setItem("crm-mobile-simple", v === "mobile" ? "1" : "0");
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
  const openLead = leads?.find((l) => l.id === openId) ?? null;
  // Leads arrivés depuis moins de 3 jours que personne de l'équipe n'a encore touchés (aucune note, aucun changement) :
  // plus on rappelle vite, moins il y a de « NRP ». Le plus ancien d'abord.
  const enAttente = useMemo(() => {
    if (boardId !== LEADS_BOARD_ID) return [];
    const depuis = Date.now() - 3 * 86400000;
    return (leads ?? [])
      .filter((l) => Date.parse(l.createdAt) >= depuis && (!l.status || l.status === "nouveau_lead" || l.status === "a_appeler") && !(l.notes ?? []).some((n) => /@/.test(n.by ?? "")))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [leads, boardId]);

  // Ouvrir le chat = lire le mail reçu : le repère « Réponse » disparaît du tableau.
  const chatLead = leads?.find((l) => l.id === chatId) ?? null;
  useEffect(() => {
    if (chatLead?.mailNonLu) patchLead(chatLead.id, email, { mailNonLu: false }).catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatLead?.id, chatLead?.mailNonLu]);

  const moveLead = async (id: string, status: LeadStatus) => {
    const lead = leads?.find((l) => l.id === id);
    if (!lead || lead.status === status) return;
    try {
      const { m } = await fs();
      await patchLead(id, email, {
        status,
        notes: m.arrayUnion({
          id: newId(),
          text: `${statusInfo(lead.status).label} → ${statusInfo(status).label}`,
          by: email,
          at: new Date().toISOString(),
          kind: "statut",
        } satisfies LeadNote),
      });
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
    const before = lead.fields[etapeCol.key] ?? "";
    if (before === etape) return;
    const label = (k: string) => etapeOptions(etapeCol).find((o) => o.key === k)?.label ?? (k || "vide");
    try {
      const { m } = await fs();
      await patchLead(id, email, {
        [`fields.${etapeCol.key}`]: etape,
        notes: m.arrayUnion({
          id: newId(),
          text: `Étape : ${label(before)} → ${label(etape)}`,
          by: email,
          at: new Date().toISOString(),
          kind: "statut",
        } satisfies LeadNote),
      });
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
    moveGroup: (ids: string[], groupId: string) =>
      bulkWrite(ids, { group: groupId }, `Groupe → ${groups.find((g) => g.id === groupId)?.title ?? groupId}`),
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

  const moveToGroup = async (id: string, groupId: string) => {
    const lead = leads?.find((l) => l.id === id);
    if (!lead) return;
    const from = groups.find((g) => g.id === lead.group) ?? groups[0];
    const to = groups.find((g) => g.id === groupId);
    if (!to || from.id === to.id) return;
    try {
      const { m } = await fs();
      await patchLead(id, email, {
        group: groupId,
        notes: m.arrayUnion({
          id: newId(),
          text: `Groupe : ${from.title} → ${to.title}`,
          by: email,
          at: new Date().toISOString(),
          kind: "statut",
        } satisfies LeadNote),
      });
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
    if (boardId !== LEADS_BOARD_ID) return groups.filter((g) => !/pas_bons/.test(g.id)).map((g) => g.id);
    return groups.filter((g) => g.id === "nouveaux" || mesGroupes.includes(g.id)).map((g) => g.id);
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
    const ids = new Set(groupesChoisis.filter((id) => groups.some((g) => g.id === id && !g.archived)));
    if (!ids.size) return null;
    for (const g of groups) if (g.archived) ids.add(g.id);
    return ids;
  }, [groupesChoisis, groups, grouping]);
  const comptesGroupes = useMemo(() => {
    const c: Record<string, number> = {};
    for (const l of filtered) {
      const id = groupOf(l, groups).id;
      c[id] = (c[id] ?? 0) + 1;
    }
    return c;
  }, [filtered, groups]);
  const leadsTableau = useMemo(() => (choixGroupes ? filtered.filter((l) => choixGroupes.has(groupOf(l, groups).id)) : filtered), [filtered, choixGroupes, groups]);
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
  useEffect(() => {
    if (openId) chrono.fin("ouverture-fiche");
  }, [openId]);

  const patchFromTable = async (id: string, patch: Record<string, unknown>) => {
    try {
      let full = patch;
      const lead = leads?.find((l) => l.id === id);
      // « ✅ Fait » sur un rappel : on l'enlève et on laisse une trace « Rappel fait » dans la discussion.
      if (lead && patch.__rappelFait) {
        const { m } = await fs();
        const prevu = lead.rappelLe ? ` (prévu ${rappelPhraseNote(lead.rappelLe, lead.fields[RAPPEL_HEURE_KEY] ?? "")})` : "";
        full = {
          rappelLe: "",
          [`fields.${RAPPEL_HEURE_KEY}`]: "",
          notes: m.arrayUnion({ id: newId(), text: `✅ Rappel fait${prevu}`, by: email, at: new Date().toISOString(), kind: "statut" } satisfies LeadNote),
        };
        await patchLead(id, email, full);
        return;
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
            full = {
              ...patch,
              notes: m.arrayUnion({
                id: newId(),
                text: `${col.title.replace(/^[^A-Za-z0-9\u00C0-\u00FF]+/, "")} : ${before || "vide"} → ${after || "vide"}`,
                by: email,
                at: new Date().toISOString(),
                kind: "statut",
              } satisfies LeadNote),
            };
          }
        }
      }
      const t0 = performance.now();
      await patchLead(id, email, full);
      chrono.noter("enregistrement", performance.now() - t0);
    } catch (e) {
      console.error(e);
      setError("Modification non enregistrée. Réessayez.");
    }
  };

  const createFromTable = async (groupId: string, name: string) => {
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

  const createManual = async (groupId: string, d: NouveauLead) => {
    const { m, db } = await fs();
    await m.addDoc(m.collection(db, CRM_LEADS_COLLECTION), {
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
  };

  const total = leads?.length ?? 0;

  const attribCol = boardId === LEADS_BOARD_ID ? LEAD_COLUMNS.find((c) => c.key === ATTRIBUE_KEY) : undefined;
  const attribCount = (name: string) => (leads ?? []).filter((l) => l.fields[ATTRIBUE_KEY] === name).length;
  return (
    <div>
      {/* Haut de Pac Pac (refait le 5/12 à la demande de Jonas : « brouillon ») : un seul bloc blanc,
          ligne 1 = vue + personnes + nombre de fiches, ligne 2 = groupes, ligne 3 = ce qui est à traiter. */}
      {(() => {
        const ordi = !isMobile && (view === "tableau" || view === "dossiers" || view === "liste");
        const ligneGroupes = !hautReduit && (view === "tableau" || view === "liste") && !grouping && groups.some((g) => !g.archived);
        if (!attribCol && !ordi && !ligneGroupes) return null;
        const onglet = (actif: boolean) =>
          `inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[13px] font-semibold transition-colors ${actif ? "bg-[#173a5e] text-white shadow-sm" : "text-gray-600 hover:bg-gray-100"}`;
        const compte = (actif: boolean) => `text-[11px] font-bold rounded-full px-1.5 ${actif ? "bg-white/20 text-white" : "bg-gray-100 text-gray-500"}`;
        return (
          <div className="mb-2 rounded-xl border border-[#e6eaf2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] divide-y divide-[#eef1f6]">
            {(attribCol || ordi) && (
              <div className="flex items-center gap-1 px-2 py-1.5 overflow-x-auto no-scrollbar">
                {attribCol && (
                  <div className="flex items-center gap-1 shrink-0">
                    {ordi && <span className="shrink-0 w-[68px] text-[11px] font-bold uppercase tracking-wide text-gray-400">Personne</span>}
                    {[{ key: "", label: "Tout le monde" }, ...(attribCol.options ?? []).filter((x) => !x.off).map((x) => ({ key: x.key, label: x.label }))].map((t) => {
                      const actif = attribTab === t.key;
                      return (
                        <button key={t.key || "all"} onClick={() => setAttribTab(t.key)} className={onglet(actif)} title={t.key ? `Les clients attribués à ${t.label}` : "Tous les clients du tableau"}>
                          {t.label}
                          {t.key ? <span className={compte(actif)}>{attribCount(t.key)}</span> : null}
                        </button>
                      );
                    })}
                  </div>
                )}
                {ordi && (
                  <div className="ml-auto inline-flex shrink-0 rounded-lg bg-gray-100 p-0.5 text-[12px]">
                    {([["tableau", "Tableau", "Toutes les colonnes, comme dans Monday", Table2], ["liste", "Liste", "Une ligne par client, sans défiler de gauche à droite", List], ["dossiers", "Dossiers", "Suivi des dossiers : les dossiers par étape", FolderKanban]] as const).map(([k, label, aide, Icone]) => (
                      <button key={k} title={aide} onClick={() => setViewPersist(k)} className={`inline-flex items-center gap-1.5 font-bold px-2.5 py-1 rounded-md ${view === k ? "bg-white text-[#173a5e] shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                        <Icone size={14} strokeWidth={2.25} />
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                {ordi && (
                  <button
                    type="button"
                    onClick={basculerHaut}
                    title={hautReduit ? "Réafficher les groupes et les chiffres à traiter" : "Cacher les groupes et les chiffres pour voir plus de fiches"}
                    className={`shrink-0 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-[12.5px] font-bold shadow-sm transition-colors ${
                      hautReduit
                        ? "bg-[#e2583e] text-white hover:bg-[#c94a32]"
                        : "bg-[#1f4b7f] text-white hover:bg-[#173a5e]"
                    }`}
                  >
                    {hautReduit ? <ChevronsDown size={15} strokeWidth={2.5} /> : <ChevronsUp size={15} strokeWidth={2.5} />}
                    {hautReduit ? "Afficher le haut" : "Réduire le haut"}
                  </button>
                )}
                {ordi && (
                  <span className="shrink-0 text-[12px] font-semibold text-gray-400 whitespace-nowrap">
                    {filtered.length === (leads?.length ?? 0) ? `${filtered.length.toLocaleString("fr-FR")} fiches` : `${filtered.length.toLocaleString("fr-FR")} sur ${(leads?.length ?? 0).toLocaleString("fr-FR")} fiches`}
                  </span>
                )}
              </div>
            )}
            {/* Groupes : un clic n'affiche que ce groupe, « Tous » remet tout. */}
            {ligneGroupes && (
              <div className="flex items-center gap-1 px-2 py-1.5 overflow-x-auto no-scrollbar">
                {ordi && <span className="shrink-0 w-[68px] text-[11px] font-bold uppercase tracking-wide text-gray-400">Groupe</span>}
                {[{ id: "", title: "Tous", color: "" }, ...groups.filter((g) => !g.archived)].map((g) => {
                  const actif = g.id ? groupesChoisis.length === 1 && groupesChoisis[0] === g.id : !choixGroupes;
                  return (
                    <button
                      key={g.id || "tous"}
                      onClick={() => setGroupesChoisis(!g.id || actif ? [] : [g.id])}
                      className={onglet(actif)}
                      title={g.id ? `N'afficher que le groupe « ${g.title} »` : "Afficher tous les groupes"}
                    >
                      {g.color && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: g.color, boxShadow: actif ? "0 0 0 2px rgba(255,255,255,0.6)" : undefined }} />}
                      {g.title}
                      {g.id ? <span className={compte(actif)}>{comptesGroupes[g.id] ?? 0}</span> : null}
                    </button>
                  );
                })}
              </div>
            )}
            {/* À traiter : alertes et compteurs cliquables (filtrent le tableau). Légende des couleurs au survol. */}
            {ordi && !hautReduit && (
              <div className="flex items-center gap-2 px-2 py-1.5 overflow-x-auto no-scrollbar text-[12px]">
                <span className="shrink-0 w-[68px] text-[11px] font-bold uppercase tracking-wide text-gray-400 -mr-2">À traiter</span>
                <AlerteAppels leads={enAttente} onOpen={setOpenId} />
                {boardId === LEADS_BOARD_ID && <RelancesBouton leads={leads ?? []} email={email} onOpen={setOpenId} />}
                {boardId === LEADS_BOARD_ID &&
                  [
                    { t: "À appeler", I: PhoneCall, v: kpis.aAppeler, c: "#1f2430", on: statusFilter === "a_appeler", f: () => setStatusFilter(statusFilter === "a_appeler" ? "" : "a_appeler") },
                    { t: "Rappels en retard", I: AlarmClock, v: rappelsCount, c: rappelsCount ? "#dc2626" : "#1f2430", on: rappelsOnly, f: () => setRappelsOnly(!rappelsOnly) },
                    { t: "À ranger", I: Brush, v: rangerCount, c: rangerCount ? "#b45309" : "#1f2430", on: rangerOnly, f: () => setRangerOnly(!rangerOnly), aide: "Fiches pas à jour : rappel oublié depuis plus de 14 jours, client posé pas encore marqué « Installé », dossier avancé sans nouvelle depuis 14 jours. Mettez-les à jour pour que les chiffres soient justes." },
                  ].map((k) => (
                    <button
                      key={k.t}
                      onClick={k.f}
                      title={"aide" in k ? k.aide : "Cliquer pour n'afficher que ces fiches"}
                      className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 bg-white hover:border-[#c9d4f5] ${k.on ? "border-[#173a5e] ring-1 ring-[#173a5e]" : "border-[#eceef3]"}`}
                    >
                      <k.I size={13} strokeWidth={2.25} className="text-[#1f4b7f]" />
                      <span className="font-semibold text-[#6b7280]">{k.t}</span>
                      <span className="font-extrabold" style={{ color: k.c }}>{k.v.toLocaleString("fr-FR")}</span>
                    </button>
                  ))}
                {boardId === LEADS_BOARD_ID && (
                  <label className="relative shrink-0 inline-flex items-center">
                  <ListChecks size={13} strokeWidth={2.25} className="pointer-events-none absolute left-2.5 text-[#1f4b7f]" />
                  <select
                    value={liste}
                    onChange={(e) => setListe(e.target.value as ListeCarole | "")}
                    title="Listes de fiches à traiter en priorité (calculées en direct)"
                    className={`shrink-0 w-[11.5rem] rounded-full border pl-7 pr-2.5 py-0.5 bg-white text-[12px] font-semibold text-[#6b7280] cursor-pointer ${liste ? "border-[#173a5e] ring-1 ring-[#173a5e] text-[#173a5e]" : "border-[#eceef3]"}`}
                  >
                    <option value="">Listes ({LISTES_CAROLE.reduce((n, x) => n + listesCount[x.key], 0)})</option>
                    {LISTES_CAROLE.map((x) => (
                      <option key={x.key} value={x.key}>
                        {x.titre} ({listesCount[x.key]})
                      </option>
                    ))}
                  </select>
                  </label>
                )}
                {boardId === LEADS_BOARD_ID && (
                  <span className="ml-auto shrink-0 whitespace-nowrap text-gray-500">
                    7 jours : <b className="text-[#1f4b7f]">{kpis.nouveaux}</b> nouveaux · <b className="text-[#059669]">{kpis.interesses}</b> intéressés
                  </span>
                )}
                <span
                  className={`${boardId === LEADS_BOARD_ID ? "" : "ml-auto "}shrink-0 inline-flex items-center gap-1 text-[11px] text-gray-400 whitespace-nowrap cursor-help`}
                  title="Couleur de la ligne : temps depuis le dernier changement de statut ou d'étape. Vert : moins de 6 jours. Orange : 6 à 14 jours. Rouge : 15 jours et plus (contacts froids et dossiers terminés : pas de couleur)."
                >
                  <i data-age-legend="vert" className="w-2.5 h-2.5 rounded-sm" style={{ background: AGE_COLORS.vert }} />
                  <i data-age-legend="orange" className="w-2.5 h-2.5 rounded-sm" style={{ background: AGE_COLORS.orange }} />
                  <i data-age-legend="rouge" className="w-2.5 h-2.5 rounded-sm" style={{ background: AGE_COLORS.rouge }} />
                  Couleurs ⓘ
                </span>
              </div>
            )}
          </div>
        );
      })()}
      {/* Raison de perte : fenêtre affichée partout (tableau, fiche, téléphone). */}
      {boardId === LEADS_BOARD_ID && STATS_VIEWERS.includes(email.toLowerCase()) && <AlarmePub email={email} />}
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
        {/* Le menu « Groupes » fait doublon avec la ligne « Groupe » du haut : seulement quand le haut est réduit. */}
        {(view === "tableau" || view === "liste") && !grouping && (hautReduit || isMobile) && (
          <GroupesMenu groups={groups} counts={comptesGroupes} choisis={groupesChoisis} onChange={setGroupesChoisis} mesGroupes={mesGroupes} />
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
          onOpen={(id) => setOpenId(id)}
          onClose={() => setAjoutDans(null)}
        />
      )}

      {(!leads || !columnsReady || !groupsReady) && !error && <BrandLoader />}

      {leads && columnsReady && groupsReady && total === 0 && view !== "tableau" && (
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
          groups={grouping ? grouping.groups : groupesTableau}
          groupKeyOf={grouping?.keyOf}
          readOnlyGroups={!!grouping}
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
              setChatId(id);
              return;
            }
            chrono.debut("ouverture-fiche");
            setOpenId(id);
            setFocusUpdates(false);
          }}
          onStatus={moveLead}
          onPatch={patchFromTable}
          onCreate={createFromTable}
          onAddManual={(g) => setAjoutDans(g)}
        />
        </div>
        </StatusEditContext.Provider>
      )}

      {/* Version simple pour téléphone */}
      {leads && view === "mobile" && (
        <MobileLeads
          email={email}
          etapeCol={etapeCol}
          groups={groups}
          groupIdOf={(l) => groupOf(l, groups).id}
          onGroup={moveToGroup}
          onMoveEtape={moveEtape}
          leads={filtered}
          all={leads}
          total={total}
          query={query}
          onQuery={(v: string) => { chrono.debut("recherche"); setQuery(v); }}
          rappelsOnly={rappelsOnly}
          onRappelsOnly={setRappelsOnly}
          statusFilter={statusFilter}
          onStatusFilter={setStatusFilter}
          lateCount={rappelsCount}
          newCount={leads.filter((l) => l.status === "nouveau_lead").length}
          onPatch={patchFromTable}
          onStatus={moveLead}
          onNote={async (id, text) => {
            await callFn("postUpdate", { kind: "lead", id, text });
          }}
          onChat={(id) => setChatId(id)}
          onAddLead={() => setAjoutDans("")}
          onFull={(id) => {
            setOpenId(id);
            setFocusUpdates(false);
          }}
          onToTable={() => setViewPersist("tableau")}
        />
      )}

      {/* Suivi des dossiers (ordinateur) */}
      {leads && view === "dossiers" && (
        <DossiersBoard
          leads={baseFiltered}
          etapeCol={etapeCol}
          onOpen={(id) => {
            setOpenId(id);
            setFocusUpdates(false);
          }}
          onMove={moveEtape}
        />
      )}

      {/* Vue « 📃 Liste » (ordinateur) : une ligne par client, sans défilement horizontal. */}
      {leads && columnsReady && groupsReady && !isMobile && view === "liste" && (
        <StatusEditContext.Provider value={editLabels}>
        <LeadsListe
          leads={leadsTableau}
          groups={groups}
          onOpen={(id) => {
            chrono.debut("ouverture-fiche");
            setOpenId(id);
            setFocusUpdates(false);
          }}
          onStatus={moveLead}
          onChat={(id) => setChatId(id)}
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
              <LeadCard key={l.id} lead={l} onOpen={() => setOpenId(l.id)} />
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
                      onOpen={() => setOpenId(l.id)}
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

      <LeadChat
        lead={leads?.find((l) => l.id === chatId) ?? null}
        email={email}
        onClose={() => setChatId(null)}
        onSend={async (id, text) => {
          await callFn("postUpdate", { kind: "lead", id, text });
        }}
        onSendMail={async (id, mail) => {
          await callFn("sendLeadMessage", { leadId: id, channel: "mail", template: mail.template, subject: mail.subject, body: mail.body, files: mail.files?.map((f) => ({ name: f.name, type: f.type, data: f.data })) });
        }}
        onSendSms={async (id, text) => {
          await callFn("sendLeadMessage", { leadId: id, channel: "sms", text });
        }}
        onLoadBalance={() => callFn<{ balance: number; currency: string }>("getTwilioBalance")}
        onLogWhatsApp={async (id, text) => {
          const { m } = await fs();
          await patchLead(id, email, {
            notes: m.arrayUnion({
              id: newId(),
              text: `💬 WhatsApp : « ${text.slice(0, 300)} »`,
              by: email,
              at: new Date().toISOString(),
              kind: "message",
            } satisfies LeadNote),
          });
        }}
        onLoadTemplates={async () => (await callFn<{ templates: { key: string; subject: string; sms?: string; name?: string; perso?: boolean }[] }>("listLeadTemplates")).templates}
        onPreviewMail={(id, mail) => callFn<MailPreview>("previewLeadMessage", { leadId: id, ...mail })}
        onOpenFiche={(id) => {
          setChatId(null);
          setOpenId(id);
          setFocusUpdates(false);
        }}
      />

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
        focusUpdates={focusUpdates}
        lead={openLead}
        creating={creating}
        email={email}
        onClose={() => {
          setOpenId(null);
          setCreating(false);
        }}
        onCreated={(id) => {
          setCreating(false);
          setOpenId(id);
        }}
      />
    </div>
  );
}

// Chiffres seuls du téléphone, pour retrouver « 0612… » en tapant « 06 12… ».
function phoneDigitsOf(p: string) {
  return p.replace(/\D/g, "");
}
