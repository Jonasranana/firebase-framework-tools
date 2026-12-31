import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Bell, CheckCheck, ChevronRight, Settings2 } from "lucide-react";
import { PhotoNotif } from "@/components/PhotoAuteur";
import FeuilleBas from "@/components/FeuilleBas";
import ReglagesNotifs from "@/components/ReglagesNotifs";
import { Attente } from "@/components/appli/Ecran";
import { BoutonChercher } from "@/components/appli/Chercher";
import PagesTel, { type PageTel } from "@/components/appli/Pages";
import { ListeTel, PasAvant, Section, jourCourt } from "@/components/appli/Morceaux";
import { ASSISTANT } from "@/lib/assistant";
import { aParis, type Lead } from "@/lib/crm";
import { vibrer } from "@/lib/telephone";
import { markAllNotifsRead, markNotifRead, useNotifs, type CrmNotif } from "@/lib/crmNotifs";
import { pushStatus, pushSupport } from "@/lib/crmPush";
import { useLeads } from "@/lib/crmStore";
import { teinte } from "@/lib/etiquetteTel";
import { aRappelerLa } from "@/lib/fileAppel";
import { pasAvant, ymdOf } from "@/lib/rappel";

// Notifications de l'appli : ce qu'il reste à voir, puis « Déjà vu ». Des cartes toutes de la même taille, la photo à gauche, le nom puis l'heure (maquette 2 choisie par Jonas, 31/12), sans bouton
// (Jonas, 29/12 : « c'est juste une notification ») ; on touche, le client s'ouvre.
// La photo de la personne avec le dessin du type collé dessus (PhotoNotif), sinon le dessin seul.
// Un dessin et une couleur par type : les mêmes dessins que partout (Dessins.tsx, DESSIN_NOTIF).
const TYPES: Record<string, { nom: string; onglet: string; hex: string }> = {
  leads: { nom: "Nouveau lead", onglet: "Leads", hex: "#4a63d3" },
  mails: { nom: "Mail reçu", onglet: "Mails", hex: "#c5221f" },
  messages: { nom: "Commentaire", onglet: "Commentaires", hex: "#3576b5" },
  whatsapp: { nom: "WhatsApp envoyé", onglet: "WhatsApp", hex: "#15883e" },
  tags: { nom: "Pour vous", onglet: "Pour vous", hex: "#7c3aed" },
  rappels: { nom: "Rappel", onglet: "Rappels", hex: "#b45309" },
  claude: { nom: ASSISTANT, onglet: ASSISTANT, hex: "#a8481a" },
  demande: { nom: `Question pour ${ASSISTANT}`, onglet: "À répondre", hex: "#a8481a" },
  planning: { nom: "Planning", onglet: "Planning", hex: "#0e7490" },
};
const INFO = { nom: "Info", onglet: "Info", hex: "#64748b" };
const EMOJI = new RegExp("^(?:\\p{Extended_Pictographic}[\\uFE0F\\u200D]*)+\\s*", "u");
const sansEmoji = (t: string) => t.replace(EMOJI, "") || t;
const heure = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
/** Le jour et l'heure d'arrivée, toujours les deux (Jonas, 31/12) : « Auj. 9:12 », « Hier 17:42 », « Lun. 28 · 17:42 ». */
const quand = (iso: string) => {
  const j = jourCourt(ymdOf(aParis(iso)));
  return `${j}${/^(Auj\.|Hier)$/.test(j) ? "" : " ·"} ${heure(iso)}`;
};

/** Le client d'abord, puis ce qui s'est passé : « Carole : Martine Leroy » → Martine Leroy, « Carole : … ». */
const lire = (n: CrmNotif, l?: Lead): { nom: string; texte: string; type?: string } => {
  const titre = sansEmoji(n.title);
  // « Carole a envoyé 5 WhatsApp » : la notification peut parler de plusieurs clients. Le nombre passe à côté du type.
  const wa = n.kind === "whatsapp" && /^(.+?) a envoyé (\d+|un) WhatsApp$/.exec(titre);
  if (wa) return { nom: wa[1], texte: n.body, type: wa[2] === "un" ? undefined : `${wa[2]} WhatsApp envoyés` };
  if (n.kind === "whatsapp" || !l?.name) return { nom: titre.replace(/ a écrit un mail$/, ""), texte: n.body };
  if (n.kind === "messages") return { nom: l.name, texte: `${titre.split(/ (?:—|:) /)[0]} : ${n.body}` };
  if (n.kind === "tags") return { nom: l.name, texte: `${titre.split(" — ")[0]} : ${n.body}` };
  if (n.kind === "demande") return { nom: l.name, texte: n.body };
  if (n.kind === "claude") return { nom: l.name, texte: `${/répondu/.test(titre) ? "Sa réponse" : "Question"} : ${n.body}` };
  return { nom: l.name, texte: n.body };
};

