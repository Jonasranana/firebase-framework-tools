import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CalendarPlus, ChevronDown, ChevronRight, X } from "lucide-react";
import BrandLoader from "@/components/BrandLoader";
import PagesTel, { type PageTel } from "@/components/appli/Pages";
import { Fini, LigneClient, ListeTel, TeteClient, jourLong, phraseAppel } from "@/components/appli/Morceaux";
import { BoutonChercher } from "@/components/appli/Chercher";
import { raisonARanger } from "@/lib/aRanger";
import { ATTRIBUE_KEY } from "@/lib/crmColumns";
import { NEWS_VIEWERS, formatPhone, statusInfo, type Lead } from "@/lib/crm";
import { nomCourt } from "@/lib/etiquetteTel";
import { equipe, fileAppel, moiDans, quiAppelle, type Appel } from "@/lib/fileAppel";
import { ouvrirClient } from "@/lib/ficheClient";
import { buildIcs, openIcs, type IcsEvent } from "@/lib/ics";
import { noteLead } from "@/lib/noteLead";
import { ymdOf } from "@/lib/rappel";
import { dire, majTel, retourMenu, useTel } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// Pac Pac dans l'appli (téléphone et tablette). Deux écrans, choisis dans la barre du bas :
//  - Clients : « À appeler » (qui appeler maintenant, puis les suivants), puis un onglet par groupe ;
//  - Planning : les rappels et les chantiers, jour par jour.
// Les mêmes écrans servent à BETS et aux tableaux ajoutés (un onglet par groupe, sans « À appeler »).
// La fiche s'ouvre par-dessus (components/ClientHote.tsx), les feuilles du bas sont dans components/appli/Feuilles.tsx.
// ─────────────────────────────────────────────────────────────────────────
const PlanningChantiers = lazy(() => import("./PlanningChantiers"));
const Chantiers = lazy(() => import("./Chantiers"));

type Groupe = { id: string; title: string; color: string };
type Props = {
  email: string;
  /** Pac Pac entier (sinon : BETS ou un tableau ajouté, sans « À appeler » ni planning). */
  pacpac: boolean;
  /** Nom de l'écran quand il est ouvert depuis le menu. */
  titre?: string;
  groups: Groupe[];
  groupIdOf: (l: Lead) => string;
  /** Tous les clients de ce tableau. */
  all: Lead[];
  /** Recherche demandée par une autre page (« voir ce client dans Pac Pac »). */
  query: string;
  trouves: Lead[];
  onQuery: (q: string) => void;
  /** Alerte pub, erreur d'enregistrement : en haut de la feuille. */
  alerte?: ReactNode;
};

const CLE_QUI = "crm-tel-appels-de";
const lireQui = () => {
  try {
    return localStorage.getItem(CLE_QUI);
  } catch {
    return null;
  }
};

// L'heure avance : un rappel « à 14:30 » devient en retard sans toucher à l'écran.
const useMinute = () => {
  const [t, setT] = useState(() => Date.now());
  useEffect(() => {
    const f = () => document.visibilityState === "visible" && setT(Date.now());
    const i = setInterval(f, 60000);
    document.addEventListener("visibilitychange", f);
    return () => {
      clearInterval(i);
      document.removeEventListener("visibilitychange", f);
    };
  }, []);
  return t;
};

const Rien = ({ children }: { children: ReactNode }) => <p className="tel-rien">{children}</p>;

/** Titre d'un jour ; à droite de la première ligne, à qui sont ces appels. */
const Section = ({ children, nombre, droite, jour }: { children: ReactNode; nombre?: number; droite?: ReactNode; jour?: string }) => (
  <h2 className="tel-section" data-jour={jour}>
    <span>
      {children} {!!nombre && <small>{nombre}</small>}
    </span>
    {droite}
  </h2>
);

// Les rappels rangés par jour. Un rappel en retard se fait aujourd'hui.
const parJour = (l: Appel[]) => {
  const auj = ymdOf(new Date());
  const m = new Map<string, Appel[]>();
  for (const a of l) {
    const j = a.quand === "plus" ? a.ymd : auj;
    m.set(j, [...(m.get(j) ?? []), a]);
  }
  return Array.from(m).sort(([a], [b]) => a.localeCompare(b));
};

