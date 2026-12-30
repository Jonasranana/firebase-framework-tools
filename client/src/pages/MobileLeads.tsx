import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, X } from "lucide-react";
import { Ecran } from "@/components/appli/Ecran";
import PagesTel, { type PageTel } from "@/components/appli/Pages";
import MaJournee from "@/components/appli/MaJournee";
import Planning from "@/components/appli/Planning";
import { LigneClient, ListeTel, Rien } from "@/components/appli/Morceaux";
import ChoisirGroupe from "@/components/appli/Groupes";
import { casierDe, casiersDe, familleDe, familleDuGroupe, famillesDe } from "@/lib/familles";
import { BoutonChercher } from "@/components/appli/Chercher";
import { raisonARanger } from "@/lib/aRanger";
import { ATTRIBUE_KEY } from "@/lib/crmColumns";
import type { Lead } from "@/lib/crm";
import { nomCourt, teinte } from "@/lib/etiquetteTel";
import { equipe, fileAppel, moiDans, nouveauxLeads } from "@/lib/fileAppel";
import { repos } from "@/lib/pageAPart";
import { majTel, useTel } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// Pac Pac dans l'appli (téléphone et tablette). Trois écrans, choisis dans la barre du bas :
//  - Ma journée : quoi faire maintenant, une carte à la fois (components/appli/MaJournee.tsx) ;
//  - Clients : les noms des groupes en haut, et les groupes l'un sous l'autre dans le même ordre (Jonas, 28/12) ;
//  - Planning : qui appeler, heure par heure, puis les chantiers (components/appli/Planning.tsx).
// Les deux restent prêts : passer de l'un à l'autre ne recharge rien. Les mêmes écrans servent à BETS et aux tableaux
// ajoutés (un onglet par groupe). La fiche s'ouvre par-dessus (components/ClientHote.tsx), les feuilles du bas sont
// dans components/appli/Feuilles.tsx.
// ─────────────────────────────────────────────────────────────────────────
type Groupe = { id: string; title: string; color: string };
/** Clients de test de l'équipe : tout à la fin, après « À ranger » (demande de Jonas du 28/12). */
const estTest = (g: Groupe) => g.id === "test";
type Props = {
  email: string;
  /** Pac Pac entier (sinon : BETS ou un tableau ajouté, sans nouveaux leads ni planning). */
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
    // Au changement de minute : l'heure française est écrite en haut de « Ma journée ».
    let i = 0;
    const f = () => {
      clearTimeout(i);
      if (document.visibilityState !== "visible") return;
      setT(Date.now());
      i = window.setTimeout(f, 60050 - (Date.now() % 60000));
    };
    f();
    document.addEventListener("visibilitychange", f);
    return () => {
      clearTimeout(i);
      document.removeEventListener("visibilitychange", f);
    };
  }, []);
  return t;
};

