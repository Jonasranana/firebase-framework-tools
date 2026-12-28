import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { AlarmClock, AtSign, Bell, CalendarDays, ChevronRight, MessageCircle, Settings2, UserPlus, type LucideIcon } from "lucide-react";
import FeuilleBas from "@/components/FeuilleBas";
import ReglagesNotifs from "@/components/ReglagesNotifs";
import { Attente } from "@/components/appli/Ecran";
import PagesTel, { type PageTel } from "@/components/appli/Pages";
import { BoutonRappele, Combine, EtiquetteDe, ListeTel, PasAvant, Section, jourLong } from "@/components/appli/Morceaux";
import { aParis, telHref, type Lead } from "@/lib/crm";
import { markAllNotifsRead, markNotifRead, useNotifs, type CrmNotif } from "@/lib/crmNotifs";
import { pushStatus, pushSupport } from "@/lib/crmPush";
import { useLeads } from "@/lib/crmStore";
import { teinte } from "@/lib/etiquetteTel";
import { aRappelerLa } from "@/lib/fileAppel";
import { ouvrirClient } from "@/lib/ficheClient";
import { pasAvant, ymdOf } from "@/lib/rappel";

// Notifications de l'appli (modèle « P1 », 28/12) : ce qu'il reste à voir en grand, avec le bouton qui sert (appeler,
// répondre), puis ce qui est déjà vu, sur une ligne, rangé par jour. Une icône et une couleur par type.
const TYPES: Record<string, { nom: string; onglet: string; hex: string; I: LucideIcon }> = {
  leads: { nom: "Nouveau lead", onglet: "Leads", hex: "#e8602f", I: UserPlus },
  messages: { nom: "Commentaire", onglet: "Commentaires", hex: "#3576b5", I: MessageCircle },
  tags: { nom: "Pour vous", onglet: "Pour vous", hex: "#7c3aed", I: AtSign },
  rappels: { nom: "Rappel", onglet: "Rappels", hex: "#b45309", I: AlarmClock },
  planning: { nom: "Planning", onglet: "Planning", hex: "#0e7490", I: CalendarDays },
};
const INFO = { nom: "Info", onglet: "Info", hex: "#64748b", I: Bell };
const EMOJI = new RegExp("^(?:\\p{Extended_Pictographic}[\\uFE0F\\u200D]*)+\\s*", "u");
const sansEmoji = (t: string) => t.replace(EMOJI, "") || t;
const heure = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

/** Le client d'abord, puis ce qui s'est passé : « Carole : Martine Leroy » → Martine Leroy, « Carole : … ». */
const lire = (n: CrmNotif, l?: Lead) => {
  const titre = sansEmoji(n.title);
  if (!l?.name) return { nom: titre, texte: n.body };
  if (n.kind === "messages") return { nom: l.name, texte: `${titre.split(" : ")[0]} : ${n.body}` };
  if (n.kind === "tags") return { nom: l.name, texte: `${titre} : ${n.body}` };
  return { nom: l.name, texte: n.body };
};
const Icone = ({ kind, petite }: { kind: string; petite?: boolean }) => {
  const t = TYPES[kind] ?? INFO;
  return (
    <i className={`tel-icone ${petite ? "petite" : ""}`} style={teinte(t.hex) as CSSProperties}>
      <t.I size={petite ? 19 : 22} strokeWidth={2.1} />
    </i>
  );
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
      <li key={n.id} className="tel-l" data-notif={n.kind} data-lumiere={rappel && aRappelerLa(l) ? "" : undefined}>
        <button type="button" className="ouvre" onClick={ouvrir} aria-label={`Ouvrir ${nom}`} />
        <div className="qui">
          <Icone kind={n.kind} />
          <div>
            <small className="type" style={teinte(t.hex) as CSSProperties}>
              {t.nom} · {heure(n.at)}
            </small>
            <b>{nom}</b>
            {texte && <span className="txt">{texte}</span>}
            {l && !ecrit && <PasAvant l={l} />}
          </div>
          {l && !ecrit && (
            <span aria-hidden className="tel-aller">
              Fiche <ChevronRight size={15} strokeWidth={2.4} />
            </span>
          )}
        </div>
        <div className={`bande ${l && !ecrit ? "" : "egale"}`}>
          {l && !ecrit ? (
            <EtiquetteDe l={l} />
          ) : n.leadId ? (
            <button type="button" className="tel-quand info" onClick={() => (vu(n), ouvrirClient(n.leadId))}>
              Voir la fiche
            </button>
          ) : (
            <button type="button" className="tel-quand info" onClick={ouvrir}>
              {n.kind === "planning" ? "Voir le planning" : "Voir"}
            </button>
          )}
          {ecrit && n.leadId ? (
            <button type="button" className="tel-quand info" onClick={() => (vu(n), ouvrirClient(n.leadId, { bulle: true, ecrire: true }))}>
              Répondre
            </button>
          ) : (
            tel && (
              <a href={tel} data-client={n.leadId} className={`tel-quand appel ${l && pasAvant(l) ? "attendre" : ""}`} onClick={() => !rappel && vu(n)} aria-label={`Appeler ${nom}`}>
                <Combine taille={17} /> Appeler
              </a>
            )
          )}
        </div>
        {rappel && (
          <div className="bande">
            <BoutonRappele l={l} onFait={() => vu(n)} />
          </div>
        )}
      </li>
    );
  };
  const petite = (n: CrmNotif) => {
    const { nom, texte } = lire(n, parId.get(n.leadId));
    return (
      <li key={n.id}>
        <button type="button" data-notif={n.kind} onClick={() => onOuvrir(n)}>
          <Icone kind={n.kind} petite />
          <span>
            <b>{nom}</b>
            <small>{texte}</small>
          </span>
          <time>{heure(n.at)}</time>
        </button>
      </li>
    );
  };

  const contenu = (k: string) => {
    const tous = k === "tout" ? items : items.filter((n) => n.kind === k);
    const aVoir = tous.filter((n) => !n.read);
    const jours: [string, CrmNotif[]][] = [];
    for (const n of tous.filter((x) => x.read)) {
      const j = ymdOf(aParis(n.at));
      if (jours[jours.length - 1]?.[0] !== j) jours.push([j, []]);
      jours[jours.length - 1][1].push(n);
    }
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
        {jours.map(([j, l]) => (
          <div key={j}>
            <Section>{jourLong(j)}</Section>
            <ul className="tel-petites">{l.map(petite)}</ul>
          </div>
        ))}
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
      <PagesTel nom="Notifications" titre="Notifications" couche pages={pages} page={pages.some((p) => p.k === page) ? page : "tout"} onPage={setPage} />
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
