import React, { useId } from "react";
import { Flocon, GLACIER, JardinDerriere, JardinDevant, MaisonSurface, OR, Pave, TRAIT, UnitePAC, poly, px, py } from "./IsometricHouseIllustration";

// ─────────────────────────────────────────────────────────────────────────────
// Dessins en 3D légère des questions du simulateur (logement, statut,
// département, foyer, revenus, délai). Tous partagent le même cadre (320 × 150)
// et la même maison, toujours à la même place et à la même taille : celle de
// l'étape surface (plain-pied, extension, étage, villa). Même la plus grande
// maison tient dans le cadre. Le sol quadrillé couvre tout le cadre et
// s'efface au loin. Pur SVG + CSS ; seuls transform et opacity sont animés.
// ─────────────────────────────────────────────────────────────────────────────

export const REBOND = "cubic-bezier(0.34, 1.56, 0.64, 1)";
const TRANS = `transform 0.45s ${REBOND}, opacity 0.35s ease`;

// Place de la maison dans le cadre. Boîte de la plus grande maison (étage +
// cheminée + extension), dans le repère du dessin : x 85 → 209, y 37 → 160.
const HK = 0.8; // échelle
const HL = 16; // bord gauche
const HB = 140; // sol (bas de la maison)
const TX = HL - 85 * HK;
const TY = HB - 160 * HK;
export const VERS = (x: number, y: number): [number, number] => [TX + x * HK, TY + y * HK];
export const TRANSFORM_MAISON = `translate(${TX.toFixed(1)},${TY.toFixed(1)}) scale(${HK})`;
// Haut du toit (dans le cadre) selon la surface, et centre de la maison.
const hautMaison = (surface: number) => VERS(147, surface >= 115 ? 37 : 63)[1];
// Milieu du faîtage (haut du toit), là où se pose le repère du département.
const faitage = (surface: number) => VERS(px(30, 20), py(30, 20, 46) - (surface >= 115 ? 24 * 1.1 : 0));
export const CENTRE_X = VERS(147, 0)[0];

const CSS = `
  .iso-flocon { animation: iso-flotte 5s ease-in-out infinite; }
  @keyframes iso-flotte { 0%,100% { transform: translateY(-3px); opacity: .35 } 50% { transform: translateY(4px); opacity: 1 } }
  .iso-pin-flotte { animation: iso-pin 2.4s ease-in-out infinite; }
  @keyframes iso-pin { 0%,100% { transform: translateY(-4px) } 50% { transform: translateY(2px) } }
  .iso-radar { animation: iso-radar 1.6s ease-out 2 both; transform-box: fill-box; transform-origin: center; }
  @keyframes iso-radar { 0% { transform: scale(.2); opacity: .9 } 100% { transform: scale(1.7); opacity: 0 } }
  .iso-etoile { animation: iso-monte 2.6s ease-in infinite; }
  @keyframes iso-monte { 0% { transform: translateY(6px); opacity: 0 } 30% { opacity: 1 } 100% { transform: translateY(-26px); opacity: 0 } }
  .iso-aiguille { animation: iso-tour linear infinite; transform-box: view-box; }
  @keyframes iso-tour { to { transform: rotate(360deg) } }
  .iso-flux { animation: iso-flux 1.2s ease-in infinite; }
  @keyframes iso-flux { 0% { transform: translate(0,0); opacity: 0 } 20% { opacity: 1 } 100% { transform: translate(var(--fx), var(--fy)); opacity: 0 } }
  .iso-coeur { animation: iso-coeur 1.8s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
  @keyframes iso-coeur { 0%,100% { transform: scale(1) } 50% { transform: scale(1.12) } }
  .iso-coucou { animation: iso-coucou 5.5s ease-in-out infinite; }
  @keyframes iso-coucou { 0%, 62%, 100% { transform: rotate(-10deg) } 68% { transform: rotate(-155deg) } 72% { transform: rotate(-128deg) } 76% { transform: rotate(-155deg) } 80% { transform: rotate(-128deg) } 84% { transform: rotate(-150deg) } 92% { transform: rotate(-10deg) } }
  .iso-respire { animation: iso-respire 4.5s ease-in-out infinite; }
  @keyframes iso-respire { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-1.5px) } }
  @media (prefers-reduced-motion: reduce) { .iso-flocon, .iso-pin-flotte, .iso-radar, .iso-etoile, .iso-aiguille, .iso-flux, .iso-coeur, .iso-respire, .iso-coucou { animation: none !important; } }
`;

// Cadre commun : fond clair, hauteur fixe (le simulateur impose la même à toutes les étapes).
export const Cadre = ({ children }: { children: React.ReactNode }) => (
  <div className="ip5-stage relative !h-[135px] mb-3 rounded-2xl bg-gradient-to-br from-[#eaf2fb] via-white to-[#fdf3d8] border border-slate-100 overflow-hidden" style={{ ["--iso-fenetre" as string]: OR } as React.CSSProperties}>
    <style>{CSS}</style>
    <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      {children}
    </svg>
  </div>
);

export const Halo = ({ id, couleur }: { id: string; couleur: string }) => (
  <radialGradient id={id} cx="50%" cy="50%" r="50%">
    <stop offset="0%" stopColor={couleur} stopOpacity="0.8" />
    <stop offset="100%" stopColor={couleur} stopOpacity="0" />
  </radialGradient>
);

