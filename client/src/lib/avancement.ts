import { isSigne } from "@/lib/chantiers";
import { LEADS_BOARD_ID, statusInfo, type Lead } from "@/lib/crm";
import { REQUIRED_LEAD_DOCS } from "@/lib/crmDocs";
import { nomEtiquette, sansAccent } from "@/lib/etiquetteTel";
import { estEngage, estPerdu } from "@/lib/fileAppel";
import { estBets } from "@/lib/ficheClient";
import { aAccueillir, aWhatsApp, estInstalle, type CleMot } from "@/lib/motsWhatsApp";
import { datePoseOf, dateVtOf, prochainesEtapes, suiviOf } from "@/lib/suiviPraimy";

// ─────────────────────────────────────────────────────────────────────────
// Où en est ce client, et la prochaine chose à faire (fiche de l'appli, Jonas, 29/12). Rien n'est enregistré : tout se
// lit dans l'étiquette, les papiers reçus, l'avancement PRAIMY et les dates de chantier. Une étape faite entraîne celles
// d'avant (un devis signé veut dire que l'appel et les papiers sont faits).
// ─────────────────────────────────────────────────────────────────────────
export const ETAPES_CLIENT = ["Appel", "Documents", "Devis", "Signé", "Posé"] as const;
export type AFaire = {
  t: string;
  /** Le petit mot WhatsApp à envoyer, une feuille à ouvrir, ou rien (le bouton Appeler est juste dessous). */
  mot?: CleMot;
  feuille?: "chantier" | "documents";
  bouton?: string;
};
export type Avancement = { /** Nombre d'étapes faites, de 0 à 5. */ faites: number; suite: AFaire | null };

const manqueDe = (l: Lead) => REQUIRED_LEAD_DOCS.filter((c) => !(l.docCats ?? []).includes(c));
const NOMS: Record<string, string> = { "Avis d'imposition": "l'avis d'imposition", "Pièce d'identité": "la pièce d'identité", "Facture énergie": "la facture d'énergie" };
const deja = (l: Lead, titre: string) => (l.notes ?? []).some((n) => n.kind === "message" && n.text.includes(titre));

/** null : pas de parcours à montrer (client perdu, dossier BETS, autre tableau, ancien client LED pas encore intéressé). */
export function avancementDe(l: Lead): Avancement | null {
  if ((l.board || LEADS_BOARD_ID) !== LEADS_BOARD_ID || estPerdu(l) || estBets(l)) return null;
  const e = sansAccent(nomEtiquette(statusInfo(l.status).label));
  const suivi = suiviOf(l);
  const pipeline = String(l.fields.pipeline ?? "");
  const pose = estInstalle(l) || suivi.includes("installe");
  const signe = pose || isSigne(l) || suivi.includes("propal_signee") || pipeline === "Pose programmée" || /^installation/.test(e) || !!datePoseOf(l);
  const devis = signe || suivi.includes("propal_envoyee") || /^devis envoye/.test(e);
  const manque = manqueDe(l);
  const papiers = devis || !manque.length || /documents recus|papiers recus/.test(e);
  const appel = papiers || estEngage(l) || !!dateVtOf(l);
  if (l.group === "led_anciens" && !appel) return null;
  const faites = pose ? 5 : signe ? 4 : devis ? 3 : papiers ? 2 : appel ? 1 : 0;
  const wa = aWhatsApp(l.phone);

  const suite = (): AFaire | null => {
    if (faites === 0) {
      if (aAccueillir(l)) return { t: "Message de bienvenue", mot: "bienvenue", bouton: "Envoyer" };
      if (/^pas repondu|^a retenter|sans reponse/.test(e)) return wa ? { t: "Lui écrire : pas réussi à le joindre", mot: "injoignable", bouton: "Écrire" } : { t: "Réessayer de l'appeler" };
      // Un rappel est posé : la carte juste dessous le dit déjà.
      return l.rappelLe ? null : { t: "L'appeler" };
    }
    if (faites === 1) {
      const t = manque.length === 1 ? NOMS[manque[0]] ?? manque[0] : manque.length === REQUIRED_LEAD_DOCS.length ? "ses documents" : `${manque.length} documents`;
      return wa ? { t: `${deja(l, "Demander les documents") ? "Redemander" : "Demander"} ${t}`, mot: "documents", bouton: "Demander" } : { t: `Demander ${t}`, feuille: "documents", bouton: "Voir" };
    }
    if (faites === 2) return { t: "Préparer son devis", feuille: "documents", bouton: "Documents" };
    if (faites === 3) return wa ? { t: "Relancer pour la signature", mot: "proposition", bouton: "Écrire" } : { t: "Relancer pour la signature" };
    if (faites === 4) {
      if (datePoseOf(l)) return { t: "Suivre la pose", feuille: "chantier", bouton: "Dates" };
      // Signé d'après l'étiquette seulement : le suivi PRAIMY ne le sait pas encore.
      const p = prochainesEtapes({ ...l, fields: { ...l.fields, suiviPraimy: [...suivi, "propal_envoyee", "propal_signee"].join(",") } })[0];
      return /programmer/i.test(p) ? { t: p, feuille: "chantier", bouton: "Dates" } : { t: p };
    }
    return null;
  };
  return { faites, suite: suite() };
}
