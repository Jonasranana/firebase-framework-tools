import { useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";
import { ChevronRight, Search, X } from "lucide-react";
import FeuilleBas, { useFermerFeuille } from "@/components/FeuilleBas";
import { ReglagesPacPac } from "@/components/ClientHote";
import { EtiquetteTel, LigneTel, BoutonAppel } from "@/components/appli/Morceaux";
import { chercherClients } from "@/lib/chercherClients";
import { ATTRIBUE_KEY } from "@/lib/crmColumns";
import { LEADS_BOARD_ID, formatPhone, statusInfo, type Lead } from "@/lib/crm";
import { useLeads } from "@/lib/crmStore";
import { couleurTel, nomCourt } from "@/lib/etiquetteTel";
import { equipe, quandAppeler } from "@/lib/fileAppel";
import { allerPage, clientsRecents, groupesPacPac, ouvrirClient, tableauAffiche } from "@/lib/ficheClient";
import { majTel, ouvrirFeuille, useTel } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// Chercher un client, depuis tous les écrans de l'appli : son nom, 4 chiffres de son numéro ou sa ville.
// Avant d'écrire : les derniers clients ouverts, et les groupes de Pac Pac.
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
export function Recherche({ email, champ, ici, onChoisir, question }: { /** Écrite au-dessus de la case, toujours visible : « Rappeler quel client ? ». */ question?: string; email: string; ici?: RechercheIci; champ?: RefObject<HTMLInputElement>; /** On cherche un client pour lui faire quelque chose (rappel, commentaire) : pas d'appel ni de groupes. */ onChoisir?: (l: Lead) => void }) {
  const { data, partiel } = useLeads();
  const clientsDe = useTel((e) => e.clientsDe);
  const fermer = useFermerFeuille();
  const [q, setQ] = useState("");
  const [, setPretes] = useState(0);
  const [sansTableau] = useState(() => tableauAffiche() === null);
  const texte = q.trim();
  const trouves = useMemo(() => (texte && data ? chercherClients(texte, onChoisir ? data.filter((l) => DANS.has(l.board)) : data, 1, 25) : []), [texte, data, onChoisir]);
  const recents = useMemo(() => {
    const parId = new Map((data ?? []).map((l) => [l.id, l]));
    return clientsRecents()
      .map((id) => parId.get(id))
      .filter((l): l is Lead => !!l && (!onChoisir || DANS.has(l.board)))
      .slice(0, onChoisir ? 8 : 4);
  }, [data, onChoisir]);
  const dossiers = texte && ici ? ici.trouver(texte) : [];
  const groupes = groupesPacPac();
  const comptes = useMemo(() => {
    const m = new Map<string, number>();
    const connus = new Set(groupes.map((g) => g.id));
    for (const l of data ?? []) {
      if (!DANS.has(l.board) || (clientsDe && l.fields[ATTRIBUE_KEY] !== clientsDe)) continue;
      const g = connus.has(l.group) ? l.group : groupes[0]?.id;
      m.set(g, (m.get(g) ?? 0) + 1);
    }
    return m;
  }, [data, clientsDe]); // eslint-disable-line react-hooks/exhaustive-deps

  const ligne = (l: Lead) => {
    const s = statusInfo(l.status);
    const pac = (l.board || LEADS_BOARD_ID) === LEADS_BOARD_ID;
    return (
      <LigneTel
        key={l.id}
        data-resultat={l.id}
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
  const allerGroupe = (id: string) => {
    fermer();
    majTel({ onglet: "liste", groupe: id });
    allerPage("leads");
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
          {trouves.length > 0 && <ul className="tel-lignes">{trouves.map(ligne)}</ul>}
          {!trouves.length && !dossiers.length && <p className="tel-rien">{!data || partiel ? "Recherche en cours…" : "Personne à ce nom."}</p>}
        </>
      ) : (
        <>
          {recents.length > 0 && (
            <>
              <h3 className="tel-section">Derniers clients ouverts</h3>
              <ul className="tel-lignes">{recents.map(ligne)}</ul>
            </>
          )}
          {!onChoisir && (
            <>
              <h3 className="tel-section">Groupes</h3>
              <div className="tel-choix quatre">
                {[{ key: "", label: "Tous" }, ...equipe()].map((p) => (
                  <button key={p.key} type="button" aria-pressed={clientsDe === p.key} onClick={() => majTel({ clientsDe: p.key })} className="tel-case ronde">
                    {p.label}
                  </button>
                ))}
              </div>
              <div style={{ marginTop: 6 }}>
                {groupes
                  .filter((g) => comptes.get(g.id))
                  .map((g) => (
                    <button key={g.id} type="button" data-groupe={g.id} onClick={() => allerGroupe(g.id)} className="tel-rang">
                      <span>{nomCourt(g.title)}</span>
                      <small>{comptes.get(g.id)}</small>
                      <ChevronRight size={19} strokeWidth={2.2} />
                    </button>
                  ))}
              </div>
            </>
          )}
          {onChoisir && !recents.length && <p className="tel-rien">Tapez les premières lettres du nom.</p>}
        </>
      )}
    </>
  );
}