export const Lueur = ({ id }: { id: string }) => (
  <filter id={id} x="-60%" y="-60%" width="220%" height="220%">
    <feGaussianBlur stdDeviation="1.6" result="b" />
    <feMerge>
      <feMergeNode in="b" />
      <feMergeNode in="SourceGraphic" />
    </feMerge>
  </filter>
);

// Sol quadrillé sur tout le cadre, qui s'efface au loin (en haut) et sur les bords.
export const SolGrille = () => {
  const id = useId().replace(/:/g, "");
  const lignes: number[] = [];
  for (let v = -240; v <= 320; v += 20) lignes.push(v);
  return (
    <>
      <defs>
        <linearGradient id={`fv-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0" />
          <stop offset="45%" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#fff" stopOpacity="1" />
        </linearGradient>
        <linearGradient id={`fh-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#000" stopOpacity="1" />
          <stop offset="8%" stopColor="#000" stopOpacity="0" />
          <stop offset="92%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="1" />
        </linearGradient>
        <mask id={`m-${id}`} maskUnits="userSpaceOnUse" x="-400" y="-50" width="1120" height="250">
          <rect x="-400" y="0" width="1120" height="150" fill={`url(#fv-${id})`} />
          
        </mask>
      </defs>
      <g mask={`url(#m-${id})`}>
        <g transform={TRANSFORM_MAISON} stroke={GLACIER} strokeWidth={0.8} opacity={0.32}>
          {lignes.map((v) => (
            <line key={`gx${v}`} x1={px(v, -240)} y1={py(v, -240, 0)} x2={px(v, 320)} y2={py(v, 320, 0)} />
          ))}
          {lignes.map((v) => (
            <line key={`gy${v}`} x1={px(-240, v)} y1={py(-240, v, 0)} x2={px(320, v)} y2={py(320, v, 0)} />
          ))}
        </g>
      </g>
    </>
  );
};

// La maison (forme de l'étape surface) à sa place, avec son ombre au sol.
export const MaisonCadree = ({ surface, lueur, lumiere = 1, couleur }: { surface: number; lueur: string; lumiere?: number; couleur?: string }) => (
  <g transform={TRANSFORM_MAISON} style={couleur ? ({ ["--iso-fenetre" as string]: couleur } as React.CSSProperties) : undefined}>
    <ellipse cx={px(32, 40)} cy={py(32, 40, 0) + 4} rx="64" ry="20" fill="#0f2a47" opacity={0.07} />
    <JardinDerriere />
    <MaisonSurface surface={surface} lueur={lueur} lumiere={lumiere} />
    <UnitePAC />
    <JardinDevant />
  </g>
);

export const Flocons = () => (
  <>
    <Flocon x={20} y={18} d="0s" dur="5.2s" />
    <Flocon x={150} y={10} d="1.6s" dur="6s" />
    <Flocon x={306} y={18} d="0.8s" dur="5.6s" />
  </>
);

// ── « Vous êtes… ? » : la maison et sa clé dorée ─────────────────────────────
//   propriétaire         → la clé vient devant la porte, la maison s'allume
//   bientôt propriétaire → panneau « Vendu » devant la maison, la clé s'approche
//   locataire            → la clé reste à l'écart, grisée
export type Statut = "proprietaire" | "bientot" | "locataire";
export function IsometricOwnerIllustration({ statut, surface }: { statut: Statut | null; surface: number }) {
  const id = useId().replace(/:/g, "");
  const proprio = statut === "proprietaire";
  const bientot = statut === "bientot";
  const loc = statut === "locataire";
  const [porteX, porteY] = VERS(px(17, 40), py(17, 40, 10));
  const repos: [number, number] = [226, 70];
  const cle = proprio
    ? `translate(${(porteX + 6 - repos[0]).toFixed(0)}px, ${(porteY - repos[1]).toFixed(0)}px) rotate(-28deg) scale(.6)`
    : bientot
      ? "translate(-26px, 4px) rotate(-10deg) scale(.9)"
      : loc
        ? "translate(18px, 14px) scale(.8)"
        : "none";
  const halo = proprio ? OR : bientot ? GLACIER : "#CBD5E1";
  return (
    <Cadre>
      <defs>
        <Halo id={`h-${id}`} couleur={halo} />
        <Lueur id={`l-${id}`} />
        <linearGradient id={`cle-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={loc ? "#E2E8F0" : "#FDE68A"} />
          <stop offset="55%" stopColor={loc ? "#CBD5E1" : "#FBBF24"} />
          <stop offset="100%" stopColor={loc ? "#94A3B8" : "#D97706"} />
        </linearGradient>
      </defs>
      <ellipse cx={CENTRE_X + 40} cy="92" rx="120" ry="62" fill={`url(#h-${id})`} style={{ opacity: statut ? 0.75 : 0.35, transition: "opacity .35s ease" }} />
      <SolGrille />
      <Flocons />
      <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={proprio ? 1 : bientot ? 0.65 : loc ? 0.2 : 0.5} />
      <ellipse cx={porteX} cy={porteY + 4} rx="7" ry="11" fill={OR} filter={`url(#l-${id})`} style={{ opacity: proprio ? 0.6 : 0, transition: "opacity .35s ease .25s" }} />
      {/* Panneau « Vendu » (bientôt propriétaire) */}
      <g style={{ opacity: bientot ? 1 : 0, transform: bientot ? "translateY(0) scale(1)" : "translateY(10px) scale(.6)", transformBox: "fill-box", transformOrigin: "50% 100%", transition: TRANS }}>
        <ellipse cx="168" cy="139" rx="9" ry="2.6" fill="#0f2a47" opacity={0.15} />
        <rect x="166.5" y="104" width="3" height="35" rx="1.5" fill="#64748B" />
        <rect x="144" y="86" width="48" height="25" rx="5" fill="#fff" stroke="#2563EB" strokeWidth={1.8} />
        <text x="168" y="103" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#2563EB" fontFamily="inherit" letterSpacing=".5">
          VENDU
        </text>
      </g>
      {/* La clé dorée */}
      <g style={{ transform: cle, transformBox: "fill-box", transformOrigin: "center", transition: `transform .6s ${REBOND}, opacity .3s ease`, opacity: loc ? 0.65 : 1 }}>
        <g className={proprio ? "" : "iso-pin-flotte"} filter={loc ? undefined : `url(#l-${id})`}>
          <g transform={`translate(${repos[0]},${repos[1]})`}>
            <circle cx="0" cy="0" r="15" fill={`url(#cle-${id})`} stroke={loc ? "#94A3B8" : "#B45309"} strokeWidth={0.8} />
            <circle cx="0" cy="0" r="6" fill="#fff" />
            <circle cx="-5" cy="-6" r="3" fill="#fff" opacity={0.45} />
            <rect x="12" y="-3.8" width="46" height="7.6" rx="3.8" fill={`url(#cle-${id})`} stroke={loc ? "#94A3B8" : "#B45309"} strokeWidth={0.6} />
            <rect x="42" y="2" width="5.5" height="10" rx="1.6" fill={`url(#cle-${id})`} />
            <rect x="51" y="2" width="5.5" height="7" rx="1.6" fill={`url(#cle-${id})`} />
          </g>
        </g>
      </g>
    </Cadre>
  );
}

// ── « Où se trouve votre maison ? » : plan de quartier, maison et repère ─────
// Plan clair façon carte en ligne (îlots, parc arboré, rivière, routes, une
// grande route jaune) sous la maison. Le repère flotte bien au-dessus du toit,
// puis se pose avec un rebond quand le département est choisi.
const solCarte = (x: number, y: number) => `${px(x, y).toFixed(1)},${py(x, y, 0).toFixed(1)}`;
const zone = (...p: [number, number][]) => p.map(([x, y]) => solCarte(x, y)).join(" ");
const ILOTS: [number, number, number, number][] = [
  [-60, -110, -30, -84], [-20, -110, 14, -84], [24, -110, 60, -84], [70, -110, 98, -84], [118, -110, 146, -84], [162, -110, 196, -84], [206, -110, 240, -84],
  [-60, -70, -30, -40], [70, -70, 98, -40], [118, -70, 146, -40], [162, -70, 196, -40], [206, -70, 240, -40],
  [-60, -26, -30, 0], [118, -26, 146, 0], [162, -26, 196, 0], [206, -26, 240, 0],
  [118, 14, 146, 40], [206, 14, 240, 60],
  [80, 92, 98, 130], [118, 92, 146, 130], [162, 92, 196, 130],
];
export function IsometricLocationIllustration({ departement, surface }: { departement: string; surface: number }) {
  const id = useId().replace(/:/g, "");
  const choisi = !!departement;
  const [pinX, toitY] = faitage(surface);
  const pinY = toitY - 15; // pointe du repère, bien au-dessus du toit
  const [nomNum, ...nomReste] = departement.split(" - ");
  const nom = nomReste.join(" - ");
  const nomCourt = nom.length > 17 ? nom.slice(0, 16) + "…" : nom;
  const [piedX, piedY] = VERS(px(30, 34), py(30, 34, 0));
  const route = (pts: [number, number][], c: string, bord: string, w: number) => (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <polyline points={zone(...pts)} stroke={bord} strokeWidth={w + 2.4} />
      <polyline points={zone(...pts)} stroke={c} strokeWidth={w} />
    </g>
  );
  return (
    <Cadre>
      <defs>
        <Halo id={`h-${id}`} couleur={OR} />
        <Lueur id={`l-${id}`} />
        <linearGradient id={`pin-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#E11D48" />
        </linearGradient>
        <linearGradient id={`fc-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.25" />
          <stop offset="40%" stopColor="#fff" stopOpacity="1" />
        </linearGradient>
        <filter id={`o-${id}`} x="-20%" y="-30%" width="140%" height="190%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f2a47" floodOpacity="0.16" />
        </filter>
        <mask id={`mc-${id}`} maskUnits="userSpaceOnUse" x="-400" y="-50" width="1120" height="250">
          <rect x="-400" y="0" width="1120" height="150" fill={`url(#fc-${id})`} />
        </mask>
      </defs>
      {/* Le plan, dans le repère de la maison, un peu estompé au loin */}
      <g mask={`url(#mc-${id})`}>
        <g transform={TRANSFORM_MAISON}>
          <polygon fill="#EEF2E8" points={zone([-320, -320], [420, -320], [420, 320], [-320, 320])} />
          {ILOTS.map(([x0, y0, x1, y1], i) => (
            <polygon key={i} fill="#FBF8F1" stroke="#E4DCCB" strokeWidth={0.8} points={zone([x0, y0], [x1, y0], [x1, y1], [x0, y1])} />
          ))}
          {/* Parc arboré */}
          <polygon fill="#CDEAC0" stroke="#B2DBA2" strokeWidth={0.8} points={zone([118, 50], [196, 50], [196, 80], [118, 80])} />
          {[[128, 58], [144, 70], [160, 58], [176, 72], [188, 60]].map(([x, y], i) => (
            <g key={i}>
              <ellipse cx={px(x, y)} cy={py(x, y, 0) + 1} rx="5" ry="2.2" fill="#0f2a47" opacity={0.12} />
              <circle cx={px(x, y)} cy={py(x, y, 0) - 6} r="6" fill={i % 2 ? "#6DBB5E" : "#8ACB7B"} />
              <circle cx={px(x, y) - 2} cy={py(x, y, 0) - 8} r="2.2" fill="#fff" opacity={0.25} />
            </g>
          ))}
          {/* Rivière */}
          <polygon fill="#BFDBFE" stroke="#93C5FD" strokeWidth={0.8} points={zone([-120, 84], [-90, 84], [-40, 200], [-70, 200])} />
          {/* Routes : rues blanches, grande route jaune */}
          {route([[-120, -78], [320, -78]], "#fff", "#D5DBE5", 6)}
          {route([[-120, -34], [320, -34]], "#fff", "#D5DBE5", 5)}
          {route([[108, -200], [108, 200]], "#FDE68A", "#EDBB45", 9)}
          {route([[-120, 84], [320, 84]], "#fff", "#D5DBE5", 5)}
          {route([[-12, -200], [-12, -34]], "#fff", "#D5DBE5", 4)}
          {route([[154, -200], [154, 200]], "#fff", "#D5DBE5", 4)}
          {route([[200, -200], [200, 200]], "#fff", "#D5DBE5", 4)}
        </g>
      </g>
      <ellipse cx={piedX} cy={piedY} rx="58" ry="26" fill={`url(#h-${id})`} style={{ opacity: choisi ? 0.75 : 0.3, transition: TRANS }} />
      {choisi && (
        <g key={departement} fill="none" stroke="#E11D48" strokeWidth={1.6}>
          <ellipse className="iso-radar" cx={piedX} cy={piedY} rx="34" ry="16" />
          <ellipse className="iso-radar" cx={piedX} cy={piedY} rx="34" ry="16" style={{ animationDelay: ".5s" }} />
        </g>
      )}
      <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={choisi ? 1 : 0.35} />
      {/* Repère : au-dessus du toit, relié au toit par des pointillés, il se pose avec un rebond */}
      <ellipse cx={pinX} cy={toitY + 1} rx="7" ry="2.6" fill="#E11D48" opacity={choisi ? 0.35 : 0.18} style={{ transition: "opacity .35s ease" }} />
      <g style={{ transform: choisi ? "translateY(0)" : "translateY(-8px)", transition: `transform .55s ${REBOND}` }}>
        <g className={choisi ? "" : "iso-pin-flotte"}>
          <line x1={pinX} y1={pinY + 2} x2={pinX} y2={toitY - 1} stroke="#E11D48" strokeWidth={1.4} strokeDasharray="2 2.5" strokeLinecap="round" opacity={0.7} />
          <g transform={`translate(${pinX.toFixed(1)},${pinY.toFixed(1)}) scale(1.25)`} filter={`url(#l-${id})`}>
            <path d="M0 0 C -8 -10 -10 -14 -10 -19 A 10 10 0 1 1 10 -19 C 10 -14 8 -10 0 0 Z" fill={`url(#pin-${id})`} stroke="#fff" strokeWidth={1.4} />
            <circle cx="0" cy="-19" r="3.8" fill="#fff" />
          </g>
        </g>
      </g>
      {/* Étiquette du département, en haut à droite */}
      <g style={{ opacity: choisi ? 1 : 0, transform: choisi ? "translateY(0) scale(1)" : "translateY(-6px) scale(.9)", transformBox: "fill-box", transformOrigin: "100% 0%", transition: TRANS }}>
        <g filter={`url(#o-${id})`}>
          <rect x="196" y="9" width="116" height="38" rx="11" fill="#fff" />
        </g>
        <rect x="204" y="17" width="22" height="22" rx="7" fill="#E11D48" />
        <path transform="translate(215,34) scale(.55)" d="M0 0 C -8 -10 -10 -14 -10 -19 A 10 10 0 1 1 10 -19 C 10 -14 8 -10 0 0 Z" fill="#fff" />
        <circle cx="215" cy="23.6" r="2" fill="#E11D48" />
        <text x="233" y="25" fontSize="7.5" fontWeight="700" fill="#64748B" fontFamily="inherit" letterSpacing=".3">
          VOTRE DÉPARTEMENT
        </text>
        <text x="233" y="38" fontSize="11" fontWeight="800" fill="#0F2A47" fontFamily="inherit">
          {nomNum} · {nomCourt}
        </text>
      </g>
    </Cadre>
  );
}

// ── « Combien de personnes composent votre foyer ? » ────────────────────────
// Des personnages en relief, debout sur le sol quadrillé à droite de la
// maison : ils apparaissent un par un (comme la maison qui grandit), et de
// temps en temps l'un d'eux fait coucou de la main. La maison s'allume avec le foyer.
type Coiffure = "court" | "long" | "enfant" | "couettes";
const FAMILLE: { s: number; haut: string; bas: string; cheveux: string; coiffure: Coiffure; peau: string; delai: string }[] = [
  { s: 1, haut: "#3B82F6", bas: "#1E3A5F", cheveux: "#3B2A20", coiffure: "court", peau: "#F2C9A5", delai: "0s" },
  { s: 0.95, haut: "#F59E0B", bas: "#334155", cheveux: "#6B3F1F", coiffure: "long", peau: "#F6D3B4", delai: "-2.1s" },
  { s: 0.72, haut: "#10B981", bas: "#1E40AF", cheveux: "#3B2A20", coiffure: "enfant", peau: "#F2C9A5", delai: "-3.4s" },
  { s: 0.68, haut: "#EC4899", bas: "#475569", cheveux: "#8A5A2B", coiffure: "couettes", peau: "#F6D3B4", delai: "-1.2s" },
  { s: 0.58, haut: "#8B5CF6", bas: "#1E3A5F", cheveux: "#6B3F1F", coiffure: "enfant", peau: "#F2C9A5", delai: "-4.6s" },
];
// Place de chacun sur le sol : en quinconce, ceux du fond un peu plus haut.
const PLACES: [number, number][] = [
  [0, 0],
  [27, -7],
  [52, 1],
  [-24, -6],
  [74, -6],
];
const Personne3D = ({ p, ids }: { p: (typeof FAMILLE)[number]; ids: { haut: string; bas: string; peau: string } }) => {
  const s = p.s;
  const Y = (v: number) => v * s;
  const bras = (cote: 1 | -1, salue: boolean) => (
    <g transform={`translate(${cote * 10.5 * s},${Y(-44)})`}>
      <g className={salue ? "iso-coucou" : ""} style={{ transform: `rotate(${cote * -10}deg)`, transformBox: "fill-box", transformOrigin: "50% 8%", animationDelay: p.delai }}>
        <rect x={-2.6 * s} y={0} width={5.2 * s} height={Y(19)} rx={2.6 * s} fill={`url(#${ids.haut})`} />
        <circle cx={0} cy={Y(19.5)} r={2.9 * s} fill={`url(#${ids.peau})`} />
      </g>
    </g>
  );
  return (
    <g>
      <ellipse cx={1.5 * s} cy={0.5} rx={12 * s} ry={3.6 * s} fill="#0f2a47" opacity={0.16} />
      {/* jambes et chaussures */}
      <rect x={-6.2 * s} y={Y(-25)} width={5.4 * s} height={Y(24)} rx={2.5 * s} fill={`url(#${ids.bas})`} />
      <rect x={0.8 * s} y={Y(-25)} width={5.4 * s} height={Y(24)} rx={2.5 * s} fill={`url(#${ids.bas})`} />
      <ellipse cx={-3.6 * s} cy={Y(-1)} rx={3.8 * s} ry={2 * s} fill="#1F2937" />
      <ellipse cx={3.6 * s} cy={Y(-1)} rx={3.8 * s} ry={2 * s} fill="#1F2937" />
      {/* bras de gauche (au repos) */}
      {bras(-1, false)}
      {/* buste en relief : clair à gauche, plus sombre à droite */}
      <rect x={-10.5 * s} y={Y(-48)} width={21 * s} height={Y(27)} rx={8 * s} fill={`url(#${ids.haut})`} />
      <path d={`M${-4 * s} ${Y(-47.6)} L0 ${Y(-42.5)} L${4 * s} ${Y(-47.6)}`} fill="none" stroke="#fff" strokeWidth={1.1 * s} strokeLinecap="round" strokeLinejoin="round" opacity={0.75} />
      <rect x={-7.5 * s} y={Y(-45)} width={3 * s} height={Y(18)} rx={1.5 * s} fill="#fff" opacity={0.18} />
      {/* bras de droite : il fait coucou de temps en temps */}
      {bras(1, true)}
      {/* tête en relief */}
      {p.coiffure === "long" && <path d={`M${-10.4 * s} ${Y(-58)} q0 ${Y(-12)} ${10.4 * s} ${Y(-12)} q${10.4 * s} 0 ${10.4 * s} ${Y(12)} v${Y(7)} q${-3 * s} ${Y(2.5)} ${-5.5 * s} 0 L${-4.9 * s} ${Y(-51)} q${-2.5 * s} ${Y(2.5)} ${-5.5 * s} 0 z`} fill={p.cheveux} />}
      {p.coiffure === "couettes" && (
        <>
          <circle cx={-10.2 * s} cy={Y(-58)} r={3.8 * s} fill={p.cheveux} />
          <circle cx={10.2 * s} cy={Y(-58)} r={3.8 * s} fill={p.cheveux} />
        </>
      )}
      <rect x={-2.8 * s} y={Y(-51.5)} width={5.6 * s} height={Y(5)} rx={1.8 * s} fill={p.peau} />
      <circle cx={0} cy={Y(-60)} r={9.2 * s} fill={`url(#${ids.peau})`} />
      {p.coiffure === "court" && <path d={`M${-9.6 * s} ${Y(-61)} C${-10.5 * s} ${Y(-73)} ${10.5 * s} ${Y(-75)} ${9.6 * s} ${Y(-62)} C${6 * s} ${Y(-66)} ${-2 * s} ${Y(-67.5)} ${-9.6 * s} ${Y(-61)} Z`} fill={p.cheveux} />}
      {(p.coiffure === "long" || p.coiffure === "couettes") && <path d={`M${-9.6 * s} ${Y(-60)} C${-9.6 * s} ${Y(-73)} ${9.6 * s} ${Y(-73)} ${9.6 * s} ${Y(-60)} C${5 * s} ${Y(-66)} ${-1 * s} ${Y(-64.5)} ${-9.6 * s} ${Y(-60)} Z`} fill={p.cheveux} />}
      {p.coiffure === "enfant" && <path d={`M${-9 * s} ${Y(-62)} C${-8.5 * s} ${Y(-72)} ${8.5 * s} ${Y(-72)} ${9 * s} ${Y(-62)} C${4 * s} ${Y(-65.5)} ${-4 * s} ${Y(-65.5)} ${-9 * s} ${Y(-62)} Z`} fill={p.cheveux} />}
      <circle cx={-3.2 * s} cy={Y(-59.5)} r={1.15 * s} fill="#2B1D14" />
      <circle cx={3.2 * s} cy={Y(-59.5)} r={1.15 * s} fill="#2B1D14" />
      <circle cx={-5.4 * s} cy={Y(-56.6)} r={1.8 * s} fill="#F472B6" opacity={0.3} />
      <circle cx={5.4 * s} cy={Y(-56.6)} r={1.8 * s} fill="#F472B6" opacity={0.3} />
      <path d={`M${-2.5 * s} ${Y(-56)} q${2.5 * s} ${2.5 * s} ${5 * s} 0`} fill="none" stroke="#9A3412" strokeWidth={1 * s} strokeLinecap="round" />
    </g>
  );
};
export function IsometricHouseholdIllustration({ count, surface }: { count: number | null; surface: number }) {
  const id = useId().replace(/:/g, "");
  const n = count ?? 0;
  const vide = count === null;
  const visibles = vide ? 2 : Math.min(5, n);
  // Le groupe reste centré à droite de la maison, quel que soit le nombre.
  const xsVis = PLACES.slice(0, Math.max(1, visibles)).map(([x]) => x);
  const milieu = (Math.min(...xsVis) + Math.max(...xsVis)) / 2;
  const OX = 236 - milieu;
  const OY = 138;
  // Ordre d'affichage : ceux du fond d'abord.
  const ordre = FAMILLE.map((_, i) => i).sort((a, b) => PLACES[a][1] - PLACES[b][1]);
  return (
    <Cadre>
      <defs>
        <Halo id={`h-${id}`} couleur={OR} />
        <Lueur id={`l-${id}`} />
        {FAMILLE.map((p, i) => (
          <React.Fragment key={i}>
            <linearGradient id={`ph${i}-${id}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={p.haut} stopOpacity="0.82" />
              <stop offset="55%" stopColor={p.haut} />
              <stop offset="100%" stopColor="#0f2a47" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id={`pb${i}-${id}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={p.bas} stopOpacity="0.85" />
              <stop offset="100%" stopColor={p.bas} />
            </linearGradient>
            <radialGradient id={`pp${i}-${id}`} cx="35%" cy="30%" r="75%">
              <stop offset="0%" stopColor="#FFF1E4" />
              <stop offset="60%" stopColor={p.peau} />
              <stop offset="100%" stopColor="#D9A47D" />
            </radialGradient>
          </React.Fragment>
        ))}
      </defs>
      <ellipse cx="236" cy="104" rx="96" ry="52" fill={`url(#h-${id})`} style={{ opacity: 0.2 + Math.min(n, 5) * 0.12, transition: TRANS }} />
      <SolGrille />
      <Flocons />
      <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={vide ? 0.3 : Math.min(1, 0.25 + n * 0.19)} />
      <g style={{ transform: `translateX(${OX.toFixed(1)}px)`, transition: `transform .5s ${REBOND}` }}>
        {ordre.map((i) => {
          const p = FAMILLE[i];
          const visible = i < visibles;
          return (
            <g key={i} transform={`translate(${PLACES[i][0]},${OY + PLACES[i][1]})`}>
              <g
                style={{
                  opacity: visible ? (vide ? 0.35 : 1) : 0,
                  transform: visible ? "scale(1)" : "scale(0)",
                  transformBox: "fill-box",
                  transformOrigin: "50% 100%",
                  transition: `transform .5s ${REBOND} ${visible ? i * 40 : 0}ms, opacity .25s ease ${visible ? i * 40 : 0}ms`,
                }}
              >
                <Personne3D p={p} ids={{ haut: `ph${i}-${id}`, bas: `pb${i}-${id}`, peau: `pp${i}-${id}` }} />
              </g>
            </g>
          );
        })}
      </g>
    </Cadre>
  );
}

// ── « Quel est le revenu fiscal de votre foyer ? » : la jauge des aides ──────
export type ProfilAides = "bleu" | "jaune" | "violet" | "rose";
export const COULEURS_PROFIL: Record<ProfilAides, string> = {
  bleu: "#2563EB",
  jaune: "#F59E0B",
  violet: "#7C3AED",
  rose: "#EC4899",
};
// De gauche à droite : rose, violet, jaune, bleu (les aides montent).
const ORDRE: ProfilAides[] = ["rose", "violet", "jaune", "bleu"];
const NIVEAU: Record<ProfilAides, string> = {
  bleu: "Aides les plus élevées",
  jaune: "Aides élevées",
  violet: "Aides intermédiaires",
  rose: "Prime CEE",
};
const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const p = (a: number) => [cx + r * Math.cos((a * Math.PI) / 180), cy - r * Math.sin((a * Math.PI) / 180)];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
};
export function IsometricIncomeIllustration({ activeProfile, surface }: { activeProfile: ProfilAides | null; surface: number }) {
  const id = useId().replace(/:/g, "");
  const couleur = activeProfile ? COULEURS_PROFIL[activeProfile] : "#64748B";
  const fort = activeProfile === "bleu" || activeProfile === "jaune";
  const GX = 238;
  const GY = 100;
  const R = 50;
  const angle = activeProfile ? 180 - (ORDRE.indexOf(activeProfile) + 0.5) * 45 : 90;
  return (
    <Cadre>
      <defs>
        <Halo id={`h-${id}`} couleur={activeProfile ? couleur : OR} />
        <Lueur id={`l-${id}`} />
        <filter id={`o-${id}`} x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f2a47" floodOpacity="0.13" />
        </filter>
      </defs>
      <ellipse cx={GX} cy={GY - 16} rx="92" ry="62" fill={`url(#h-${id})`} style={{ opacity: activeProfile ? (fort ? 0.6 : 0.4) : 0.3, transition: "opacity .35s ease" }} />
      <SolGrille />
      <Flocons />
      <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={activeProfile ? (fort ? 1 : 0.7) : 0.45} />
      {/* Cadran blanc */}
      <g filter={`url(#o-${id})`}>
        <path d={`${arc(GX, GY, R + 14, 180, 0)} L${GX + R + 14} ${GY + 18} Q${GX + R + 14} ${GY + 28} ${GX + R + 4} ${GY + 28} L${GX - R - 4} ${GY + 28} Q${GX - R - 14} ${GY + 28} ${GX - R - 14} ${GY + 18} Z`} fill="#fff" />
      </g>
      {/* Les 4 profils */}
      {ORDRE.map((p, i) => {
        const a0 = 180 - i * 45 - 3;
        const a1 = 180 - (i + 1) * 45 + 3;
        const actif = activeProfile === p;
        return (
          <path
            key={p}
            d={arc(GX, GY, R, a0, a1)}
            fill="none"
            stroke={COULEURS_PROFIL[p]}
            strokeWidth={11}
            strokeLinecap="round"
            filter={actif ? `url(#l-${id})` : undefined}
            style={{ opacity: !activeProfile ? 0.85 : actif ? 1 : 0.22, transition: "opacity .3s ease" }}
          />
        );
      })}
      {/* Aiguille */}
      <g style={{ transform: `rotate(${-angle}deg)`, transformOrigin: `${GX}px ${GY}px`, transition: `transform .7s ${REBOND}`, opacity: activeProfile ? 1 : 0.5 }}>
        <path d={`M${GX} ${GY - 3.4} L${GX + R - 15} ${GY} L${GX} ${GY + 3.4} Z`} fill="#1E3A5F" />
      </g>
      <circle cx={GX} cy={GY} r="6.5" fill="#1E3A5F" />
      <circle cx={GX} cy={GY} r="2.6" fill="#fff" />
      <text x={GX} y={GY + 21} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={couleur} fontFamily="inherit" style={{ transition: "fill .3s ease" }}>
        {activeProfile ? NIVEAU[activeProfile] : "Vos aides"}
      </text>
      {/* Pièces et étoiles qui montent (profils bleu et jaune) */}
      <g style={{ opacity: fort ? 1 : 0, transition: "opacity .35s ease" }}>
        {[
          [GX - 52, GY - 48, "0s", "e"],
          [GX + 44, GY - 54, ".7s", "p"],
          [GX - 14, GY - 64, "1.3s", "e"],
          [GX + 66, GY - 24, "1.9s", "p"],
        ].map(([x, y, d, t], i) => (
          <g key={i} className="iso-etoile" style={{ animationDelay: d as string }}>
            {t === "e" ? (
              <path transform={`translate(${x},${y})`} d="M0 -4.5 L1.3 -1.3 L4.5 0 L1.3 1.3 L0 4.5 L-1.3 1.3 L-4.5 0 L-1.3 -1.3 Z" fill={OR} />
            ) : (
              <g transform={`translate(${x},${y})`}>
                <circle r="5.2" fill="#FBBF24" stroke="#B45309" strokeWidth={0.6} />
                <text y="2.4" textAnchor="middle" fontSize="6.5" fontWeight="800" fill="#92400E" fontFamily="inherit">
                  €
                </text>
              </g>
            )}
          </g>
        ))}
      </g>
    </Cadre>
  );
}

// ── « C'est pour quand ? » : la maison, un calendrier et un chrono ───────────
export type Delai = "asap" | "6months" | "research";
export function IsometricTimelineIllustration({ activeTimeline, surface }: { activeTimeline: Delai | null; surface: number }) {
  const id = useId().replace(/:/g, "");
  const asap = activeTimeline === "asap";
  const mois = activeTimeline === "6months";
  const rech = activeTimeline === "research";
  const halo = asap ? OR : mois ? GLACIER : "#CBD5E1";
  const CX0 = 178;
  const CY0 = 42;
  const CW = 78;
  const CH = 82;
  const cel = (c: number, r: number) => ({ x: CX0 + 8 + c * 22, y: CY0 + 30 + r * 16 });
  const CHX = 282;
  const CHY = 58;
  const [mx, my] = VERS(147, 100);
  return (
    <Cadre>
      <defs>
        <Halo id={`h-${id}`} couleur={halo} />
        <Lueur id={`l-${id}`} />
        <filter id={`o-${id}`} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#0f2a47" floodOpacity="0.14" />
        </filter>
      </defs>
      <ellipse cx="236" cy="80" rx="100" ry="64" fill={`url(#h-${id})`} style={{ opacity: activeTimeline ? 0.8 : 0.35, transition: "opacity .35s ease" }} />
      <SolGrille />
      <Flocons />
      <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={asap ? 1 : mois ? 0.75 : rech ? 0.45 : 0.5} />
      {/* Calendrier */}
      <g filter={`url(#o-${id})`}>
        <rect x={CX0} y={CY0} width={CW} height={CH} rx="9" fill="#fff" />
      </g>
      <path d={`M${CX0} ${CY0 + 9} a9 9 0 0 1 9 -9 h${CW - 18} a9 9 0 0 1 9 9 v13 h${-CW} z`} fill="#1E3A5F" />
      <rect x={CX0 + 18} y={CY0 - 5} width="4" height="11" rx="2" fill="#94A3B8" />
      <rect x={CX0 + CW - 22} y={CY0 - 5} width="4" height="11" rx="2" fill="#94A3B8" />
      <text x={CX0 + CW / 2} y={CY0 + 16} textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#fff" fontFamily="inherit" letterSpacing=".6">
        PLANNING
      </text>
      {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={cel(c, r).x} y={cel(c, r).y} width="18" height="12" rx="3" fill="#EEF2F7" />))}
      {/* « Dès que possible » : aujourd'hui en doré */}
      <g style={{ opacity: asap ? 1 : 0, transition: "opacity .3s ease" }}>
        <rect x={cel(0, 0).x} y={cel(0, 0).y} width="18" height="12" rx="3" fill={OR} />
      </g>
      {/* « Dans les 6 mois » : une date clé en vert, avec un rebond */}
      <g style={{ opacity: mois ? 1 : 0, transform: mois ? "scale(1)" : "scale(.3)", transformBox: "fill-box", transformOrigin: "center", transition: TRANS }} filter={`url(#l-${id})`}>
        <rect x={cel(2, 1).x} y={cel(2, 1).y} width="18" height="12" rx="3" fill="#22C55E" />
        <path d={`M${cel(2, 1).x + 5} ${cel(2, 1).y + 6} l3 3 l5 -6`} fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {/* Chrono */}
      <g filter={`url(#o-${id})`}>
        <circle cx={CHX} cy={CHY} r="19" fill="#fff" />
      </g>
      <circle cx={CHX} cy={CHY} r="19" fill="none" stroke={asap ? OR : "#CBD5E1"} strokeWidth={2.4} style={{ transition: "stroke .3s ease" }} />
      <rect x={CHX - 4} y={CHY - 27} width="8" height="6" rx="2" fill={asap ? OR : "#94A3B8"} style={{ transition: "fill .3s ease" }} />
      {[0, 90, 180, 270].map((a) => (
        <line key={a} x1={CHX + 14 * Math.cos((a * Math.PI) / 180)} y1={CHY + 14 * Math.sin((a * Math.PI) / 180)} x2={CHX + 16.5 * Math.cos((a * Math.PI) / 180)} y2={CHY + 16.5 * Math.sin((a * Math.PI) / 180)} stroke="#94A3B8" strokeWidth={1.4} strokeLinecap="round" />
      ))}
      <line
        className="iso-aiguille"
        x1={CHX}
        y1={CHY}
        x2={CHX}
        y2={CHY - 12}
        stroke={asap ? "#D97706" : "#1E3A5F"}
        strokeWidth={2}
        strokeLinecap="round"
        style={{ transformOrigin: `${CHX}px ${CHY}px`, animationDuration: asap ? "1.2s" : rech ? "14s" : "6s" }}
      />
      <circle cx={CHX} cy={CHY} r="2.4" fill="#1E3A5F" />
      {/* Flux doré du calendrier vers la maison (dès que possible) */}
      <g style={{ opacity: asap ? 1 : 0, transition: "opacity .3s ease" }} filter={`url(#l-${id})`}>
        {[0, 0.4, 0.8].map((d) => (
          <circle
            key={d}
            className="iso-flux"
            cx={CX0 - 4}
            cy={CY0 + 30}
            r="2.8"
            fill={OR}
            style={{ animationDelay: `${d}s`, ["--fx" as string]: `${(mx - CX0 + 4).toFixed(0)}px`, ["--fy" as string]: `${(my - CY0 - 30).toFixed(0)}px` } as React.CSSProperties}
          />
        ))}
      </g>
    </Cadre>
  );
}

// Pour l'immeuble de la question logement.
export { Pave, poly, TRAIT };
