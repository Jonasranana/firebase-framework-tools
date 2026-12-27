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

/** En attendant une page jamais ouverte : ses lignes en gris clair, à leur place. Rien si elle arrive tout de suite. */
export const Attente = ({ lignes = 7 }: { lignes?: number }) => (
  <div role="status" aria-label="Chargement" className="tel-attente">
    {Array.from({ length: lignes }, (_, i) => (
      <div key={i} style={{ opacity: 1 - i / (lignes + 1) }}>
        <i style={{ width: `${[52, 38, 61, 44, 56, 35, 48][i % 7]}%` }} />
        <i style={{ width: `${[30, 46, 34, 52, 28, 40, 36][i % 7]}%` }} />
      </div>
    ))}
  </div>
);
