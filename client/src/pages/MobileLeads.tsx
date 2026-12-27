import { noteLead } from "@/lib/noteLead";
import { arrivee } from "@/components/ArriveeBadge";
import { MentionPicker, MentionText, TaggedLine } from "@/components/Mentions";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { AlarmClock, BellRing, CalendarPlus, Check, ChevronDown, ChevronLeft, ChevronRight, Ellipsis, FileText, MessageSquareText, Phone, Send, UserRound } from "lucide-react";
import { ChoixAppel } from "@/components/AppelTel";
import { rondTel } from "@/components/Bandeau";
import { CarteClient, GroupeTel, Initiales, TeteListe, VuesTel, doux, puceTel } from "@/components/ListeTel";
import FeuilleBas from "@/components/FeuilleBas";
import RappelRapide from "@/components/RappelRapide";
import { enregistrerFicheSimple, majTel, useRetour, useTel } from "@/lib/telephone";
import { noterRecent } from "@/lib/ficheClient";
import { etapeOptions, type DossierMove } from "./DossiersBoard";
import { authorName, dayLabel, hhmm, isChat, isMailReceived, movementText, WhatsAppLogo } from "./LeadChat";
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

// Qualité du lead en un mot, au lieu d'une note sur 99 (demande de Jonas du 27/12). Mêmes seuils que la colonne « Note ».
const profilDe = (lead: Lead) => {
  const x = noteLead(lead);
  if (!x) return null;
  const [mot, couleur] = x.n >= 70 ? ["Bon profil", "#12733a"] : x.n >= 45 ? ["À vérifier", "#a35b00"] : ["Profil faible", "#6b7280"];
  return { mot, couleur, raisons: x.raisons.map((r) => r.replace(/^[+-]?\d+ /, "")) };
};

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
  <section className="tel-carte p-4">
    <h3 className="mb-3 text-[17px] font-semibold tracking-[-.025em] text-[#0b1b2e]">{title}</h3>
    {children}
  </section>
);

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block mb-3 last:mb-0">
    <span className="block text-[13.5px] font-semibold text-gray-500 mb-1">{label}</span>
    {children}
  </label>
);

const inputCls = "w-full h-12 text-base bg-[#f3f6fa] border border-transparent rounded-2xl px-3.5 outline-none focus:border-[#1f4b7f]";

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

const ligneFiche = "flex min-h-[52px] w-full items-center justify-between gap-4 py-2 text-left";

