import { ouvrirWhatsApp } from "@/lib/whatsapp";
import { MentionPicker, MentionText, TaggedLine } from "@/components/Mentions";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, ChevronDown, ChevronLeft, ChevronUp, IdCard, Mail, Paperclip, Phone, Send, MessageSquareText, X } from "lucide-react";
import { Combine, WhatsAppPlein } from "@/components/appli/Morceaux";
import { useIsMobile } from "@/hooks/use-mobile";
import { nomCourt } from "@/lib/etiquetteTel";
import { memberName } from "@/lib/crmTeam";
import Fil from "@/components/appli/Fil";
import { LogoGmail } from "@/components/appli/Logos";
import MailTel from "@/components/appli/MailTel";
import { useRetour } from "@/lib/telephone";
import { LieuxClient } from "@/components/NomClient";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { APPEL_SLOTS, LEAD_COLUMNS } from "@/lib/crmColumns";
import { IaAnalyseButton, IaBubble, isIaNote, useIaFiches } from "@/components/RelanceIA";
import PhotoAuteur from "@/components/PhotoAuteur";
import { envoiDe, reunirMails } from "@/lib/envois";
import { findEtapeColumn } from "./DossiersBoard";
import { RAPPEL_HEURE_KEY, rappelShort } from "@/lib/rappel";
import { aParis, NEWS_VIEWERS, formatDateTime, formatPhone, statusInfo, telHref, whatsappHref, type Lead, type LeadNote } from "@/lib/crm";

// Prénom lisible à partir d'une adresse e-mail (« jonas.sitbon@… » → « Jonas »).
export const authorName = (by: string) => {
  if (!by) return "Inconnu";
  if (by === "automation") return "Automatisation";
  const local = by.split("@")[0].split(/[._-]/)[0];
  return local ? local[0].toUpperCase() + local.slice(1) : by;
};

/** Prénom de la personne de l'équipe qui a écrit. */
export const quiEcrit = (by: string) => memberName(by, authorName(by)).split(/\s+/)[0];

const GmailLogo = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M2 7.2V17.5C2 18.3 2.7 19 3.5 19H6.5V10.4L2 7.2Z" />
    <path fill="#34A853" d="M17.5 19H20.5C21.3 19 22 18.3 22 17.5V7.2L17.5 10.4V19Z" />
    <path fill="#FBBC04" d="M17.5 5.8V10.4L22 7.2V6C22 4.5 20.3 3.7 19.1 4.5L17.5 5.8Z" />
    <path fill="#EA4335" d="M6.5 10.4V5.8L12 9.9L17.5 5.8V10.4L12 14.5L6.5 10.4Z" />
    <path fill="#C5221F" d="M2 6V7.2L6.5 10.4V5.8L4.9 4.5C3.7 3.7 2 4.5 2 6Z" />
  </svg>
);

export const WhatsAppLogo = ({ size = 16, white = false }: { size?: number; white?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path fill={white ? "#fff" : "#25D366"} d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Z" />
    <path fill={white ? "#16a34a" : "#fff"} d="M8.6 7.3c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3 2.4.9 2.9.7 3.4.7.5 0 1.6-.7 1.9-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3l-1.9-.9c-.3-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.8-.8-1.400-1.7-1.500-2-.2-.3 0-.4.100-.6l.4-.5c.1-.1.2-.3.3-.5.1-.2 0-.4 0-.5l-.8-2Z" />
  </svg>
);

// Client sans adresse : on la tape ici, elle va dans sa fiche et le mail peut partir tout de suite.
const AjouterMail = ({ onEnregistrer }: { onEnregistrer: (a: string) => Promise<void> }) => {
  const [a, setA] = useState("");
  const [etat, setEtat] = useState("");
  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    const m = a.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(m)) return setEtat("Cette adresse n'est pas complète.");
    setEtat("…");
    await onEnregistrer(m).catch(() => setEtat("L'adresse n'a pas pu être enregistrée. Réessayez."));
  };
  return (
    <form data-ajouter-mail="" onSubmit={envoyer} className="rounded-xl bg-[#edf2f8] p-3">
      <p className="text-[13.5px] font-semibold text-gray-900">Ce client n'a pas d'adresse mail. Ajoutez-la :</p>
      <div className="mt-2 flex gap-2">
        <input type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" value={a} onChange={(e) => setA(e.target.value)} placeholder="nom@exemple.fr" aria-label="Adresse mail du client" className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-3 py-2 text-[14px] text-gray-900" />
        <button type="submit" className="shrink-0 rounded-xl bg-[#1f4b7f] px-4 text-sm font-bold text-white">Enregistrer</button>
      </div>
      {etat && <p className="mt-1.5 text-[12.5px] text-red-600">{etat}</p>}
    </form>
  );
};

export type MailFile = { name: string; type: string; data: string; size: number };
export type MailPreview = { to: string; subject: string; html: string; attachmentNames: string[] };
const MAX_TOTAL = 6 * 1024 * 1024;

// Lit un fichier en base64 ; les grosses photos sont réduites (2000 px, JPEG) pour rester sous la limite d'envoi.
const readFile = (f: File): Promise<MailFile> =>
  new Promise((resolve, reject) => {
    const toB64 = (blob: Blob, name: string, type: string) => {
      const r = new FileReader();
      r.onload = () => {
        const d = String(r.result);
        resolve({ name, type, data: d.slice(d.indexOf(",") + 1), size: blob.size });
      };
      r.onerror = () => reject(new Error("Lecture impossible"));
      r.readAsDataURL(blob);
    };
    if (f.type.startsWith("image/") && f.size > 1.5 * 1024 * 1024 && f.type !== "image/gif") {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 2000 / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob((b) => (b ? toB64(b, f.name.replace(/\.\w+$/, "") + ".jpg", "image/jpeg") : toB64(f, f.name, f.type)), "image/jpeg", 0.85);
      };
      img.onerror = () => toB64(f, f.name, f.type);
      img.src = URL.createObjectURL(f);
    } else toB64(f, f.name, f.type);
  });

// Phrase simple pour une ligne de « mouvement » : qui a fait quoi.
export const movementText = (n: LeadNote) => {
  const who = n.by === "automation" ? "Une automatisation" : authorName(n.by);
  const t = n.text.trim();
  if (n.kind === "statut") {
    if (t.startsWith("🔔 Demande")) return `🔔 ${who} ${t.replace(/^🔔\s*Demande/, "demande")}`;
    if (t.startsWith("🔔 Rappel supprimé")) return `🔔 ${who} a supprimé le rappel`;
    const f = t.match(/^(.+?) : (.*) → (.*)$/);
    if (f) {
      const [, label, a, b] = f;
      if (label === "Groupe") return `${who} a déplacé le lead du groupe « ${a} » vers « ${b} »`;
      return `${who} a changé « ${label} » de « ${a || "vide"} » à « ${b || "vide"} »`;
    }
    const st = t.match(/^(.+) → (.+)$/);
    if (st) return `${who} a passé le statut de « ${st[1]} » à « ${st[2]} »`;
    return `${who} : ${t}`;
  }
  if (t.startsWith("💬 WhatsApp")) return `${who} a ouvert WhatsApp ${t.replace(/^💬 WhatsApp\s*:?\s*/, "")}`;
  if (t.startsWith("💬 SMS envoyé")) return `${who} a envoyé un SMS ${t.replace(/^💬 SMS envoyé\s*:?\s*/, "")}`;
  if (t.startsWith("✉️ Mail envoyé")) return `${who} a envoyé un mail ${t.replace(/^✉️ Mail envoyé\s*:?\s*/, "")}`;
  if (t.startsWith("📤 Mail envoyé")) return `${who} a envoyé un mail ${t.replace(/^📤 Mail envoyé\s*—?\s*/, "— ").split("\n")[0]}`;
  if (n.by === "automation") return `⚡ ${t.replace(/^⚡\s*/, "")}`;
  return `${who} : ${t}`;
};

