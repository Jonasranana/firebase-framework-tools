import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import LeadChat, { type MailPreview } from "@/pages/LeadChat";
import { LeadSheet, callFn, modifierClient, newId, patchLead } from "@/pages/LeadsCRM";
import { useLeads, useTrashedLeads } from "@/lib/crmStore";
import { crmFirestore } from "@/lib/crmDb";
import { chrono } from "@/lib/chrono";
import { CRM_LEADS_COLLECTION, LEADS_BOARD_ID, leadFromDoc, type Lead, type LeadNote } from "@/lib/crm";
import { allerPage, noterRecent, ouvrirClient, tableauAffiche, type DemandeClient } from "@/lib/ficheClient";
import { useRetour } from "@/lib/telephone";
import { useIsMobile } from "@/hooks/use-mobile";
import FicheTel from "@/components/appli/Fiche";
import { useColumnsConfig } from "@/lib/crmColumnsConfig";

// La fiche et la bulle d'un client, affichées par-dessus n'importe quelle page du CRM.
// Un seul endroit pour tout le monde (voir lib/ficheClient.ts) : ouvrir un client ne fait plus
// quitter la page, et le tableau derrière n'est pas redessiné (c'est ce qui rendait la bulle lente).
const demandeDepart = (): DemandeClient | null => {
  try {
    const id = sessionStorage.getItem("crm-open-lead");
    if (!id) return null;
    const bulle = sessionStorage.getItem("crm-open-bulle") === "1";
    sessionStorage.removeItem("crm-open-lead");
    sessionStorage.removeItem("crm-open-bulle");
    return { id, bulle };
  } catch {
    return null;
  }
};

export default function ClientHote({ email }: { email: string }) {
  const appli = useIsMobile();
  const [depart] = useState(demandeDepart);
  // Appli du téléphone : la fiche de l'appli. Le dossier complet et la bulle s'ouvrent par-dessus, et on y revient en les fermant.
  // « bulle » : la fiche, sur ses commentaires. Écrire un mail ou un SMS reste une page à part.
  const simple = (d: DemandeClient) => appli && !d.complete && !d.mail && !d.echanges;
  const [fiche, setFiche] = useState<DemandeClient | null>(depart && simple(depart) ? depart : null);
  const [demande, setDemande] = useState<DemandeClient | null>(depart && !simple(depart) ? depart : null);
  const [message, setMessage] = useState("");
  // Les fiches ne sont lues qu'à partir du premier client ouvert (rien à charger sur les autres pages).
  const [pret, setPret] = useState(!!demande);
  const simpleRef = useRef(simple);
  simpleRef.current = simple;
  useEffect(() => {
    if (demande) setPret(true);
  }, [demande]);
  useEffect(() => {
    const ouvrir = (e: Event) => {
      const d = (e as CustomEvent<DemandeClient>).detail;
      if (!d?.id) return;
      setMessage("");
      if (!d.bulle) chrono.debut("ouverture-fiche");
      if (simpleRef.current(d)) {
        setDemande(null);
        return setFiche(d);
      }
      setDemande(d);
    };
    const aller = () => (setDemande(null), setFiche(null));
    window.addEventListener("crm-client", ouvrir);
    window.addEventListener("crm-aller", aller);
    return () => {
      window.removeEventListener("crm-client", ouvrir);
      window.removeEventListener("crm-aller", aller);
    };
  }, []);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 6000);
    return () => clearTimeout(t);
  }, [message]);
  return (
    <>
      {fiche && <ClientOuvert simple email={email} demande={fiche} setDemande={setFiche} setMessage={setMessage} />}
      {(pret || demande) && <ClientOuvert email={email} demande={demande} setDemande={setDemande} setMessage={setMessage} />}
      {message && (
        <div role="status" className="fixed bottom-5 left-1/2 z-[70] -translate-x-1/2 rounded-xl bg-[#1f2430] px-4 py-2.5 text-sm font-semibold text-white shadow-xl" dir="ltr">
          {message}
        </div>
      )}
    </>
  );
}

