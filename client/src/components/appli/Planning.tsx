import { memo, Suspense, useMemo, useRef, useState, type ReactNode } from "react";
import { CalendarPlus, ChevronRight, UserPlus } from "lucide-react";
import { Attente } from "@/components/appli/Ecran";
import { BoutonChercher } from "@/components/appli/Chercher";
import { LigneClient, ListeTel, Rien, Section, dansCombien, jourLong } from "@/components/appli/Morceaux";
import PagesTel, { type PageTel } from "@/components/appli/Pages";
import { NEWS_VIEWERS, formatPhone, statusInfo, type Lead } from "@/lib/crm";
import { teinte } from "@/lib/etiquetteTel";
import { quiAppelle, type Appel, type FileAppel } from "@/lib/fileAppel";
import { ouvrirClient } from "@/lib/ficheClient";
import { buildIcs, openIcs, type IcsEvent } from "@/lib/ics";
import { ymdOf } from "@/lib/rappel";
import { dire, majTel, useTel } from "@/lib/telephone";
import { Chantiers, PlanningChantiers } from "@/pages/pagesAPart";

// ─────────────────────────────────────────────────────────────────────────
// Planning (refait le 27/12, demande de Jonas) : d'abord « À appeler », comme un agenda, chaque jour avec l'heure
// exacte à gauche ; puis les clients à relancer sans heure fixée, les chantiers, et ce qu'il reste à organiser.
// ─────────────────────────────────────────────────────────────────────────
const rappelEvent = ({ l, ymd, heure }: Appel): IcsEvent => ({
  uid: `${l.id}-${ymd}-${heure.replace(":", "")}@ip5energie.fr`,
  date: ymd,
  time: heure,
  title: `📞 Rappeler ${l.name || "le client"}`,
  description: [l.phone && `Tél : ${formatPhone(l.phone)}`, `Statut : ${statusInfo(l.status).label || "—"}`, l.postalCode && `CP : ${l.postalCode}`, "Ouvrir dans le CRM : https://ip5energie.fr/admin"].filter(Boolean).join("\n"),
});

const joursSuivants = () =>
  Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });
const parHeure = (a: Appel, b: Appel) => (a.heure || "99").localeCompare(b.heure || "99");
const RETARDS = 4;