export default function MobileLeads(props: Props) {
  const { email, pacpac, all } = props;
  const planning = useTel((e) => e.onglet === "agenda") && pacpac;
  const jour = useTel((e) => e.onglet === "jour") && pacpac;
  const now = useMinute();

  // ── À qui sont les appels du planning : les miens d'abord, sinon ceux de toute l'équipe. ──
  const moi = pacpac ? moiDans(email) : "";
  const [choixQui, setChoixQui] = useState<string | null>(lireQui);
  const qui = choixQui ?? moi;
  const file = useMemo(() => (pacpac ? fileAppel(all, now, qui) : null), [pacpac, all, now, qui]);
  const aRanger = useMemo(() => (pacpac ? all.map((l) => ({ l, r: raisonARanger(l) })).filter((x) => x.r) : []), [pacpac, all]);
  const selecteur = useMemo(
    () => (
      <label className="tel-choixqui">
        {qui || "Toute l'équipe"} <ChevronDown size={16} strokeWidth={2.4} />
        <select
          value={qui}
          aria-label="Les appels de qui ?"
          onChange={(e) => {
            setChoixQui(e.target.value);
            try {
              localStorage.setItem(CLE_QUI, e.target.value);
            } catch {
              /* non essentiel */
            }
          }}
        >
          <option value="">Toute l'équipe</option>
          {equipe().map((p) => (
            <option key={p.key} value={p.label}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
    ),
    [qui, all], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const ranger = useCallback(() => majTel({ onglet: "liste", groupe: "ranger" }), []);

  // Le planning se prépare dès que le téléphone se repose, pour s'ouvrir ensuite d'un coup.
  const [pret, setPret] = useState(planning);
  useEffect(() => {
    if (planning) return setPret(true);
    let fini = false;
    void repos().then(() => !fini && setPret(true));
    return () => {
      fini = true;
    };
  }, [planning]);

  const clients = <Clients {...props} moi={moi} now={now} aRanger={aRanger} />;
  if (!pacpac) return clients;
  return (
    <>
      <Ecran visible={jour}>
        <MaJournee email={email} all={all} now={now} />
      </Ecran>
      <Ecran visible={!planning && !jour}>{clients}</Ecran>
      {(pret || planning) && file && (
        <Ecran visible={planning}>
          <Planning email={email} all={all} file={file} qui={qui} now={now} selecteur={selecteur} aRanger={aRanger.length} onRanger={ranger} />
        </Ecran>
      )}
    </>
  );
}


const Clients = memo(function Clients({ email, pacpac, titre, groups: tousGroupes, groupIdOf: casierSimple, all, query, trouves, onQuery, alerte, moi, now, aRanger }: Props & { moi: string; now: number; aRanger: { l: Lead; r: string }[] }) {
  const groupe = useTel((e) => e.groupe);
  const clientsDe = useTel((e) => e.clientsDe);

  // Clients : les 6 groupes (lib/familles.ts). Dans « Dossiers en cours », « À appeler » et « NRP », on peut n'en voir qu'une
  // partie (les anciens clients LED, les contacts…). Les autres tableaux gardent leurs groupes.
  const groups = useMemo(() => (pacpac ? famillesDe(tousGroupes) : tousGroupes), [pacpac, tousGroupes]);
  const groupIdOf = (l: Lead) => (pacpac ? familleDe(l, tousGroupes) : casierSimple(l));
  const pourMebarek = /^meba/i.test(moi) && tousGroupes.some((g) => g.id === "mebarek");
  const [partie, setPartie] = useState<Record<string, string>>((): Record<string, string> => (pacpac && pourMebarek ? { f_appeler: "mebarek" } : {}));
  const comptes = useMemo(() => {
    const m = new Map<string, number>();
    if (pacpac) for (const l of all) if (!clientsDe || l.fields[ATTRIBUE_KEY] === clientsDe) m.set(casierDe(l, tousGroupes), (m.get(casierDe(l, tousGroupes)) ?? 0) + 1);
    return m;
  }, [pacpac, all, tousGroupes, clientsDe]);

  // Un onglet par groupe, les plus récents d'abord. Un groupe vidé pendant qu'on le lit reste affiché.
  const parGroupe = useMemo(() => {
    const m = new Map<string, Lead[]>();
    for (const l of all) {
      if (clientsDe && l.fields[ATTRIBUE_KEY] !== clientsDe) continue;
      const g = groupIdOf(l);
      if (partie[g] && casierDe(l, tousGroupes) !== partie[g]) continue;
      m.set(g, [...(m.get(g) ?? []), l]);
    }
    m.forEach((l) => l.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    return m;
  }, [all, groups, clientsDe, partie]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mebarek n'appelle pas les nouveaux leads (règle de Jonas du 5/12) : son appli s'ouvre sur ses clients à lui.
  const accueil = !pacpac ? "" : pourMebarek ? "f_appeler" : "nouveaux";

  const premier = groups.find((g) => parGroupe.get(g.id)?.length)?.id ?? groups[0]?.id ?? "";
  const [page, setPage] = useState(accueil);
  const pageVue = page || premier;
  // Groupe demandé par la recherche ou le planning ; « * » : le premier onglet.
  useEffect(() => {
    if (!groupe || !pacpac) return;
    const g = groupe === "*" ? accueil : familleDuGroupe(groupe);
    if (g !== groupe && groupe !== "*") setPartie((x) => ({ ...x, [g]: groupe }));
    setPage(g);
    // Demandé par un bouton : on arrive au début du groupe, pas là où on s'était arrêté.
    setLu(null);
    document.querySelector(`[data-ecran="Clients"] [data-page="${CSS.escape(g)}"]`)?.scrollTo({ top: 0 });
    majTel({ groupe: "" });
  }, [groupe, pacpac]); // eslint-disable-line react-hooks/exhaustive-deps
  const recherche = query.trim();
  useEffect(() => {
    if (recherche) setPage("recherche");
  }, [recherche]);

  const filtre = clientsDe && (
    <button type="button" onClick={() => majTel({ clientsDe: "" })} className="tel-filtre">
      Clients de {equipe().find((p) => p.key === clientsDe)?.label ?? clientsDe} <X size={16} strokeWidth={2.4} />
    </button>
  );
  const choixPartie = (g: Groupe) => {
    const l = casiersDe(g.id, tousGroupes).filter((x) => comptes.get(x.id));
    if (!pacpac || l.length < 2) return null;
    const v = partie[g.id] ?? "";
    const total = l.reduce((s, x) => s + (comptes.get(x.id) ?? 0), 0);
    return (
      <label className="tel-partie" data-partie-de={g.id}>
        <span>{v ? nomCourt(l.find((x) => x.id === v)?.title ?? "") : "Tout voir"}</span>
        <ChevronDown size={18} strokeWidth={2.3} />
        <select value={v} aria-label={`Que voir dans ${nomCourt(g.title)} ?`} onChange={(e) => (setLu(null), setPartie((x) => ({ ...x, [g.id]: e.target.value })))}>
          <option value="">Tout voir ({total})</option>
          {l.map((x) => (
            <option key={x.id} value={x.id}>
              {nomCourt(x.title)} ({comptes.get(x.id)})
            </option>
          ))}
        </select>
      </label>
    );
  };
  const visibles = groups.filter((g) => (parGroupe.get(g.id)?.length ?? 0) > 0 || g.id === pageVue || g.id === accueil || !!partie[g.id]);
  const suite = [...visibles.filter((g) => g.id === accueil), ...visibles.filter((g) => g.id !== accueil && !estTest(g)), ...visibles.filter(estTest)];
  const ligneClient = (x: Lead) => {
    return <LigneClient key={x.id} l={x} minute={x.rappelLe || x.status === "nouveau_lead" ? now : 0} />;
  };
  // Le premier groupe de la page est déjà écrit en grand en haut : son titre n'est pas répété.
  const ligne = (premier: string) => (x: Lead | Groupe) =>
    "title" in x ? (
      <li key={`groupe-${x.id}`} className={`tel-groupe ${x.id === premier ? "cache" : ""}`} aria-hidden={x.id === premier || undefined} data-groupe={x.id} style={teinte(x.color)}>
        <i />
        {nomCourt(x.title)} <small>{parGroupe.get(x.id)?.length ?? 0}</small>
      </li>
    ) : (
      ligneClient(x)
    );

  // Les groupes l'un sous l'autre, dans l'ordre des noms du haut (Jonas, 28/12) : l'onglet choisi, puis les suivants en
  // descendant. L'ordre des appels, lui, est dans Planning.
  // En descendant, l'onglet suit le groupe qu'on lit (PagesTel, onLire) : sa page commence alors au groupe d'avant, pour
  // pouvoir remonter.
  const [lu, setLu] = useState<{ k: string; de: string; n: number } | null>(null);
  const lire = useCallback(
    (k: string, rang: number | null) => {
      const avant = suite[suite.findIndex((g) => g.id === k) - 1];
      if (rang === null) return setLu((x) => (x?.k === k ? null : x));
      setLu({ k, de: avant?.id ?? k, n: (avant ? (parGroupe.get(avant.id)?.length ?? 0) + 1 : 0) + rang + 40 });
      setPage(k);
    },
    [suite, parGroupe], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const pageGroupe = (g: Groupe): PageTel => ({
    k: g.id,
    t: nomCourt(g.title),
    n: parGroupe.get(g.id)?.length ?? 0,
    contenu: () => {
      const vue = lu?.k === g.id ? lu : null;
      const de = suite.find((x) => x.id === vue?.de) ?? g;
      const l = suite.slice(suite.indexOf(de)).flatMap((x): (Lead | Groupe)[] => [x, ...(parGroupe.get(x.id) ?? [])]);
      return (
        <>
          {de.id === accueil && alerte}
          {filtre}
          {choixPartie(de)}
          {!parGroupe.get(de.id)?.length && <Rien court>{de.id === "nouveaux" ? "Aucun nouveau lead." : "Aucun client dans ce groupe."}</Rien>}
          <ListeTel key={de.id} depart={vue?.n} liste={l} ligne={ligne(de.id)} />
        </>
      );
    },
  });
  const pages: PageTel[] = [
    ...(recherche
      ? [
          {
            k: "recherche",
            t: `« ${recherche} »`,
            contenu: () => (
              <>
                {trouves.length ? <ListeTel liste={trouves} ligne={(l) => <LigneClient key={l.id} l={l} />} /> : <Rien>Aucun client ne correspond.</Rien>}
                <button type="button" onClick={() => (onQuery(""), setPage(accueil))} className="tel-lien">
                  Fermer la recherche
                </button>
              </>
            ),
          },
        ]
      : []),
    ...suite.filter((g) => !estTest(g)).map(pageGroupe),
    ...(aRanger.length || page === "ranger" ? [{ k: "ranger", t: "À ranger", n: aRanger.length, contenu: () => (aRanger.length ? <ListeTel liste={aRanger} ligne={({ l, r }) => <LigneClient key={l.id} l={l} texte={r} />} /> : <Rien>Tout est rangé.</Rien>) }] : []),
    ...suite.filter(estTest).map(pageGroupe),
  ];

  const [choix, setChoix] = useState(false);
  const allerGroupe = (k: string) => {
    setLu(null);
    setPage(k);
    document.querySelector(`[data-ecran="${CSS.escape(titre ?? "Clients")}"] [data-page="${CSS.escape(k)}"]`)?.scrollTo({ top: 0 });
  };

  return (
    <>
    <PagesTel
      nom={titre ?? "Clients"}
      titre={titre}
      pages={pages}
      page={pageVue}
      onPage={setPage}
      onLire={lire}
      onTitre={pages.length > 2 ? () => setChoix(true) : undefined}
      montrer={pacpac ? "Glissez pour changer de groupe" : undefined}
      droite={<BoutonChercher email={email} />}
    />
    {choix && <ChoisirGroupe personnes={pacpac} groupes={pages.filter((p) => p.k !== "recherche").map((p) => ({ id: p.k, titre: p.t, n: p.n ?? 0 }))} actuel={pageVue} onChoisir={allerGroupe} onFermer={() => setChoix(false)} />}
    </>
  );
});
