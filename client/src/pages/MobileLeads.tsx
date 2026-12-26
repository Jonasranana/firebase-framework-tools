import { noteLead } from "@/lib/noteLead";
import ArriveeBadge from "@/components/ArriveeBadge";
import { MentionPicker, MentionText, TaggedLine } from "@/components/Mentions";
import { createContext, memo, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AlarmClock, ArrowLeft, BellRing, ChevronDown, ChevronRight, FileText, MessageCircle, MessagesSquare, Phone, Search, Send, UserRound, X } from "lucide-react";
import RappelRapide from "@/components/RappelRapide";
import { enregistrerFicheSimple, majTel, useRetour } from "@/lib/telephone";
import { noterRecent } from "@/lib/ficheClient";
import { etapeOptions, type DossierMove } from "./DossiersBoard";
import { authorName, dayLabel, hhmm, isChat, isMailReceived, movementText } from "./LeadChat";
import LienSuivi from "@/components/LienSuivi";
import { LEAD_STATUSES, formatPhone, isClosedStatus, statusInfo, telHref, whatsappHref, type Lead, type LeadStatus } from "@/lib/crm";
import { ATTRIBUE, ATTRIBUE_KEY, revenuADemander, type LeadColumn } from "@/lib/crmColumns";
import { RAPPEL_HEURE_KEY, rappelEnRetard, rappelShort } from "@/lib/rappel";
import { buildIcs, openIcs, type IcsEvent } from "@/lib/ics";
import { trancheInfo } from "@/lib/tranche";
import { IaAnalyseButton, IaBubble, canUseIa, isIaNote, useIaFiches } from "@/components/RelanceIA";

// ─────────────────────────────────────────────────────────────────────────
// Version simple du CRM pour le téléphone : une liste de cartes au lieu du tableau,
// et une fiche en une seule colonne avec de gros boutons (appeler, WhatsApp, discussion)
// et les champs les plus utiles. La fiche complète reste accessible d'un bouton.
// Tout passe par les mêmes enregistrements que le tableau (rien n'est dupliqué).
// ─────────────────────────────────────────────────────────────────────────

// ── Appels : application du téléphone ou OnOff Business ──────────────────────────────────────
// OnOff Business n'a pas de lien d'ouverture direct documenté : avec « OnOff », le bouton Appeler copie le
// numéro (prêt à coller dans OnOff) ; avec « Téléphone », il lance l'appel normalement (tel:).
type CallApp = "phone" | "onoff";
const CALL_KEY = "crm-call-app";
const readCallApp = (): CallApp => {
  try {
    return localStorage.getItem(CALL_KEY) === "onoff" ? "onoff" : "phone";
  } catch {
    return "phone";
  }
};
const CallCtx = createContext<{ app: CallApp; copy: (phone: string, name: string) => void; setApp: (a: CallApp) => void }>({ app: "phone", copy: () => {}, setApp: () => {} });