export default function NotifsTel({ email, onOuvrir }: { email: string; onOuvrir: (n: CrmNotif) => void }) {
  const { items, unread, loaded } = useNotifs();
  const { data: leads } = useLeads();
  const parId = useMemo(() => new Map((leads ?? []).map((l) => [l.id, l])), [leads]);
  const [page, setPage] = useState("tout");
  const support = pushSupport();
  const [actives, setActives] = useState(true);
  const [reglages, setReglages] = useState(false);
  useEffect(() => {
    if (support === "ok") pushStatus().then((s) => setActives(s.enabled)).catch(() => {});
  }, [support]);

  const vu = (n: CrmNotif) => {
    if (!n.read) void markNotifRead(n.id);
  };
  /** Une notification : toujours la même taille, rien à y faire que la toucher pour ouvrir le client (Jonas, 29/12). */
  const ligne = (n: CrmNotif) => {
    const l = parId.get(n.leadId);
    const t = TYPES[n.kind] ?? INFO;
    const { nom, texte, type } = lire(n, l);
    // Le client a choisi son heure : pas de « Appelez-le maintenant » à côté de « Pas avant 10h ».
    const attendre = !!l && n.kind !== "messages" && n.kind !== "tags" && !!pasAvant(l);
    return (
      <li key={n.id} className="tel-l tel-notif" data-notif={n.kind} data-lumiere={!n.read && n.kind === "rappels" && l && aRappelerLa(l) ? "" : undefined}>
        <button type="button" className="ouvre" onClick={() => (vu(n), onOuvrir(n))} aria-label={`Ouvrir ${nom}`} />
        <div className="qui">
          <PhotoNotif n={n} client={l?.name} taille={52} />
          <div>
            <div className="haut">
              <b>{nom}</b>
              <time dateTime={n.at}>{quand(n.at)}</time>
            </div>
            <small className="type" style={teinte(t.hex) as CSSProperties}>
              <strong>{type || t.nom}</strong>
              {attendre && <PasAvant l={l!} />}
            </small>
            <span className="txt">{attendre && /^Appelez/.test(texte) ? "Le client a choisi cette heure." : texte}</span>
          </div>
        </div>
      </li>
    );
  };

  const contenu = (k: string) => {
    const tous = k === "tout" ? items : items.filter((n) => n.kind === k);
    const aVoir = tous.filter((n) => !n.read);
    const vus = tous.filter((n) => n.read);
    return (
      <>
        {support !== "unsupported" && !actives && (
          <button type="button" onClick={() => setReglages(true)} className="tel-gros" style={{ justifyContent: "flex-start", marginTop: 12 }}>
            <Bell size={22} className="shrink-0" /> <span style={{ flex: 1, textAlign: "left" }}>Recevoir les notifications</span> <ChevronRight size={19} />
          </button>
        )}
        {k === "tout" && unread > 0 && (
          <button type="button" data-tout-lu="" onClick={() => (vibrer(14), void markAllNotifsRead())} className="tel-gros doux" style={{ marginTop: 12 }}>
            <CheckCheck size={21} strokeWidth={2.3} /> Tout marquer comme lu
          </button>
        )}
        {!loaded && <Attente />}
        {loaded && !tous.length && <p className="tel-rien">Rien pour l'instant.</p>}
        {aVoir.length > 0 && (
          <>
            <Section
              nombre={aVoir.length}
            >
              À voir
            </Section>
            <ListeTel liste={aVoir} ligne={ligne} />
          </>
        )}
        {vus.length > 0 && (
          <>
            <Section>Déjà vu</Section>
            <ListeTel liste={vus} ligne={ligne} />
          </>
        )}
        {support !== "unsupported" && (
          <button type="button" onClick={() => setReglages(true)} className="tel-rang" style={{ marginTop: 14 }}>
            <Settings2 size={22} strokeWidth={1.9} />
            <span>Réglages des notifications</span>
            <ChevronRight size={19} strokeWidth={2.2} />
          </button>
        )}
      </>
    );
  };
  const pages: PageTel[] = useMemo(() => [{ k: "tout", t: "Tout" }, ...Object.keys(TYPES).filter((k) => items.some((n) => n.kind === k)).map((k) => ({ k, t: TYPES[k].onglet }))].map((p) => ({ ...p, contenu: () => contenu(p.k) })), [items, loaded, actives, unread, parId]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <PagesTel nom="Notifications" titre="Notifications" couche droite={<BoutonChercher email={email} />} pages={pages} page={pages.some((p) => p.k === page) ? page : "tout"} onPage={setPage} />
      {reglages && (
        <FeuilleBas titre="Notifications" sousTitre="Sur ce téléphone" onFermer={() => setReglages(false)}>
          <div className="tel-reglages">
            <ReglagesNotifs email={email} onChange={setActives} />
          </div>
        </FeuilleBas>
      )}
    </>
  );
}