export default memo(function Planning({ email, all, file, qui, now, selecteur, aRanger, onRanger }: { email: string; all: Lead[]; file: FileAppel; qui: string; now: number; selecteur: ReactNode; aRanger: number; onRanger: () => void }) {
  const page = useTel((e) => e.planning);
  const chantiers = NEWS_VIEWERS.includes(email.toLowerCase());
  const auj = ymdOf(new Date(now));
  const [jour, setJour] = useState(auj);
  const [tousRetards, setTousRetards] = useState(false);

  const { duJour, retards, suite, neufs } = useMemo(() => {
    const rappels = file.maintenant.filter((a) => !a.neuf);
    const m = new Map<string, Appel[]>();
    for (const a of file.plusTard) m.set(a.ymd, [...(m.get(a.ymd) ?? []), a]);
    return {
      duJour: rappels.filter((a) => a.ymd === auj).sort(parHeure),
      retards: rappels.filter((a) => a.ymd < auj),
      suite: Array.from(m)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([j, l]) => [j, l.sort(parHeure)] as const),
      neufs: file.maintenant.length - rappels.length,
    };
  }, [file, auj]);
  // Un point sous chaque jour où il se passe quelque chose.
  const occupes = useMemo(() => {
    const s = new Set(suite.map(([j]) => j));
    if (duJour.length || retards.length) s.add(auj);
    if (chantiers) for (const l of all) for (const k of ["dateVt", "datePose"]) if (l.fields[k]) s.add(String(l.fields[k]).slice(0, 10));
    return s;
  }, [suite, duJour, retards, auj, all, chantiers]);
  const [envoye, setEnvoye] = useState(false);

  // Toute l'équipe : on dit qui doit appeler. Sinon, la ville.
  const ligne = (a: Appel) => <LigneClient key={a.l.id} l={a.l} agenda minute={now} infos={qui ? a.l.city : quiAppelle(a.l)} />;

  const allerAu = (ymd: string): void => {
    if (page !== "rappels" && page !== "chantiers") {
      majTel({ planning: "rappels" });
      return void setTimeout(() => allerAuRef.current(ymd), 450);
    }
    const p = document.querySelector<HTMLElement>(`[data-ecran="Planning"] .tel-page[aria-hidden="false"]`);
    const h = p?.querySelector<HTMLElement>(`[data-jour="${ymd}"]`);
    if (!p || !h) return dire(`Rien ${jourLong(ymd).toLowerCase()}`);
    setJour(ymd);
    p.scrollTo({ top: h.offsetTop - 14, behavior: "smooth" });
  };
  const allerAuRef = useRef(allerAu);
  allerAuRef.current = allerAu;
  // Le jour affiché suit ce qu'on lit.
  const suivre = (p: HTMLElement) => {
    const h = Array.from(p.querySelectorAll<HTMLElement>("[data-jour]")).filter((x) => x.offsetTop - p.scrollTop < 90).pop();
    if (h?.dataset.jour) setJour(h.dataset.jour);
  };
  // D'une page à l'autre, le jour marqué est celui qu'on lit sur la nouvelle.
  const changer = (k: string) => {
    majTel({ planning: k });
    const p = document.querySelector<HTMLElement>(`[data-ecran="Planning"] .tel-page[data-page="${k}"]`);
    setJour(auj);
    if (p) suivre(p);
  };
  const semaine = (
    <div className="tel-semaine">
      {joursSuivants().map((d, i) => {
        const y = ymdOf(d);
        return (
          <button key={y} type="button" onClick={() => allerAu(y)} aria-current={jour === y ? "date" : undefined} aria-label={jourLong(y)}>
            {i ? d.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "").replace(/^./, (c) => c.toUpperCase()) : "Auj."}
            <b>{d.getDate()}</b>
            <i className={occupes.has(y) ? "" : "non"} />
          </button>
        );
      })}
    </div>
  );
  const aVenir = [...duJour.filter((a) => a.quand !== "retard"), ...file.plusTard];
  const pages: PageTel[] = [
    {
      k: "rappels",
      t: "À appeler",
      n: duJour.length + retards.length,
      contenu: () => (
        <>
          {neufs > 0 && (
            <button type="button" data-vers-nouveaux="" onClick={() => majTel({ onglet: "liste", groupe: "*" })} className="tel-avis lien">
              <i style={teinte("#1f4b7f")}>
                <UserPlus size={22} strokeWidth={2.1} />
              </i>
              <span>{neufs > 1 ? `${neufs} nouveaux leads à appeler` : "1 nouveau lead à appeler"}</span>
              <ChevronRight size={20} strokeWidth={2.2} />
            </button>
          )}
          <Section jour={auj} droite={selecteur}>
            Aujourd'hui
          </Section>
          {duJour.length > 0 ? <ListeTel liste={duJour} ligne={ligne} /> : <Rien court>Aucun appel prévu aujourd'hui.</Rien>}
          {retards.length > 0 && (
            <>
              <Section nombre={retards.length} rouge>
                En retard
              </Section>
              <ListeTel liste={tousRetards ? retards : retards.slice(0, RETARDS)} ligne={ligne} />
              {retards.length > RETARDS && !tousRetards && (
                <button type="button" onClick={() => setTousRetards(true)} className="tel-lien">
                  Voir les {retards.length} appels en retard
                </button>
              )}
            </>
          )}
          {suite.map(([j, l]) => (
            <div key={j}>
              <Section jour={j} droite={<small>{dansCombien(j)}</small>}>
                {jourLong(j)}
              </Section>
              <ListeTel liste={l} ligne={ligne} />
            </div>
          ))}
          <div style={{ marginTop: 18 }}>
            {file.ensuite.length > 0 && (
              <button type="button" onClick={() => majTel({ planning: "relancer" })} className="tel-rang">
                <span>Clients à relancer, sans heure fixée</span>
                <small>{file.ensuite.length}</small>
                <ChevronRight size={19} strokeWidth={2.2} />
              </button>
            )}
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
        </>
      ),
    },
    {
      k: "relancer",
      t: "À relancer",
      n: file.ensuite.length,
      contenu: () => (
        <>
          <Section droite={selecteur}>Sans heure fixée</Section>
          {file.ensuite.length ? <ListeTel liste={file.ensuite} ligne={(a) => <LigneClient key={a.l.id} l={a.l} agenda infos={qui ? undefined : quiAppelle(a.l)} />} /> : <Rien>Personne à relancer.</Rien>}
        </>
      ),
    },
    ...(chantiers
      ? [
          { k: "chantiers", t: "Chantiers", contenu: () => <Suspense fallback={<Attente />}><Chantiers email={email} onOpenLead={(id) => void ouvrirClient(id)} /></Suspense> },
          { k: "organiser", t: "À organiser", contenu: () => <Suspense fallback={<Attente />}><PlanningChantiers email={email} onOpenLead={(id) => void ouvrirClient(id)} partie="organiser" /></Suspense> },
        ]
      : []),
  ];
  return <PagesTel nom="Planning" pages={pages} page={page} onPage={changer} droite={<BoutonChercher email={email} />} sous={semaine} onDefile={suivre} />;
});