const LeadScreen = ({ lead, email, etapeCol, onMoveEtape, groups, groupId, onGroup, onClose, onPatch, onStatus, onNote, onChat, onFull }: { lead: Lead; groupId: string; onClose: () => void } & Pick<Props, "email" | "etapeCol" | "onMoveEtape" | "groups" | "onGroup" | "onPatch" | "onStatus" | "onNote" | "onChat" | "onFull">) => {
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const f = lead.fields;
  const tel = telHref(lead.phone);
  const profil = profilDe(lead);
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

  const maison = [f.surface && `${f.surface.replace(/\s*m[²2]?$/i, "")} m²`, (f.chauffageSite ?? "").toLowerCase()].filter(Boolean).join(", ");
  const [rappel, setRappel] = useState(false);
  const [etiquettes, setEtiquettes] = useState(false);
  const etiquette = LEAD_STATUSES.find((x) => x.key === lead.status);
  const rond = "mb-2 inline-flex h-[60px] w-[60px] items-center justify-center rounded-full shadow-[0_8px_20px_-14px_rgba(31,75,127,.9)] transition-transform group-active:scale-95";
  const action = "group flex flex-col items-center text-[13px] font-medium text-[#526174]";
  // Le nom passe dans le haut de l'écran quand on est descendu dans la fiche.
  const [descendu, setDescendu] = useState(false);
  useRetour(true, onClose);

  return (
    <div data-plein-ecran="" data-fiche-tel="" onScroll={(e) => setDescendu(e.currentTarget.scrollTop > 150)} className="tel-couche tel-droite fixed inset-x-0 z-[44] overflow-y-auto overscroll-contain" dir="ltr" style={{ touchAction: "pan-y" }}>
      <div className="tel-fond-haut sticky top-0 z-10" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="flex h-[62px] items-center gap-2 px-4">
          <button onClick={onClose} aria-label="Retour" className={rondTel}>
            <ChevronLeft size={23} />
          </button>
          <span aria-hidden={!descendu} className={`min-w-0 flex-1 truncate text-center text-[17px] font-semibold tracking-[-.025em] text-[#0b1b2e] transition-opacity ${descendu ? "" : "opacity-0"}`}>{lead.name || "Sans nom"}</span>
          <button onClick={() => onFull(lead.id)} aria-label="Fiche complète et documents" className={rondTel}>
            <Ellipsis size={22} />
          </button>
        </div>
      </div>

      <div className="space-y-3 px-4" style={{ paddingBottom: "calc(7.5rem + env(safe-area-inset-bottom))" }}>
        <div className="pb-2 text-center">
          <Initiales nom={lead.name} hex={etiquette?.hex} grand />
          <h1 className="mt-3 text-balance text-[27px] font-semibold leading-[1.1] tracking-[-.045em] text-[#0b1b2e]">{lead.name || "Sans nom"}</h1>
          <p className="mt-1.5 text-[16px] text-[#64768c]">{[lead.phone && formatPhone(lead.phone), lead.city || lead.postalCode].filter(Boolean).join(" · ") || "Pas de coordonnées"}</p>
        </div>

        <div className="mx-auto grid max-w-[440px] grid-cols-4 pb-2">
          {tel ? (
            <a href={tel} className={action}>
              <span data-garder-couleurs="" className={`${rond} bg-[#0f8a5f] text-white`}><Phone size={23} fill="currentColor" strokeWidth={0} /></span>
              Appeler
            </a>
          ) : (
            <span className={`${action} opacity-50`}>
              <span className={`${rond} bg-white text-gray-400`}><Phone size={23} /></span>
              Pas de n°
            </span>
          )}
          <a href={tel ? whatsappHref(lead.phone) : undefined} target="_blank" rel="noreferrer" aria-disabled={!tel} className={`${action} ${tel ? "" : "opacity-50"}`}>
            <span className={`${rond} bg-white text-[#15883e]`}><WhatsAppLogo size={26} /></span>
            WhatsApp
          </a>
          <button onClick={() => onChat(lead.id)} className={action}>
            <span className={`${rond} bg-white text-[#1f4b7f]`}><MessageSquareText size={23} strokeWidth={1.9} /></span>
            Commenter
          </button>
          <button onClick={() => setRappel(true)} className={action}>
            <span className={`${rond} bg-white text-[#1f4b7f]`}><AlarmClock size={23} strokeWidth={1.9} /></span>
            Rappel
          </button>
        </div>

        <div className="tel-carte divide-y divide-[#f0f3f7] px-[18px] text-[15.5px]">
          {/* L'étiquette et le rappel se changent en les touchant. */}
          <button onClick={() => setEtiquettes(true)} aria-label="Changer l'étiquette" className={ligneFiche}>
            <span className="text-[#64768c]">Étiquette</span>
            <span className="flex min-w-0 items-center gap-1 font-semibold" style={{ color: doux(etiquette?.hex).color }}>
              <span className="truncate">{statusInfo(lead.status).label || "Sans étiquette"}</span>
              <ChevronDown size={16} strokeWidth={2.5} className="shrink-0 opacity-60" />
            </span>
          </button>
          <div className="flex items-center gap-2">
            <button onClick={() => setRappel(true)} className={`${ligneFiche} flex-1`}>
              <span className="text-[#64768c]">Rappel</span>
              <span className={`min-w-0 text-right font-semibold ${late ? "text-[#c3272d]" : lead.rappelLe ? "text-[#0b1b2e]" : "text-[#1f4b7f]"}`}>{lead.rappelLe ? `${late ? "En retard, " : ""}${rappelShort(lead.rappelLe, time)}` : "Ajouter"}</span>
            </button>
            {lead.rappelLe && (
              <button onClick={() => onPatch(lead.id, { __rappelFait: true })} className="-mr-1.5 h-10 shrink-0 rounded-full bg-[#e5f5ee] px-4 text-[14px] font-semibold text-[#0b6e4b] active:opacity-70">
                Fait
              </button>
            )}
          </div>
          {(profil || revenuADemander(lead)) && (
            <div className={ligneFiche}>
              <span className="text-[#64768c]">Profil</span>
              <span className="min-w-0 text-right">
                {profil && <span className="block font-semibold" style={{ color: profil.couleur }}>{profil.mot}</span>}
                {profil && profil.raisons.length > 0 && <span className="block text-[13px] leading-snug text-[#64768c]">{profil.raisons.join(", ")}</span>}
                {revenuADemander(lead) && <span className="block text-[13px] leading-snug text-[#a35b00]">Revenu à demander</span>}
              </span>
            </div>
          )}
          {maison && (
            <div className={ligneFiche}>
              <span className="text-[#64768c]">Maison</span>
              <span className="min-w-0 text-right font-semibold text-[#0b1b2e]">{maison}</span>
            </div>
          )}
        </div>
        {etiquettes && <ChoixEtiquette lead={lead} onStatus={onStatus} onFermer={() => setEtiquettes(false)} />}
        {rappel && (
          <RappelRapide lead={lead} onFermer={() => setRappel(false)} onSave={(d, t) => onPatch(lead.id, { rappelLe: d, [`fields.${RAPPEL_HEURE_KEY}`]: d ? t : "" })} />
        )}

        <Section title="Commentaires">
          <div className={`space-y-1.5 ${thread.length ? "rounded-[20px] bg-[#f3f6fa] p-2.5" : ""}`}>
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
                            mine ? "bg-[#1f4b7f] text-white rounded-br-md" : client ? "bg-[#fff1d6] text-gray-900 rounded-bl-sm" : "bg-white text-gray-900 rounded-bl-sm"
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
              className="flex-1 resize-none max-h-32 text-base bg-[#f3f6fa] text-gray-900 rounded-[22px] px-4 py-2.5 outline-none focus:ring-2 focus:ring-[#2b5a8f]/30"
              style={{ fieldSizing: "content" } as React.CSSProperties}
            />
            <button onClick={send} disabled={!note.trim() || sending} aria-label="Envoyer" className="shrink-0 h-11 w-11 rounded-full bg-[#1f4b7f] text-white flex items-center justify-center disabled:opacity-40">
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

        <button onClick={() => onFull(lead.id)} className="flex h-[54px] w-full items-center gap-3 tel-carte px-4 text-[16px] font-bold text-gray-800 active:bg-gray-50">
          <FileText size={20} className="text-[#1f4b7f]" /> Fiche complète et documents
          {lead.docCount > 0 && <span className="text-[13px] bg-gray-100 rounded-full px-2 py-0.5">{lead.docCount}</span>}
          <ChevronRight size={18} className="ml-auto text-gray-300" />
        </button>
        <LienSuivi lead={lead} email={email} />
        {tel && <ChoixAppel className="tel-carte px-4" />}
      </div>
    </div>
  );
};

