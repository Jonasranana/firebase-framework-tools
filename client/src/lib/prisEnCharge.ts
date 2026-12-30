import { crmFirestore } from "@/lib/crmDb";
import { CRM_LEADS_COLLECTION, type Lead } from "@/lib/crm";

// ─────────────────────────────────────────────────────────────────────────
// « Je m'en occupe » (Jonas, 30/12) : une personne prend un nouveau lead, les autres le voient et ne l'appellent pas en
// double. Au bout de 30 minutes sans réponse notée, le lead revient chez tout le monde : il ne se perd jamais.
// fields.prisPar = e-mail, fields.prisLe = date. La relance au bout de 10 minutes : functions/relanceLead.js.
// ─────────────────────────────────────────────────────────────────────────
export const GARDE = 30 * 60000;
export const aPrendre = (l: Lead) => l.status === "nouveau_lead" && (l.board || "leads") === "leads" && !l.deletedAt;
/** E-mail de la personne qui s'en occupe en ce moment, ou vide. */
export const prisPar = (l: Lead, now = Date.now()) => {
  const t = Date.parse(l.fields.prisLe ?? "");
  return aPrendre(l) && l.fields.prisPar && t && now - t < GARDE ? String(l.fields.prisPar) : "";
};

/** Prend le lead, sauf si quelqu'un vient de le faire : renvoie alors son e-mail. */
export async function prendre(id: string, email: string): Promise<string> {
  const { m, db } = await crmFirestore();
  const ref = m.doc(db, CRM_LEADS_COLLECTION, id);
  return m.runTransaction(db, async (t: any) => {
    const d = (await t.get(ref)).data();
    const deja = d && d.fields?.prisPar !== email && Date.now() - (Date.parse(d.fields?.prisLe ?? "") || 0) < GARDE ? String(d.fields.prisPar ?? "") : "";
    if (!d || deja) return deja;
    t.update(ref, { "fields.prisPar": email, "fields.prisLe": new Date().toISOString(), updatedAt: m.serverTimestamp(), updatedBy: email });
    return "";
  });
}
/** Lien « Je m'en occupe » d'une notification (&prendre=1) : gardé jusqu'à l'ouverture de la fiche. */
export const DEPUIS_NOTIF = "crm-prendre";
