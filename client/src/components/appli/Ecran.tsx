import { createContext, useContext, type ReactNode } from "react";

// ─────────────────────────────────────────────────────────────────────────
// Écrans gardés prêts derrière les autres (Clients, Planning) : on y revient d'un coup, à la même hauteur, sans rien
// recharger (demande de Jonas du 27/12 : « éviter les chargements quand je passe de page en page »).
// ─────────────────────────────────────────────────────────────────────────
/** Faux : l'écran est derrière un autre. Il ne doit alors rien montrer ni prendre le haut de la page. */
export const EcranVisible = createContext(true);

export function Ecran({ visible, children }: { visible: boolean; children: ReactNode }) {
  const vu = useContext(EcranVisible) && visible;
  return (
    <EcranVisible.Provider value={vu}>
      <div className="tel-ecran" data-derriere={vu ? undefined : ""}>
        {children}
      </div>
    </EcranVisible.Provider>
  );
}

/** En attendant une page jamais ouverte : les cartes des clients, vides, traversées d'un reflet. Rien si elle arrive tout de suite. */
export const Attente = ({ lignes = window.innerWidth > 700 ? 16 : 6 }: { lignes?: number }) => (
  <div role="status" aria-label="Chargement" className="tel-attente">
    {Array.from({ length: lignes }, (_, i) => (
      <div key={i}>
        <i style={{ width: `${[52, 44, 66, 40, 55, 48][i % 6]}%` }} />
        <i style={{ width: `${[38, 50, 34, 46, 40, 30][i % 6]}%` }} />
        <p><i /><i /><i /></p>
      </div>
    ))}
  </div>
);

/** « Chargement… » dans un coin de page : les mêmes cartes dans l'appli, le mot sur ordinateur. */
export const Charge = ({ lignes = 3, className }: { lignes?: number; className?: string }) =>
  document.documentElement.classList.contains("crm-appli") ? <Attente lignes={lignes} /> : <p className={className}>Chargement…</p>;
