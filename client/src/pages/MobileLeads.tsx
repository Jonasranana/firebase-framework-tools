import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, X } from "lucide-react";
import { Ecran } from "@/components/appli/Ecran";
import PagesTel, { type PageTel } from "@/components/appli/Pages";
import Planning from "@/components/appli/Planning";
import { Fini, LigneClient, ListeTel, Rien, Section, TeteClient, phraseAppel } from "@/components/appli/Morceaux";
import { BoutonChercher } from "@/components/appli/Chercher";
import { raisonARanger } from "@/lib/aRanger";
import { ATTRIBUE_KEY } from "@/lib/crmColumns";
import type { Lead } from "@/lib/crm";
import { enBref } from "@/lib/essentielClient";
import { nomCourt } from "@/lib/etiquetteTel";
import { equipe, fileAppel, moiDans, nouveauxLeads, type Appel, type FileAppel } from "@/lib/fileAppel";
import { repos } from "@/lib/pageAPart";
import { majTel, retourMenu, useTel } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// Pac Pac dans l'appli (téléphone et tablette). Deux écrans, choisis dans la barre du bas :
//  - Clients : les nouveaux leads d'abord, en grand (demande de Jonas du 27/12), puis un onglet par groupe ;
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

export default function MobileLeads(props: Props) {
  const { email, pacpac, all } = props;
  const planning = useTel((e) => e.onglet === "agenda") && pacpac;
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
      <Ecran visible={!planning}>{clients}</Ecran>
      {(pret || planning) && file && (
        <Ecran visible={planning}>
          <Planning email={email} all={all} file={file} qui={qui} now={now} selecteur={selecteur} aRanger={aRanger.length} onRanger={ranger} />
        </Ecran>
      )}
    </>
  );
}

// ── Clients ─────────────────────────────────────────────────────────────────────────────────
const VIDE: FileAppel = { maintenant: [], ensuite: [], plusTard: [] };

