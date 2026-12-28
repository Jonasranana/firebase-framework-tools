import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSortie } from "@/lib/sortie";
import { useRetour } from "@/lib/telephone";

// Les morceaux des réglages de l'appli (demande de Jonas du 28/12 : « comme une vraie application ») : des blocs blancs,
// une ligne par réglage avec son icône, un interrupteur ou une flèche à droite. À réutiliser pour tout nouveau réglage.

export function BlocReglages({ titre, aide, children }: { titre?: ReactNode; aide?: ReactNode; children: ReactNode }) {
  return (
    <section>
      {titre && <h2>{titre}</h2>}
      <div className="tel-bloc rg">{children}</div>
      {aide && <p className="rg-aide">{aide}</p>}
    </section>
  );
}

/** L'interrupteur. Avec `verrou`, on voit l'état sans pouvoir le changer. */
export function Inter({ actif, nom, busy, verrou, onChange }: { actif: boolean; nom: string; busy?: boolean; verrou?: boolean; onChange: (v: boolean) => void }) {
  return verrou ? (
    <span className={`rg-etat ${actif ? "oui" : ""}`}>{actif ? "Activé" : "Coupé"}</span>
  ) : (
    <button type="button" role="switch" aria-checked={actif} aria-label={nom} disabled={busy} onClick={() => onChange(!actif)} className="rg-inter">
      <i />
    </button>
  );
}

/** Une ligne. `onClick` : toute la ligne se touche (flèche à droite) ; `droite` : interrupteur, choix, bouton. */
export function LigneReglage({ icone, titre, aide, valeur, droite, onClick, href, rouge, alerte, repere }: { icone?: ReactNode; titre: ReactNode; aide?: ReactNode; valeur?: ReactNode; droite?: ReactNode; onClick?: () => void; href?: string; rouge?: boolean; alerte?: boolean; repere?: string }) {
  const dedans = (
    <>
      {icone && <i className="rg-icone">{icone}</i>}
      <span className="rg-texte">
        <b>{titre}</b>
        {aide && <small className={alerte ? "alerte" : ""}>{aide}</small>}
      </span>
      {valeur && <em>{valeur}</em>}
    </>
  );
  const fleche = <ChevronRight size={19} strokeWidth={2.2} className="rg-fleche" />;
  return (
    <div className={`rg-ligne ${rouge ? "rouge" : ""}`} data-reglage={repere}>
      {href ? (
        <a href={href} target={href.startsWith("/") ? "_blank" : undefined} rel="noopener" className="rg-zone">
          {dedans}
          {fleche}
        </a>
      ) : onClick ? (
        <button type="button" onClick={onClick} className="rg-zone">
          {dedans}
          {!droite && !rouge && fleche}
        </button>
      ) : (
        <div className="rg-zone">{dedans}</div>
      )}
      {droite}
    </div>
  );
}

/** Deux ou trois choix côte à côte. */
export function ChoixReglage<T extends string | number>({ nom, valeur, options, onChange }: { nom: string; valeur: T; options: { id: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={nom} className="rg-choix">
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={valeur === o.id} onClick={() => valeur !== o.id && onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Un écran qui s'ouvre par-dessus la page ; « retour » y ramène. */
export function EcranReglage({ titre, sous, photo, onFermer, children }: { titre: string; sous?: ReactNode; photo?: ReactNode; onFermer: () => void; children: ReactNode }) {
  const { part, fermer } = useSortie(onFermer, 210);
  useRetour(true, fermer);
  return (
    <div data-plein-ecran="" role="dialog" aria-label={titre} className={`tel-couche ${part ? "part" : ""}`} dir="ltr">
      <header className="tel-haut">
        <div className="tel-qui rg-qui">
          <button type="button" onClick={fermer} aria-label="Retour" className="tel-retour">
            <ChevronLeft size={28} strokeWidth={2.2} />
          </button>
          {photo}
          <div>
            <h1>{titre}</h1>
            {sous && <small>{sous}</small>}
          </div>
        </div>
      </header>
      <div className="tel-corps">
        <main data-crm-page="">{children}</main>
      </div>
    </div>
  );
}
