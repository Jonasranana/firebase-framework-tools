import type { LeadNote } from "@/lib/crm";

// ─────────────────────────────────────────────────────────────────────────
// Ce qui est parti vers le client, ou venu de lui (WhatsApp, mail, SMS), lu dans l'historique de la fiche. Montré en grand
// parmi les commentaires, avec la photo de la personne et le logo collé en bas à droite (Jonas, 30/12) : components/PhotoAuteur.tsx.
// ─────────────────────────────────────────────────────────────────────────
export type Canal = "whatsapp" | "gmail" | "sms";
export type Envoi = { canal: Canal; recu?: boolean; /** « WhatsApp envoyé », « Mail reçu »… */ titre: string; /** Objet du mail. */ objet?: string; texte: string };

const dansGuillemets = (t: string) => t.match(/«\s*([\s\S]*?)\s*»\s*(?:\(📎[^)]*\))?\s*$/)?.[1] ?? t.match(/«\s*([\s\S]*?)\s*»/)?.[1] ?? "";
const sansEmoji = (t: string) => t.replace(/^[^A-Za-zÀ-ÿ0-9«]+/, "").trim();

export function envoiDe(n: LeadNote): Envoi | null {
  const t = n.text ?? "";
  if (n.kind === "mail") {
    const m = t.match(/^(📤|📥)\s*Mail (?:envoyé|reçu)\s*—\s*([^\n]*)\n?([\s\S]*)$/);
    return m && { canal: "gmail", recu: m[1] === "📥", titre: m[1] === "📥" ? "Mail reçu" : "Mail envoyé", objet: m[2].trim(), texte: m[3].trim() };
  }
  if (n.kind !== "message") return null;
  if (/^✉️\s*Mail envoyé/.test(t)) return { canal: "gmail", titre: "Mail envoyé", objet: dansGuillemets(t), texte: t.match(/\((📎[^)]*)\)\s*$/)?.[1] ?? "" };
  if (/^⭐ Demande d'avis Google envoyée automatiquement/.test(t)) return { canal: /mail/i.test(t) ? "gmail" : "sms", titre: /mail/i.test(t) ? "Mail envoyé" : "SMS envoyé", texte: "Demande d'avis Google" };
  if (/parrainage proposé/i.test(t)) return { canal: /whatsapp/i.test(t) ? "whatsapp" : "sms", titre: /whatsapp/i.test(t) ? "WhatsApp envoyé" : "SMS envoyé", texte: "Parrainage proposé" };
  if (/whatsapp/i.test(t) && n.by !== "automation") {
    if (/avis google/i.test(t)) return { canal: "whatsapp", titre: "WhatsApp envoyé", texte: "Demande d'avis Google" };
    const mot = dansGuillemets(t);
    return mot ? { canal: "whatsapp", titre: "WhatsApp envoyé", texte: mot } : { canal: "whatsapp", titre: "WhatsApp ouvert", texte: "Conversation ouverte" };
  }
  if (/^💬\s*SMS/.test(t)) return { canal: "sms", titre: "SMS envoyé", texte: dansGuillemets(t).replace(/^./, (c) => c.toUpperCase()) || sansEmoji(t) };
  return null;
}

const DEUX_HEURES = 7200000;
/** Un mail envoyé depuis le CRM est écrit deux fois : par la personne (l'objet), puis par la boîte contact@ (le mail
 *  entier). Une seule bulle : le mail entier, au nom de la personne. */
export function reunirMails(notes: LeadNote[]): LeadNote[] {
  const entiers = notes.filter((n) => n.kind === "mail" && n.text.startsWith("📤"));
  if (!entiers.length) return notes;
  const pris = new Map<string, LeadNote>();
  const retires = new Set<string>();
  for (const n of notes) {
    if (n.kind !== "message") continue;
    const e = envoiDe(n);
    if (e?.canal !== "gmail" || !e.objet) continue;
    const m = entiers.find((x) => !pris.has(x.id) && envoiDe(x)?.objet === e.objet && Math.abs(Date.parse(x.at) - Date.parse(n.at)) < DEUX_HEURES);
    if (m) {
      pris.set(m.id, n);
      retires.add(n.id);
    }
  }
  return pris.size ? notes.filter((n) => !retires.has(n.id)).map((n) => (pris.has(n.id) ? { ...n, by: pris.get(n.id)!.by } : n)) : notes;
}