// Une ligne courte par changement : « Carole : Rappel demandé ».
export const mouvement = (n: LeadNote) => {
  const qui = quiEcrit(n.by);
  const t = n.text.replace(/^[^A-Za-zÀ-ÿ0-9«]+/, "");
  const champ = t.match(/^(.+?) : (.*) → (.*)$/);
  if (champ) return `${qui} : ${champ[1] === "Groupe" ? "rangé dans" : champ[1]} ${nomCourt(champ[3]) || "vide"}`;
  const etiquette = t.match(/^(.*) → (.+)$/);
  if (n.kind === "statut" && etiquette) return `${qui} : ${nomCourt(etiquette[2])}`;
  if (n.kind === "statut") return `${qui} : ${t.replace(/^Demande à être rappelé/, "à rappeler").replace(/^Appel : /, "appel, ").replace(/^./, (c) => c.toLowerCase())}`;
  if (/^(WhatsApp :|Demande d'avis Google)/.test(t) && n.by !== "automation") return `${qui} : ${t.replace(/^WhatsApp\s*:\s*/, "WhatsApp ").replace(/^Demande/, "demande")}`;
  const m = movementText(n).replace(/^[^A-Za-zÀ-ÿ0-9«]+/, "");
  return m.length > 150 ? `${m.slice(0, 150)}…` : m;
};

export const hhmm = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
};

export const dayLabel = (iso: string) => {
  const d = aParis(iso);
  if (isNaN(d.getTime())) return "";
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const now = aParis();
  const yest = new Date(now.getTime() - 86400000);
  if (same(d, now)) return "Aujourd'hui";
  if (same(d, yest)) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
};

// Un message d'équipe est une vraie « discussion » (grande bulle) ; tout le
// reste (changement de statut, de cellule, SMS/mail envoyé, automatisation)
// est une petite ligne discrète au centre.
// « etq_ » : le commentaire du soir sur une étiquette oubliée (functions/etiquetteOubliee.js) se lit comme un message.
export const isChat = (n: LeadNote) => (n.kind === undefined || n.kind === "note") && (n.by !== "automation" || n.id.startsWith("etq_"));
export const isMailReceived = (n: LeadNote) => n.kind === "mail" && n.text.startsWith("📥");

type Modele = { key: string; subject: string; sms?: string; name?: string; perso?: boolean };
// Modèles et crédit SMS gardés d'une bulle à l'autre : le serveur n'est plus interrogé à chaque ouverture.
// Les noms des modèles sont gardés sur l'appareil : la liste est là dès l'ouverture, puis se met à jour une fois.
const CLE_MODELES = "crm-modeles-mail";
let modelesGardes: Modele[] = (() => {
  try {
    const t = JSON.parse(localStorage.getItem(CLE_MODELES) ?? "[]");
    return Array.isArray(t) ? t : [];
  } catch {
    return [];
  }
})();
let modelesAJour = false;
let creditGarde: { balance: number; currency: string } | null = null;

/** Les WhatsApp, mails et SMS se lisent en grand, avec les commentaires (Jonas, 30/12). */
export const estMessage = (n: LeadNote) => isChat(n) || !!envoiDe(n) || isMailReceived(n) || isIaNote(n);
const PAR_PAGE = 40;

export type Bloc = { type: "jour"; id: string; label: string } | { type: "note"; id: string; note: LeadNote; suite: boolean } | { type: "plis"; id: string; notes: LeadNote[] };

// Range les notes affichées : un séparateur par jour, et les mouvements qui se suivent
// (changements d'étiquette, de colonne…) repliés sur une ligne pour laisser la place aux messages.
export function enBlocs(notes: LeadNote[], replier: boolean): Bloc[] {
  const out: Bloc[] = [];
  let jour = "";
  let avant: LeadNote | null = null;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const j = dayLabel(n.at);
    if (j !== jour) {
      out.push({ type: "jour", id: `j-${n.id}`, label: j });
      jour = j;
      avant = null;
    }
    if (replier && !estMessage(n)) {
      let k = i;
      while (k + 1 < notes.length && !estMessage(notes[k + 1]) && dayLabel(notes[k + 1].at) === j) k++;
      if (k - i >= 2) {
        out.push({ type: "plis", id: `p-${n.id}`, notes: notes.slice(i, k + 1) });
        i = k;
        avant = null;
        continue;
      }
    }
    out.push({ type: "note", id: n.id, note: n, suite: !!avant && isChat(avant) && isChat(n) && avant.by === n.by });
    avant = n;
  }
  return out;
}

const Mouvement = ({ n }: { n: LeadNote }) => {
  const t = movementText(n);
  return (
    <p className="mx-auto max-w-[92%] px-3 py-0.5 text-center text-[11.5px] leading-snug text-gray-500 break-words">
      {t.length > 200 ? t.slice(0, 200) + "…" : t}
      <span className="text-gray-400"> · {hhmm(n.at)}</span>
    </p>
  );
};

/** Un mail long : son début, le reste à la demande. */
const LongTexte = ({ t }: { t: string }) => {
  const [tout, setTout] = useState(false);
  if (tout || t.length < 320) return <>{t}</>;
  return (
    <>
      {`${t.slice(0, 260).trimEnd()}… `}
      <button type="button" onClick={() => setTout(true)} className="font-semibold underline underline-offset-2">
        Lire tout
      </button>
    </>
  );
};

