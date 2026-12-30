import { useEffect } from "react";
import { noterMot } from "@/components/appli/actions";
import { whatsappHref } from "@/lib/crm";
import { fichesChargees } from "@/lib/crmStore";
import { vientDEtreNote } from "@/lib/whatsapp";

// ─────────────────────────────────────────────────────────────────────────
// Chaque WhatsApp ouvert depuis le CRM s'écrit dans les commentaires du client, au nom de la personne (Jonas, 30/12), sur
// téléphone et sur ordinateur. Posé une fois : un nouveau lien wa.me vers un client est noté sans rien faire de plus
// (`data-wa-client` : sa fiche, sinon elle est retrouvée par le numéro ; `data-wa-titre` : un nom court au lieu du texte).
// L'équipe est prévenue par functions/whatsappNotif.js. On sait que WhatsApp s'est ouvert, pas que le message est parti.
// ─────────────────────────────────────────────────────────────────────────
export default function SuiviWhatsApp({ email }: { email: string }) {
  useEffect(() => {
    const clic = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="https://wa.me/"]') as HTMLAnchorElement | null;
      if (!a || "sansNote" in a.dataset) return;
      const { waClient, waTitre } = a.dataset;
      const u = new URL(a.href);
      const vers = `https://wa.me${u.pathname}`;
      if (vers === "https://wa.me/") return;
      // Après le bouton lui-même : un message déjà écrit se note avec son nom (noterMot).
      setTimeout(() => {
        const l = fichesChargees().filter((x) => (waClient ? x.id === waClient : whatsappHref(x.phone) === vers));
        if (!l.length || l.some((x) => vientDEtreNote(x.id))) return;
        const texte = waTitre || (u.searchParams.get("text") ?? "").trim().slice(0, 300);
        void noterMot(l[0], { trace: `💬 WhatsApp : ${texte ? `« ${texte} »` : "conversation ouverte"}` }, email);
      }, 0);
    };
    window.addEventListener("click", clic, true);
    return () => window.removeEventListener("click", clic, true);
  }, [email]);
  return null;
}
