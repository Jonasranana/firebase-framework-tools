import { memo, useContext, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CalendarPlus, ChevronRight, MapPin, Plus } from "lucide-react";
import FeuilleBas from "@/components/FeuilleBas";
import Calendrier, { NOM_SORTE, type Points, type Sorte } from "@/components/appli/Calendrier";
import { Attente, EcranVisible } from "@/components/appli/Ecran";
import { BoutonChercher, Recherche } from "@/components/appli/Chercher";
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
import { majTel, ouvrirFeuille, useRetour, useTel, vibrer } from "@/lib/telephone";
import type { PrevuLoan } from "@/lib/tourneesLoan";
import { Chantiers, PlanningChantiers } from "@/pages/pagesAPart";

// ─────────────────────────────────────────────────────────────────────────
// Planning, refait le 30/12 d'après le modèle de Jonas : le mois en grand, qu'on fait glisser ; dessous, le jour touché : qui
// est en retard, qui appeler, qui rappeler, les rendez-vous (on glisse aussi d'un jour à l'autre). « Ajouter un rappel » pour
// ce jour-là. En bas, ce qui n'a pas de date : à relancer, à organiser, fiches à ranger.
// ─────────────────────────────────────────────────────────────────────────
const rappelEvent = ({ l, ymd, heure }: Appel): IcsEvent => ({
  uid: `${l.id}-${ymd}-${heure.replace(":", "")}@ip5energie.fr`,
  date: ymd,
  time: heure,
  title: `📞 Rappeler ${l.name || "le client"}`,
  description: [l.phone && `Tél : ${formatPhone(l.phone)}`, `Statut : ${statusInfo(l.status).label || "—"}`, l.postalCode && `CP : ${l.postalCode}`, "Ouvrir dans le CRM : https://ip5energie.fr/admin"].filter(Boolean).join("\n"),
});

const PEU = 5; // clients montrés par partie avant « Voir les autres »

type Prevu = { prevu: PrevuLoan; lead?: Lead };
type Etape = { cle: string; heure: string; carte: ReactNode };