export default function MobileLeads(props: Props) {
  const { email, pacpac, titre, groups, groupIdOf, all, query, trouves, onQuery, alerte } = props;
  const { onglet, groupe, clientsDe } = useTel();
  const planning = pacpac && onglet === "agenda";
  const now = useMinute();

  // ── À qui sont les appels : les miens d'abord, sinon ceux de toute l'équipe. ──
  const [choixQui, setChoixQui] = useState<string | null>(lireQui);
  const qui = choixQui ?? moiDans(email);
  const changerQui = (v: string) => {
    setChoixQui(v);
    try {
      localStorage.setItem(CLE_QUI, v);
    } catch {
      /* non essentiel */
    }
  };
  const file = useMemo(() => (pacpac ? fileAppel(all, now, qui) : null), [pacpac, all, now, qui]);
  const personnes = pacpac ? equipe() : [];
  const SelecteurQui = (
    <label className="tel-choixqui">
      {qui || "Toute l'équipe"} <ChevronDown size={16} strokeWidth={2.4} />
      <select value={qui} aria-label="Les appels de qui ?" onChange={(e) => changerQui(e.target.value)}>
        <option value="">Toute l'équipe</option>
        {personnes.map((p) => (
          <option key={p.key} value={p.label}>
            {p.label}
          </option>
        ))}
      </select>
    </label>
  );

  // ── Les groupes : un onglet chacun, les plus récents d'abord. Un groupe vidé pendant qu'on le lit reste affiché. ──
  const parGroupe = useMemo(() => {
    const m = new Map<string, Lead[]>();
    for (const l of all) {
      if (clientsDe && l.fields[ATTRIBUE_KEY] !== clientsDe) continue;
      const g = groupIdOf(l);
      m.set(g, [...(m.get(g) ?? []), l]);
    }
    m.forEach((l) => l.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    return m;
  }, [all, groups, clientsDe]); // eslint-disable-line react-hooks/exhaustive-deps
  const aRanger = useMemo(() => (pacpac ? all.map((l) => ({ l, r: raisonARanger(l) })).filter((x) => x.r) : []), [pacpac, all]);

  const [page, setPage] = useState(pacpac ? "appeler" : "");
  const premier = groups.find((g) => parGroupe.get(g.id)?.length)?.id ?? groups[0]?.id ?? "";
  const pageVue = page || premier;
  // Groupe choisi dans la recherche.
  useEffect(() => {
    if (!groupe || !pacpac) return;
    setPage(groupe);
    majTel({ groupe: "" });
  }, [groupe, pacpac]);
  const recherche = query.trim();
  useEffect(() => {
    if (recherche) setPage("recherche");
  }, [recherche]);

  // ── Le client à appeler maintenant. Il ne change pas sous le doigt : seulement quand on s'en est occupé, ou au retour dans l'appli. ──
  const tous = useMemo(() => (file ? [...file.maintenant, ...file.ensuite] : []), [file]);
  const tenu = useRef("");
  const garde = tous.find((a) => a.l.id === tenu.current);
  const premierAppel = garde ?? tous[0];
  tenu.current = premierAppel?.l.id ?? "";
  useEffect(() => {
    const f = () => document.visibilityState === "hidden" && (tenu.current = "");
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);
  useEffect(() => {
    tenu.current = "";
  }, [qui]);

  // Toute l'équipe : on dit qui doit appeler. Sinon, l'heure du bouton suffit ; sans heure, depuis quand le client attend.
  const ligneAppel = useCallback((a: Appel) => <LigneClient key={a.l.id} l={a.l} neuf={a.neuf} parJour minute={a.quand === "libre" ? 0 : now} infos={qui ? (a.quand === "libre" ? undefined : "") : quiAppelle(a.l)} />, [now, qui]);

  const PageAppeler: PageTel = {
    k: "appeler",
    t: "À appeler",
    n: file?.maintenant.length,
    tete: file && (
      <div className="tel-tete" data-client-tete={premierAppel?.l.id}>
        {premierAppel ? (
          <div key={premierAppel.l.id} className="tel-entre">
            <TeteClient a={premierAppel} note={noteAppel(premierAppel, now)} />
          </div>
        ) : (
          <Fini>{file.plusTard[0] ? `Le prochain : ${phraseAppel(file.plusTard[0])}.` : "Aucun appel prévu."}</Fini>
        )}
      </div>
    ),
    contenu: () => {
      if (!file) return null;
      const reste = file.maintenant.filter((a) => a !== premierAppel);
      const ensuite = file.ensuite.filter((a) => a !== premierAppel);
      const suite = parJour(file.plusTard);
      return (
        <>
          {alerte}
          {(reste.length > 0 || ensuite.length === 0) && <Section droite={SelecteurQui}>Aujourd'hui</Section>}
          {reste.length > 0 ? <ListeTel liste={reste} ligne={ligneAppel} /> : ensuite.length === 0 && <Rien>{premierAppel ? "Personne d'autre à appeler aujourd'hui." : "Personne à appeler aujourd'hui."}</Rien>}
          {ensuite.length > 0 && (
            <>
              <Section nombre={ensuite.length} droite={reste.length ? undefined : SelecteurQui}>
                Ensuite
              </Section>
              <ListeTel liste={suite.length ? ensuite.slice(0, 12) : ensuite} ligne={ligneAppel} />
              {suite.length > 0 && ensuite.length > 12 && (
                <button type="button" onClick={() => setPage("ensuite")} className="tel-lien">
                  Voir les {ensuite.length} clients
                </button>
              )}
            </>
          )}
          {suite.map(([j, l]) => (
            <div key={j}>
              <Section>{jourLong(j)}</Section>
              <ListeTel liste={l} ligne={ligneAppel} />
            </div>
          ))}
        </>
      );
    },
  };

  const pagesClients = (): PageTel[] => [
    ...(recherche
      ? [
          {
            k: "recherche",
            t: `« ${recherche} »`,
            contenu: () => (
              <>
                {trouves.length ? <ListeTel liste={trouves} ligne={(l) => <LigneClient key={l.id} l={l} />} /> : <Rien>Aucun client ne correspond.</Rien>}
                <button type="button" onClick={() => (onQuery(""), setPage(pacpac ? "appeler" : ""))} className="tel-lien">
                  Fermer la recherche
                </button>
              </>
            ),
          },
        ]
      : []),
    ...(pacpac ? [PageAppeler] : []),
    ...(page === "ensuite" && file ? [{ k: "ensuite", t: "Ensuite", n: file.ensuite.length, contenu: () => <ListeTel liste={file.ensuite} ligne={ligneAppel} /> }] : []),
    ...groups
      .filter((g) => (parGroupe.get(g.id)?.length ?? 0) > 0 || g.id === pageVue)
      .map((g) => {
        const l = parGroupe.get(g.id) ?? [];
        return {
          k: g.id,
          t: nomCourt(g.title),
          n: l.length,
          contenu: () => (
            <>
              {clientsDe && (
                <button type="button" onClick={() => majTel({ clientsDe: "" })} className="tel-filtre">
                  Clients de {personnes.find((p) => p.key === clientsDe)?.label ?? clientsDe} <X size={16} strokeWidth={2.4} />
                </button>
              )}
              {l.length ? <ListeTel liste={l} ligne={(x) => <LigneClient key={x.id} l={x} minute={x.rappelLe ? now : 0} />} /> : <Rien>Aucun client ici.</Rien>}
            </>
          ),
        };
      }),
    ...(aRanger.length || page === "ranger" ? [{ k: "ranger", t: "À ranger", n: aRanger.length, contenu: () => (aRanger.length ? <ListeTel liste={aRanger} ligne={({ l, r }) => <LigneClient key={l.id} l={l} texte={r} />} /> : <Rien>Tout est rangé.</Rien>) }] : []),
  ];

  if (planning) return <Planning email={email} all={all} file={file!} selecteur={SelecteurQui} ligne={ligneAppel} aRanger={aRanger.length} onRanger={() => (setPage("ranger"), majTel({ onglet: "liste" }))} />;
  return <PagesTel nom={titre ?? "Clients"} titre={titre} onRetour={titre ? retourMenu : undefined} pages={pagesClients()} page={pageVue} onPage={setPage} droite={<BoutonChercher email={email} />} />;
}

/** Sous le nom du client à appeler : quand, sinon ce qui le rend intéressant. */
const noteAppel = (a: Appel, now: number) => {
  const p = phraseAppel(a, now);
  if (p) return p;
  const x = noteLead(a.l);
  return [x && x.n >= 70 ? "bon profil" : "", a.l.city].filter(Boolean).join(", ") || formatPhone(a.l.phone);
};

// ── Planning : rappels, chantiers, et ce qu'il reste à organiser. ─────────────────────────────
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

function Planning({ email, all, file, selecteur, ligne, aRanger, onRanger }: { email: string; all: Lead[]; file: { maintenant: Appel[]; plusTard: Appel[] }; selecteur: ReactNode; ligne: (a: Appel) => ReactNode; aRanger: number; onRanger: () => void }) {
  const { planning: page } = useTel();
  const chantiers = NEWS_VIEWERS.includes(email.toLowerCase());
  const [jour, setJour] = useState(() => ymdOf(new Date()));
  const rappels = useMemo(() => [...file.maintenant.filter((a) => !a.neuf), ...file.plusTard], [file]);
  const jours = useMemo(() => parJour(rappels), [rappels]);
  // Un point sous chaque jour où il se passe quelque chose.
  const occupes = useMemo(() => {
    const s = new Set(jours.map(([j]) => j));
    if (chantiers) for (const l of all) for (const k of ["dateVt", "datePose"]) if (l.fields[k]) s.add(String(l.fields[k]).slice(0, 10));
    return s;
  }, [jours, all, chantiers]);
  const [envoye, setEnvoye] = useState(false);

  const allerAu = (ymd: string): void => {
    if (page === "organiser") {
      majTel({ planning: "chantiers" });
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
  const attente = (
    <div style={{ paddingTop: 40 }}>
      <BrandLoader />
    </div>
  );
  const pages: PageTel[] = [
    {
      k: "rappels",
      t: "Rappels",
      n: rappels.length,
      contenu: () => (
        <>
          {!jours.length && (
            <>
              <Section droite={selecteur}>Aujourd'hui</Section>
              <Rien>Aucun rappel prévu.</Rien>
            </>
          )}
          {jours.map(([j, l], i) => (
            <div key={j}>
              <Section jour={j} droite={i ? undefined : selecteur}>
                {jourLong(j)}
              </Section>
              <ListeTel liste={l} ligne={ligne} />
            </div>
          ))}
          <div style={{ marginTop: 18 }}>
            {aRanger > 0 && (
              <button type="button" onClick={onRanger} className="tel-rang">
                <span>Fiches à ranger, rappels oubliés</span>
                <small>{aRanger}</small>
                <ChevronRight size={19} strokeWidth={2.2} />
              </button>
            )}
            {rappels.some((a) => a.quand !== "retard") && (
              <button type="button" onClick={() => openIcs(buildIcs(rappels.filter((a) => a.quand !== "retard").map(rappelEvent))).then(() => setEnvoye(true))} className="tel-rang">
                <CalendarPlus size={22} strokeWidth={1.9} />
                <span>{envoye ? "Envoyé à l'agenda" : "Mettre dans l'agenda du téléphone"}</span>
              </button>
            )}
          </div>
        </>
      ),
    },
    ...(chantiers
      ? [
          { k: "chantiers", t: "Chantiers", contenu: () => <Suspense fallback={attente}><Chantiers email={email} onOpenLead={(id) => void ouvrirClient(id)} /></Suspense> },
          { k: "organiser", t: "À organiser", contenu: () => <Suspense fallback={attente}><PlanningChantiers email={email} onOpenLead={(id) => void ouvrirClient(id)} partie="organiser" /></Suspense> },
        ]
      : []),
  ];
  return <PagesTel nom="Planning" pages={pages} page={page} onPage={(k) => majTel({ planning: k })} droite={<BoutonChercher email={email} />} sous={semaine} onDefile={suivre} />;
}