const Clients = memo(function Clients({ email, pacpac, titre, groups, groupIdOf, all, query, trouves, onQuery, alerte, moi, now, aRanger }: Props & { moi: string; now: number; aRanger: { l: Lead; r: string }[] }) {
  const groupe = useTel((e) => e.groupe);
  const clientsDe = useTel((e) => e.clientsDe);

  // Un onglet par groupe, les plus récents d'abord. Un groupe vidé pendant qu'on le lit reste affiché.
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

  // Mebarek n'appelle pas les nouveaux leads (règle de Jonas du 5/12) : son appli s'ouvre sur ses clients à lui.
  const pourMebarek = /^meba/i.test(moi) && groups.some((g) => g.id === "mebarek");
  const accueil = !pacpac ? "" : pourMebarek ? "mebarek" : "nouveaux";
  const neufs = useMemo(() => (pacpac ? nouveauxLeads(all, now) : []), [pacpac, all, now]);
  const siens = useMemo(() => (pourMebarek ? fileAppel(all, now, moi) : VIDE), [pourMebarek, all, now, moi]);
  const aAppeler = useMemo(() => (pourMebarek ? [...siens.maintenant, ...siens.ensuite] : neufs), [pourMebarek, siens, neufs]);

  const premier = groups.find((g) => parGroupe.get(g.id)?.length)?.id ?? groups[0]?.id ?? "";
  const [page, setPage] = useState(accueil);
  const pageVue = page || premier;
  // Groupe demandé par la recherche ou le planning ; « * » : le premier onglet.
  useEffect(() => {
    if (!groupe || !pacpac) return;
    setPage(groupe === "*" ? accueil : groupe);
    majTel({ groupe: "" });
  }, [groupe, pacpac]); // eslint-disable-line react-hooks/exhaustive-deps
  const recherche = query.trim();
  useEffect(() => {
    if (recherche) setPage("recherche");
  }, [recherche]);

  // ── Le client en grand. Il ne change pas sous le doigt : seulement quand on s'en est occupé, ou au retour dans l'appli. ──
  const tenu = useRef("");
  const premierAppel = aAppeler.find((a) => a.l.id === tenu.current) ?? aAppeler[0];
  tenu.current = premierAppel?.l.id ?? "";
  useEffect(() => {
    const f = () => document.visibilityState === "hidden" && (tenu.current = "");
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);
  const dernier = pacpac && !premierAppel ? all.reduce((x, l) => (l.group === "nouveaux" && l.createdAt > x ? l.createdAt : x), "") : "";
  const tete = (
    <div className="tel-tete" data-client-tete={premierAppel?.l.id}>
      {premierAppel ? (
        <div key={premierAppel.l.id} className="tel-entre">
          <TeteClient a={premierAppel} note={phraseAppel(premierAppel, now) || undefined} infos={enBref(premierAppel.l)} />
        </div>
      ) : (
        <Fini>{pourMebarek ? "Personne d'autre à appeler." : `Tous les nouveaux leads sont appelés.${dernier ? ` Le dernier est arrivé ${arrivee(dernier)}.` : ""}`}</Fini>
      )}
    </div>
  );

  const filtre = clientsDe && (
    <button type="button" onClick={() => majTel({ clientsDe: "" })} className="tel-filtre">
      Clients de {equipe().find((p) => p.key === clientsDe)?.label ?? clientsDe} <X size={16} strokeWidth={2.4} />
    </button>
  );
  const ligneNeuf = (a: Appel) => <LigneClient key={a.l.id} l={a.l} neuf minute={now} texte={a.quand === "libre" ? enBref(a.l) : maj(phraseAppel(a, now))} />;
  const ligneClient = (x: Lead) => <LigneClient key={x.id} l={x} minute={x.rappelLe ? now : 0} />;

  const pageGroupe = (g: Groupe): PageTel => {
    const l = parGroupe.get(g.id) ?? [];
    if (pacpac && g.id === "nouveaux") {
      const reste = neufs.filter((a) => pourMebarek || a !== premierAppel);
      const aVoir = new Set(neufs.map((a) => a.l.id));
      const vus = l.filter((x) => !aVoir.has(x.id));
      return {
        k: g.id,
        t: nomCourt(g.title),
        n: neufs.length,
        tete: pourMebarek ? undefined : tete,
        contenu: () => (
          <>
            {!pourMebarek && alerte}
            {filtre}
            {reste.length > 0 && (
              <>
                <Section>Pas encore appelés</Section>
                <ListeTel liste={reste} ligne={ligneNeuf} />
              </>
            )}
            {vus.length > 0 && (
              <>
                <Section nombre={vus.length}>Déjà appelés</Section>
                <ListeTel liste={vus} ligne={ligneClient} />
              </>
            )}
            {!reste.length && !vus.length && <Rien>{premierAppel && !pourMebarek ? "Pas d'autre nouveau lead." : "Aucun nouveau lead."}</Rien>}
          </>
        ),
      };
    }
    const lesSiens = pourMebarek && g.id === "mebarek";
    return {
      k: g.id,
      t: nomCourt(g.title),
      n: l.length,
      tete: lesSiens ? tete : undefined,
      contenu: () => (
        <>
          {lesSiens && alerte}
          {filtre}
          {l.length ? <ListeTel liste={lesSiens ? l.filter((x) => x.id !== premierAppel?.l.id) : l} ligne={ligneClient} /> : <Rien>Aucun client ici.</Rien>}
        </>
      ),
    };
  };
  const visibles = groups.filter((g) => (parGroupe.get(g.id)?.length ?? 0) > 0 || g.id === pageVue || g.id === accueil);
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
    ...[...visibles.filter((g) => g.id === accueil), ...visibles.filter((g) => g.id !== accueil && !estTest(g))].map(pageGroupe),
    ...(aRanger.length || page === "ranger" ? [{ k: "ranger", t: "À ranger", n: aRanger.length, contenu: () => (aRanger.length ? <ListeTel liste={aRanger} ligne={({ l, r }) => <LigneClient key={l.id} l={l} texte={r} />} /> : <Rien>Tout est rangé.</Rien>) }] : []),
    ...visibles.filter(estTest).map(pageGroupe),
  ];

  return (
    <PagesTel
      nom={titre ?? "Clients"}
      titre={titre}
      onRetour={titre ? retourMenu : undefined}
      pages={pages}
      page={pageVue}
      onPage={setPage}
      montrer={pacpac ? "Glissez pour changer de groupe" : undefined}
      droite={<BoutonChercher email={email} />}
    />
  );
});

const maj = (t: string) => t && t[0].toUpperCase() + t.slice(1);
/** « hier à 18:20 », « le 21 décembre ». */
const arrivee = (iso: string) => {
  const d = new Date(iso);
  const n = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(iso).setHours(12, 0, 0, 0)) / 86400000);
  const h = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return n === 0 ? `aujourd'hui à ${h}` : n === 1 ? `hier à ${h}` : `le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`;
};