export default memo(function Planning({ email, all, file, qui, now, selecteur, aRanger, onRanger }: { email: string; all: Lead[]; file: FileAppel; qui: string; now: number; selecteur: ReactNode; aRanger: number; onRanger: () => void }) {
  const page = useTel((e) => e.planning);
  const demande = useTel((e) => e.jour);
  const haut = useTel((e) => e.haut);
  const chantiers = NEWS_VIEWERS.includes(email.toLowerCase());
  const auj = ymdOf(aParis(now));
  const [jour, setJour] = useState(auj);
  const [tout, setTout] = useState<string[]>([]);
  const [ajout, setAjout] = useState("");
  const [prevus, setPrevus] = useState<PrevuLoan[]>([]);
  const [feuille, setFeuille] = useState<{ id?: string; prevu?: PrevuLoan } | null>(null);
  const [envoye, setEnvoye] = useState(false);
  useEffect(() => setTout([]), [jour]);
  // « Planning » touché une deuxième fois, ou un nouveau jour commence : retour à aujourd'hui.
  useEffect(() => setJour(auj), [haut, auj]);
  useEffect(() => {
    if (!demande) return;
    setJour(demande);
    majTel({ jour: "" });
  }, [demande]);

  const { appels, retards, neufs } = useMemo(() => {
    // Un nouveau lead qui a choisi son heure est à ce jour-là ; les autres sont à appeler aujourd'hui.
    const rappels = file.maintenant.filter((a) => a.ymd);
    const m = new Map<string, Appel[]>();
    for (const a of [...rappels.filter((a) => a.ymd === auj), ...file.plusTard]) m.set(a.ymd, [...(m.get(a.ymd) ?? []), a]);
    return { appels: m, retards: rappels.filter((a) => a.ymd < auj), neufs: file.maintenant.filter((a) => !a.ymd) };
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
      carte: (
        <LigneTel
          key={l.id}
          data-moment-jour={l.id}
          data-lumiere={aRappelerLa(l, now) ? "" : undefined}
          gauche={a.heure || vieux ? <Heure heure={a.heure} jour={vieux ? jourCourt(a.ymd) : undefined} couleur={retard ? "rouge" : undefined} /> : undefined}
          nom={l.name || "Sans nom"}
          infos={[l.city, chauffageDe(l), !qui && quiAppelle(l)].filter(Boolean).join(" · ")}
          texte={pasAvant(l) ? <PasAvant l={l} /> : undefined}
          fait={a.quand === "plus" || !a.ymd ? undefined : <BoutonRappele l={l} />}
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
          gauche={heure ? <Heure heure={heure} couleur="bleue" /> : undefined}
          nom={(p ? p.client : l?.name) || "Sans nom"}
          infos={[p ? p.ville : l?.city, poseur && `avec ${poseur}`].filter(Boolean).join(" · ")}
          texte={"alerte" in x && x.alerte ? "MaPrimeRénov' pas reçue" : undefined}
          rouge
          etiquette={"prevu" in x ? <EtiquetteTel texte="Pose à fixer" hex="#7c3aed" /> : <EtiquetteTel texte={x.nom} hex={x.hex} />}
          fiche={() => (l ? ouvrirClient(l.id) : setFeuille({ prevu: p }))}
          droite={
            lieu ? (
              <a href={lienAller(lieu)} target="_blank" rel="noreferrer" className="tel-rondc ici" aria-label={`Y aller : ${lieu}`}>
                <MapPin size={21} strokeWidth={2.1} />
              </a>
            ) : undefined
          }
          onOuvrir={() => setFeuille("prevu" in x ? { prevu: x.prevu } : { id: x.l.id })}
        />
      ),
    };
  };

  // ── Le mois : un point de couleur par sorte de chose à faire. Un appel en retard reste marqué à son jour. ──
  const estNeuf = (a: Appel) => a.neuf || a.l.status === "nouveau_lead";
  const points = useMemo<Points>(() => {
    const m: Points = new Map();
    const plus = (j: string, s: Sorte, n = 1) => n && m.set(j, { ...m.get(j), [s]: (m.get(j)?.[s] ?? 0) + n });
    appels.forEach((l, j) => l.forEach((a) => plus(j, estNeuf(a) ? "appeler" : "rappeler")));
    retards.forEach((a) => plus(a.ymd, "rappeler"));
    plus(auj, "appeler", neufs.length);
    poses.forEach((l, j) => plus(j, "rdv", l.length));
    return m;
  }, [appels, retards, neufs, poses, auj]);

  // Le doigt glisse sur la liste du jour : jour d'avant, jour d'après (le bord de l'écran reste au « retour » du téléphone).
  const doigt = useRef<{ x: number; y: number } | null>(null);
  const glisse = {
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0];
      doigt.current = e.touches.length === 1 && t.clientX > 28 && t.clientX < window.innerWidth - 28 ? { x: t.clientX, y: t.clientY } : null;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const d = doigt.current;
      doigt.current = null;
      const t = e.changedTouches[0];
      if (!d || !t) return;
      const [x, y] = [t.clientX - d.x, t.clientY - d.y];
      if (Math.abs(x) < 70 || Math.abs(x) < Math.abs(y) * 2) return;
      const n = dateOfYmd(jour);
      n.setDate(n.getDate() + (x < 0 ? 1 : -1));
      vibrer();
      setJour(ymdOf(n));
    },
  };

  const contenuJour = () => {
    const duJour = appels.get(jour) ?? [];
    const ici = jour === auj;
    const trier = (l: Etape[]) => l.sort((a, b) => (a.heure || "99").localeCompare(b.heure || "99"));
    const parties: { k: string; t: string; sorte?: Sorte; l: Etape[] }[] = [
      // Un jour passé montre aussi les appels qui n'ont pas été faits ce jour-là.
      { k: "retard", t: "En retard", l: retards.filter((a) => ici || a.ymd === jour).map((a) => versAppel(a, ici)) },
      { k: "appeler", t: NOM_SORTE.appeler, sorte: "appeler" as const, l: [...trier(duJour.filter(estNeuf).map((a) => versAppel(a))), ...(ici ? neufs : []).map((a) => versAppel(a))] },
      { k: "rappeler", t: NOM_SORTE.rappeler, sorte: "rappeler" as const, l: trier(duJour.filter((a) => !estNeuf(a)).map((a) => versAppel(a))) },
      { k: "rdv", t: NOM_SORTE.rdv, sorte: "rdv" as const, l: trier((poses.get(jour) ?? []).map(versPose)) },
    ].filter((p) => p.l.length);
    const n = parties.reduce((x, p) => x + p.l.length, 0);
    return (
      <div className="tel-planning">
        <Calendrier jour={jour} auj={auj} points={points} onJour={setJour} />
        <div {...glisse} className="dujour">
          <h2 className="titre" data-jour={jour}>
            <span>{jourLong(jour)}</span>
            <small>{n ? `${n} client${n > 1 ? "s" : ""}` : "Rien de prévu"}</small>
          </h2>
          {parties.map((p) => (
            <section key={p.k} data-partie={p.k}>
              <h3 className={p.k}>
                <i className={p.sorte ?? "retard"} />
                {p.t}
                <small>{p.l.length}</small>
              </h3>
              <ul className="tel-lignes jour">
                {(tout.includes(p.k) ? p.l : p.l.slice(0, PEU)).map((e) => e.carte)}
                {p.l.length > PEU && !tout.includes(p.k) && (
                  <li>
                    <button type="button" data-voir-tout={p.k} onClick={() => setTout((x) => [...x, p.k])} className="tel-lien">
                      {p.l.length - PEU === 1 ? "Voir l'autre" : `Voir les ${p.l.length - PEU} autres`}
                    </button>
                  </li>
                )}
              </ul>
            </section>
          ))}
          {jour >= auj && (
            <button type="button" data-ajouter-jour="" className="tel-gros" onClick={() => (vibrer(), setAjout(jour))}>
              <Plus size={24} strokeWidth={2.3} /> {ici ? "Ajouter un rappel" : "Ajouter un rappel ce jour-là"}
            </button>
          )}
        </div>
        {ici && (
          <div className="tel-bloc sansdate">
            <button type="button" data-relancer="" onClick={() => sousPage("relancer")} className="tel-rang">
              <span>À relancer, sans date</span>
              <small>{file.ensuite.length}</small>
              <ChevronRight size={19} strokeWidth={2.2} />
            </button>
            {chantiers && (
              <button type="button" data-organiser="" onClick={() => sousPage("organiser")} className="tel-rang">
                <span>Chantiers à organiser</span>
                <ChevronRight size={19} strokeWidth={2.2} />
              </button>
            )}
            {aRanger > 0 && (
              <button type="button" onClick={onRanger} className="tel-rang">
                <span>Fiches à ranger</span>
                <small>{aRanger}</small>
                <ChevronRight size={19} strokeWidth={2.2} />
              </button>
            )}
            {aVenir.length > 0 && (
              <button type="button" onClick={() => openIcs(buildIcs(aVenir.map(rappelEvent))).then(() => setEnvoye(true))} className="tel-rang">
                <span>{envoye ? "Envoyé à l'agenda" : "Mettre dans l'agenda du téléphone"}</span>
                <CalendarPlus size={20} strokeWidth={2} />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };
  const aVenir = [...(appels.get(auj) ?? []).filter((a) => a.quand !== "retard"), ...file.plusTard];
  const ouvrir = useCallback((id: string) => void ouvrirClient(id), []);
  // « À relancer » et « À organiser » s'ouvrent depuis le calendrier : la flèche y ramène.
  const [dessus, setDessus] = useState(false);
  const sousPage = (k: string) => (vibrer(), setDessus(true), majTel({ planning: k }));
  const auCalendrier = () => (setDessus(false), majTel({ planning: "rappels" }));
  useEffect(() => {
    if (page === "rappels") setDessus(false);
  }, [page]);
  const visible = useContext(EcranVisible);
  useRetour(dessus && visible, auCalendrier);
  const pages: PageTel[] = [
    { k: "rappels", t: "Planning", contenu: contenuJour },
    {
      k: "relancer",
      t: "À relancer",
      contenu: () => (
        <>
          <Section nombre={file.ensuite.length}>À rappeler, sans date</Section>
          {file.ensuite.length ? <ListeTel liste={file.ensuite} ligne={(a) => <LigneClient key={a.l.id} l={a.l} infos={qui ? undefined : quiAppelle(a.l)} />} /> : <Rien>Personne à relancer.</Rien>}
        </>
      ),
    },
    ...(chantiers
      ? [{ k: "organiser", t: "À organiser", contenu: () => <Suspense fallback={<Attente />}><PlanningChantiers email={email} onOpenLead={ouvrir} /></Suspense> }]
      : []),
  ];
  const ouverte = pages.find((p) => p.k === page) ?? pages[0];
  return (
    <>
      <PagesTel nom="Planning" titre={ouverte.t} aCote={ouverte.k === "organiser" ? undefined : selecteur} pages={[ouverte]} page={ouverte.k} onPage={(k) => majTel({ planning: k })} onRetour={dessus ? auCalendrier : undefined} droite={<BoutonChercher email={email} />} />
      {/* Calcule les poses placées dans « Poseurs », sans rien montrer. */}
      {chantiers && (
        <Suspense fallback={null}>
          <Chantiers email={email} onOpenLead={ouvrir} onPrevus={setPrevus} />
        </Suspense>
      )}
      {ajout && (
        <FeuilleBas haute sansTitre titre="Rappeler quel client ?" onFermer={() => setAjout("")}>
          <Recherche email={email} question="Rappeler quel client ?" onChoisir={(l) => ouvrirFeuille("rappel", l.id, undefined, ajout)} />
        </FeuilleBas>
      )}
      {feuille && (
        <Suspense fallback={null}>
          <PlanningChantiers email={email} onOpenLead={ouvrir} depart={feuille} onFermer={() => setFeuille(null)} />
        </Suspense>
      )}
    </>
  );
});
