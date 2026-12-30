import type { ReactNode } from "react";

// Les petits dessins de la page d'accueil de l'appli (Jonas, 30/12 : « tout mignon », pas de photo). Dessinés par nous ;
// ils gardent leurs vraies couleurs en mode sombre.
const Dessin = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 64 64" aria-hidden data-garder-couleurs="" className="dessin">
    {children}
  </svg>
);
const Sourire = ({ x, y }: { x: number; y: number }) => (
  <>
    <circle cx={x} cy={y} r="2.1" fill="#173a5e" />
    <circle cx={x + 9} cy={y} r="2.1" fill="#173a5e" />
    <path d={`M${x + 1.9} ${y + 3.2}q2.6 3 5.2 0`} fill="none" stroke="#173a5e" strokeWidth="1.7" strokeLinecap="round" />
    <circle cx={x - 3.6} cy={y + 3.4} r="1.9" fill="#ff9f9f" opacity=".75" />
    <circle cx={x + 12.6} cy={y + 3.4} r="1.9" fill="#ff9f9f" opacity=".75" />
  </>
);

export const DessinTelephone = ({ n }: { n: number }) => (
  <Dessin>
    <rect x="17" y="6" width="28" height="51" rx="7" fill="#0f8a5f" />
    <rect x="20" y="11" width="22" height="38" rx="3.5" fill="#e9fbf3" />
    <path d="M36.500 34.500v3a2 2 0 0 1-2.200 2c-6-.6-10.600-5.200-11.200-11.200a2 2 0 0 1 2-2.200h2.700l1.700 4-1.900 1.500a11 11 0 0 0 4.200 4.200l1.500-1.900z" fill="#0f8a5f" />
    <circle cx="45" cy="13" r="9.500" fill="#ffb629" />
    <text x="45" y="17.200" textAnchor="middle" fontSize={n > 9 ? 10.5 : 12.5} fontWeight="800" fill="#4a3200">
      {n > 99 ? "99" : n}
    </text>
  </Dessin>
);
export const DessinJournal = () => (
  <Dessin>
    <g transform="rotate(-5 32 32)">
      <path d="M46 20h9v29a6 6 0 0 1-12 0z" fill="#c9d8ea" />
      <rect x="8" y="10" width="40" height="45" rx="5" fill="#fff" stroke="#c9d8ea" strokeWidth="1.6" />
      <path d="M8 15a5 5 0 0 1 5-5h30a5 5 0 0 1 5 5v6H8z" fill="#ffc94d" />
      <text x="28" y="18.600" textAnchor="middle" fontSize="7.600" fontWeight="800" fontFamily="Georgia, serif" fill="#5b3e00">
        Journal
      </text>
      <Sourire x={23.5} y={30} />
      <path d="M14 42h28M14 48h18" stroke="#b9c9dc" strokeWidth="2.6" strokeLinecap="round" />
    </g>
    <path d="M56 6l1.600 3.900L61.500 11.500l-3.900 1.600L56 17l-1.600-3.900-3.900-1.600 3.900-1.600z" fill="#ffc94d" />
  </Dessin>
);
export const DessinListe = () => (
  <Dessin>
    <rect x="11" y="9" width="42" height="48" rx="7" fill="#7fb2ec" />
    <rect x="15" y="14" width="34" height="39" rx="4" fill="#fff" />
    <rect x="24" y="5" width="16" height="9" rx="4" fill="#1f4b7f" />
    <path d="m20 25 2.500 2.500 4.500-5M20 36l2.500 2.500 4.500-5" fill="none" stroke="#0f8a5f" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M32 25h12M32 36h12M32 46h8" stroke="#b9c9dc" strokeWidth="2.8" strokeLinecap="round" />
    <rect x="20" y="43" width="6" height="6" rx="2" fill="#dbe5f0" />
  </Dessin>
);
export const DessinCalendrier = ({ jour }: { jour: number }) => (
  <Dessin>
    <rect x="9" y="12" width="46" height="44" rx="8" fill="#fff" stroke="#e3c9d1" strokeWidth="1.6" />
    <path d="M9 20a8 8 0 0 1 8-8h30a8 8 0 0 1 8 8v6H9z" fill="#e0476c" />
    <path d="M21 7v9M43 7v9" stroke="#8f1d3c" strokeWidth="3.6" strokeLinecap="round" />
    <text x="32" y="48" textAnchor="middle" fontSize="19" fontWeight="800" fill="#173a5e">
      {jour}
    </text>
  </Dessin>
);
const RAYONS = Array.from({ length: 10 }, (_, i) => {
  const [c, s] = [Math.cos((i * Math.PI) / 5), Math.sin((i * Math.PI) / 5)];
  return `M${32 + 19 * c} ${32 + 19 * s}L${32 + 25 * c} ${32 + 25 * s}`;
}).join("");
export const DessinClaudio = () => (
  <Dessin>
    <path d={RAYONS} stroke="#ea7438" strokeWidth="6" strokeLinecap="round" />
    <circle cx="32" cy="32" r="16.500" fill="#ffa365" />
    <Sourire x={27.5} y={30} />
  </Dessin>
);
export const DessinEntreprise = () => (
  <Dessin>
    <path d="M14 30 32 15l18 15v23a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4z" fill="#dcebfb" />
    <path d="M8 31 32 11l24 20" fill="none" stroke="#1f4b7f" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M20 49V41M28 49V34M36 49V38M44 49V33" stroke="#3576b5" strokeWidth="5" strokeLinecap="round" />
  </Dessin>
);
export const DessinConseil = () => (
  <Dessin>
    <path d="M32 7a18 18 0 0 0-10.500 32.600c2 1.500 3 3.400 3 5.400h15c0-2 1-3.900 3-5.400A18 18 0 0 0 32 7z" fill="#ffd766" />
    <Sourire x={27.5} y={24} />
    <path d="M26 50h12M28 56h8" stroke="#8b9bad" strokeWidth="4" strokeLinecap="round" />
  </Dessin>
);