// La discussion, à part et mémorisée : écrire un message ou ouvrir un canal ne la redessine pas.
// Les 40 dernières lignes seulement à l'ouverture, le reste à la demande.
const Discussion = memo(function Discussion({ lead, email, tab, canIa }: { lead: Lead; email: string; tab: "tout" | "messages" | "mouvements"; canIa: boolean }) {
  const zone = useRef<HTMLDivElement>(null);
  const [max, setMax] = useState(PAR_PAGE);
  const [ouverts, setOuverts] = useState<string[]>([]);
  const etapeCol = useMemo(() => findEtapeColumn(LEAD_COLUMNS), []);
  const notes = useMemo(() => {
    const triees = reunirMails([...lead.notes].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)));
    return tab === "tout" ? triees : triees.filter((n) => estMessage(n) === (tab === "messages"));
  }, [lead.notes, tab]);
  const blocs = useMemo(() => enBlocs(notes.slice(-max), tab === "tout"), [notes, max, tab]);
  const reste = Math.max(0, notes.length - max);

  // Toujours en bas à l'ouverture et à chaque nouveau message, sans attente ni saut.
  useLayoutEffect(() => {
    if (zone.current) zone.current.scrollTop = zone.current.scrollHeight;
  }, [lead.id, notes.length, tab]);
  // Messages plus anciens ajoutés au-dessus : on reste sur la ligne qu'on lisait.
  const hauteur = useRef(0);
  useLayoutEffect(() => {
    if (!hauteur.current || !zone.current) return;
    zone.current.scrollTop += zone.current.scrollHeight - hauteur.current;
    hauteur.current = 0;
  }, [max]);

  return (
    <div ref={zone} data-discussion="" className="flex-1 overflow-y-auto overscroll-contain px-4 py-3">
      {notes.length === 0 && (
        <p className="mt-10 text-center text-[13px] text-gray-500">
          {tab === "mouvements" ? "Aucun mouvement pour l'instant." : "Aucun message pour l'instant. Écrivez le premier ci-dessous."}
        </p>
      )}
      {reste > 0 && (
        <div className="flex justify-center pb-2">
          <button
            type="button"
            onClick={() => {
              hauteur.current = zone.current?.scrollHeight ?? 0;
              setMax((x) => x + 80);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-[#dfe5ee] bg-white px-3 py-1 text-[12px] font-semibold text-[#1f4b7f] hover:bg-[#edf2f8]"
          >
            <ChevronUp size={13} /> Voir plus ancien ({reste})
          </button>
        </div>
      )}
      {blocs.map((b) => {
        if (b.type === "jour")
          return (
            <div key={b.id} className="flex items-center gap-3 py-2.5">
              <span className="h-px flex-1 bg-[#e3e8f0]" />
              <span className="text-[11px] font-semibold text-gray-500 first-letter:uppercase">{b.label}</span>
              <span className="h-px flex-1 bg-[#e3e8f0]" />
            </div>
          );
        if (b.type === "plis") {
          const ouvert = ouverts.includes(b.id);
          return (
            <div key={b.id} className="py-0.5">
              <button
                type="button"
                onClick={() => setOuverts((o) => (ouvert ? o.filter((x) => x !== b.id) : [...o, b.id]))}
                aria-expanded={ouvert}
                className="mx-auto flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold text-gray-500 hover:bg-white hover:text-gray-800"
              >
                {ouvert ? <ChevronUp size={12} /> : <ChevronDown size={12} />} {ouvert ? "Replier" : `${b.notes.length} changements`}
              </button>
              {(ouvert ? b.notes : b.notes.slice(-1)).map((n) => (
                <Mouvement key={n.id} n={n} />
              ))}
            </div>
          );
        }
        const n = b.note;
        // Proposition de l'assistant IA (bulle violette, avec Valider).
        if (isIaNote(n)) return <div key={b.id} className="py-1"><IaBubble lead={lead} note={n} email={email} etapeCol={etapeCol} /></div>;
        if (!estMessage(n)) return <Mouvement key={b.id} n={n} />;
        // Message d'équipe, ou mail reçu du client.
        const client = isMailReceived(n);
        const mine = !client && n.by === email;
        const nom = client ? lead.name || "Le client" : authorName(n.by);
        const envoi = envoiDe(n);
        return (
          <div key={b.id} data-envoi={envoi?.canal} className={`flex items-start gap-2.5 ${b.suite ? "pt-0.5" : "pt-2.5"} ${mine ? "flex-row-reverse" : ""}`}>
            {b.suite ? <span className="w-9 shrink-0" /> : <PhotoAuteur by={n.by} client={client ? nom : undefined} canal={envoi?.canal} taille={36} />}
            <div
              className={`max-w-[78%] rounded-2xl px-3.5 py-2 shadow-[0_1px_1px_rgba(16,24,40,0.05)] ${
                mine ? "rounded-br-md bg-[#1f4b7f] text-white" : client ? "rounded-tl-md bg-[#fff4de] text-gray-900" : "rounded-tl-md bg-white text-gray-900"
              }`}
            >
              {(envoi || (!mine && !b.suite)) && (
                <p className={`mb-0.5 text-[12px] font-bold ${mine ? "text-white/80" : client ? "text-[#a35b00]" : "text-[#1f4b7f]"}`}>
                  {mine ? "Vous" : nom}
                  {envoi && ` · ${envoi.titre}`}
                </p>
              )}
              <p className="whitespace-pre-wrap break-words text-[14px] leading-snug">{envoi ? (
                  <>
                    {envoi.objet && <b className="block font-semibold">{envoi.objet}</b>}
                    <LongTexte t={envoi.texte} />
                  </>
                ) : client ? (
                  n.text.replace(/^📥\s*Mail reçu\s*—\s*/, "")
                ) : (
                  <MentionText text={n.text} light={mine} />
                )}
              </p>
              <TaggedLine note={n} light={mine} />
              {isChat(n) && canIa && <IaAnalyseButton lead={lead} note={n} etapeCol={etapeCol} light={mine} />}
              <p className={`mt-0.5 text-right text-[10px] ${mine ? "text-white/70" : "text-gray-400"}`}>{hhmm(n.at)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
});

// La zone où on écrit garde son texte pour elle : la frappe ne redessine rien d'autre.
function Composeur({ onEnvoyer, canIa, zoneRef }: { onEnvoyer: (t: string) => Promise<void>; canIa: boolean; zoneRef: React.RefObject<HTMLTextAreaElement> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    setError("");
    try {
      await onEnvoyer(t);
      setText("");
    } catch {
      setError("Message non envoyé. Réessayez.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="border-t border-[#eceef3] bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
      {error && <p className="mb-1 px-1 text-xs text-red-600">{error}</p>}
      <MentionPicker text={text} onPick={setText} />
      <div className="flex items-end gap-1 rounded-2xl border border-[#dfe5ee] bg-white p-1 pl-3 shadow-[0_1px_2px_rgba(16,24,40,0.05)] focus-within:border-[#1f4b7f]">
        <textarea
          ref={zoneRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={1}
          placeholder="Écrire un message à l'équipe…"
          className="max-h-40 flex-1 resize-none bg-transparent py-2 text-[14px] text-gray-900 outline-none max-sm:text-[16px]"
          style={{ fieldSizing: "content" } as React.CSSProperties}
        />
        <button
          onClick={send}
          disabled={!text.trim() || busy}
          aria-label="Envoyer"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1f4b7f] text-white transition-colors hover:bg-[#173a5e] disabled:bg-gray-200 disabled:text-gray-400"
        >
          <Send size={16} />
        </button>
      </div>
      <p className="mt-1.5 px-1 text-[11px] text-gray-500">
        <b className="font-semibold">@</b> pour prévenir quelqu'un sur son mail · Entrée pour envoyer{canIa ? " · 🤖 l'IA peut analyser chaque message envoyé" : ""}
      </p>
    </div>
  );
}

export default function LeadChat({
  lead: leadOuvert,
  ecrireMail,
  preparer,
  email,
  onClose,
  onSend,
  onSendMail,
  onMail,
  onLogWhatsApp,
  onSendSms,
  onLoadBalance,
  onLoadTemplates,
  onOpenFiche,
  onPreviewMail,
}: {
  lead: Lead | null;
  /** Ouverte par le bouton « Mail » de la fiche : le mail à écrire est déjà là. */
  ecrireMail?: boolean;
  /** Une fiche est ouverte : les modèles se chargent d'avance. */
  preparer?: boolean;
  email: string;
  onClose: () => void;
  onSend: (leadId: string, text: string) => Promise<void>;
  /** Adresse tapée dans la bulle : enregistrée dans la fiche. */
  onMail: (leadId: string, adresse: string) => Promise<void>;
  onSendMail: (leadId: string, mail: { subject?: string; body?: string; template?: string; files?: MailFile[] }) => Promise<void>;
  onLogWhatsApp: (leadId: string, text: string) => Promise<void>;
  onSendSms: (leadId: string, text: string) => Promise<void>;
  onLoadBalance: () => Promise<{ balance: number; currency: string }>;
  onLoadTemplates: () => Promise<{ key: string; subject: string; sms?: string; name?: string; perso?: boolean }[]>;
  onOpenFiche: (leadId: string) => void;
  // Aperçu exact du mail (fabriqué par le serveur, comme l'envoi) : objet, HTML, pièces jointes.
  onPreviewMail?: (leadId: string, mail: { template?: string; subject?: string; body?: string }) => Promise<MailPreview>;
}) {
  // Pendant la fermeture, on garde le dernier client affiché (sinon la fenêtre se vide en glissant).
  const dernier = useRef<Lead | null>(null);
  if (leadOuvert) dernier.current = leadOuvert;
  const lead = leadOuvert ?? dernier.current;
  const appli = useIsMobile();
  const zoneRef = useRef<HTMLTextAreaElement>(null);
  const [tab, setTab] = useState<"tout" | "messages" | "mouvements">("tout");
  const [mailOpen, setMailOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [tpl, setTpl] = useState("");
  const [templates, setTemplates] = useState<Modele[]>(modelesGardes);
  const [smsOpen, setSmsOpen] = useState(false);
  // Assistant de relance (direction seulement) : bouton « 🤖 » sous chaque message.
  const iaFiches = useIaFiches();
  const canIa = NEWS_VIEWERS.includes(email.toLowerCase()) && iaFiches;
  const [smsText, setSmsText] = useState("");
  const [smsTpl, setSmsTpl] = useState("");
  const [smsBusy, setSmsBusy] = useState(false);
  const [smsMsg, setSmsMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [balance, setBalance] = useState<{ balance: number; currency: string } | "err" | null>(creditGarde);
  const [files, setFiles] = useState<MailFile[]>([]);
  const [waOpen, setWaOpen] = useState(false);
  const [waText, setWaText] = useState("");
  const [mailBusy, setMailBusy] = useState(false);
  const [mailMsg, setMailMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    setMailOpen(false);
    setSubject("");
    setBody("");
    setTpl("");
    setMailMsg(null);
    setFiles([]);
    setSmsOpen(false);
    setSmsText("");
    setSmsTpl("");
    setSmsMsg(null);
    setWaOpen(false);
    setWaText("");
    setTab("tout");
    setEditId(null);
  }, [lead?.id]);
  useEffect(() => {
    if (leadOuvert) setMailOpen(!!ecrireMail);
  }, [leadOuvert?.id, ecrireMail]); // eslint-disable-line react-hooks/exhaustive-deps

  // Crédit SMS : demandé seulement quand on ouvre les SMS.
  const loadBalance = () =>
    onLoadBalance()
      .then((b) => setBalance((creditGarde = b)))
      .catch(() => setBalance("err"));
  useEffect(() => {
    if (smsOpen) loadBalance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [smsOpen]);

  // Modèles : une seule fois, juste après la première ouverture (ils sont prêts quand on clique sur Gmail / SMS / WhatsApp).
  const poserModeles = (t: Modele[]) => {
    setTemplates((modelesGardes = Array.isArray(t) ? t : []));
    modelesAJour = true;
    try {
      localStorage.setItem(CLE_MODELES, JSON.stringify(modelesGardes));
    } catch {
      /* non essentiel */
    }
  };
  const prets = !!lead?.id || !!preparer;
  useEffect(() => {
    if (!prets || modelesAJour) return;
    const t = setTimeout(() => onLoadTemplates().then(poserModeles).catch(() => {}), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prets, lead?.id]);

  // ── Modèles : ajout (depuis un mail libre), modification, suppression — réservé à la direction ──
  // Stockés dans Firestore crm_boards/modeles_mail ; le serveur les lit pour l'aperçu et l'envoi.
  const canManage = NEWS_VIEWERS.includes(email.toLowerCase());
  const [editId, setEditId] = useState<string | null>(null);
  const [masques, setMasques] = useState(0);
  const reloadTemplates = () => onLoadTemplates().then(poserModeles).catch(() => {});
  const modelesDoc = async () => {
    const { crmFirestore } = await import("@/lib/crmDb");
    const { m, db } = await crmFirestore();
    const ref = m.doc(db, "crm_boards", "modeles_mail");
    const snap = await m.getDoc(ref);
    const d = snap.data() ?? {};
    return { m, ref, custom: (Array.isArray(d.custom) ? d.custom : []) as { id: string; name: string; subject: string; body: string; sms?: string }[], hidden: (Array.isArray(d.hidden) ? d.hidden : []) as string[] };
  };
  useEffect(() => {
    if (mailOpen && canManage) modelesDoc().then((x) => setMasques(x.hidden.length)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mailOpen]);
  const ecrireModeles = async (custom: unknown[], hidden: string[]) => {
    const { m, ref } = await modelesDoc();
    await m.setDoc(ref, { custom, hidden, updatedAt: m.serverTimestamp(), updatedBy: email }, { merge: true });
    setMasques(hidden.length);
    await reloadTemplates();
  };
  const supprimerModele = async (key: string, nom: string) => {
    if (!confirm(`Supprimer le modèle « ${nom} » de la liste ?`)) return;
    try {
      const { custom, hidden } = await modelesDoc();
      if (key.startsWith("perso:")) await ecrireModeles(custom.filter((x) => "perso:" + x.id !== key), hidden);
      else await ecrireModeles(custom, Array.from(new Set([...hidden, key])));
      if (tpl === key) setTpl("");
    } catch {
      setMailMsg({ ok: false, text: "Impossible de supprimer le modèle." });
    }
  };
  const modifierModele = async (key: string) => {
    const { custom } = await modelesDoc();
    const x = custom.find((c) => "perso:" + c.id === key);
    if (!x) return;
    setTpl("");
    setSubject(x.subject);
    setBody(x.body);
    setEditId(x.id);
  };
  const enregistrerModele = async () => {
    if (!subject.trim() || !body.trim()) return setMailMsg({ ok: false, text: "Écrivez un objet et un message avant d'enregistrer le modèle." });
    try {
      const { custom, hidden } = await modelesDoc();
      const ancien = editId ? custom.find((c) => c.id === editId) : undefined;
      const nom = prompt("Nom du modèle (comme il apparaîtra dans la liste) :", ancien?.name ?? "")?.trim();
      if (!nom) return;
      const id = ancien?.id ?? Math.random().toString(36).slice(2, 10);
      const modele = { id, name: nom.slice(0, 80), subject: subject.trim().slice(0, 150), body: body.trim().slice(0, 5000), sms: ancien?.sms ?? "" };
      await ecrireModeles(ancien ? custom.map((c) => (c.id === id ? modele : c)) : [...custom, modele], hidden);
      setEditId(null);
      setSubject("");
      setBody("");
      setTpl("perso:" + id);
      setMailMsg({ ok: true, text: ancien ? "Modèle mis à jour." : "Modèle ajouté à la liste." });
    } catch {
      setMailMsg({ ok: false, text: "Impossible d'enregistrer le modèle." });
    }
  };
  const restaurerModeles = async () => {
    try {
      const { custom } = await modelesDoc();
      await ecrireModeles(custom, []);
    } catch {
      setMailMsg({ ok: false, text: "Impossible de rétablir les modèles." });
    }
  };

  // Aperçu exact du mail : demandé au serveur (même fabrication que l'envoi), un peu après la dernière frappe.
  const [preview, setPreview] = useState<{ loading: boolean; data: MailPreview | null; error: string }>({ loading: false, data: null, error: "" });
  const [voirApercu, setVoirApercu] = useState(false); // appli : l'aperçu d'un mail libre, à la demande
  useEffect(() => setVoirApercu(false), [mailOpen, lead?.id]);
  useEffect(() => {
    if (!mailOpen || !lead || !onPreviewMail || (appli && !tpl && !voirApercu)) return;
    if (!tpl && !subject.trim() && !body.trim()) return setPreview({ loading: false, data: null, error: "" });
    let stale = false;
    setPreview((p) => ({ ...p, loading: true, error: "" }));
    const t = setTimeout(
      () =>
        onPreviewMail(lead.id, tpl ? { template: tpl } : { subject, body })
          .then((data) => !stale && setPreview({ loading: false, data, error: "" }))
          .catch(() => !stale && setPreview({ loading: false, data: null, error: "Aperçu indisponible pour l'instant." })),
      tpl ? 0 : 700,
    );
    return () => {
      stale = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mailOpen, tpl, subject, body, lead?.id, voirApercu]);

  const addFiles = async (list: FileList | null) => {
    if (!list) return;
    try {
      const added = await Promise.all(Array.from(list).map(readFile));
      const next = [...files, ...added].slice(0, 5);
      if (next.reduce((n, f) => n + f.size, 0) > MAX_TOTAL) {
        setMailMsg({ ok: false, text: "Pièces jointes trop lourdes (6 Mo maximum au total, 5 fichiers)." });
        return;
      }
      setMailMsg(null);
      setFiles(next);
    } catch {
      setMailMsg({ ok: false, text: "Impossible de lire ce fichier." });
    }
  };

  const sendSms = async () => {
    const t = smsText.trim();
    if (!lead || !t || smsBusy) return;
    if (!lead.phone) return setSmsMsg({ ok: false, text: "Ce lead n'a pas de numéro." });
    if (!confirm(`Envoyer ce SMS au ${formatPhone(lead.phone)} ?`)) return;
    setSmsBusy(true);
    setSmsMsg(null);
    try {
      await onSendSms(lead.id, t);
      setSmsMsg({ ok: true, text: "SMS envoyé." });
      setSmsText("");
      setSmsTpl("");
      loadBalance();
      setTimeout(() => setSmsOpen(false), 900);
    } catch (e: any) {
      setSmsMsg({ ok: false, text: e?.message || "Échec de l'envoi." });
    } finally {
      setSmsBusy(false);
    }
  };

  const openWhatsApp = async () => {
    if (!lead || !waText.trim()) return;
    const url = `${whatsappHref(lead.phone)}?text=${encodeURIComponent(waText.trim())}`;
    ouvrirWhatsApp(url);
    try {
      await onLogWhatsApp(lead.id, waText.trim());
    } catch {}
    setWaText("");
    setWaOpen(false);
  };

  const sendMail = async () => {
    if (!lead || mailBusy) return;
    if (!lead.email) return setMailMsg({ ok: false, text: "Ce lead n'a pas d'adresse e-mail." });
    if (!tpl && (!subject.trim() || !body.trim())) return setMailMsg({ ok: false, text: "Écrivez un objet et un message (ou choisissez un modèle)." });
    if (!confirm(`Envoyer ce mail à ${lead.email} ?`)) return;
    setMailBusy(true);
    setMailMsg(null);
    try {
      await onSendMail(lead.id, tpl ? { template: tpl } : { subject: subject.trim(), body: body.trim(), files });
      setMailMsg({ ok: true, text: "Mail envoyé." });
      setSubject("");
      setBody("");
      setTpl("");
      setFiles([]);
      setTimeout(() => (ecrireMail ? onClose() : setMailOpen(false)), 900);
    } catch (e: any) {
      setMailMsg({ ok: false, text: e?.message || "Échec de l'envoi." });
    } finally {
      setMailBusy(false);
    }
  };

  const envoyerRef = useRef(onSend);
  envoyerRef.current = onSend;
  const leadId = lead?.id ?? "";
  const envoyer = useCallback((t: string) => envoyerRef.current(leadId, t), [leadId]);

  const st = lead ? statusInfo(lead.status) : null;
  const appels = lead ? APPEL_SLOTS.filter((s) => lead.fields[s.key]) : [];
  const chips: { k: string; v: string }[] = [];
  if (lead?.rappelLe) chips.push({ k: "Rappel", v: rappelShort(lead.rappelLe, lead.fields[RAPPEL_HEURE_KEY] ?? "") });
  appels.forEach((s) => chips.push({ k: s.short + " appel", v: lead!.fields[s.key] }));
  const lastSent = (lead?.notes ?? []).filter((n) => n.text.startsWith("📤") || n.text.startsWith("✉️")).sort((a, b) => (a.at < b.at ? 1 : -1))[0];
  if (lastSent) chips.push({ k: "Dernier mail", v: formatDateTime(lastSent.at) });

  const composing = mailOpen || smsOpen || waOpen;
  const closeAll = () => {
    setMailOpen(false);
    setSmsOpen(false);
    setWaOpen(false);
  };
  // Venu du bouton « Mail » de la fiche : « retour » (et la fin de l'envoi) ramène à la fiche, pas à la bulle.
  const depuisFiche = appli && !!ecrireMail && mailOpen;
  // Appli : « retour » referme d'abord le message en cours d'écriture.
  useRetour(appli && !!leadOuvert && composing && !depuisFiche, closeAll);
  const smsTemplates = templates.filter((t) => t.sms);
  const initiales = (lead?.name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  // Carte d'un modèle (mail, SMS ou WhatsApp) : cliquable, sélectionnée en bleu.
  const TplCard = ({ on, title, sub, onClick, onDelete, onEdit }: { on: boolean; title: string; sub?: string; onClick: () => void; onDelete?: () => void; onEdit?: () => void }) => (
    <div className="relative group/tpl">
      <button
        onClick={onClick}
        className={`w-full h-full text-left rounded-xl border px-3 py-2 pr-14 transition ${on ? "border-[#1f4b7f] bg-[#edf2f8] ring-1 ring-[#1f4b7f]" : "border-gray-200 bg-white hover:border-[#c5d4e6] hover:bg-[#f6f8fe]"}`}
      >
        <span className="block text-[13px] font-bold text-gray-900 leading-tight">{appli ? title.replace(/^[^A-Za-zÀ-ÿ0-9«]+/, "") : title}</span>
        {sub && <span className="block text-[11.5px] text-gray-500 mt-0.5 line-clamp-2">{sub}</span>}
      </button>
      {(onEdit || onDelete) && (
        <span className="absolute top-1.5 right-1.5 flex gap-0.5 opacity-0 group-hover/tpl:opacity-100 focus-within:opacity-100">
          {onEdit && (
            <button onClick={onEdit} title="Modifier ce modèle" className="w-6 h-6 rounded-md text-gray-400 hover:text-gray-800 hover:bg-white text-[12px]">
              ✏️
            </button>
          )}
          {onDelete && (
            <button onClick={onDelete} title="Supprimer ce modèle de la liste" className="w-6 h-6 rounded-md text-gray-400 hover:text-red-600 hover:bg-white text-[12px]">
              🗑
            </button>
          )}
        </span>
      )}
    </div>
  );
  const channelBtn = (on: boolean) =>
    `flex-1 inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 rounded-xl px-2 py-2 text-[12px] sm:text-[13px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
      on ? "bg-[#dde6f1] text-[#1f4b7f]" : "bg-[#f4f6fa] text-gray-700 hover:bg-[#e9eef5]"
    }`;
  const tel = lead ? telHref(lead.phone) : "";

  return (
    <Sheet open={!!leadOuvert} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        dir="ltr"
        data-plein-ecran="bulle"
        overlayClassName="bg-black/40"
        onOpenAutoFocus={(e) => {
          // Ordinateur : on peut écrire tout de suite. Téléphone : le clavier ne s'ouvre pas tout seul.
          e.preventDefault();
          if (window.matchMedia?.("(pointer: fine)").matches) zoneRef.current?.focus({ preventScroll: true });
        }}
        className="flex w-full flex-col gap-0 bg-[#f4f6fa] p-0 data-[state=open]:duration-200 data-[state=closed]:duration-150 sm:max-w-xl xl:max-w-2xl"
      >
        {/* ── En-tête : client, coordonnées, statut ─────────────────────────── */}
        {appli ? (
          <header className="tel-haut">
            <div className="tel-titre">
              <button type="button" onClick={composing && !depuisFiche ? closeAll : onClose} aria-label="Retour" className="tel-rond">
                <ChevronLeft size={27} strokeWidth={2.2} />
              </button>
              <SheetTitle asChild>
                <h2 className={mailOpen ? "tel-gmail" : undefined}>{mailOpen && <LogoGmail taille={26} />}{composing ? (mailOpen ? "Gmail" : smsOpen ? "SMS au client" : "WhatsApp au client") : lead?.name || "Sans nom"}</h2>
              </SheetTitle>
              {mailOpen ? (
                <>
                  <label className="tel-rond" aria-label="Joindre une photo ou un fichier">
                    <Paperclip size={22} strokeWidth={2.1} />
                    <input type="file" multiple className="sr-only" onChange={(e) => { if (tpl) setTpl(""); void addFiles(e.target.files); e.target.value = ""; }} />
                  </label>
                  <button type="button" onClick={sendMail} disabled={mailBusy} className="tel-envoi">
                    <Send size={17} strokeWidth={2.2} /> {mailBusy ? "Envoi…" : "Envoyer"}
                  </button>
                </>
              ) : tel ? (
                <a href={tel} data-client={lead?.id} aria-label="Appeler" className="tel-rond">
                  <Combine taille={21} />
                </a>
              ) : (
                <span className="tel-rond" />
              )}
            </div>
            <SheetDescription className="sr-only">Discussion, mails et SMS</SheetDescription>
            {mailOpen ? null : composing ? (
              <p className="tel-sous-titre">
                {formatPhone(lead?.phone ?? "")}
                {smsOpen && balance && balance !== "err" && `, crédit ${balance.balance.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} ${balance.currency === "USD" ? "$" : "€"}`}
              </p>
            ) : (
              <div className="tel-rapide canaux">
                <button type="button" onClick={() => setMailOpen(true)}>
                  <span className="tel-rond"><Mail size={23} strokeWidth={1.9} /></span>
                  Mail
                </button>
                <button type="button" disabled={!lead?.phone} onClick={() => setSmsOpen(true)}>
                  <span className="tel-rond"><MessageSquareText size={23} strokeWidth={1.9} /></span>
                  SMS
                </button>
                <button type="button" disabled={!lead || !whatsappHref(lead.phone)} onClick={() => setWaOpen(true)}>
                  <span className="tel-rond"><WhatsAppPlein taille={25} /></span>
                  WhatsApp
                </button>
              </div>
            )}
          </header>
        ) : (
        <SheetHeader className="shrink-0 space-y-2.5 border-b border-[#eceef3] bg-white px-4 pb-2.5 pt-4 text-left sm:px-5">
          <div className="flex items-center gap-3 pr-7">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#1f4b7f] font-bold text-white">{initiales}</span>
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-2">
                <SheetTitle className="truncate text-[17px] font-bold text-gray-900">{lead?.name || "Sans nom"}</SheetTitle>
                {st && st.label && (!lead?.board || lead.board === "leads") && (
                  <span className="max-w-[45%] shrink-0 truncate rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: st.hex }}>
                    {st.label}
                  </span>
                )}
              </div>
              <SheetDescription className="truncate text-[13px] text-gray-500">
                {[lead?.phone ? formatPhone(lead.phone) : "Pas de téléphone", lead?.city, lead?.email].filter(Boolean).join(" · ")}
              </SheetDescription>
            </div>
          </div>
          {/* Un clic : appeler, écrire (grande fenêtre avec les modèles) ou voir la fiche. */}
          <div className="flex items-stretch gap-1.5">
            {tel ? (
              <a href={tel} className={channelBtn(false)}>
                <Phone size={16} className="text-[#059669]" /> Appeler
              </a>
            ) : null}
            <button onClick={() => { setWaOpen((o) => !o); setMailOpen(false); setSmsOpen(false); }} disabled={!lead || !whatsappHref(lead.phone)} title={lead && whatsappHref(lead.phone) ? undefined : "Pas de numéro"} className={channelBtn(waOpen)}>
              <WhatsAppLogo size={17} /> WhatsApp
            </button>
            <button onClick={() => { setSmsOpen((o) => !o); setMailOpen(false); setWaOpen(false); }} disabled={!lead?.phone} title={lead?.phone ? undefined : "Pas de numéro"} className={channelBtn(smsOpen)}>
              <MessageSquareText size={16} className="text-[#1f4b7f]" /> SMS
            </button>
            <button onClick={() => { setMailOpen((o) => !o); setSmsOpen(false); setWaOpen(false); }} className={channelBtn(mailOpen)}>
              <GmailLogo size={17} /> Mail
            </button>
            <button onClick={() => lead && onOpenFiche(lead.id)} className={channelBtn(false)}>
              <IdCard size={16} className="text-[#1f4b7f]" /> Fiche
            </button>
          </div>
          {!composing && (
            <>
              {lead && <LieuxClient lead={lead} email={email} />}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                  {chips.map((c) => (
                    <span key={c.k} className="text-[11.5px] text-gray-500">
                      {c.k} <b className="font-semibold text-gray-800">{c.v}</b>
                    </span>
                  ))}
                </div>
                <div className="ml-auto inline-flex rounded-lg bg-gray-100 p-0.5 text-[12px] font-semibold">
                  {([["tout", "Tout"], ["messages", "Messages"], ["mouvements", "Mouvements"]] as const).map(([k, l]) => (
                    <button key={k} onClick={() => setTab(k)} className={`rounded-md px-2.5 py-1 ${tab === k ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"}`}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </SheetHeader>
        )}

        {/* ── Grande fenêtre d'envoi (Gmail / SMS / WhatsApp) ─────────────────── */}
        {appli && mailOpen && lead && (
          <MailTel
            adresse={lead.email}
            onAdresse={(a) => onMail(lead.id, a)}
            modeles={templates}
            tpl={tpl}
            onTpl={(k) => { setTpl(k); setEditId(null); setVoirApercu(false); setPreview({ loading: !!k, data: null, error: "" }); }}
            objet={subject}
            onObjet={setSubject}
            texte={body}
            onTexte={setBody}
            fichiers={files}
            onRetirer={(i) => setFiles(files.filter((_, j) => j !== i))}
            apercu={preview}
            voir={voirApercu}
            onVoir={setVoirApercu}
            message={mailMsg}
            onGarder={canManage ? enregistrerModele : undefined}
          />
        )}
        {composing && lead && !(appli && mailOpen) && (
          <div data-ecrire-client="" className="flex-1 min-h-0 flex flex-col bg-white">
            {!appli && <div className="flex items-center gap-2 px-5 py-2.5 border-b border-[#eceef3]">
              <span className="text-[13px] font-extrabold text-gray-900">
                {mailOpen ? `Mail à ${lead.email || "— (pas d'adresse)"}` : smsOpen ? `SMS au ${formatPhone(lead.phone)}` : `WhatsApp à ${formatPhone(lead.phone)}`}
              </span>
              {mailOpen && <span className="text-[11.5px] text-gray-500">depuis contact@ip5energie.com</span>}
              {smsOpen && balance && balance !== "err" && (
                <span className="text-[11.5px] text-gray-500">· crédits {balance.balance.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} {balance.currency === "USD" ? "$" : "€"}</span>
              )}
              <button onClick={closeAll} className="ml-auto inline-flex items-center gap-1 text-[12px] font-semibold text-gray-500 hover:text-gray-900">
                <X size={14} /> Fermer
              </button>
            </div>}

            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
              {mailOpen && !lead.email && <AjouterMail onEnregistrer={(a) => onMail(lead.id, a)} />}
              {/* Modèles, visibles tout de suite */}
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400 mb-2">Choisir un modèle</p>
                <div className="grid grid-cols-2 gap-2">
                  {mailOpen && (
                    <>
                      <TplCard on={!tpl} title={editId ? "✏️ Modification du modèle" : "✍️ Mail libre"} sub={editId ? "Modifiez l'objet et le message, puis « Mettre à jour le modèle »" : "J'écris moi-même, avec photos ou fichiers"} onClick={() => setTpl("")} />
                      {templates.map((t) => (
                        <TplCard
                          key={t.key}
                          on={tpl === t.key}
                          title={t.perso ? `📝 ${t.name ?? t.key}` : t.key}
                          sub={t.subject}
                          onClick={() => { setTpl(t.key); setEditId(null); }}
                          onEdit={canManage && t.perso ? () => modifierModele(t.key) : undefined}
                          onDelete={canManage ? () => supprimerModele(t.key, t.perso ? t.name ?? t.key : t.key) : undefined}
                        />
                      ))}
                    </>
                  )}
                  {smsOpen && (
                    <>
                      <TplCard on={!smsTpl} title="✍️ SMS libre" sub="J'écris moi-même" onClick={() => { setSmsTpl(""); setSmsText(""); }} />
                      {smsTemplates.map((t) => (
                        <TplCard key={t.key} on={smsTpl === t.key} title={t.key} sub={t.sms} onClick={() => { setSmsTpl(t.key); setSmsText(t.sms ?? ""); }} />
                      ))}
                    </>
                  )}
                  {waOpen &&
                    smsTemplates.map((t) => <TplCard key={t.key} on={waText === t.sms} title={t.key} sub={t.sms} onClick={() => setWaText(t.sms ?? "")} />)}
                </div>
                {templates.length === 0 && <p className="text-xs text-gray-400 mt-1">Chargement des modèles…</p>}
                {mailOpen && canManage && !appli && (
                  <p className="text-[11.5px] text-gray-500 mt-2">
                    Pour ajouter un modèle : écrivez un mail libre puis « 💾 Enregistrer comme modèle ». Survolez un modèle pour le modifier ✏️ ou le supprimer 🗑.
                    {masques > 0 && (
                      <>
                        {" "}
                        <button onClick={restaurerModeles} className="font-semibold text-[#1f4b7f] hover:underline">
                          Rétablir les {masques} modèle{masques > 1 ? "s" : ""} d'origine supprimé{masques > 1 ? "s" : ""}
                        </button>
                      </>
                    )}
                  </p>
                )}
              </div>

              {/* Gmail : mail libre */}
              {mailOpen && !tpl && (
                <div className="space-y-2">
                  <input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    maxLength={150}
                    placeholder="Objet du mail"
                    className="w-full text-[14px] bg-white text-gray-900 border border-gray-300 rounded-xl px-3 py-2"
                  />
                  <textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows={9}
                    placeholder="Votre message au client…"
                    className="w-full text-[14px] bg-white text-gray-900 border border-gray-300 rounded-xl px-3 py-2 resize-y min-h-[180px]"
                  />
                  <p className="text-[11.5px] text-gray-500">Astuce : écrivez <b>{"{nom}"}</b> et il sera remplacé par le nom du client (ex. « Bonjour {"{nom}"}, »). La signature IP5 Énergie (logo, téléphone, adresse) est ajoutée en bas automatiquement.</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {canManage && (
                      <button onClick={enregistrerModele} className="inline-flex items-center gap-1 text-xs font-bold text-[#1f4b7f] border border-[#c5d4e6] bg-[#edf2f8] rounded-lg px-2.5 py-1.5 hover:bg-[#dde6f1]">
                        {!appli && "💾 "}{editId ? "Mettre à jour le modèle" : "Enregistrer comme modèle"}
                      </button>
                    )}
                    {editId && (
                      <button onClick={() => { setEditId(null); setSubject(""); setBody(""); }} className="text-xs font-semibold text-gray-500 hover:text-gray-800 px-1">
                        Annuler la modification
                      </button>
                    )}
                    <label className="inline-flex items-center gap-1 text-xs font-semibold text-gray-700 border border-gray-200 rounded-lg px-2.5 py-1.5 cursor-pointer hover:bg-gray-50">
                      <Paperclip size={13} /> Photo / fichier
                      <input type="file" multiple className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
                    </label>
                    {files.map((f, i) => (
                      <span key={i} className="inline-flex items-center gap-1 text-[11px] bg-white border border-gray-200 rounded-full pl-2 pr-1 py-0.5 text-gray-700 max-w-[190px]">
                        <span className="truncate">{f.name}</span>
                        <span className="text-gray-400">{Math.max(1, Math.round(f.size / 1024))} Ko</span>
                        <button onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label="Retirer" className="text-gray-400 hover:text-red-500">
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Gmail : aperçu exact */}
              {mailOpen && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400 mb-2">
                    Aperçu exact du mail {preview.loading && <span className="normal-case font-semibold text-gray-400">· mise à jour…</span>}
                  </p>
                  {preview.data ? (
                    <div className="rounded-xl border border-gray-200 overflow-hidden">
                      <div className="bg-gray-50 border-b border-gray-200 px-4 py-2.5 text-[12.5px] space-y-0.5">
                        <p><span className="text-gray-400 w-12 inline-block">De</span> IP5 Énergie &lt;contact@ip5energie.com&gt;</p>
                        <p><span className="text-gray-400 w-12 inline-block">À</span> {preview.data.to || "—"}</p>
                        <p><span className="text-gray-400 w-12 inline-block">Objet</span> <b className="text-gray-900">{preview.data.subject || "(sans objet)"}</b></p>
                        {(preview.data.attachmentNames.length > 0 || (!tpl && files.length > 0)) && (
                          <p>
                            <span className="text-gray-400 w-12 inline-block">📎</span> {[...preview.data.attachmentNames, ...(!tpl ? files.map((f) => f.name) : [])].join(", ")}
                          </p>
                        )}
                      </div>
                      <iframe title="Aperçu du mail" srcDoc={preview.data.html} sandbox="" className="w-full h-[480px] bg-white" />
                    </div>
                  ) : (
                    <p className="text-[13px] text-gray-400 rounded-xl border border-dashed border-gray-200 px-4 py-6 text-center">
                      {preview.error || (tpl ? "Chargement de l'aperçu…" : "Écrivez un objet et un message : l'aperçu exact s'affiche ici.")}
                    </p>
                  )}
                </div>
              )}

              {/* SMS */}
              {smsOpen && (
                <div className="space-y-2">
                  <textarea
                    value={smsText}
                    onChange={(e) => setSmsText(e.target.value)}
                    rows={6}
                    maxLength={480}
                    placeholder="Votre SMS…"
                    className="w-full text-[14px] bg-white text-gray-900 border border-gray-300 rounded-xl px-3 py-2 resize-y"
                  />
                  <p className="text-[11.5px] text-gray-500">
                    {smsText.length} / 480 caractères · environ {Math.max(1, Math.ceil(smsText.length / 153))} SMS facturé{smsText.length > 160 ? "s" : ""}
                  </p>
                  {smsText.trim() && (
                    <div className="rounded-2xl bg-gray-100 p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400 mb-2">Ce que le client recevra</p>
                      <div className="max-w-[80%] rounded-2xl rounded-bl-sm bg-white shadow-sm px-3.5 py-2.5 text-[14px] text-gray-900 whitespace-pre-wrap break-words">{smsText.trim()}</div>
                    </div>
                  )}
                </div>
              )}

              {/* WhatsApp */}
              {waOpen && (
                <div className="space-y-2">
                  <textarea
                    value={waText}
                    onChange={(e) => setWaText(e.target.value)}
                    rows={6}
                    placeholder="Écrivez votre message WhatsApp…"
                    className="w-full text-[14px] bg-white text-gray-900 border border-gray-300 rounded-xl px-3 py-2 resize-y"
                  />
                  {waText.trim() && (
                    <div className="rounded-2xl bg-[#efeae2] p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-2">Aperçu WhatsApp</p>
                      <div className="ml-auto max-w-[80%] rounded-2xl rounded-br-sm bg-[#d9fdd3] shadow-sm px-3.5 py-2.5 text-[14px] text-gray-900 whitespace-pre-wrap break-words">{waText.trim()}</div>
                    </div>
                  )}
                  <p className="text-[11.5px] text-gray-500">WhatsApp s'ouvre avec le message déjà écrit : il ne reste qu'à appuyer sur Envoyer là-bas.</p>
                </div>
              )}
            </div>

            {/* Bouton d'envoi, toujours visible */}
            <div className="border-t border-[#eceef3] px-5 py-3 bg-white">
              {mailOpen && mailMsg && <p className={`text-xs mb-1.5 ${mailMsg.ok ? "text-green-700" : "text-red-600"}`}>{mailMsg.text}</p>}
              {smsOpen && smsMsg && <p className={`text-xs mb-1.5 ${smsMsg.ok ? "text-green-700" : "text-red-600"}`}>{smsMsg.text}</p>}
              {mailOpen && (
                <button onClick={sendMail} disabled={mailBusy} className="w-full text-[14px] font-bold text-white bg-[#1f4b7f] hover:bg-[#173a5e] disabled:opacity-50 rounded-xl py-2.5">
                  {mailBusy ? "Envoi…" : tpl ? `Envoyer « ${templates.find((t) => t.key === tpl)?.name ?? tpl} »` : "Envoyer le mail"}
                </button>
              )}
              {smsOpen && (
                <button onClick={sendSms} disabled={smsBusy || !smsText.trim()} className="w-full text-[14px] font-bold text-white bg-[#c8102e] disabled:opacity-50 rounded-xl py-2.5">
                  {smsBusy ? "Envoi…" : "Envoyer le SMS"}
                </button>
              )}
              {waOpen && (
                <button onClick={openWhatsApp} disabled={!waText.trim()} className="w-full text-[14px] font-bold text-white bg-green-600 hover:bg-green-700 disabled:opacity-50 rounded-xl py-2.5">
                  Ouvrir WhatsApp avec ce message
                </button>
              )}
            </div>
          </div>
        )}

        {/* ── Discussion ──────────────────────────────────────────────────── */}
        {!composing && lead && (
          <>
            {/* Appli du téléphone : la même conversation que sur la fiche du client. */}
            {appli ? (
              <Fil key={lead.id} lead={lead} email={email} />
            ) : (
              <>
                <Discussion key={lead.id} lead={lead} email={email} tab={tab} canIa={canIa} />
                <Composeur key={`c-${lead.id}`} onEnvoyer={envoyer} canIa={canIa} zoneRef={zoneRef} />
              </>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
