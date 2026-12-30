import type { ReactNode } from "react";
import type { AdminPageKey, SideItem } from "@/lib/crmSidebar";

// ─────────────────────────────────────────────────────────────────────────
// LES dessins du CRM (Jonas, 30/12 : « tout mignon », et jamais deux logos différents pour la même chose). Dessinés par
// nous. Un seul dessin par chose, le même partout : accueil, menu, « + », notifications, fiche, menu de l'ordinateur et
// notifications de l'écran du téléphone (scripts/images-notifs.cjs, à relancer si un dessin de DESSIN_NOTIF change).
// Nouvelle page ou nouvelle chose : l'ajouter ici, dans DESSINS. Ils gardent leurs vraies couleurs en mode sombre.
// ─────────────────────────────────────────────────────────────────────────
const Sourire = ({ x, y }: { x: number; y: number }) => (
  <>
    <circle cx={x} cy={y} r="2.1" fill="#173a5e" />
    <circle cx={x + 9} cy={y} r="2.1" fill="#173a5e" />
    <path d={`M${x + 1.9} ${y + 3.2}q2.6 3 5.2 0`} fill="none" stroke="#173a5e" strokeWidth="1.7" strokeLinecap="round" />
    <circle cx={x - 3.6} cy={y + 3.4} r="1.9" fill="#ff9f9f" opacity=".75" />
    <circle cx={x + 12.6} cy={y + 3.4} r="1.9" fill="#ff9f9f" opacity=".75" />
  </>
);
const RAYONS = Array.from({ length: 10 }, (_, i) => {
  const [c, s] = [Math.cos((i * Math.PI) / 5), Math.sin((i * Math.PI) / 5)];
  return `M${(32 + 19 * c).toFixed(2)} ${(32 + 19 * s).toFixed(2)}L${(32 + 25 * c).toFixed(2)} ${(32 + 25 * s).toFixed(2)}`;
}).join("");
const rond = { strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
const COMBINE = "M36.500 34.500v3a2 2 0 0 1-2.200 2c-6-.6-10.600-5.200-11.200-11.200a2 2 0 0 1 2-2.200h2.700l1.700 4-1.900 1.500a11 11 0 0 0 4.200 4.200l1.500-1.900z";
const lettre = (t: ReactNode, x: number, y: number, taille: number, fill: string) => (
  <text x={x} y={y} textAnchor="middle" fontSize={taille} fontWeight="800" fontFamily="Inter Appli, Inter, sans-serif" fill={fill}>
    {t}
  </text>
);
const dossier = (fond: string, clair: string, t: string) => (
  <>
    <path d="M8 17a5 5 0 0 1 5-5h12l6 6h20a5 5 0 0 1 5 5v5H8z" fill={fond} />
    <rect x="14" y="19" width="36" height="20" rx="3" fill="#fff" />
    <path d="M6.500 29a4 4 0 0 1 4-4.500h43a4 4 0 0 1 4 4.500l-2.400 19.500a5 5 0 0 1-5 4.500H13.900a5 5 0 0 1-5-4.500z" fill={clair} />
    {lettre(t, 32, 46, 18, "#fff")}
  </>
);
const buste = (x: number, y: number, k: number, peau: string, cheveux: string, habit: string) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M-13 34c0-9 5-14 13-14s13 5 13 14v2h-26z" fill={habit} />
    <circle cx="0" cy="9" r="9" fill={peau} />
    <path d="M-9.500 9C-10-1-5-3 0-3s10 2 9.500 12C6 7 4 4 2 2-1 5-5 7-9.500 9z" fill={cheveux} />
  </g>
);

