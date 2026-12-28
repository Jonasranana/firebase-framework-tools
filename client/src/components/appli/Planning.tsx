import { memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CalendarPlus, ChevronRight, MapPin } from "lucide-react";
import { Attente } from "@/components/appli/Ecran";
import { BoutonChercher } from "@/components/appli/Chercher";
import { BoutonAppel, BoutonRappele, EtiquetteDe, EtiquetteTel, Heure, LigneClient, LigneTel, ListeTel, PasAvant, Rien, Section, jourCourt, jourLong } from "@/components/appli/Morceaux";
import PagesTel, { type PageTel } from "@/components/appli/Pages";
import { chantiersDe, type Chantier } from "@/lib/agendaChantiers";
import { aParis, NEWS_VIEWERS, formatPhone, statusInfo, type Lead } from "@/lib/crm";
import { chauffageDe } from "@/lib/essentielClient";
import { aRappelerLa, quiAppelle, type Appel, type FileAppel } from "@/lib/fileAppel";
import { ouvrirClient } from "@/lib/ficheClient";
import { buildIcs, openIcs, type IcsEvent } from "@/lib/ics";
import { lienAller } from "@/lib/liensMaps";
import { dateOfYmd, pasAvant, ymdOf } from "@/lib/rappel";
import { majTel, useTel } from "@/lib/telephone";
import type { PrevuLoan } from "@/lib/tourneesLoan";
import { Chantiers, PlanningChantiers } from "@/pages/pagesAPart";

// ─────────────────────────────────────────────────────────────────────────
// Planning (maquette « P-A » choisie par Jonas le 28/12) : « Ma journée », heure par heure, les appels, les
// pré-visites et les poses ensemble, avec la même carte que dans Clients (l'heure à gauche) : d'abord ce qui est en
// retard, puis un trait rouge à l'heure qu'il est, puis la suite. On touche un jour en haut pour voir le sien. Puis les clients à relancer sans heure fixée, et les chantiers qu'il reste à organiser.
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

type Prevu = { prevu: PrevuLoan; lead?: Lead };
type Etape = { cle: string; heure: string; retard?: boolean; carte: ReactNode };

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

  const { appels, retards } = useMemo(() => {
    const rappels = file.maintenant.filter((a) => !a.neuf);
    const m = new Map<string, Appel[]>();
    for (const a of [...rappels.filter((a) => a.ymd === auj), ...file.plusTard]) m.set(a.ymd, [...(m.get(a.ymd) ?? []), a]);
    return { appels: m, retards: rappels.filter((a) => a.ymd < auj) };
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
    const retard = a.quand === "retard";
    return {
      cle: l.id,
      heure: a.heure,
      retard,
      carte: (
        <LigneTel
          key={l.id}
          data-moment-jour={l.id}
          data-lumiere={aRappelerLa(l, now) ? "" : undefined}
          gauche={<Heure heure={a.heure} jour={vieux ? jourCourt(a.ymd) : undefined} couleur={retard ? "rouge" : undefined} />}
          nom={l.name || "Sans nom"}
          infos={[l.city, chauffageDe(l), !qui && quiAppelle(l)].filter(Boolean).join(" · ")}
          texte={pasAvant(l) ? <PasAvant l={l} /> : undefined}
          fait={a.quand === "plus" ? undefined : <BoutonRappele l={l} />}
          etiquette={<EtiquetteDe l={l} />}
          droite={<BoutonAppel a={a} />}
          onOuvrir={() => ouvrirClient(l.id)}
        />
      ),
    };
  };
  const versPose = (x: Chantier | Prevu): Etape => {
    const p = "prevu" in x ? x.prevu : undefined;
    const l = "prevu" in x ? x.lead : x.l;
    const lieu = l ? [l.postalCode, l.city].filter(Boolean).join(" ") : p?.ville ?? "";
    const poseur = p ? p.poseur : String(l?.fields.poseur ?? "").trim();
    const cle = "prevu" in x ? `prevu-${x.prevu.ref}` : `${x.type}-${x.l.id}`;
    const heure = "prevu" in x ? "" : x.heure;
    return {
      cle,
      heure,
      carte: (
        <LigneTel
          key={cle}
          data-moment-jour={cle}
          gauche={<Heure heure={heure} couleur="bleue" />}
          nom={(p ? p.client : l?.name) || "Sans nom"}
          infos={[p ? p.ville : l?.city, poseur && `avec ${poseur}`].filter(Boolean).join(" · ")}
          texte={"alerte" in x && x.alerte ? "MaPrimeRénov' pas reçue" : undefined}
          rouge
          etiquette={"prevu" in x ? <EtiquetteTel texte="Pose à fixer" hex="#7c3aed" /> : <EtiquetteTel texte={x.nom} hex={x.hex} />}
          milieu={
            <button type="button" className="tel-quand info" onClick={() => (l ? ouvrirClient(l.id) : setFeuille({ prevu: p }))}>
              {l ? "Fiche" : "Voir"}
            </button>
          }
          droite={
            lieu ? (
              <a href={lienAller(lieu)} target="_blank" rel="noreferrer" className="tel-quand ici" aria-label={`Y aller : ${lieu}`}>
                <MapPin size={17} strokeWidth={2.2} /> Y aller
              </a>
            ) : undefined
          }
          onOuvrir={() => setFeuille("prevu" in x ? { prevu: x.prevu } : { id: x.l.id })}
        />
      ),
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
    const enRetard = vieux.length + avant.filter((e) => e.retard).length;
    const suivant = Array.from(new Set([...Array.from(appels.keys()), ...Array.from(poses.keys())])).filter((j) => j > jour && (j >= auj || jour < auj)).sort()[0];
    const nSuivant = suivant ? (appels.get(suivant)?.length ?? 0) + (poses.get(suivant)?.length ?? 0) : 0;
    const d = dateOfYmd(jour).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    return (
      <>
        {jour !== auj && (
          <h2 className="tel-jour" data-jour={jour}>
            <span>{d[0].toUpperCase() + d.slice(1)}</span>
            <button type="button" data-aujourdhui="" onClick={() => setJour(auj)}>
              Aujourd'hui
            </button>
          </h2>
        )}
        {enRetard > 0 && (
          <Section rouge nombre={enRetard}>
            En retard
          </Section>
        )}
        <ul className="tel-lignes jour">
          {(tousRetards ? vieux : vieux.slice(0, RETARDS)).map((a) => versAppel(a, true).carte)}
          {vieux.length > RETARDS && !tousRetards && (
            <li>
              <button type="button" onClick={() => setTousRetards(true)} className="tel-lien">
                Voir {vieux.length - RETARDS === 1 ? "l'autre appel" : `les ${vieux.length - RETARDS} autres appels`} en retard
              </button>
            </li>
          )}
          {avant.map((e) => e.carte)}
          {jour === auj && (
            <li className="maintenant" aria-label={`Il est ${heureNow}`}>
              <time>{heureNow}</time>
              <i />
              <span>Maintenant</span>
              <i />
            </li>
          )}
          {apres.map((e) => e.carte)}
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
          <Section nombre={file.ensuite.length}>À rappeler, sans heure fixée</Section>
          {file.ensuite.length ? <ListeTel liste={file.ensuite} ligne={(a) => <LigneClient key={a.l.id} l={a.l} infos={qui ? undefined : quiAppelle(a.l)} />} /> : <Rien>Personne à relancer.</Rien>}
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
