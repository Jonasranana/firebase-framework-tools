import { memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CalendarPlus, ChevronRight, House, MapPin, Phone, UserPlus, Wrench, type LucideIcon } from "lucide-react";
import { Attente } from "@/components/appli/Ecran";
import { BoutonChercher } from "@/components/appli/Chercher";
import { BoutonRappele, Combine, EtiquetteDe, LigneClient, ListeTel, PasAvant, Rien, Section, jourCourt, jourLong } from "@/components/appli/Morceaux";
import PagesTel, { type PageTel } from "@/components/appli/Pages";
import { chantiersDe, type Chantier } from "@/lib/agendaChantiers";
import { aParis, NEWS_VIEWERS, formatPhone, statusInfo, telHref, type Lead } from "@/lib/crm";
import { nomCourt, teinte } from "@/lib/etiquetteTel";
import { aRappelerLa, quiAppelle, type Appel, type FileAppel } from "@/lib/fileAppel";
import { ouvrirClient } from "@/lib/ficheClient";
import { buildIcs, openIcs, type IcsEvent } from "@/lib/ics";
import { lienAller } from "@/lib/liensMaps";
import { dateOfYmd, ymdOf } from "@/lib/rappel";
import { majTel, useTel } from "@/lib/telephone";
import type { PrevuLoan } from "@/lib/tourneesLoan";
import { Chantiers, PlanningChantiers } from "@/pages/pagesAPart";

// ─────────────────────────────────────────────────────────────────────────
// Planning (maquette « P1 » choisie par Jonas le 28/12) : « Ma journée », heure par heure, les appels, les
// pré-visites et les poses ensemble, avec un trait rouge à l'heure qu'il est ; on touche un jour en haut pour voir le
// sien. Puis les clients à relancer sans heure fixée, et les chantiers qu'il reste à organiser.
// ─────────────────────────────────────────────────────────────────────────
const rappelEvent = ({ l, ymd, heure }: Appel): IcsEvent => ({
  uid: `${l.id}-${ymd}-${heure.replace(":", "")}@ip5energie.fr`,
  date: ymd,
  time: heure,
  title: `📞 Rappeler ${l.name || "le client"}`,
  description: [l.phone && `Tél : ${formatPhone(l.phone)}`, `Statut : ${statusInfo(l.status).label || "—"}`, l.postalCode && `CP : ${l.postalCode}`, "Ouvrir dans le CRM : https://ip5energie.fr/admin"].filter(Boolean).join("\n"),
});

const AVANT = 14; // on peut revenir deux semaines en arrière dans la bande des jours
const APRES = 60;
const RETARDS = 3;
const plusJours = (ymd: string, n: number) => {
  const d = dateOfYmd(ymd);
  d.setDate(d.getDate() + n);
  return ymdOf(d);
};
const VERT = "#0f8a5f";
const ROUGE = "#b3261e";

type Prevu = { prevu: PrevuLoan; lead?: Lead };
type Etape = { cle: string; heure: string; type: string; I: LucideIcon; hex: string; nom: string; infos: string; alerte?: string; /** L'heure choisie par le client. */ avant?: ReactNode; onOuvrir: () => void; bouton?: ReactNode; /** Rappel à faire : son étiquette et « Rappelé », sur place. */ pied?: ReactNode; lumiere?: boolean };

/** Un moment de la journée : l'heure, un point sur le fil, et une carte. */
const Moment = ({ e }: { e: Etape }) => (
  <li className="tel-ev" style={teinte(e.hex) as CSSProperties} data-moment-jour={e.cle} data-lumiere={e.lumiere ? "" : undefined}>
    <time className={e.heure ? "" : "sans"}>{e.heure || "–"}</time>
    <div className="carte">
      <button type="button" className="ouvre" onClick={e.onOuvrir} aria-label={`Ouvrir ${e.nom}`} />
      <div>
        <small className="type">
          <e.I size={14} strokeWidth={2.4} /> {e.type}
        </small>
        <b>{e.nom}</b>
        {e.infos && <small>{e.infos}</small>}
        {e.avant}
        {e.alerte && <small className="rouge">{e.alerte}</small>}
      </div>
      {e.bouton}
      {e.pied && <div className="pied">{e.pied}</div>}
    </div>
  </li>
);

const compter = (n: number, t: string) => (n ? `${n} ${t}${n > 1 ? "s" : ""}` : "");