function ClientOuvert({ simple, email, demande, setDemande, setMessage }: { simple?: boolean; email: string; demande: DemandeClient | null; setDemande: (d: DemandeClient | null) => void; setMessage: (m: string) => void }) {
  const { data, error, partiel } = useLeads();
  const { data: corbeille } = useTrashedLeads();
  // Fiche pas encore arrivée dans la liste (lien d'un mail, téléphone) : lue seule, tout de suite.
  const [seule, setSeule] = useState<Lead | null>(null);
  const fermer = useCallback(() => setDemande(null), [setDemande]);
  useRetour(!!demande && !simple, fermer);
  useEffect(() => {
    if (error) setMessage(error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  const id = demande?.id ?? "";
  const dansListe = id ? data?.find((l) => l.id === id) ?? null : null;
  const trouve = dansListe ?? (seule?.id === id ? seule : null);
  // Étiquettes et colonnes du bon tableau : client de Pac Pac ouvert depuis une page sans tableau, les
  // réglages de Pac Pac sont chargés ici (colonnes d'argent comprises : cachées selon le compte).
  // Client d'un autre tableau que celui à l'écran : on va d'abord sur le sien.
  const board = trouve ? trouve.board || LEADS_BOARD_ID : "";
  const [affiche, setAffiche] = useState(tableauAffiche);
  useEffect(() => {
    const f = () => setAffiche(tableauAffiche());
    f();
    window.addEventListener("crm-tableau", f);
    return () => window.removeEventListener("crm-tableau", f);
  }, []);
  const [pretes, setPretes] = useState(0);
  const direct = !!board && affiche === board;
  const charger = !!demande && !direct && affiche === null && (!board || board === LEADS_BOARD_ID);
  const lead = trouve && (direct || (charger && pretes > 0)) ? trouve : null;
  useEffect(() => {
    if (!board || !demande || direct || charger) return;
    allerPage("leads", "", board);
    setDemande({ ...demande });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, direct, charger]);

  useEffect(() => {
    if (!id || dansListe) return;
    if (corbeille?.some((l) => l.id === id)) {
      setMessage("Cette fiche est dans la corbeille : elle se restaure depuis « Archives ».");
      setDemande(null);
      return;
    }
    let fini = false;
    crmFirestore()
      .then(({ m, db }) => m.getDoc(m.doc(db, CRM_LEADS_COLLECTION, id)))
      .then((s: any) => {
        if (fini) return;
        const l = s.exists() ? leadFromDoc(s.id, s.data()) : null;
        if (l && !l.deletedAt) return setSeule(l);
        if (data && !partiel) {
          setMessage(l ? "Cette fiche est dans la corbeille : elle se restaure depuis « Archives »." : "Cette fiche n'existe plus dans le CRM.");
          setDemande(null);
        }
      })
      .catch(() => {});
    return () => {
      fini = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, !!dansListe, !!data, partiel]);

  useEffect(() => {
    if (!lead) return;
    noterRecent(lead.id);
    if (!demande?.bulle) chrono.fin("ouverture-fiche");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead?.id, demande?.bulle]);

  // Ouvrir la bulle = lire le mail reçu : le repère « Réponse » disparaît du tableau (la fiche le fait déjà).
  useEffect(() => {
    if (demande?.bulle && lead?.mailNonLu) patchLead(lead.id, email, { mailNonLu: false }).catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demande?.bulle, lead?.id, lead?.mailNonLu]);

  if (simple)
    return (
      <>
        {charger && <ReglagesPacPac email={email} onPretes={setPretes} />}
        {lead && <FicheTel key={lead.id} lead={lead} email={email} commentaires={demande?.bulle} demande={demande} onFermer={fermer} />}
      </>
    );
  return (
    <>
      {charger && <ReglagesPacPac email={email} onPretes={setPretes} />}
      <LeadChat
        lead={demande?.bulle ? lead : null}
        ecrireMail={!!demande?.mail}
        preparer={!!demande}
        email={email}
        onClose={fermer}
        onSend={async (leadId, text) => {
          await callFn("postUpdate", { kind: "lead", id: leadId, text });
        }}
        onMail={(leadId, adresse) => modifierClient(lead ?? undefined, leadId, { email: adresse }, email)}
        onSendMail={async (leadId, mail) => {
          await callFn("sendLeadMessage", { leadId, channel: "mail", template: mail.template, subject: mail.subject, body: mail.body, files: mail.files?.map((f) => ({ name: f.name, type: f.type, data: f.data })) });
        }}
        onSendSms={async (leadId, text) => {
          await callFn("sendLeadMessage", { leadId, channel: "sms", text });
        }}
        onLoadBalance={() => callFn<{ balance: number; currency: string }>("getTwilioBalance")}
        onLogWhatsApp={async (leadId, text) => {
          const { m } = await crmFirestore();
          await patchLead(leadId, email, {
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
        onPreviewMail={(leadId, mail) => callFn<MailPreview>("previewLeadMessage", { leadId, ...mail })}
        onOpenFiche={(leadId) => ouvrirClient(leadId)}
      />
      <LeadSheet lead={demande && !demande.bulle ? lead : null} creating={false} focusUpdates={demande?.updates} email={email} onClose={fermer} />
    </>
  );
}

// Réglages de Pac Pac (étiquettes, colonnes) pour les écrans sans tableau.
export function ReglagesPacPac({ email, onPretes }: { email: string; onPretes: (version: number) => void }) {
  const { version, ready } = useColumnsConfig(email, LEADS_BOARD_ID);
  useLayoutEffect(() => onPretes(ready ? version + 1 : 0), [ready, version]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