const FORMES = {
  telephone: (
    <>
      <rect x="18" y="6" width="28" height="51" rx="7" fill="#0f8a5f" />
      <rect x="21" y="11" width="22" height="38" rx="3.500" fill="#e9fbf3" />
      <path transform="translate(1 0)" d={COMBINE} fill="#0f8a5f" />
    </>
  ),
  journal: (
    <>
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
    </>
  ),
  // Ce qu'il reste à faire.
  liste: (
    <>
      <rect x="11" y="9" width="42" height="48" rx="7" fill="#7fb2ec" />
      <rect x="15" y="14" width="34" height="39" rx="4" fill="#fff" />
      <rect x="24" y="5" width="16" height="9" rx="4" fill="#1f4b7f" />
      <path d="m20 25 2.500 2.500 4.500-5M20 36l2.500 2.500 4.500-5" stroke="#0f8a5f" strokeWidth="2.8" {...rond} />
      <path d="M32 25h12M32 36h12M32 46h8" stroke="#b9c9dc" strokeWidth="2.8" strokeLinecap="round" />
      <rect x="20" y="43" width="6" height="6" rx="2" fill="#dbe5f0" />
    </>
  ),
  planning: (
    <>
      <rect x="9" y="12" width="46" height="44" rx="8" fill="#fff" stroke="#e3c9d1" strokeWidth="1.6" />
      <path d="M9 20a8 8 0 0 1 8-8h30a8 8 0 0 1 8 8v6H9z" fill="#e0476c" />
      <path d="M21 7v9M43 7v9" stroke="#8f1d3c" strokeWidth="3.6" strokeLinecap="round" />
    </>
  ),
  claudio: (
    <>
      <path d={RAYONS} stroke="#ea7438" strokeWidth="6" strokeLinecap="round" />
      <circle cx="32" cy="32" r="16.500" fill="#ffa365" />
      <Sourire x={27.5} y={30} />
    </>
  ),
  // « Appeler à la suite » : le petit robot au casque.
  robot: (
    <>
      <path d="M32 14V8" stroke="#0b6b49" strokeWidth="3.400" strokeLinecap="round" />
      <circle cx="32" cy="7" r="3.600" fill="#ffc94d" />
      <rect x="12" y="14" width="40" height="33" rx="12" fill="#3fc08d" />
      <rect x="18" y="21" width="28" height="19" rx="8" fill="#f1fdf8" />
      <Sourire x={27.5} y={28.5} />
      <path d="M9 34V30a23 23 0 0 1 3.500-12M55 34V30a23 23 0 0 0-3.500-12" stroke="#0b6b49" strokeWidth="3.400" {...rond} />
      <rect x="5" y="26" width="8" height="14" rx="4" fill="#0f8a5f" />
      <rect x="51" y="26" width="8" height="14" rx="4" fill="#0f8a5f" />
      <path d="M55 40c0 6-4 10-13 11" stroke="#0b6b49" strokeWidth="3" {...rond} />
      <circle cx="40" cy="51.500" r="3.400" fill="#ffc94d" />
      <path d="M22 58c1-4.500 5-7 10-7s9 2.500 10 7z" fill="#3fc08d" />
    </>
  ),
  entreprise: (
    <>
      <rect x="35" y="22" width="20" height="35" rx="3.500" fill="#7fb2ec" />
      <rect x="10" y="9" width="28" height="48" rx="4" fill="#1f4b7f" />
      <g fill="#ffd766">
        <rect x="16" y="16" width="6" height="6" rx="1.500" />
        <rect x="26" y="16" width="6" height="6" rx="1.500" />
        <rect x="16" y="26" width="6" height="6" rx="1.500" />
        <rect x="26" y="36" width="6" height="6" rx="1.500" />
      </g>
      <g fill="#dcebfb">
        <rect x="26" y="26" width="6" height="6" rx="1.500" />
        <rect x="16" y="36" width="6" height="6" rx="1.500" />
        <rect x="42.500" y="29" width="7" height="6" rx="1.500" />
        <rect x="42.500" y="39" width="7" height="6" rx="1.500" />
      </g>
      <path d="M20 57v-8a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v8z" fill="#fff" />
      <path d="M6 57.500h52" stroke="#c9d8ea" strokeWidth="3.400" strokeLinecap="round" />
    </>
  ),
  conseil: (
    <>
      <path d="M32 7a18 18 0 0 0-10.500 32.600c2 1.500 3 3.400 3 5.400h15c0-2 1-3.900 3-5.400A18 18 0 0 0 32 7z" fill="#ffd766" />
      <Sourire x={27.5} y={24} />
      <path d="M26 50h12M28 56h8" stroke="#8b9bad" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  // Un nouveau lead : sa maison.
  maison: (
    <>
      <path d="M44 13h7v13l-7-6z" fill="#c9482a" />
      <path d="M13 30 32 15l19 15v22a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5z" fill="#fff" stroke="#cfdcec" strokeWidth="1.600" />
      <path d="M7.500 32 32 11.500 56.500 32" stroke="#ea6a3f" strokeWidth="7" {...rond} />
      <rect x="18.500" y="36" width="11" height="11" rx="2.500" fill="#ffd766" />
      <path d="M24 36v11M18.500 41.500h11" stroke="#fff" strokeWidth="1.800" />
      <path d="M36 57V41a3 3 0 0 1 3-3h5a3 3 0 0 1 3 3v16z" fill="#4a63d3" />
      <circle cx="43.500" cy="48" r="1.400" fill="#fff" />
    </>
  ),
  bulle: (
    <>
      <path d="M17 9h28a10 10 0 0 1 10 10v14a10 10 0 0 1-10 10H31L19.500 53.500c-1.300 1.200-3 .3-3-1.500V43a10 10 0 0 1-9.500-10V19A10 10 0 0 1 17 9z" fill="#4a9bea" />
      <g fill="#fff">
        <circle cx="21" cy="26" r="3.300" />
        <circle cx="31" cy="26" r="3.300" />
        <circle cx="41" cy="26" r="3.300" />
      </g>
    </>
  ),
  // Le vrai logo de Gmail, comme dans la fiche (Logos.tsx).
  whatsapp: (
    <g transform="translate(3.2 3.2) scale(2.4)">
      <circle cx="12" cy="12" r="9" fill="#fff" />
      <path fill="#25a244" fillRule="evenodd" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2ZM8.6 7.3c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.4s1 2.8 1.200 3c.1.2 2 3.100 4.900 4.300 2.400.9 2.900.7 3.400.7.5 0 1.600-.7 1.900-1.300.2-.6.2-1.200.2-1.300-.1-.1-.3-.2-.6-.3l-1.900-.9c-.3-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.6.1-.3-.1-1.200-.5-2.300-1.400-.8-.8-1.400-1.700-1.500-2-.2-.3 0-.4.1-.6l.4-.5c.1-.1.2-.3.3-.5.1-.2 0-.4 0-.5l-.8-2Z" />
    </g>
  ),
  gmail: (
    <g transform="translate(-34.200 -19.400) scale(.69)">
      <path fill="#4285f4" d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6" />
      <path fill="#34a853" d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15" />
      <path fill="#fbbc04" d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2" />
      <path fill="#ea4335" d="M72 74V48l24 18 24-18v26L96 92" />
      <path fill="#c5221f" d="M52 51v8l20 15V48l-5.6-4.2c-5.94-4.45-14.4-.22-14.4 7.2" />
    </g>
  ),
  pourVous: (
    <>
      <circle cx="32" cy="32" r="24" fill="#8b6ae0" />
      <circle cx="32" cy="32" r="7" stroke="#fff" strokeWidth="4" fill="none" />
      <path d="M39 25v9.500a5 5 0 0 0 9.500 0V32A16.500 16.500 0 1 0 41 45.800" stroke="#fff" strokeWidth="4" {...rond} />
    </>
  ),
  reveil: (
    <>
      <path d="m18 52-5 6M46 52l5 6" stroke="#c96a0c" strokeWidth="5" strokeLinecap="round" />
      <path d="M8 22a10 10 0 0 1 15-12.500zM56 22A10 10 0 0 0 41 9.500z" fill="#ffc94d" />
      <circle cx="32" cy="34" r="23" fill="#ff9d2e" />
      <circle cx="32" cy="34" r="16.500" fill="#fff" />
      <path d="M32 24v10l7 4.500" stroke="#173a5e" strokeWidth="3.800" {...rond} />
    </>
  ),
  cloche: (
    <>
      <circle cx="32" cy="50" r="6" fill="#c9780c" />
      <circle cx="32" cy="10" r="4" fill="#c9780c" />
      <path d="M32 10c10.500 0 16.500 7.500 16.500 17v9l5 8c1.200 2-.1 4.500-2.500 4.500H13c-2.400 0-3.700-2.500-2.500-4.500l5-8v-9c0-9.500 6-17 16.500-17z" fill="#ffc94d" />
      <path d="M22.500 27c0-5.500 2.500-9.500 6.500-11" stroke="#fff0c2" strokeWidth="3.200" {...rond} />
    </>
  ),
  clients: (
    <>
      {buste(41, 15, 0.95, "#ffd9b8", "#8a5a3b", "#7fb2ec")}
      {buste(23, 16, 1.12, "#ffd0a8", "#3b2a20", "#1f4b7f")}
    </>
  ),
  client: (
    <>
      {buste(27, 14, 1.25, "#ffd0a8", "#3b2a20", "#1f4b7f")}
      <circle cx="49" cy="45" r="11.500" fill="#0f8a5f" stroke="#fff" strokeWidth="2.600" />
      <path d="M49 39.500v11M43.500 45h11" stroke="#fff" strokeWidth="3.400" strokeLinecap="round" />
    </>
  ),
  equipe: (
    <>
      {buste(15, 20, 0.85, "#ffd9b8", "#c58a3c", "#ffb629")}
      {buste(49, 20, 0.85, "#e9b48c", "#2b211b", "#3fc08d")}
      {buste(32, 15, 1.12, "#ffd0a8", "#5b3a26", "#1f4b7f")}
    </>
  ),
  praimy: dossier("#2f62a0", "#4a8fe0", "P"),
  bets: dossier("#0b7a55", "#36b184", "B"),
  cadeau: (
    <>
      <rect x="11" y="28" width="42" height="28" rx="5" fill="#ff7d92" />
      <rect x="7" y="19" width="50" height="12" rx="4.500" fill="#e0476c" />
      <path d="M27.500 19h9v37h-9z" fill="#ffd766" />
      <path d="M32 19c-4-11-17-12-16-4 .4 4 8 4 16 4zM32 19c4-11 17-12 16-4-.4 4-8 4-16 4z" stroke="#ffb629" strokeWidth="4" {...rond} />
    </>
  ),
  casque: (
    <>
      {buste(32, 24, 1.02, "#ffd0a8", "#ffd0a8", "#ea7438")}
      <path d="M15 27a17 17 0 0 1 34 0z" fill="#ffc94d" />
      <path d="M28 11.500a4 4 0 0 1 8 0V22h-8z" fill="#ffe08a" />
      <path d="M12.500 27.500h39" stroke="#e59a12" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  chantier: (
    <>
      <path d="M12 32 32 17l20 15v20a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4z" fill="#ffe2cf" />
      <path d="M7 33 32 13l25 20" stroke="#ea7438" strokeWidth="6" {...rond} />
      <path d="m25 50 13-13" stroke="#7b4a2a" strokeWidth="5" strokeLinecap="round" />
      <path d="m34 33 5-5 9 8.500-5 5z" fill="#5b7394" stroke="#5b7394" strokeWidth="3" strokeLinejoin="round" />
    </>
  ),
  formulaire: (
    <>
      <path d="M14 7h24l12 12v33a5 5 0 0 1-5 5H14a5 5 0 0 1-5-5V12a5 5 0 0 1 5-5z" fill="#fff" stroke="#c9d8ea" strokeWidth="1.600" />
      <path d="M38 7v8a4 4 0 0 0 4 4h8z" fill="#c9d8ea" />
      <path d="M17 24h20M17 33h15M17 42h10" stroke="#8fb4dc" strokeWidth="3.200" strokeLinecap="round" />
      <path d="m33 49 17-17 6.500 6.500-17 17-8 1.500z" fill="#ffb629" />
      <path d="m50 32 3-3a2.500 2.500 0 0 1 3.500 0l3 3a2.500 2.500 0 0 1 0 3.500l-3 3z" fill="#e0476c" />
    </>
  ),
  pub: (
    <>
      <path d="M17 39h9l3 14a3.500 3.500 0 0 1-3.500 4h-3a4 4 0 0 1-4-3.500z" fill="#8f1d3c" />
      <path d="M46 10v36L25 39H14a7 7 0 0 1-7-7v-7a7 7 0 0 1 7-7h11z" fill="#e0476c" />
      <path d="M25 18v21l-11 0a7 7 0 0 1-7-7v-7a7 7 0 0 1 7-7z" fill="#ff8fa3" />
      <path d="M46 8.500v39" stroke="#8f1d3c" strokeWidth="4.500" strokeLinecap="round" />
      <path d="M53 20l5-3.500M54 28h6M53 36l5 3.500" stroke="#ffc94d" strokeWidth="3.600" strokeLinecap="round" />
    </>
  ),
  bilan: (
    <>
      <rect x="7" y="9" width="50" height="46" rx="8" fill="#e9fbf3" />
      <path d="M17 46V35M28 46V26M39 46v-8M50 46V20" stroke="#0f8a5f" strokeWidth="6.500" strokeLinecap="round" />
    </>
  ),
  stats: (
    <>
      <circle cx="31" cy="34" r="22" fill="#7fb2ec" />
      <path d="M31 34V12a22 22 0 0 1 21 28.500z" fill="#1f4b7f" />
      <path d="M36 29V7a22 22 0 0 1 22 22z" fill="#ffc94d" />
    </>
  ),
  marges: (
    <>
      <ellipse cx="25" cy="50" rx="17" ry="7" fill="#d98e0f" />
      <path d="M8 43v7M42 43v7" stroke="#d98e0f" strokeWidth="1" />
      <ellipse cx="25" cy="44" rx="17" ry="7" fill="#ffc94d" />
      <circle cx="37" cy="24" r="17.500" fill="#ffb629" />
      <circle cx="37" cy="24" r="13" fill="#ffd766" />
      {lettre("€", 37, 31, 20, "#8a5a00")}
    </>
  ),
  // Les quatre profils d'aides : bleu, jaune, violet, rose.
  bareme: (
    <>
      <rect x="7" y="38" width="11" height="19" rx="3.500" fill="#2563eb" />
      <rect x="20.500" y="29" width="11" height="28" rx="3.500" fill="#f5b52e" />
      <rect x="34" y="19" width="11" height="38" rx="3.500" fill="#7c3aed" />
      <rect x="47.500" y="8" width="11" height="49" rx="3.500" fill="#ec4899" />
    </>
  ),
  medaille: (
    <>
      <path d="m19 34-6 23 11-4 6 7 5-20zM45 34l6 23-11-4-6 7-5-20z" fill="#e0476c" />
      <circle cx="32" cy="25" r="19" fill="#ffb629" />
      <circle cx="32" cy="25" r="13.500" fill="#fff3d3" />
      <path d="m25.500 25.500 4.500 4.500 9-10" stroke="#0f8a5f" strokeWidth="4.400" {...rond} />
    </>
  ),
  documents: (
    <>
      <rect x="20" y="6" width="34" height="42" rx="5" fill="#7fb2ec" />
      <rect x="10" y="14" width="34" height="43" rx="5" fill="#fff" stroke="#c9d8ea" strokeWidth="1.600" />
      <path d="M18 26h18M18 35h18M18 44h11" stroke="#8fb4dc" strokeWidth="3.200" strokeLinecap="round" />
    </>
  ),
  activite: (
    <>
      <rect x="6" y="11" width="52" height="42" rx="9" fill="#173a5e" />
      <path d="M12 33h9l5-12 8 23 6-14 3 3h9" stroke="#3fd39a" strokeWidth="3.800" {...rond} />
    </>
  ),
  eclair: (
    <>
      <circle cx="32" cy="32" r="25" fill="#fff0c2" />
      <path d="M36 8 16 36h13l-3 20 21-30H33z" fill="#ffb629" stroke="#e59a12" strokeWidth="1.600" strokeLinejoin="round" />
    </>
  ),
  archives: (
    <>
      <path d="M11 24h42v27a5 5 0 0 1-5 5H16a5 5 0 0 1-5-5z" fill="#d9a066" />
      <rect x="6" y="11" width="52" height="14" rx="4.500" fill="#b97a3f" />
      <rect x="24" y="32" width="16" height="7" rx="3.500" fill="#fff3e2" />
    </>
  ),
  roue: (
    <>
      <path d={RAYONS} stroke="#7488a0" strokeWidth="8" strokeLinecap="butt" />
      <circle cx="32" cy="32" r="19" fill="#8fa3ba" />
      <circle cx="32" cy="32" r="8" fill="#fff" />
    </>
  ),
  reglages: (
    <>
      <path d="M9 19h46M9 32h46M9 45h46" stroke="#c9d8ea" strokeWidth="5" strokeLinecap="round" />
      <circle cx="42" cy="19" r="7" fill="#e0476c" />
      <circle cx="21" cy="32" r="7" fill="#4a9bea" />
      <circle cx="36" cy="45" r="7" fill="#ffb629" />
    </>
  ),
  tableau: (
    <>
      <rect x="7" y="10" width="50" height="45" rx="8" fill="#fff" stroke="#c9d8ea" strokeWidth="1.600" />
      <path d="M7 18a8 8 0 0 1 8-8h34a8 8 0 0 1 8 8v5H7z" fill="#64748b" />
      <path d="M7 34h50M7 44.500h50M25 23v32" stroke="#c9d8ea" strokeWidth="2" />
    </>
  ),
  ecoute: (
    <>
      <path d="M12 37v-5a20 20 0 0 1 40 0v5" stroke="#1f4b7f" strokeWidth="5" {...rond} />
      <rect x="6" y="34" width="13" height="20" rx="6" fill="#4a9bea" />
      <rect x="45" y="34" width="13" height="20" rx="6" fill="#4a9bea" />
      <path d="M28 36.500v13.500l11-6.700z" fill="#ffb629" stroke="#ffb629" strokeWidth="2.500" strokeLinejoin="round" />
    </>
  ),
  grandTexte: (
    <>
      <rect x="6" y="11" width="52" height="42" rx="9" fill="#e4effc" />
      {lettre("A", 23, 44, 22, "#7fa6cf")}
      {lettre("A", 41, 46, 33, "#1f4b7f")}
    </>
  ),
  lune: (
    <>
      <path d="M50 40A22 22 0 1 1 27 9a18 18 0 0 0 23 31z" fill="#ffd766" />
      <path d="M47 10l1.500 3.700 3.700 1.500-3.700 1.500L47 20.400l-1.500-3.700-3.700-1.500 3.700-1.500zM55 25l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1z" fill="#8fb4dc" />
    </>
  ),
  ordinateur: (
    <>
      <rect x="6" y="9" width="52" height="36" rx="6" fill="#1f4b7f" />
      <rect x="11" y="14" width="42" height="26" rx="2.500" fill="#cfe4fb" />
      <path d="M27 45h10l2 8H25z" fill="#8fa3ba" />
      <path d="M20 54.500h24" stroke="#8fa3ba" strokeWidth="4.500" strokeLinecap="round" />
    </>
  ),
  sortie: (
    <>
      <path d="M12 12a5 5 0 0 1 5-5h20a5 5 0 0 1 5 5v40a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5z" fill="#c98555" />
      <circle cx="35" cy="33" r="2.600" fill="#fff" />
      <path d="M44 32h14M52 25.500l6.500 6.500-6.500 6.500" stroke="#be123c" strokeWidth="4.400" {...rond} />
    </>
  ),
} satisfies Record<string, ReactNode>;
export type NomDessin = keyof typeof FORMES;

/** Un dessin du CRM. `jour` : le numéro du jour, sur le calendrier. `n` : un nombre dans un rond. */
export function Dessin({ d, jour, n, size, className = "" }: { d: NomDessin; jour?: number; n?: number; size?: number | string; className?: string; strokeWidth?: number | string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden data-garder-couleurs="" className={`dessin ${className}`} data-dessin={d}>
      {FORMES[d]}
      {d === "planning" && lettre(jour ?? 31, 32, 48, 19, "#173a5e")}
      {n !== undefined && (
        <>
          <circle cx="46" cy="13" r="9.500" fill="#ffb629" />
          {lettre(n > 99 ? "99" : n, 46, 17.2, n > 9 ? 10.5 : 12.5, "#4a3200")}
        </>
      )}
    </svg>
  );
}

/** Le dessin de chaque page du CRM. */
export const DESSIN_PAGE: Partial<Record<AdminPageKey, NomDessin>> = {
  leads: "clients",
  praimy: "praimy",
  bets: "bets",
  parrainage: "cadeau",
  planning: "planning",
  loan: "casque",
  terrain: "formulaire",
  renta: "pub",
  appels: "bilan",
  stats: "stats",
  marges: "marges",
  bareme: "bareme",
  rge: "medaille",
  documents: "documents",
  actus: "journal",
  activite: "activite",
  equipe: "equipe",
  automatismes: "eclair",
  archivage: "archives",
  parametres: "roue",
};
/** Le dessin d'une ligne du menu : une page, ou un tableau ajouté par l'équipe. */
export const dessinDe = (it: Pick<SideItem, "kind" | "board" | "page">): NomDessin => (it.kind === "view" ? (it.board === "appels_robot" ? "ecoute" : "tableau") : DESSIN_PAGE[it.page] ?? "tableau");
/** Le dessin de chaque rubrique du menu (lib/menuCrm.ts). */
export const DESSIN_RUBRIQUE: Record<string, NomDessin> = { g_clients: "clients", g_chantiers: "chantier", g_chiffres: "stats", g_entreprise: "entreprise", g_autres: "tableau", reglages: "reglages" };
/** Le dessin de chaque type de notification. */
export const DESSIN_NOTIF: Record<string, NomDessin> = { leads: "maison", mails: "gmail", messages: "bulle", whatsapp: "whatsapp", tags: "pourVous", rappels: "reveil", claude: "claudio", demande: "claudio", planning: "planning", info: "cloche" };