export default memo(function Planning({ email, all, file, qui, now, selecteur, aRanger, onRanger }: { email: string; all: Lead[]; file: FileAppel; qui: string; now: number; selecteur: ReactNode; aRanger: number; onRanger: () => void }) {
  const page = useTel((e) => e.planning);
  const demande = useTel((e) => e.jour);
  const haut = useTel((e) => e.haut);
  const chantiers = NEWS_VIEWERS.includes(email.toLowerCase());
  const auj = ymdOf(aParis(now));
  const heureNow = new Date(now).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
  const [jour, setJour] = useState(auj);
  const [tousRetards, setTousRetards] = useState(false);
  const [prevus, setPrevus] = useState<PrevuLoan[]>([]);
  const [feuille, setFeuille] = useState<{ id?: string; prevu?: PrevuLoan } | null>(null);
  const [envoye, setEnvoye] = useState(false);
  // « Planning » touché une deuxième fois, ou un nouveau jour commence : retour à aujourd'hui.
  useEffect(() => setJour(auj), [haut, auj]);
  useEffect(() => {
    if (!demande) return;
    setJour(demande);
    majTel({ jour: "" });
  }, [demande]);

  const { appels, retards, neufs } = useMemo(() => {
    const rappels = file.maintenant.filter((a) => !a.neuf);
    const m = new Map<string, Appel[]>();
    for (const a of [...rappels.filter((a) => a.ymd === auj), ...file.plusTard]) m.set(a.ymd, [...(m.get(a.ymd) ?? []), a]);
    return { appels: m, retards: rappels.filter((a) => a.ymd < auj), neufs: file.maintenant.length - rappels.length };
  }, [file, auj]);
  const poses = useMemo(() => {
    const m = new Map<string, (Chantier | Prevu)[]>();
    if (!chantiers) return m;
    const ajoute = (j: string, x: Chantier | Prevu) => m.set(j, [...(m.get(j) ?? []), x]);
    for (const c of chantiersDe(all, email)) ajoute(c.ymd, c);
    // Placée dans « Poseurs » mais pas encore écrite dans la fiche du client.
    for (const p of prevus) {
      const lead = p.leadId ? all.find((l) => l.id === p.leadId) : undefined;
      if (lead && (String(lead.fields.datePose ?? "").slice(0, 10) === p.date || lead.fields.pipeline === "Installé")) continue;
      ajoute(p.date, { prevu: p, lead });
    }
    return m;
  }, [all, email, chantiers, prevus]);

  const versAppel = (a: Appel, vieux = false): Etape => {
    const { l } = a;
    const tel = telHref(l.phone);
    const qui_ = qui ? "" : quiAppelle(l);
    return {
      cle: l.id,
      heure: vieux ? jourCourt(a.ymd) : a.heure,
      type: [a.quand === "retard" ? "Appel en retard" : "Appel", qui_].filter(Boolean).join(" · "),
      I: Phone,
      hex: a.quand === "retard" ? ROUGE : VERT,
      nom: l.name || "Sans nom",
      infos: [l.city, vieux ? a.heure && `prévu à ${a.heure}` : a.quand === "plus" && nomCourt(statusInfo(l.status).label || "")].filter(Boolean).join(" · "),
      onOuvrir: () => ouvrirClient(l.id),
      bouton: tel ? (
        <a href={tel} data-client={l.id} className="tel-go appel" aria-label={`Appeler ${l.name || "ce client"}`}>
          <Combine taille={20} />
        </a>
      ) : undefined,
      avant: <PasAvant l={l} />,
      lumiere: aRappelerLa(l, now),
      pied:
        a.quand === "plus" ? undefined : (
          <>
            <EtiquetteDe l={l} />
            <BoutonRappele l={l} />
          </>
        ),
    };
  };
  const versPose = (x: Chantier | Prevu): Etape => {
    const l = "prevu" in x ? x.lead : x.l;
    const lieu = l ? [l.postalCode, l.city].filter(Boolean).join(" ") : "prevu" in x ? x.prevu.ville : "";
    const bouton = lieu ? (
      <a href={lienAller(lieu)} target="_blank" rel="noreferrer" className="tel-go ici" aria-label={`Y aller : ${lieu}`}>
        <MapPin size={20} strokeWidth={2.1} />
      </a>
    ) : undefined;
    if ("prevu" in x) {
      const p = x.prevu;
      return { cle: `prevu-${p.ref}`, heure: "", type: "Pose prévue, à fixer", I: Wrench, hex: "#7c3aed", nom: p.client, infos: [p.ville, p.poseur && `avec ${p.poseur}`].filter(Boolean).join(" · "), onOuvrir: () => setFeuille({ prevu: p }), bouton };
    }
    const poseur = String(x.l.fields.poseur ?? "").trim();
    return {
      cle: `${x.type}-${x.l.id}`,
      heure: x.heure,
      type: x.nom,
      I: x.type === "vt" ? House : Wrench,
      hex: x.hex,
      nom: x.l.name || "Sans nom",
      infos: [x.l.city, poseur && `avec ${poseur}`].filter(Boolean).join(" · "),
      alerte: x.alerte ? "MaPrimeRénov' pas reçue" : undefined,
      onOuvrir: () => setFeuille({ id: x.l.id }),
      bouton,
    };
  };

  // ── La bande des jours : deux semaines passées, puis deux mois. Elle s'ouvre sur aujourd'hui. ──
  const jours = useMemo(() => Array.from({ length: AVANT + APRES }, (_, i) => plusJours(auj, i - AVANT)), [auj]);
  const bande = useRef<HTMLDivElement>(null);
  const montrer = useCallback((ymd: string, doux: boolean) => {
    const b = bande.current;
    const e = b?.querySelector<HTMLElement>(`[data-ymd="${ymd}"]`);
    if (!b || !e) return;
    const x = e.offsetLeft - b.offsetLeft;
    // Déjà à l'écran : la bande ne bouge pas sous le doigt.
    if (doux && x >= b.scrollLeft - 4 && x + e.offsetWidth <= b.scrollLeft + b.clientWidth + 4) return;
    b.scrollTo({ left: x, behavior: doux ? "smooth" : "auto" });
  }, []);
  const prete = useRef(false);
  useLayoutEffect(() => {
    montrer(jour, prete.current);
    prete.current = true;
  }, [jour, montrer]);
  useEffect(() => {
    const o = new ResizeObserver(() => montrer(jourRef.current, false));
    if (bande.current) o.observe(bande.current);
    return () => o.disconnect();
  }, [montrer]);
  const jourRef = useRef(jour);
  jourRef.current = jour;
  // Sous chaque jour : combien de choses à faire.
  const combien = (j: string) => (j === auj ? retards.length : 0) + (appels.get(j)?.length ?? 0) + (poses.get(j)?.length ?? 0);

  const semaine = (
    <div className="tel-tete jours">
      <div ref={bande} className="tel-semaine">
        {jours.map((y) => {
          const d = dateOfYmd(y);
          return (
            <button key={y} type="button" data-ymd={y} onClick={() => setJour(y)} aria-current={jour === y ? "date" : undefined} aria-label={`${jourLong(y)}, ${combien(y) || "rien"}`}>
              {y === auj ? "Auj." : d.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "").replace(/^./, (c) => c.toUpperCase())}
              <b>{d.getDate()}</b>
              <i>{combien(y) || ""}</i>
            </button>
          );
        })}
      </div>
    </div>
  );

  const contenuJour = () => {
    const duJour = appels.get(jour) ?? [];
    const ici = poses.get(jour) ?? [];
    const vieux = jour === auj ? retards : [];
    const etapes = [...duJour.map((a) => versAppel(a)), ...ici.map(versPose)].sort((a, b) => (a.heure || "99").localeCompare(b.heure || "99"));
    const avant = jour === auj ? etapes.filter((e) => e.heure && e.heure <= heureNow) : [];
    const apres = jour === auj ? etapes.filter((e) => !avant.includes(e)) : etapes;
    const n = (t: string) => ici.filter((x) => !("prevu" in x) && x.type === t).length;
    const resume = [compter(duJour.length + vieux.length, "appel"), compter(n("vt"), "pré-visite"), compter(n("pose") + ici.filter((x) => "prevu" in x).length, "pose")].filter(Boolean).join(", ");
    const suivant = Array.from(new Set([...Array.from(appels.keys()), ...Array.from(poses.keys())])).filter((j) => j > jour && (j >= auj || jour < auj)).sort()[0];
    const nSuivant = suivant ? (appels.get(suivant)?.length ?? 0) + (poses.get(suivant)?.length ?? 0) : 0;
    const d = dateOfYmd(jour).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    return (
      <>
        <h2 className="tel-jour" data-jour={jour}>
          <span>{jour === auj ? `Aujourd'hui, ${d}` : d[0].toUpperCase() + d.slice(1)}</span>
          {jour !== auj && (
            <button type="button" data-aujourdhui="" onClick={() => setJour(auj)}>
              Aujourd'hui
            </button>
          )}
          <small>{resume || "Rien de prévu"}</small>
        </h2>
        {jour === auj && neufs > 0 && (
          <button type="button" data-vers-nouveaux="" onClick={() => majTel({ onglet: "liste", groupe: "nouveaux" })} className="tel-carte" style={{ marginBottom: 12 }}>
            <UserPlus size={22} strokeWidth={2.1} />
            <span>{neufs > 1 ? `${neufs} nouveaux leads à appeler` : "1 nouveau lead à appeler"}</span>
            <ChevronRight size={20} strokeWidth={2.2} />
          </button>
        )}
        {vieux.length > 0 && (
          <>
            <Section rouge nombre={vieux.length}>
              À rattraper, c'est en retard
            </Section>
            <ul className="tel-fil-jour">
          {(tousRetards ? vieux : vieux.slice(0, RETARDS)).map((a) => (
            <Moment key={a.l.id} e={versAppel(a, true)} />
          ))}
          {vieux.length > RETARDS && !tousRetards && (
            <li>
              <button type="button" onClick={() => setTousRetards(true)} className="tel-lien">
                Voir les {vieux.length} appels en retard
              </button>
            </li>
          )}
            </ul>
            <Section>Aujourd'hui, heure par heure</Section>
          </>
        )}
        <ul className="tel-fil-jour">
          {avant.map((e) => (
            <Moment key={e.cle} e={e} />
          ))}
          {jour === auj && (
            <li className="maintenant" aria-label={`Il est ${heureNow}`}>
              <time>{heureNow}</time>
              <i />
              <span>Maintenant</span>
              <i />
            </li>
          )}
          {apres.map((e) => (
            <Moment key={e.cle} e={e} />
          ))}
        </ul>
        {!etapes.length && !vieux.length && <Rien court>{jour === auj ? "Rien de prévu aujourd'hui." : "Rien de prévu ce jour-là."}</Rien>}
        {suivant && (
          <button type="button" data-jour-suivant="" onClick={() => setJour(suivant)} className="tel-carte" style={{ marginTop: 14 }}>
            <span>
              Ensuite : {jourLong(suivant).toLowerCase()}
              <small>{nSuivant > 1 ? `${nSuivant} rendez-vous` : "1 rendez-vous"}</small>
            </span>
            <ChevronRight size={20} strokeWidth={2.2} />
          </button>
        )}
        {jour === auj && (
          <div style={{ marginTop: 12 }}>
            {aRanger > 0 && (
              <button type="button" onClick={onRanger} className="tel-rang">
                <span>Fiches à ranger, rappels oubliés</span>
                <small>{aRanger}</small>
                <ChevronRight size={19} strokeWidth={2.2} />
              </button>
            )}
            {aVenir.length > 0 && (
              <button type="button" onClick={() => openIcs(buildIcs(aVenir.map(rappelEvent))).then(() => setEnvoye(true))} className="tel-rang">
                <CalendarPlus size={22} strokeWidth={1.9} />
                <span>{envoye ? "Envoyé à l'agenda" : "Mettre dans l'agenda du téléphone"}</span>
              </button>
            )}
          </div>
        )}
      </>
    );
  };
  const aVenir = [...(appels.get(auj) ?? []).filter((a) => a.quand !== "retard"), ...file.plusTard];
  const ouvrir = useCallback((id: string) => void ouvrirClient(id), []);
  const pages: PageTel[] = [
    { k: "rappels", t: "Ma journée", tete: semaine, contenu: contenuJour },
    {
      k: "relancer",
      t: "À relancer",
      contenu: () => (
        <>
          <Section nombre={file.ensuite.length}>À rappeler quand vous pouvez, sans heure fixée</Section>
          {file.ensuite.length ? <ListeTel liste={file.ensuite} ligne={(a) => <LigneClient key={a.l.id} l={a.l} agenda infos={qui ? undefined : quiAppelle(a.l)} />} /> : <Rien>Personne à relancer.</Rien>}
        </>
      ),
    },
    ...(chantiers
      ? [{ k: "organiser", t: "À organiser", contenu: () => <Suspense fallback={<Attente />}><PlanningChantiers email={email} onOpenLead={ouvrir} /></Suspense> }]
      : []),
  ];
  return (
    <>
      <PagesTel nom="Planning" titre="Planning" aCote={selecteur} pages={pages} page={pages.some((p) => p.k === page) ? page : "rappels"} onPage={(k) => majTel({ planning: k })} droite={<BoutonChercher email={email} />} />
      {/* Calcule les poses placées dans « Poseurs », sans rien montrer. */}
      {chantiers && (
        <Suspense fallback={null}>
          <Chantiers email={email} onOpenLead={ouvrir} onPrevus={setPrevus} />
        </Suspense>
      )}
      {feuille && (
        <Suspense fallback={null}>
          <PlanningChantiers email={email} onOpenLead={ouvrir} depart={feuille} onFermer={() => setFeuille(null)} />
        </Suspense>
      )}
    </>
  );
});
