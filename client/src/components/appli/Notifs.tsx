import imgInfo from "@/assets/notifs/info.svg";
import imgLeads from "@/assets/notifs/leads.svg";
import imgMessages from "@/assets/notifs/messages.svg";
import imgPlanning from "@/assets/notifs/planning.svg";
import imgRappels from "@/assets/notifs/rappels.svg";
import imgTags from "@/assets/notifs/tags.svg";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { AlarmClock, AtSign, Bell, CalendarDays, ChevronRight, MessageCircle, Reply, Settings2, UserPlus, type LucideIcon } from "lucide-react";
import FeuilleBas from "@/components/FeuilleBas";
import ReglagesNotifs from "@/components/ReglagesNotifs";
import { Attente } from "@/components/appli/Ecran";
import { BoutonChercher } from "@/components/appli/Chercher";
import PagesTel, { type PageTel } from "@/components/appli/Pages";
import { BoutonRappele, Combine, EtiquetteDe, LigneTel, ListeTel, PasAvant, Section, jourCourt } from "@/components/appli/Morceaux";
import { aParis, telHref, type Lead } from "@/lib/crm";
import { markAllNotifsRead, markNotifRead, useNotifs, type CrmNotif } from "@/lib/crmNotifs";
import { pushStatus, pushSupport } from "@/lib/crmPush";
import { useLeads } from "@/lib/crmStore";
import { teinte } from "@/lib/etiquetteTel";
import { aRappelerLa } from "@/lib/fileAppel";
import { ouvrirClient } from "@/lib/ficheClient";
import { pasAvant, ymdOf } from "@/lib/rappel";

// Notifications de l'appli (maquette « N-A » choisie par Jonas le 28/12) : ce qu'il reste à voir, avec la même carte que
// dans Clients et le bouton qui sert (appeler, répondre), puis « Déjà vu », sur une ligne.
// Une image en relief et une couleur par type (maquette « N2 », 29/12) : les images sont dans assets/notifs.
const TYPES: Record<string, { nom: string; onglet: string; hex: string; I: LucideIcon; img: string }> = {
  leads: { nom: "Nouveau lead", onglet: "Leads", hex: "#4a63d3", I: UserPlus, img: imgLeads },
  messages: { nom: "Commentaire", onglet: "Commentaires", hex: "#3576b5", I: MessageCircle, img: imgMessages },
  tags: { nom: "Pour vous", onglet: "Pour vous", hex: "#7c3aed", I: AtSign, img: imgTags },
  rappels: { nom: "Rappel", onglet: "Rappels", hex: "#b45309", I: AlarmClock, img: imgRappels },
  planning: { nom: "Planning", onglet: "Planning", hex: "#0e7490", I: CalendarDays, img: imgPlanning },
};
const INFO = { nom: "Info", onglet: "Info", hex: "#64748b", I: Bell, img: imgInfo };
const EMOJI = new RegExp("^(?:\\p{Extended_Pictographic}[\\uFE0F\\u200D]*)+\\s*", "u");
const sansEmoji = (t: string) => t.replace(EMOJI, "") || t;
const heure = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
/** Déjà vu : l'heure si c'est aujourd'hui, sinon le jour. */
const quandVu = (iso: string) => {
  const j = jourCourt(ymdOf(aParis(iso)));
  return j === "Auj." ? heure(iso) : j;
};

/** Le client d'abord, puis ce qui s'est passé : « Carole : Martine Leroy » → Martine Leroy, « Carole : … ». */
const lire = (n: CrmNotif, l?: Lead) => {
  const titre = sansEmoji(n.title);
  if (!l?.name) return { nom: titre, texte: n.body };
  if (n.kind === "messages") return { nom: l.name, texte: `${titre.split(" : ")[0]} : ${n.body}` };
  if (n.kind === "tags") return { nom: l.name, texte: `${titre} : ${n.body}` };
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
  const grande = (n: CrmNotif) => {
    const l = parId.get(n.leadId);
    const t = TYPES[n.kind] ?? INFO;
    const { nom, texte } = lire(n, l);
    const tel = l && telHref(l.phone);
    const ecrit = n.kind === "messages" || n.kind === "tags";
    const ouvrir = () => (vu(n), onOuvrir(n));
    const rappel = n.kind === "rappels" && l;
    return (
      <LigneTel
        key={n.id}
        data-notif={n.kind}
        data-lumiere={rappel && aRappelerLa(l) ? "" : undefined}
        nom={nom}
        image={t.img}
        type={
          <small className="type" style={teinte(t.hex) as CSSProperties}>
            <t.I size={15} strokeWidth={2.3} /> <strong>{t.nom}</strong> {heure(n.at)}
          </small>
        }
        texte={l && !ecrit && pasAvant(l) ? <PasAvant l={l} /> : texte || undefined}
        etiquette={l && !ecrit ? <EtiquetteDe l={l} /> : undefined}
        fait={rappel ? <BoutonRappele l={l} onFait={() => vu(n)} /> : undefined}
        milieu={
          !n.leadId ? null : ecrit || !l ? (
            <button type="button" className="tel-quand info" onClick={() => (vu(n), ouvrirClient(n.leadId))}>
              Fiche
            </button>
          ) : undefined
        }
        droite={
          !n.leadId ? (
            <button type="button" className="tel-quand info" onClick={ouvrir}>
              {n.kind === "planning" ? "Voir le planning" : "Voir"}
            </button>
          ) : ecrit ? (
            <button type="button" className="tel-quand info" onClick={() => (vu(n), ouvrirClient(n.leadId, { bulle: true, ecrire: true }))}>
              <Reply size={17} strokeWidth={2.3} /> Répondre
            </button>
          ) : (
            tel && (
              <a href={tel} data-client={n.leadId} className={`tel-quand appel ${l && pasAvant(l) ? "attendre" : ""}`} onClick={() => !rappel && vu(n)} aria-label={`Appeler ${nom}`}>
                <Combine taille={16} /> Appeler
              </a>
            )
          )
        }
        onOuvrir={ouvrir}
      />
    );
  };
  const petite = (n: CrmNotif) => {
    const { nom, texte } = lire(n, parId.get(n.leadId));
    return (
      <li key={n.id}>
        <button type="button" data-notif={n.kind} onClick={() => onOuvrir(n)}>
          <img className="tel-image petite" src={(TYPES[n.kind] ?? INFO).img} alt="" />
          <span>
            <b>{nom}</b>
            <small>{texte}</small>
          </span>
          <time>{quandVu(n.at)}</time>
        </button>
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
        {!loaded && <Attente />}
        {loaded && !tous.length && <p className="tel-rien">Rien pour l'instant.</p>}
        {aVoir.length > 0 && (
          <>
            <Section
              nombre={aVoir.length}
              droite={
                k === "tout" &&
                unread > 0 && (
                  <button type="button" onClick={() => void markAllNotifsRead()} className="tel-choixqui">
                    Tout est vu
                  </button>
                )
              }
            >
              À voir
            </Section>
            <ListeTel liste={aVoir} ligne={grande} />
          </>
        )}
        {vus.length > 0 && (
          <>
            <Section>Déjà vu</Section>
            <ul className="tel-petites">{vus.map(petite)}</ul>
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
