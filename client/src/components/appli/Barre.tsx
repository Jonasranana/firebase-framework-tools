import type { ReactNode } from "react";
import { Plus } from "lucide-react";

// Barre du bas de l'appli : Accueil (« Ma journée » dans le code, renommé par Jonas le 30/12), Clients, le « + » au milieu (choix de Jonas), Notifs et Menu.
// Icônes dessinées pour elle : un contour, qui se remplit quand l'écran est ouvert.
const Trait = ({ children }: { children: ReactNode }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const Plein = ({ children }: { children: ReactNode }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    {children}
  </svg>
);
const ICONES = {
  clients: [
    <Trait><circle cx="8.700" cy="8.100" r="3.500"/><path d="M2.400 19.600c.3-3.500 2.900-5.600 6.300-5.600s6 2.100 6.300 5.600"/><circle cx="17.300" cy="9" r="2.550"/><path d="M18 14.200c2.100.4 3.500 2 3.600 4.600"/></Trait>,
    <Plein><circle cx="8.700" cy="7.900" r="4.150"/><path d="M1.500 19.200c.3-3.700 3.200-5.900 7.200-5.900s6.900 2.200 7.200 5.900c.1.8-.5 1.400-1.300 1.400H2.800c-.8 0-1.400-.6-1.300-1.400Z"/><circle cx="17.500" cy="9.100" r="3.050"/><path d="M17.600 20.600h3.500c.8 0 1.400-.6 1.300-1.400-.3-3.200-2.300-5.200-5.100-5.200-.7 0-1.300.1-1.900.3 1.400 1.300 2.200 3 2.400 4.900.1.500 0 1-.2 1.400Z"/></Plein>,
  ],
  jour: [
    <Trait><path d="M4 10.600 12 4l8 6.600v7.600a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M9.700 20.200v-4.700a1.500 1.500 0 0 1 1.500-1.500h1.600a1.500 1.500 0 0 1 1.500 1.500v4.700"/></Trait>,
    <Plein><path fillRule="evenodd" d="M10.700 2.900a2.100 2.100 0 0 1 2.600 0l7 5.700a2.200 2.200 0 0 1 .8 1.700v8.100a2.700 2.700 0 0 1-2.700 2.700H5.600a2.700 2.700 0 0 1-2.700-2.700v-8.100c0-.7.3-1.300.8-1.700ZM9.600 21.100h4.800v-5.200a1.300 1.300 0 0 0-1.300-1.300h-2.200a1.300 1.300 0 0 0-1.300 1.300Z"/></Plein>,
  ],
  notifs: [
    <Trait><path d="M12 3a6 6 0 0 0-6 6c0 5-2.200 6.300-2.200 7.400 0 .5.4.9.9.9h14.600c.5 0 .9-.4.9-.9C20.200 15.300 18 14 18 9a6 6 0 0 0-6-6Z"/><path d="M9.800 20.400c.6.500 1.400.8 2.200.8s1.600-.3 2.200-.8"/></Trait>,
    <Plein><path d="M12 2.100A6.900 6.900 0 0 0 5.100 9c0 4.700-2.200 5.900-2.200 7.400 0 1 .8 1.800 1.800 1.800h14.600c1 0 1.800-.8 1.800-1.800 0-1.500-2.200-2.700-2.200-7.400A6.900 6.900 0 0 0 12 2.100Z"/><path d="M9.200 19.600h5.600c-.4 1.400-1.500 2.300-2.800 2.300s-2.400-.9-2.800-2.300Z"/></Plein>,
  ],
  menu: [
    <Trait><rect x="3.800" y="3.800" width="6.700" height="6.700" rx="2"/><rect x="13.500" y="3.800" width="6.700" height="6.700" rx="2"/><rect x="3.800" y="13.500" width="6.700" height="6.700" rx="2"/><rect x="13.500" y="13.500" width="6.700" height="6.700" rx="2"/></Trait>,
    <Plein><rect x="3" y="3" width="8.200" height="8.200" rx="2.600"/><rect x="12.800" y="3" width="8.200" height="8.200" rx="2.600"/><rect x="3" y="12.800" width="8.200" height="8.200" rx="2.600"/><rect x="12.800" y="12.800" width="8.200" height="8.200" rx="2.600"/></Plein>,
  ],
} as const;

export type EcranTel = "clients" | "jour" | "notifs" | "menu";
const NOMS: [EcranTel, string][] = [
  ["jour", "Accueil"],
  ["clients", "Clients"],
  ["notifs", "Notifs"],
  ["menu", "Menu"],
];

export default function BarreTel({ actif, nonLues, urgents, onChoisir, onAjouter }: { actif: EcranTel; nonLues: number; urgents: number; onChoisir: (e: EcranTel) => void; onAjouter: () => void }) {
  return (
    <nav className="tel-barre" aria-label="Écrans">
      {NOMS.map(([k, t], i) => [
        i === 2 && (
          <button key="plus" type="button" onClick={onAjouter} aria-label="Ajouter" className="plus">
            <Plus size={26} strokeWidth={2.3} />
          </button>
        ),
        <button key={k} type="button" data-onglet={k} onClick={() => onChoisir(k)} aria-current={actif === k ? "page" : undefined} aria-label={k === "jour" && urgents ? `${t}, ${urgents} à appeler maintenant` : k === "notifs" && nonLues ? `${t}, ${nonLues} non lue${nonLues > 1 ? "s" : ""}` : t}>
          {ICONES[k][actif === k ? 1 : 0]}
          {t}
          {k === "jour" && urgents > 0 && <em>{urgents > 99 ? "99+" : urgents}</em>}
          {k === "notifs" && nonLues > 0 && <em>{nonLues > 99 ? "99+" : nonLues}</em>}
        </button>,
      ])}
    </nav>
  );
}
