import type { Lead } from "@/lib/crm";

// ─────────────────────────────────────────────────────────────────────────
// Parrainage : la prime, le code et le lien personnel d'un client. Mêmes règles que functions/parrainageSms.js.
// Le lien court (client/public/parrainage) montre une belle image dans WhatsApp, puis ouvre /pac avec le code du parrain.
// ─────────────────────────────────────────────────────────────────────────
export const PRIME_PARRAIN = 100;
// Fiches créées par un script (« led_… », « fb_… ») : leur début est le même pour toutes, le code vient donc de tout l'identifiant.
const court = (id: string) => {
  if (!id.includes("_")) return id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 5).toUpperCase();
  let h = 5381;
  for (const c of id) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  return h.toString(36).toUpperCase().padStart(7, "0");
};
export const codeParrain = (l: Pick<Lead, "id" | "fields">) => String(l.fields?.codeParrain || `P${court(l.id)}`);
export const lienParrain = (l: Pick<Lead, "id" | "fields">) => `https://ip5energie.fr/parrainage?c=${encodeURIComponent(codeParrain(l))}`;
/** Dernière proposition de parrainage (SMS ou WhatsApp), ou vide. */
export const parrainagePropose = (l: Lead) =>
  (l.notes ?? [])
    .filter((n) => /Parrainage proposé/.test(n.text ?? ""))
    .map((n) => n.at)
    .sort()
    .pop() ?? "";
