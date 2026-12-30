import { useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";
import { Search, X } from "lucide-react";
import FeuilleBas, { useFermerFeuille } from "@/components/FeuilleBas";
import { ReglagesPacPac } from "@/components/ClientHote";
import { EtiquetteTel, LigneTel, ListeTel, BoutonAppel } from "@/components/appli/Morceaux";
import { chercherClients } from "@/lib/chercherClients";
import { LEADS_BOARD_ID, formatPhone, statusInfo, type Lead } from "@/lib/crm";
import { useLeads } from "@/lib/crmStore";
import { couleurTel } from "@/lib/etiquetteTel";
import { quandAppeler } from "@/lib/fileAppel";
import { clientsRecents, ouEst, ouvrirClient, tableauAffiche } from "@/lib/ficheClient";
import { ouvrirFeuille } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// Chercher un client, depuis tous les écrans de l'appli : son nom, 4 chiffres de son numéro ou sa ville.
// Toujours dans tous les groupes et tous les tableaux ; le groupe est écrit au-dessus de chaque nom (Jonas, 29/12).
// Avant d'écrire : les derniers clients ouverts. Pour aller à un groupe : toucher son nom en haut de Clients.
// ─────────────────────────────────────────────────────────────────────────

/** Ce que la page ouverte a de plus que Pac Pac (dossiers PRAIMY…) : trouvé en premier. */
export type RechercheIci = { titre: string; trouver: (texte: string) => ReactNode[] };

/** La loupe du haut de l'écran. */
export function BoutonChercher({ email, ici }: { email: string; ici?: RechercheIci }) {
  const [ouvert, setOuvert] = useState(false);
  const champ = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          // Affiché tout de suite : l'iPhone n'ouvre le clavier que pendant le toucher.
          flushSync(() => setOuvert(true));
          champ.current?.focus();
        }}
        aria-label="Chercher un client"
        className="tel-rond"
      >
        <Search size={24} strokeWidth={2.1} />
      </button>
      {ouvert && (
        <FeuilleBas titre="Chercher un client" sansTitre haute onFermer={() => setOuvert(false)}>
          <Recherche email={email} champ={champ} ici={ici} />
        </FeuilleBas>
      )}
    </>
  );
}

const DANS = new Set(["leads", ""]);
export function Recherche({ email, champ, ici, onChoisir, question, avant }: { /** Des clients proposés avant d'écrire. */ avant?: { titre: string; clients: Lead[] } | false; /** Écrite au-dessus de la case, toujours visible : « Rappeler quel client ? ». */ question?: string; email: string; ici?: RechercheIci; champ?: RefObject<HTMLInputElement>; /** On cherche un client pour lui faire quelque chose (rappel, commentaire) : pas d'appel ni de groupes. */ onChoisir?: (l: Lead) => void }) {
  const { data, partiel } = useLeads();
  const fermer = useFermerFeuille();
  const [q, setQ] = useState("");
  const [, setPretes] = useState(0);
  const [sansTableau] = useState(() => tableauAffiche() === null);
  const texte = q.trim();
  const trouves = useMemo(() => (texte && data ? chercherClients(texte, onChoisir ? data.filter((l) => DANS.has(l.board)) : data, 1, 300) : []), [texte, data, onChoisir]);
  const recents = useMemo(() => {
    const parId = new Map((data ?? []).map((l) => [l.id, l]));
    return clientsRecents()
      .map((id) => parId.get(id))
      .filter((l): l is Lead => !!l && (!onChoisir || DANS.has(l.board)))
      .slice(0, onChoisir ? 8 : 4);
  }, [data, onChoisir]);
  const dossiers = texte && ici ? ici.trouver(texte) : [];
  const ligne = (l: Lead) => {
    const s = statusInfo(l.status);
    const pac = (l.board || LEADS_BOARD_ID) === LEADS_BOARD_ID;
    return (
      <LigneTel
        key={l.id}
        data-resultat={l.id}
        lieu={ouEst(l)}
        nom={l.name || "Sans nom"}
        etiquette={pac && s.label ? <EtiquetteTel texte={s.label} hex={couleurTel(s)} de={l.name} fleche={!onChoisir} onClick={onChoisir ? undefined : (b) => ouvrirFeuille("etiquette", l.id, b)} /> : undefined}
        infos={l.city || (l.phone ? formatPhone(l.phone) : "Pas de numéro")}
        droite={onChoisir ? undefined : <BoutonAppel a={quandAppeler(l)} />}
        aller={onChoisir ? "Choisir" : undefined}
        onOuvrir={() => {
          fermer();
          if (onChoisir) onChoisir(l);
          else ouvrirClient(l.id);
        }}
      />
    );
  };
  return (
    <>
      {sansTableau && <ReglagesPacPac email={email} onPretes={setPretes} />}
      <div className="tel-chercher">
        {question && <h2>{question}</h2>}
        <Search size={22} strokeWidth={2.1} />
        <input ref={champ} value={q} onChange={(e) => setQ(e.target.value)} type="search" autoComplete="off" autoCorrect="off" enterKeyHint="search" placeholder="Nom, téléphone, ville" aria-label="Chercher un client" />
        {q && (
          <button type="button" aria-label="Effacer" onClick={() => setQ("")}>
            <X size={20} strokeWidth={2.2} />
          </button>
        )}
      </div>
      {texte ? (
        <>
          {dossiers.length > 0 && (
            <>
              <h3 className="tel-section">{ici?.titre}</h3>
              <ul className="tel-lignes">{dossiers}</ul>
              {trouves.length > 0 && <h3 className="tel-section">Clients</h3>}
            </>
          )}
          {trouves.length > 0 && (
            <>
              {!dossiers.length && (
                <h3 className="tel-section" data-trouves="">
                  {trouves.length} client{trouves.length > 1 ? "s" : ""} trouvé{trouves.length > 1 ? "s" : ""}
                </h3>
              )}
              <ListeTel key={texte} liste={trouves} ligne={ligne} />
            </>
          )}
          {!trouves.length && !dossiers.length && <p className="tel-rien">{!data || partiel ? "Recherche en cours…" : "Personne à ce nom."}</p>}
        </>
      ) : (
        <>
          {avant && (
            <>
              <h3 className="tel-section">{avant.titre}</h3>
              <ul className="tel-lignes" data-avant="">{avant.clients.map(ligne)}</ul>
            </>
          )}
          {recents.length > 0 && (
            <>
              <h3 className="tel-section">Derniers clients ouverts</h3>
              <ul className="tel-lignes">{recents.map(ligne)}</ul>
            </>
          )}
          <p className="tel-rien court">{onChoisir ? "Tapez les premières lettres du nom." : "Tapez un nom, un numéro ou une ville : la recherche se fait dans tous les groupes à la fois."}</p>
        </>
      )}
    </>
  );
}