// Choix « Appeler avec » : dans la fiche du client, sous les boutons (mémorisé sur l'appareil).
const ChoixAppel = () => {
  const { app, setApp } = useContext(CallCtx);
  return (
    <div className="flex items-center justify-center gap-2">
      <span className="text-[11px] font-semibold text-gray-500">Appeler avec</span>
      <div className="flex rounded-full bg-gray-200/70 p-0.5">
        {([["phone", "📞 Téléphone"], ["onoff", "🟣 OnOff Business"]] as const).map(([k, label]) => (
          <button key={k} onClick={() => setApp(k)} className={`text-[12px] font-bold px-3 py-1 rounded-full ${app === k ? "bg-white text-[#1f4b7f] shadow-sm" : "text-gray-500"}`}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};
const nationalPhone = (raw: string) => {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.startsWith("33") && d.length === 11) d = "0" + d.slice(2);
  return d;
};

// Petite note du lead (sur 99) dans la liste : qui appeler en premier.
const NoteBadge = ({ lead }: { lead: Lead }) => {
  const x = noteLead(lead);
  if (!x) return null;
  const cls = x.n >= 70 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : x.n >= 45 ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-gray-50 text-gray-500 border-gray-200";
  return (
    <span className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[11px] font-extrabold ${cls}`} title={x.raisons.join(" · ")}>
      ⭐ {x.n}
    </span>
  );
};

const CallLabel = () => {
  const { app } = useContext(CallCtx);
  return <>{app === "onoff" ? "Copier" : "Appeler"}</>;
};

// Bouton / lien d'appel : suit le choix « Téléphone » ou « OnOff ».
const CallAction = ({ phone, name, className, children, style, label }: { phone: string; name: string; label?: string; className?: string; children: React.ReactNode; style?: React.CSSProperties }) => {
  const { app, copy } = useContext(CallCtx);
  const tel = telHref(phone);
  if (!tel) return null;
  return app === "onoff" ? (
    <button onClick={() => copy(phone, name)} aria-label={label} className={className} style={style}>
      {children}
    </button>
  ) : (
    <a href={tel} aria-label={label} className={className} style={style}>
      {children}
    </a>
  );
};

const GRAD = "var(--brand-grad)";
const initiales = (nom: string) =>
  (nom || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((m) => m[0]?.toUpperCase())
    .join("") || "?";
const DAY = 86400000;

type Props = {
  email: string;
  etapeCol?: LeadColumn;
  // Groupes du tableau (« Nouveaux leads », « 1/ Leads Mebarek »…) et groupe de chaque lead.
  groups: { id: string; title: string; color: string }[];
  groupIdOf: (l: Lead) => string;
  onGroup: (id: string, groupId: string) => void;
  onMoveEtape: DossierMove;
  leads: Lead[];
  // Toutes les fiches (la fiche ouverte reste à jour même si elle sort de la liste filtrée).
  all: Lead[];
  total: number;
  query: string;
  onQuery: (q: string) => void;
  // Liste (« Clients ») ou rappels (« Planning ») : choisi dans la barre du bas.
  onglet: "liste" | "agenda";
  // Personne (« Attribué à ») et filtres rapides.
  personnes: { key: string; label: string; n: number }[];
  personne: string;
  onPersonne: (k: string) => void;
  filtres: { k: string; t: string; v: number; on: boolean; f: () => void }[];
  lateCount: number;
  onPatch: (id: string, patch: Record<string, unknown>) => void;
  onStatus: (id: string, status: LeadStatus) => void;
  onNote: (id: string, text: string) => Promise<void>;
  onChat: (id: string) => void;
  onFull: (id: string) => void;
};

const ago = (iso: string) => {
  const t = Date.parse(iso);
  if (isNaN(t)) return "";
  const d = Math.floor((Date.now() - t) / DAY);
  return d <= 0 ? "aujourd'hui" : d === 1 ? "hier" : d < 30 ? `il y a ${d} j` : new Date(t).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
};

const StatusPill = ({ status }: { status: LeadStatus }) => {
  const s = statusInfo(status);
  const o = LEAD_STATUSES.find((x) => x.key === status);
  return (
    <span data-pill="" data-pill-key={status} className="inline-flex items-center text-[11px] font-bold text-white px-2.5 py-1 rounded-full" style={{ background: o?.hex ?? "#9ca3af", ["--pill" as any]: o?.hex ?? "#9ca3af" }}>
      {s.label || "Sans statut"}
    </span>
  );
};

const TrancheDot = ({ value }: { value: string }) => {
  const t = trancheInfo(value);
  return t ? (
    <span className="inline-flex items-center gap-1 text-[11px] text-gray-600" title={value}>
      <span className="inline-block w-3 h-3 rounded-full border border-black/10" style={{ background: t.color }} />
      {t.name}
    </span>
  ) : null;
};

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="bg-white rounded-2xl border border-[#e6eaf2] p-4">
    <h3 className="text-[16px] font-extrabold text-gray-900 mb-3">{title}</h3>
    {children}
  </section>
);

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block mb-3 last:mb-0">
    <span className="block text-[13.5px] font-semibold text-gray-500 mb-1">{label}</span>
    {children}
  </label>
);

const inputCls = "w-full h-12 text-base bg-[#f6f8fb] border border-gray-200 rounded-xl px-3 outline-none focus:border-[#1f4b7f]";

// Champ texte enregistré quand on quitte la case.
const TextRow = ({ label, value, onSave, type = "text", inputMode }: { label: string; value: string; onSave: (v: string) => void; type?: string; inputMode?: "numeric" | "text" }) => {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <Row label={label}>
      <input
        value={v}
        type={type}
        inputMode={inputMode}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => v.trim() !== value && onSave(v.trim())}
        className={inputCls}
      />
    </Row>
  );
};

// Avancement du dossier : les étapes de la colonne « Étape », l'étape actuelle en orange.
const Steps = ({ col, current, onPick }: { col?: LeadColumn; current: string; onPick: (k: string) => void }) => {
  const all = etapeOptions(col);
  const main = all.filter((p) => p.key !== "bloque");
  const idx = main.findIndex((p) => p.key === current);
  return (
    <div>
      <div className="flex gap-1 mb-2">
        {main.map((p, i) => (
          <span key={p.key} className="flex-1 h-1.5 rounded-full" style={{ background: idx >= 0 && i <= idx ? "#1f4b7f" : "#e5e7eb" }} />
        ))}
      </div>
      <select value={current} onChange={(e) => onPick(e.target.value)} className={inputCls}>
        <option value="">— Pas encore d'étape —</option>
        {all.map((p) => (
          <option key={p.key} value={p.key}>
            {p.label}
          </option>
        ))}
      </select>
      {idx >= 0 && <p className="text-[11px] text-gray-400 mt-1">Étape {idx + 1} sur {main.length}</p>}
    </div>
  );
};

const LeadScreen = ({ lead, email, etapeCol, onMoveEtape, groups, groupId, onGroup, onClose, onPatch, onStatus, onNote, onChat, onFull }: { lead: Lead; groupId: string; onClose: () => void } & Pick<Props, "email" | "etapeCol" | "onMoveEtape" | "groups" | "onGroup" | "onPatch" | "onStatus" | "onNote" | "onChat" | "onFull">) => {
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const f = lead.fields;
  const tel = telHref(lead.phone);
  const time = f[RAPPEL_HEURE_KEY] ?? "";
  const late = !!lead.rappelLe && rappelEnRetard(lead.rappelLe, time);
  const iaFiches = useIaFiches();
  // Les derniers échanges seulement : toute la discussion est à un clic.
  const thread = (lead.notes ?? []).slice(-6);
  const save = (key: string, v: string) => onPatch(lead.id, { [`fields.${key}`]: v });

  const send = async () => {
    const t = note.trim();
    if (!t || sending) return;
    setSending(true);
    try {
      await onNote(lead.id, t);
      setNote("");
    } finally {
      setSending(false);
    }
  };

  const [rappel, setRappel] = useState(false);
  const etiquette = LEAD_STATUSES.find((x) => x.key === lead.status);
  const action = "flex h-[68px] flex-col items-center justify-center gap-1 rounded-2xl text-[13px] font-bold active:scale-[.97] transition-transform";
  useRetour(true, onClose);

  return (
    <div data-plein-ecran="" data-fiche-tel="" className="tel-droite fixed inset-x-0 z-50 bg-[#f6f7fb] overflow-y-auto overscroll-contain" dir="ltr" style={{ touchAction: "pan-y" }}>
      <div className="sticky top-0 z-10 bg-white border-b border-[#eceef3]" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="flex items-center h-[52px] px-1">
          <button onClick={onClose} aria-label="Retour" className="w-11 h-11 shrink-0 inline-flex items-center justify-center rounded-full active:bg-gray-100">
            <ArrowLeft size={22} />
          </button>
          <span className="min-w-0 flex-1 truncate text-[18px] font-extrabold text-[#1f2430]">{lead.name || "Sans nom"}</span>
          {(() => {
            const x = noteLead(lead);
            return x ? <span className="mr-3 shrink-0 text-[14px] font-bold text-gray-500" title={x.raisons.join(" · ")}>⭐ {x.n}</span> : null;
          })()}
        </div>
      </div>

      <div className="px-3 pt-3 space-y-3" style={{ paddingBottom: "calc(2rem + env(safe-area-inset-bottom))" }}>
        <div className="rounded-2xl border border-[#e6eaf2] bg-white p-4">
          {lead.phone && <p className="text-[22px] font-extrabold tracking-tight text-gray-900">{formatPhone(lead.phone)}</p>}
          <p className="text-[14.5px] text-gray-500">{[lead.postalCode, lead.city].filter(Boolean).join(" ") || "Ville inconnue"}{revenuADemander(lead) ? " · revenu à demander" : ""}</p>
          {/* L'étiquette se change en la touchant. */}
          <label className="relative mt-3 flex h-12 items-center justify-between rounded-xl px-4 text-[16px] font-extrabold text-white" style={{ background: etiquette?.hex ?? "#9ca3af" }}>
            <span className="truncate" style={{ textShadow: "0 1px 2px rgba(0,0,0,.35)" }}>{statusInfo(lead.status).label || "Sans étiquette"}</span>
            <ChevronDown size={20} className="shrink-0" />
            <select value={lead.status} aria-label="Changer l'étiquette" onChange={(e) => onStatus(lead.id, e.target.value as LeadStatus)} className="absolute inset-0 h-full w-full opacity-0">
              {LEAD_STATUSES.filter((s) => !(s as { off?: boolean }).off || s.key === lead.status).map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label || "(vide)"}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {tel ? (
            <CallAction phone={lead.phone} name={lead.name} className={`${action} bg-[#15883e] text-white`}>
              <Phone size={22} />
              <CallLabel />
            </CallAction>
          ) : (
            <span className={`${action} bg-gray-200 text-gray-400`}>Pas de n°</span>
          )}
          <a href={tel ? whatsappHref(lead.phone) : undefined} target="_blank" rel="noreferrer" aria-disabled={!tel} className={`${action} border border-[#e6eaf2] bg-white ${tel ? "text-[#15883e]" : "text-gray-300"}`}>
            <MessageCircle size={22} />
            WhatsApp
          </a>
          <button onClick={() => onChat(lead.id)} className={`${action} border border-[#e6eaf2] bg-white text-[#1f4b7f]`}>
            <MessagesSquare size={22} />
            Écrire
          </button>
          <button onClick={() => setRappel(true)} className={`${action} border border-[#e6eaf2] bg-white text-[#1f4b7f]`}>
            <AlarmClock size={22} />
            Rappel
          </button>
        </div>

        {lead.rappelLe && (
          <div className={`rounded-2xl px-4 py-2.5 flex items-center gap-2 text-[15px] font-semibold ${late ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>
            <BellRing size={18} className="shrink-0" />
            <span className="min-w-0 flex-1">{late ? "En retard : " : "Rappel "}{rappelShort(lead.rappelLe, time)}</span>
            <button onClick={() => onPatch(lead.id, { __rappelFait: true })} className="h-10 shrink-0 rounded-xl bg-[#15883e] text-white text-[14px] font-bold px-4 active:bg-[#0f6b30]">
              Fait
            </button>
          </div>
        )}
        {rappel && (
          <RappelRapide lead={lead} onFermer={() => setRappel(false)} onSave={(d, t) => onPatch(lead.id, { rappelLe: d, [`fields.${RAPPEL_HEURE_KEY}`]: d ? t : "" })} />
        )}

        <Section title="Commentaires">
          <div className={`space-y-1.5 ${thread.length ? "rounded-2xl bg-[#f1f4f8] p-2" : ""}`}>
            {thread.length === 0 && <p className="text-[14.5px] text-gray-500 pb-1">Aucun commentaire pour l'instant.</p>}
            {(() => {
              let lastDay = "";
              return thread.map((n) => {
                const day = dayLabel(n.at);
                const sep =
                  day !== lastDay ? (
                    <div key={`d-${n.id}`} className="flex justify-center py-1">
                      <span className="text-[11px] font-semibold text-gray-600 bg-white/80 rounded-full px-3 py-0.5 shadow-sm">{day}</span>
                    </div>
                  ) : null;
                lastDay = day;
                if (isIaNote(n)) {
                  return (
                    <div key={n.id}>
                      {sep}
                      <IaBubble lead={lead} note={n} email={email} etapeCol={etapeCol} />
                    </div>
                  );
                }
                if (isChat(n) || isMailReceived(n)) {
                  const mine = isChat(n) && n.by === email;
                  const client = isMailReceived(n);
                  return (
                    <div key={n.id}>
                      {sep}
                      <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[85%] rounded-2xl px-3 py-2 shadow-sm ${
                            mine ? "bg-[#2b5a8f] text-white rounded-br-sm" : client ? "bg-[#fff1d6] text-gray-900 rounded-bl-sm" : "bg-white text-gray-900 rounded-bl-sm"
                          }`}
                        >
                          {!mine && (
                            <p className={`text-[11px] font-bold mb-0.5 ${client ? "text-[#a35b00]" : "text-[#2b5a8f]"}`}>
                              {client ? `${lead.name || "Le client"} (mail reçu)` : authorName(n.by)}
                            </p>
                          )}
                          <p className="text-sm whitespace-pre-wrap break-words">{client ? n.text.replace(/^📥\s*Mail reçu\s*—\s*/, "") : <MentionText text={n.text} light={mine} />}</p>
                          <TaggedLine note={n} light={mine} />
                          {isChat(n) && canUseIa(email) && iaFiches && <IaAnalyseButton lead={lead} note={n} etapeCol={etapeCol} light={mine} />}
                          <p className={`text-[10px] mt-0.5 text-right ${mine ? "text-white/70" : "text-gray-400"}`}>{hhmm(n.at)}</p>
                        </div>
                      </div>
                    </div>
                  );
                }
                const t = movementText(n);
                return (
                  <div key={n.id}>
                    {sep}
                    <div className="flex justify-center">
                      <p className="max-w-[94%] text-center text-[11px] leading-snug text-gray-600 bg-white/70 rounded-full px-3 py-1 break-words">
                        {t.length > 160 ? t.slice(0, 160) + "…" : t}
                        <span className="text-gray-400"> · {hhmm(n.at)}</span>
                      </p>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
          <div className="mt-2">
            <MentionPicker text={note} onPick={setNote} />
          </div>
          <div className="flex items-end gap-2">
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={1}
              placeholder="Écrire un commentaire…"
              className="flex-1 resize-none max-h-32 text-base bg-gray-100 text-gray-900 rounded-2xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-[#2b5a8f]/30"
              style={{ fieldSizing: "content" } as React.CSSProperties}
            />
            <button onClick={send} disabled={!note.trim() || sending} aria-label="Envoyer" className="shrink-0 h-11 w-11 rounded-full bg-[#2b5a8f] text-white flex items-center justify-center disabled:opacity-40">
              <Send size={19} />
            </button>
          </div>
          {(lead.notes ?? []).length > 0 && (
            <button onClick={() => onChat(lead.id)} className="mt-1 h-11 w-full text-[15px] font-bold text-[#1f4b7f]">
              Voir toute la discussion
            </button>
          )}
        </Section>

        <Section title="Le dossier">
          <Row label="Étape">
            <Steps col={etapeCol} current={etapeCol ? f[etapeCol.key] ?? "" : ""} onPick={(k) => onMoveEtape(lead.id, k)} />
          </Row>
          <Row label="Suivi par">
            <select value={f[ATTRIBUE_KEY] ?? ""} onChange={(e) => save(ATTRIBUE_KEY, e.target.value)} className={inputCls}>
              <option value="">Personne</option>
              {ATTRIBUE.filter((o) => !o.off).map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
          </Row>
          <Row label="Groupe">
            <select value={groupId} onChange={(e) => onGroup(lead.id, e.target.value)} className={inputCls}>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </Row>
        </Section>

        <Section title="Le client">
          <div className="flex items-center gap-3 mb-3 text-sm text-gray-600">
            <span className="font-semibold text-gray-500 text-[13.5px]">Tranche de revenus</span>
            <TrancheDot value={f.tranche ?? ""} />
            {!trancheInfo(f.tranche ?? "") && <span className="text-gray-300">—</span>}
          </div>
          <div className="grid grid-cols-2 gap-x-2">
            <TextRow label="Code postal" value={lead.postalCode} inputMode="numeric" onSave={(v) => onPatch(lead.id, { postalCode: v })} />
            <TextRow label="Surface (m²)" value={f.surface ?? ""} inputMode="numeric" onSave={(v) => save("surface", v)} />
            <TextRow label="Chauffage" value={f.chauffageSite ?? ""} onSave={(v) => save("chauffageSite", v)} />
            <TextRow label="Foyer (pers.)" value={f.foyerSite ?? ""} inputMode="numeric" onSave={(v) => save("foyerSite", v)} />
          </div>
        </Section>

        <button onClick={() => onFull(lead.id)} className="flex h-[54px] w-full items-center gap-3 rounded-2xl border border-[#e6eaf2] bg-white px-4 text-[16px] font-bold text-gray-800 active:bg-gray-50">
          <FileText size={20} className="text-[#1f4b7f]" /> Fiche complète et documents
          {lead.docCount > 0 && <span className="text-[13px] bg-gray-100 rounded-full px-2 py-0.5">{lead.docCount}</span>}
          <ChevronRight size={18} className="ml-auto text-gray-300" />
        </button>
        <LienSuivi lead={lead} email={email} />
        {tel && <ChoixAppel />}
      </div>
    </div>
  );
};

// ── Agenda des rappels : par jour, avec alarme dans l'agenda du téléphone (.ics) ─────────────
const ymdOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return ymdOf(d);
};

const rappelEvent = (l: Lead): IcsEvent => ({
  uid: `${l.id}-${l.rappelLe}-${(l.fields[RAPPEL_HEURE_KEY] ?? "").replace(":", "")}@ip5energie.fr`,
  date: l.rappelLe,
  time: l.fields[RAPPEL_HEURE_KEY] ?? "",
  title: `📞 Rappeler ${l.name || "le client"}`,
  description: [l.phone && `Tél : ${formatPhone(l.phone)}`, `Statut : ${statusInfo(l.status).label || "—"}`, l.postalCode && `CP : ${l.postalCode}`, "Ouvrir dans le CRM : https://ip5energie.fr/admin"].filter(Boolean).join("\n"),
});

const AgendaView = ({
  all,
  email,
  onOpen,
  onStatus,
  onPatch,
}: {
  all: Lead[];
  email: string;
  onOpen: (id: string) => void;
  onStatus: (id: string, status: LeadStatus) => void;
  onPatch: (id: string, patch: Record<string, unknown>) => void;
}) => {
  // « Mes rappels » = les clients qui me sont attribués (le prénom de l'attribution se retrouve dans mon adresse).
  const mine = ATTRIBUE.find((o) => !o.off && email.toLowerCase().includes(o.label.toLowerCase().slice(0, 4)));
  const [scope, setScope] = useState<"mine" | "all">(mine ? "mine" : "all");
  const [done, setDone] = useState("");

  const items = useMemo(
    () =>
      all
        .filter((l) => l.rappelLe && !isClosedStatus(l.status) && (scope === "all" || !mine || l.fields[ATTRIBUE_KEY] === mine.key))
        .sort((a, b) => (a.rappelLe + (a.fields[RAPPEL_HEURE_KEY] ?? "99:99")).localeCompare(b.rappelLe + (b.fields[RAPPEL_HEURE_KEY] ?? "99:99"))),
    [all, scope, mine],
  );

  const sections = useMemo(() => {
    const today = ymdOf(new Date());
    const tomorrow = addDays(1);
    const week = addDays(7);
    const defs = [
      { key: "late", title: "En retard", tone: "text-red-600", test: (l: Lead) => rappelEnRetard(l.rappelLe, l.fields[RAPPEL_HEURE_KEY] ?? "") },
      { key: "today", title: "Aujourd'hui", tone: "text-orange-600", test: (l: Lead) => l.rappelLe === today },
      { key: "tomorrow", title: "Demain", tone: "text-gray-800", test: (l: Lead) => l.rappelLe === tomorrow },
      { key: "week", title: "Cette semaine", tone: "text-gray-800", test: (l: Lead) => l.rappelLe > tomorrow && l.rappelLe <= week },
      { key: "later", title: "Plus tard", tone: "text-gray-800", test: () => true },
    ];
    const used = new Set<string>();
    const built = defs
      .map((d) => {
        const list = items.filter((l) => !used.has(l.id) && d.test(l));
        list.forEach((l) => used.add(l.id));
        return { ...d, list };
      })
      .filter((d) => d.list.length);
    // Les rappels à venir d'abord (le plus important) ; les rappels en retard en bas.
    return [...built.filter((d) => d.key !== "late"), ...built.filter((d) => d.key === "late")];
  }, [items]);

  const upcoming = items.filter((l) => !rappelEnRetard(l.rappelLe, l.fields[RAPPEL_HEURE_KEY] ?? ""));
  const addOne = async (l: Lead) => {
    await openIcs(buildIcs([rappelEvent(l)]), `rappel-${(l.name || "client").replace(/[^a-z0-9]+/gi, "-")}.ics`);
    setDone(l.id);
  };
  const addAll = async () => {
    await openIcs(buildIcs(upcoming.map(rappelEvent)));
    setDone("all");
  };

  return (
    <div className="pt-1">
      {mine && (
        <div className="flex rounded-2xl bg-gray-200/70 p-1 mb-3">
          {([["mine", `Mes rappels (${mine.label})`], ["all", "Toute l'équipe"]] as const).map(([k, label]) => (
            <button key={k} onClick={() => setScope(k)} className={`flex-1 text-[13px] font-bold py-2 rounded-xl ${scope === k ? "bg-white text-[#1f4b7f] shadow-sm" : "text-gray-500"}`}>
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 mb-3">
        {(
          [
            ["Aujourd'hui", sections.find((x) => x.key === "today")?.list.length ?? 0, "bg-orange-50 text-orange-700 border-orange-100"],
            ["À venir", items.length - (sections.find((x) => x.key === "late")?.list.length ?? 0) - (sections.find((x) => x.key === "today")?.list.length ?? 0), "bg-white text-gray-700 border-gray-200"],
            ["En retard", sections.find((x) => x.key === "late")?.list.length ?? 0, "bg-red-50 text-red-700 border-red-100"],
          ] as const
        ).map(([label, n, cls]) => (
          <div key={label} className={`rounded-2xl border px-2 py-2 text-center ${cls}`}>
            <p className="text-xl font-black leading-none">{n}</p>
            <p className="text-[11px] font-bold mt-1">{label}</p>
          </div>
        ))}
      </div>

      {sections.length === 0 && <p className="text-center text-gray-400 text-sm py-10">Aucun rappel prévu.</p>}
      {sections.map((sec) => (
        <div key={sec.key} className="mb-4">
          <h3 className={`text-sm font-extrabold mb-1.5 px-1 ${sec.tone}`}>
            {sec.title} <span className="text-gray-400 font-bold">({sec.list.length})</span>
          </h3>
          <div className="space-y-2">
            {sec.list.map((l) => {
              const time = l.fields[RAPPEL_HEURE_KEY] ?? "";
              const tel = telHref(l.phone);
              const late = sec.key === "late";
              return (
                <div key={l.id} className={`relative bg-white rounded-2xl border shadow-sm overflow-hidden ${late ? "border-red-200" : "border-gray-100"}`}>
                  {late && (
                    // Petite croix : efface ce rappel en retard (la fiche client, elle, reste).
                    <button
                      onClick={() => {
                        if (window.confirm(`Effacer le rappel en retard de ${l.name || "ce client"} ?\nLa fiche client est conservée.`))
                          onPatch(l.id, { rappelLe: "", [`fields.${RAPPEL_HEURE_KEY}`]: "" });
                      }}
                      aria-label={`Effacer le rappel de ${l.name || "ce client"}`}
                      className="absolute top-2 right-2 z-10 w-8 h-8 rounded-full bg-red-50 text-red-600 border border-red-100 flex items-center justify-center text-lg font-bold leading-none active:bg-red-100"
                    >
                      ×
                    </button>
                  )}
                  <button onClick={() => onOpen(l.id)} className="w-full text-left p-3 flex items-center gap-3 active:bg-orange-50/60">
                    <div className={`shrink-0 w-14 text-center rounded-xl py-1.5 ${late ? "bg-red-50 text-red-700" : "bg-orange-50 text-orange-800"}`}>
                      <p className="text-base font-extrabold leading-tight">{time || "—"}</p>
                      <p className="text-[10px] font-semibold">{sec.key === "today" || sec.key === "late" && l.rappelLe === ymdOf(new Date()) ? "aujourd'hui" : rappelShort(l.rappelLe, "").replace(/^\S+\s/, "").slice(0, 9)}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold text-gray-900 truncate">{l.name || "Sans nom"}</p>
                      <p className="text-xs text-gray-500 truncate">{[l.phone && formatPhone(l.phone), l.postalCode].filter(Boolean).join(" · ")}</p>
                      <div className="mt-1">
                        <StatusPill status={l.status} />
                        <NoteBadge lead={l} />
                      </div>
                    </div>
                    {!late && <ChevronRight size={18} className="text-gray-300 shrink-0" />}
                  </button>
                  <div className="flex border-t border-gray-100 text-sm font-bold">
                    {tel && (
                      <CallAction phone={l.phone} name={l.name} className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 text-[#2b5a8f] active:bg-gray-50">
                        <Phone size={15} /> <CallLabel />
                      </CallAction>
                    )}
                    <button onClick={() => addOne(l)} className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 text-orange-600 border-l border-gray-100 active:bg-gray-50">
                      ⏰ {done === l.id ? "Ajouté" : "Alarme"}
                    </button>
                    {/* Changer l'étiquette « 📞 Statut appel » (la première colonne du tableau) directement depuis la carte. */}
                    <label className="relative flex-1 inline-flex items-center justify-center gap-1 py-2.5 text-[#7c3aed] border-l border-gray-100 active:bg-gray-50">
                      🏷️ Statut ▾
                      <select
                        value={l.status}
                        onChange={(e) => onStatus(l.id, e.target.value as LeadStatus)}
                        aria-label="Changer le statut d'appel"
                        className="absolute inset-0 opacity-0 w-full h-full"
                      >
                        {LEAD_STATUSES.filter((st) => !(st as { off?: boolean }).off || st.key === l.status).map((st) => (
                          <option key={st.key} value={st.key}>
                            {st.label || "(vide)"}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {upcoming.length > 0 && (
        <div className="mt-2 mb-4">
          <button onClick={addAll} className="w-full rounded-2xl py-3 font-bold text-orange-700 border-2 border-orange-200 bg-white active:bg-orange-50">
            ⏰ Mettre mes {upcoming.length} rappel{upcoming.length > 1 ? "s" : ""} dans l'agenda du téléphone
          </button>
          <p className="text-[11px] text-gray-400 mt-1.5 px-1">
            Avec une alarme 10 minutes avant et à l'heure, et le nom du client.
            {done === "all" && <b className="text-green-600"> Envoyé à l'agenda.</b>}
          </p>
        </div>
      )}
    </div>
  );
};

const PAR_GROUPE = 8;
const PAR_PAGE = 30;

// Une ligne de la liste. Gardée telle quelle tant que la fiche ne change pas : la liste reste fluide.
const LigneClient = memo(function LigneClient({ l, onOpen }: { l: Lead; onOpen: (id: string) => void }) {
  const late = !!l.rappelLe && rappelEnRetard(l.rappelLe, l.fields[RAPPEL_HEURE_KEY] ?? "");
  return (
    <div className="tel-ligne flex items-center">
      <button onClick={() => onOpen(l.id)} className="flex min-h-[66px] min-w-0 flex-1 flex-col justify-center gap-1.5 py-2.5 pl-4 text-left active:bg-[#f1f5fa]">
        <span className="flex w-full items-center gap-2">
          <span className="min-w-0 truncate text-[16px] font-bold leading-tight text-gray-900">{l.name || "Sans nom"}</span>
          {l.rappelLe && <BellRing size={15} className={`shrink-0 ${late ? "text-[#dc2626]" : "text-[#d97706]"}`} />}
        </span>
        <span className="flex w-full items-center gap-1.5 overflow-hidden">
          <StatusPill status={l.status} />
          <NoteBadge lead={l} />
          <ArriveeBadge createdAt={l.createdAt} compact />
        </span>
      </button>
      <CallAction phone={l.phone} name={l.name} label={`Appeler ${l.name || "ce client"}`} className="mr-2.5 ml-2 w-12 h-12 shrink-0 rounded-full bg-[#e9f6ee] text-[#15883e] inline-flex items-center justify-center active:bg-[#cfead9]">
        <Phone size={20} />
      </CallAction>
    </div>
  );
});

// Bas de la liste : la suite arrive toute seule en descendant.
const Suite = ({ onVu, cle }: { onVu: () => void; cle: number }) => {
  const ref = useRef<HTMLParagraphElement>(null);
  const f = useRef(onVu);
  f.current = onVu;
  useEffect(() => {
    const o = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && f.current(), { rootMargin: "900px" });
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, [cle]);
  return <p ref={ref} className="py-4 text-center text-[14px] text-gray-400">La suite arrive…</p>;
};

export default function MobileLeads(props: Props) {
  const { leads, all, total, query, onQuery, lateCount, onglet: tab, personnes, filtres } = props;
  const [openId, setOpenId] = useState<string | null>(null);
  // Groupe affiché seul (pastilles du haut) ; vide = tous les groupes, les premiers clients de chacun.
  const [groupe, setGroupe] = useState("");
  const [combien, setCombien] = useState(PAR_PAGE);
  useEffect(() => setCombien(PAR_PAGE), [groupe, query]);
  useEffect(() => majTel({ retard: lateCount }), [lateCount]);
  const [callApp, setCallAppState] = useState<CallApp>(readCallApp);
  const [toast, setToast] = useState("");
  const setCallApp = (a: CallApp) => {
    setCallAppState(a);
    try {
      localStorage.setItem(CALL_KEY, a);
    } catch {
      /* non essentiel */
    }
  };
  const copyNumber = async (phone: string, name: string) => {
    const num = nationalPhone(phone);
    const android = /android/i.test(navigator.userAgent);
    let ok = true;
    try {
      await navigator.clipboard.writeText(num);
    } catch {
      ok = false;
    }
    setToast(
      ok
        ? `✅ Numéro de ${name || "le client"} copié (${formatPhone(phone)}). ${android ? "OnOff s'ouvre : colle-le." : "Ouvre OnOff Business et colle-le."}`
        : `Numéro à composer dans OnOff : ${formatPhone(phone)}`,
    );
    setTimeout(() => setToast(""), 6000);
    // Android : ouvre directement l'app OnOff Business (iPhone : pas de lien d'ouverture connu)
    if (android && ok) {
      window.location.href =
        "intent://#Intent;package=com.onoffapp.app.b2b;S.browser_fallback_url=" +
        encodeURIComponent("https://play.google.com/store/apps/details?id=com.onoffapp.app.b2b") +
        ";end";
    }
  };
  const openLead = useMemo(() => (openId ? all.find((l) => l.id === openId) ?? null : null), [all, openId]);
  // Notification, recherche, planning : le client s'ouvre dans cette fiche simple.
  const allRef = useRef(all);
  allRef.current = all;
  useEffect(() => {
    enregistrerFicheSimple((id) => {
      if (!allRef.current.some((l) => l.id === id)) return false;
      setOpenId(id);
      return true;
    });
    return () => enregistrerFicheSimple(null);
  }, []);
  useEffect(() => {
    if (openId) noterRecent(openId);
  }, [openId]);
  const { groups, groupIdOf } = props;
  // Clients de chaque groupe, dans l'ordre des groupes du tableau (groupes vides masqués).
  const parGroupeListe = useMemo(() => {
    const m = new Map<string, Lead[]>();
    for (const l of leads) {
      const g = groupIdOf(l);
      if (!m.has(g)) m.set(g, []);
      m.get(g)!.push(l);
    }
    return groups.filter((g) => (m.get(g.id)?.length ?? 0) > 0).map((g) => ({ g, rows: m.get(g.id)! }));
  }, [leads, groups, groupIdOf]);

  const seul = parGroupeListe.find((x) => x.g.id === groupe);
  const visibles = seul ? [seul] : parGroupeListe;
  const puce = (on: boolean) => `inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[14px] font-bold ${on ? "border-[#1f4b7f] bg-[#1f4b7f] text-white" : "border-[#e0e5ec] bg-white text-gray-700"}`;
  const choisirGroupe = (id: string) => {
    setGroupe(id);
    window.scrollTo({ top: 0 });
  };

  return (
    <CallCtx.Provider value={{ app: callApp, copy: copyNumber, setApp: setCallApp }}>
    <div style={{ touchAction: "pan-x pan-y" }}>
      {tab === "agenda" && <AgendaView all={all} email={props.email} onOpen={setOpenId} onStatus={props.onStatus} onPatch={props.onPatch} />}

      {tab === "liste" && (
      <>
      <div className="sticky z-10 -mx-2 -mt-2 bg-[#f6f7fb] px-2 pb-2.5 pt-2" style={{ top: "calc(52px + env(safe-area-inset-top))" }}>
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder="Nom, téléphone, ville"
              aria-label="Chercher un client"
              enterKeyHint="search"
              className="h-12 w-full text-base bg-white border border-[#e0e5ec] rounded-2xl pl-11 pr-10 outline-none focus:border-[#1f4b7f]"
            />
            {query && (
              <button onClick={() => onQuery("")} aria-label="Effacer" className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center text-gray-400">
                <X size={18} />
              </button>
            )}
          </div>
          {personnes.length > 0 && (
            <label className={`relative inline-flex h-12 max-w-[34%] shrink-0 items-center gap-1.5 rounded-2xl border px-3 text-[14px] font-bold ${props.personne ? "border-[#1f4b7f] bg-[#edf2f8] text-[#1f4b7f]" : "border-[#e0e5ec] bg-white text-gray-600"}`}>
              <UserRound size={18} className="shrink-0" />
              {props.personne && <span className="truncate">{personnes.find((x) => x.key === props.personne)?.label}</span>}
              <select value={props.personne} aria-label="Clients de qui ?" onChange={(e) => props.onPersonne(e.target.value)} className="absolute inset-0 h-full w-full opacity-0">
                <option value="">Tout le monde</option>
                {personnes.map((x) => (
                  <option key={x.key} value={x.key}>
                    {x.label} ({x.n})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div className="-mx-2 mt-2 flex gap-1.5 overflow-x-auto no-scrollbar px-2">
          <button onClick={() => (filtres.find((x) => x.on)?.f(), choisirGroupe(""))} className={puce(!groupe && !filtres.some((x) => x.on))}>
            Tous
          </button>
          {filtres.filter((x) => x.v > 0 || x.on).map((x) => (
            <button key={x.k} onClick={x.f} className={puce(x.on)}>
              {x.t} <span className="opacity-60">{x.v}</span>
            </button>
          ))}
          {parGroupeListe.length > 1 &&
            parGroupeListe.map(({ g, rows }) => (
              <button key={g.id} onClick={() => choisirGroupe(groupe === g.id ? "" : g.id)} className={puce(groupe === g.id)}>
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: g.color }} />
                {g.title} <span className="opacity-60">{rows.length}</span>
              </button>
            ))}
        </div>
      </div>

      {visibles.map(({ g, rows }) => {
        const n = seul ? combien : PAR_GROUPE;
        return (
          <section key={g.id} className="mb-5">
            {!seul && (
              <h2 className="mb-2 flex items-center gap-2 px-1">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: g.color }} />
                <span className="text-[16px] font-extrabold text-gray-900 truncate">{g.title}</span>
                <span className="ml-auto shrink-0 text-[14px] font-bold text-gray-400">{rows.length}</span>
              </h2>
            )}
            <div className="bg-white rounded-2xl border border-[#e6eaf2] divide-y divide-gray-100 overflow-hidden">
              {rows.slice(0, n).map((l) => (
                <LigneClient key={l.id} l={l} onOpen={setOpenId} />
              ))}
              {!seul && rows.length > n && (
                <button onClick={() => choisirGroupe(g.id)} className="h-12 w-full text-[15px] font-bold text-[#1f4b7f] active:bg-gray-50">
                  Voir les {rows.length} clients
                </button>
              )}
            </div>
            {seul && rows.length > n && <Suite onVu={() => setCombien((c) => c + PAR_PAGE)} cle={n} />}
          </section>
        );
      })}
      {leads.length === 0 && (
        <p className="text-center text-gray-500 text-[15px] py-10">{total === 0 ? "Aucun client pour l'instant. Touchez + pour en ajouter un." : "Aucun client ne correspond."}</p>
      )}
      </>
      )}

      {openLead && (
        <LeadScreen
          lead={openLead}
          email={props.email}
          etapeCol={props.etapeCol}
          onMoveEtape={props.onMoveEtape}
          groups={groups}
          groupId={groupIdOf(openLead)}
          onGroup={props.onGroup}
          onClose={() => setOpenId(null)}
          onPatch={props.onPatch}
          onStatus={props.onStatus}
          onNote={props.onNote}
          onChat={props.onChat}
          onFull={props.onFull}
        />
      )}

      {toast && (
        <div className="fixed left-3 right-3 bottom-24 z-[60] rounded-2xl bg-gray-900 text-white text-sm font-semibold px-4 py-3 shadow-2xl" role="status" onClick={() => setToast("")}>
          {toast}
        </div>
      )}
    </div>
    </CallCtx.Provider>
  );
}
