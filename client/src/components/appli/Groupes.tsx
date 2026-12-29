import { Check, ChevronRight } from "lucide-react";
import FeuilleBas, { useFermerFeuille } from "@/components/FeuilleBas";
import { nomCourt, sansAccent } from "@/lib/etiquetteTel";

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

export function ListeGroupes({ groupes, actuel, onChoisir }: { groupes: GroupeTel[]; actuel: string; onChoisir: (id: string) => void }) {
  const fermer = useFermerFeuille();
  return (
    <>
      {PARTIES.map((p, i) => {
        const l = groupes.filter((g) => partieDe(g) === i);
        return (
          l.length > 0 && (
            <section key={p} className="tel-groupes" data-partie={p}>
              <h3 className="tel-section">{p}</h3>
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

export default function ChoisirGroupe({ onFermer, ...liste }: { groupes: GroupeTel[]; actuel: string; onChoisir: (id: string) => void; onFermer: () => void }) {
  return (
    <FeuilleBas titre="Choisir un groupe" haute onFermer={onFermer}>
      <ListeGroupes {...liste} />
    </FeuilleBas>
  );
}