// ── Rappels, un titre par jour (demande de Jonas du 26/12) ; tout peut aller dans l'agenda du téléphone (.ics) ─────────────
const ymdOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const midi = (ymd: string) => new Date(`${ymd}T12:00:00`);
const jourCourt = (ymd: string) => midi(ymd).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
/** « Aujourd'hui », « Demain » ou « Mardi 29 décembre », et dans combien de temps. */
const titreJour = (ymd: string) => {
  const n = Math.round((midi(ymd).getTime() - midi(ymdOf(new Date())).getTime()) / DAY);
  const d = midi(ymd).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  if (n <= 0) return { jour: "Aujourd'hui", dans: d };
  if (n === 1) return { jour: "Demain", dans: d };
  const semaines = Math.round(n / 7);
  const dans = n < 7 ? `dans ${n} jours` : n < 60 ? `dans ${semaines} semaine${semaines > 1 ? "s" : ""}` : `dans ${Math.round(n / 30)} mois`;
  return { jour: d[0].toUpperCase() + d.slice(1), dans };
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
  onEtiquette,
  onPatch,
}: {
  all: Lead[];
  email: string;
  onOpen: (id: string) => void;
  onEtiquette: (id: string) => void;
  onPatch: (id: string, patch: Record<string, unknown>) => void;
}) => {
  // « Mes rappels » = les clients qui me sont attribués (le prénom de l'attribution se retrouve dans mon adresse).
  const mine = ATTRIBUE.find((o) => !o.off && email.toLowerCase().includes(o.label.toLowerCase().slice(0, 4)));
  const [scope, setScope] = useState<"mine" | "all">(mine ? "mine" : "all");
  const [done, setDone] = useState(false);
  const [voirRetard, setVoirRetard] = useState(false);
  const [change, setChange] = useState<Lead | null>(null);
  const heure = (l: Lead) => l.fields[RAPPEL_HEURE_KEY] ?? "";

  const { retards, jours, upcoming } = useMemo(() => {
    const items = all
      .filter((l) => l.rappelLe && !isClosedStatus(l.status) && (scope === "all" || !mine || l.fields[ATTRIBUE_KEY] === mine.key))
      .sort((a, b) => (a.rappelLe + (heure(a) || "99:99")).localeCompare(b.rappelLe + (heure(b) || "99:99")));
    const estRetard = (l: Lead) => rappelEnRetard(l.rappelLe, heure(l));
    const upcoming = items.filter((l) => !estRetard(l));
    const jours: { ymd: string; list: Lead[] }[] = [];
    for (const l of upcoming) {
      if (jours[jours.length - 1]?.ymd !== l.rappelLe) jours.push({ ymd: l.rappelLe, list: [] });
      jours[jours.length - 1].list.push(l);
    }
    return { retards: items.filter(estRetard).reverse(), jours, upcoming };
  }, [all, scope, mine]);

  const ligne = (l: Lead, late: boolean) => {
    const e = LEAD_STATUSES.find((x) => x.key === l.status);
    return (
      <div key={l.id} data-rappel={l.id}>
        <CarteClient
          nom={l.name || "Sans nom"}
          texte={e?.label ?? ""}
          hex={e?.label ? e.hex : undefined}
          infos={l.city || l.postalCode}
          phone={l.phone}
          onOuvrir={() => onOpen(l.id)}
          onEtiquette={() => onEtiquette(l.id)}
          gauche={
            // L'heure se touche pour changer ou enlever le rappel.
            <button onClick={() => setChange(l)} aria-label={`Changer le rappel de ${l.name || "ce client"}`} className={`relative -ml-1.5 flex h-[54px] w-[58px] shrink-0 flex-col items-center justify-center rounded-2xl active:bg-[#eaf1fa] ${late ? "text-[#c3272d]" : "text-[#1f4b7f]"}`}>
              <span className={`font-semibold leading-tight tracking-[-.02em] tabular-nums ${heure(l) ? "text-[16.5px]" : "text-[13px]"}`}>{heure(l) || "Journée"}</span>
              {late && <span className="mt-0.5 text-[12px] font-medium">{jourCourt(l.rappelLe)}</span>}
            </button>
          }
        />
      </div>
    );
  };

  return (
    <div className="pt-1">
      {mine && (
        <div className="mb-3">
          <VuesTel vues={[{ t: "Mes rappels", on: scope === "mine", f: () => setScope("mine") }, { t: "Toute l'équipe", on: scope === "all", f: () => setScope("all") }]} />
        </div>
      )}

      {retards.length > 0 && (
        <section className="mb-5">
          <button onClick={() => setVoirRetard((v) => !v)} aria-expanded={voirRetard} className="mb-2.5 flex h-[54px] w-full items-center gap-2.5 rounded-[24px] bg-[#fdecec] px-[18px] text-[15.5px] font-semibold text-[#b91c1c] active:opacity-70">
            <BellRing size={18} /> {retards.length} rappel{retards.length > 1 ? "s" : ""} en retard
            <ChevronDown size={18} className={`ml-auto transition-transform ${voirRetard ? "rotate-180" : ""}`} />
          </button>
          {voirRetard && retards.map((l) => ligne(l, true))}
        </section>
      )}

      {jours.length === 0 && <p className="py-10 text-center text-[15px] text-gray-500">Aucun rappel à venir.</p>}
      {jours.map(({ ymd, list }) => {
        const { jour, dans } = titreJour(ymd);
        return (
          <section key={ymd} data-jour={ymd} className="mb-5">
            <h3 className="mb-2.5 flex items-baseline gap-2 px-2">
              <span className="text-[18px] font-semibold tracking-[-.03em] text-[#0b1b2e]">{jour}</span>
              <span className="text-[14.5px] font-medium text-[#64768c]">{dans}</span>
            </h3>
            {list.map((l) => ligne(l, false))}
          </section>
        );
      })}

      {upcoming.length > 0 && (
        <button
          onClick={() => openIcs(buildIcs(upcoming.map(rappelEvent))).then(() => setDone(true))}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-[14.5px] font-semibold text-[#1f4b7f] active:opacity-70"
        >
          <CalendarPlus size={18} /> {done ? "Envoyé à l'agenda" : "Mettre dans l'agenda du téléphone"}
        </button>
      )}
      {change && (
        <RappelRapide lead={change} onFermer={() => setChange(null)} onSave={(d, t) => onPatch(change.id, { rappelLe: d, [`fields.${RAPPEL_HEURE_KEY}`]: d ? t : "" })} />
      )}
    </div>
  );
};

const PAR_GROUPE = 8;
const PAR_PAGE = 30;

// Choisir l'étiquette d'un client : toutes les étiquettes en couleur, d'un seul coup d'œil.
const ChoixEtiquette = ({ lead, onStatus, onFermer }: { lead: Lead; onStatus: Props["onStatus"]; onFermer: () => void }) => (
  <FeuilleBas titre="Étiquette" sousTitre={lead.name || undefined} onFermer={onFermer}>
    <div className="grid grid-cols-2 gap-2">
      {LEAD_STATUSES.filter((s) => !(s as { off?: boolean }).off || s.key === lead.status).map((s) => (
        <button
          key={s.key}
          data-etiquette={s.key}
          onClick={() => (onFermer(), s.key !== lead.status && onStatus(lead.id, s.key as LeadStatus))}
          className="relative flex min-h-[52px] items-center justify-center rounded-xl px-2.5 py-1.5 text-center text-[14px] font-bold leading-tight text-white active:opacity-80"
          style={{ background: s.hex || "#9ca3af", textShadow: "0 1px 2px rgba(0,0,0,.35)" }}
        >
          {s.label || "Sans étiquette"}
          {s.key === lead.status && <Check size={16} strokeWidth={3} className="absolute right-1.5 top-1.5" />}
        </button>
      ))}
    </div>
  </FeuilleBas>
);

// Un client de la liste. Gardé tel quel tant que la fiche ne change pas : la liste reste fluide.
const LigneClient = memo(function LigneClient({ l, onOpen, onEtiquette }: { l: Lead; onOpen: (id: string) => void; onEtiquette: (id: string) => void }) {
  const late = !!l.rappelLe && rappelEnRetard(l.rappelLe, l.fields[RAPPEL_HEURE_KEY] ?? "");
  const s = LEAD_STATUSES.find((x) => x.key === l.status);
  // L'arrivée ne se dit que si elle est toute récente.
  const quand = { "Auj.": "auj.", Hier: "hier" }[arrivee(l.createdAt)?.court ?? ""];
  return (
    <CarteClient
      nom={l.name || "Sans nom"}
      texte={s?.label ?? ""}
      hex={s?.label ? s.hex : undefined}
      infos={[l.city, quand].filter(Boolean).join(" · ")}
      signal={l.rappelLe && <BellRing size={15} className={`shrink-0 ${late ? "text-[#dc2626]" : "text-[#3576b5]"}`} />}
      phone={l.phone}
      onOuvrir={() => onOpen(l.id)}
      onEtiquette={() => onEtiquette(l.id)}
    />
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
  const [etiqId, setEtiqId] = useState<string | null>(null);
  const etiqLead = useMemo(() => (etiqId ? all.find((l) => l.id === etiqId) ?? null : null), [all, etiqId]);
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
  // La barre du bas ferme la fiche ouverte.
  const { fermer } = useTel();
  useEffect(() => setOpenId(null), [fermer]);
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

  // Onglets du haut : les groupes restent affichés, avec leur vrai nombre, même quand « À appeler » ou « À ranger » est choisi.
  const filtre = filtres.some((x) => x.on);
  const gardes = useRef({ qui: props.personne, liste: parGroupeListe });
  if (!filtre || gardes.current.qui !== props.personne) gardes.current = { qui: props.personne, liste: parGroupeListe };
  const ongletsGroupes = gardes.current.liste;

  const seul = parGroupeListe.find((x) => x.g.id === groupe);
  const visibles = seul ? [seul] : parGroupeListe;
  const choisirGroupe = (id: string) => {
    setGroupe(id);
    window.scrollTo({ top: 0 });
  };

  return (
    <div>
      {tab === "agenda" && <AgendaView all={all} email={props.email} onOpen={setOpenId} onEtiquette={setEtiqId} onPatch={props.onPatch} />}

      {tab === "liste" && (
      <>
      <TeteListe
        recherche={query}
        onRecherche={onQuery}
        droite={
          personnes.length > 0 && (
            <label className={`relative ${rondTel} ${props.personne ? "!w-auto max-w-[116px] gap-1.5 !bg-[#1f4b7f] px-3.5 text-[14.5px] font-semibold !text-white" : ""}`}>
              <UserRound size={20} className="shrink-0" />
              {props.personne && <span className="truncate">{personnes.find((x) => x.key === props.personne)?.label}</span>}
              <select value={props.personne} aria-label="Clients de qui ?" onChange={(e) => props.onPersonne(e.target.value)} className="absolute inset-0 h-full w-full text-gray-900 opacity-0">
                <option value="">Tout le monde</option>
                {personnes.map((x) => (
                  <option key={x.key} value={x.key}>
                    {x.label} ({x.n})
                  </option>
                ))}
              </select>
            </label>
          )
        }
      >
          <button onClick={() => (filtres.find((x) => x.on)?.f(), choisirGroupe(""))} className={puceTel(!groupe && !filtres.some((x) => x.on))}>
            Tous
          </button>
          {filtres.filter((x) => x.v > 0 || x.on).map((x) => (
            <button key={x.k} onClick={() => (setGroupe(""), x.f())} className={puceTel(x.on)}>
              {x.t} <span className="opacity-60">{x.v}</span>
            </button>
          ))}
          {ongletsGroupes.length > 1 &&
            ongletsGroupes.map(({ g, rows }) => (
              <button key={g.id} onClick={() => (filtres.find((x) => x.on)?.f(), choisirGroupe(groupe === g.id ? "" : g.id))} className={puceTel(groupe === g.id)}>
                {g.title} <span className="opacity-60">{rows.length}</span>
              </button>
            ))}
      </TeteListe>

      {visibles.map(({ g, rows }) => {
        const n = seul ? combien : PAR_GROUPE;
        return (
          <div key={g.id}>
            <GroupeTel titre={seul ? undefined : g.title} couleur={g.color} nombre={rows.length}>
              {rows.slice(0, n).map((l) => (
                <LigneClient key={l.id} l={l} onOpen={setOpenId} onEtiquette={setEtiqId} />
              ))}
              {!seul && rows.length > n && (
                <button onClick={() => choisirGroupe(g.id)} className="h-11 w-full text-[15px] font-semibold text-[#1f4b7f] active:opacity-60">
                  Voir les {rows.length} clients
                </button>
              )}
            </GroupeTel>
            {seul && rows.length > n && <Suite onVu={() => setCombien((c) => c + PAR_PAGE)} cle={n} />}
          </div>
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

      {etiqLead && <ChoixEtiquette lead={etiqLead} onStatus={props.onStatus} onFermer={() => setEtiqId(null)} />}
    </div>
  );
}
