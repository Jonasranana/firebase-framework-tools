import { Check, ChevronRight } from "lucide-react";
import FeuilleBas, { useFermerFeuille } from "@/components/FeuilleBas";
import { nomCourt, sansAccent } from "@/lib/etiquetteTel";
import { equipe } from "@/lib/fileAppel";
import { majTel, useTel } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// « Choisir un groupe » (Jonas, 29/12) : on touche le nom du groupe en haut de Clients, tous les groupes s'ouvrent, rangés
// en trois parties, dans le même ordre qu'en haut. On peut toujours glisser de l'un à l'autre.
// ─────────────────────────────────────────────────────────────────────────
export type GroupeTel = { id: string; titre: string; n: number };
const DE_COTE = /pas eligible|anciens contacts|^contacts|plus de 30|archive|^test|a ranger/;
const DOSSIERS = /doc|propal|proposition|devis|install|sign|visite|bets|en cours|\bvt\b|pose|praimy|attente/;
const PARTIES = ["À appeler", "Dossiers en cours", "De côté"] as const;
const partieDe = (g: GroupeTel) => {
  const t = sansAccent(nomCourt(g.titre));
  return DE_COTE.test(t) ? 2 : DOSSIERS.test(t) ? 1 : 0;
};

export function ListeGroupes({ groupes, actuel, onChoisir, simple }: { /** Les 6 groupes de Clients : une seule liste, sans parties. */ simple?: boolean; groupes: GroupeTel[]; actuel: string; onChoisir: (id: string) => void }) {
  const fermer = useFermerFeuille();
  return (
    <>
      {(simple ? ["Groupes"] : PARTIES).map((p, i) => {
        const l = simple ? groupes : groupes.filter((g) => partieDe(g) === i);
        return (
          l.length > 0 && (
            <section key={p} className="tel-groupes" data-partie={p}>
              {!simple && <h3 className="tel-section">{p}</h3>}
              {l.map((g) => (
                <button key={g.id} type="button" data-groupe={g.id} aria-current={g.id === actuel ? "true" : undefined} onClick={() => (fermer(), onChoisir(g.id))} className="tel-rang">
                  <span>{nomCourt(g.titre)}</span>
                  <small>{g.n}</small>
                  {g.id === actuel ? <Check size={19} strokeWidth={2.6} /> : <ChevronRight size={19} strokeWidth={2.2} />}
                </button>
              ))}
            </section>
          )
        );
      })}
    </>
  );
}

const ClientsDe = () => {
  const clientsDe = useTel((e) => e.clientsDe);
  return (
    <div className="tel-choix quatre">
      {[{ key: "", label: "Tous" }, ...equipe()].map((p) => (
        <button key={p.key} type="button" aria-pressed={clientsDe === p.key} onClick={() => majTel({ clientsDe: p.key })} className="tel-case ronde">
          {p.label}
        </button>
      ))}
    </div>
  );
};

export default function ChoisirGroupe({ onFermer, personnes, ...liste }: { /** Pac Pac : on peut ne voir que les clients d'une personne. */ personnes?: boolean; groupes: GroupeTel[]; actuel: string; onChoisir: (id: string) => void; onFermer: () => void }) {
  return (
    <FeuilleBas titre="Choisir un groupe" haute onFermer={onFermer}>
      {personnes && <ClientsDe />}
      <ListeGroupes simple={personnes} {...liste} />
    </FeuilleBas>
  );
}
