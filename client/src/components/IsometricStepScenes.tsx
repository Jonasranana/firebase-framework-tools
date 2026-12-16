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
  .iso-respire { animation: iso-respire 4.5s ease-in-out infinite; }
  @keyframes iso-respire { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-1.5px) } }
  @media (prefers-reduced-motion: reduce) { .iso-flocon, .iso-pin-flotte, .iso-radar, .iso-etoile, .iso-aiguille, .iso-flux, .iso-coeur, .iso-respire { animation: none !important; } }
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
  const num = departement.split(" - ")[0] || "";
  const pinX = CENTRE_X;
  const pinY = hautMaison(surface) - 8;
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
      {/* Repère : bien au-dessus du toit, il se pose avec un rebond */}
      <g style={{ transform: choisi ? "translateY(0)" : "translateY(-7px)", transition: `transform .55s ${REBOND}` }}>
        <g className={choisi ? "" : "iso-pin-flotte"}>
          <g transform={`translate(${pinX.toFixed(1)},${pinY.toFixed(1)})`} filter={`url(#l-${id})`}>
            <path d="M0 0 C -8 -10 -10 -14 -10 -19 A 10 10 0 1 1 10 -19 C 10 -14 8 -10 0 0 Z" fill={`url(#pin-${id})`} stroke="#fff" strokeWidth={1.4} />
            <circle cx="0" cy="-19" r="3.8" fill="#fff" />
          </g>
        </g>
      </g>
      {/* Badge du département */}
      <g style={{ opacity: choisi ? 1 : 0, transform: choisi ? "scale(1)" : "scale(.6)", transformBox: "fill-box", transformOrigin: "center", transition: TRANS }}>
        <rect x="258" y="10" width="52" height="26" rx="13" fill="#1E3A5F" />
        <text x="284" y="27.5" textAnchor="middle" fontSize="13" fontWeight="800" fill={OR} fontFamily="inherit">
          {num}
        </text>
      </g>
    </Cadre>
  );
}

// ── « Combien de personnes composent votre foyer ? » ────────────────────────
// La famille, à droite de la maison, derrière une petite haie : 2 adultes puis
// les enfants, chacun avec sa tenue ; la maison s'allume avec le foyer.
type Coiffure = "court" | "long" | "enfant" | "couettes";
const FAMILLE: { s: number; haut: string; bas: string; cheveux: string; coiffure: Coiffure; peau: string }[] = [
  { s: 1, haut: "#2F5D94", bas: "#1E3A5F", cheveux: "#3B2A20", coiffure: "court", peau: "#F6D2B0" },
  { s: 0.95, haut: "#F59E0B", bas: "#D97706", cheveux: "#6B3F1F", coiffure: "long", peau: "#F9DCC0" },
  { s: 0.74, haut: "#38BDF8", bas: "#0284C7", cheveux: "#3B2A20", coiffure: "enfant", peau: "#F6D2B0" },
  { s: 0.7, haut: "#34D399", bas: "#059669", cheveux: "#8A5A2B", coiffure: "couettes", peau: "#F9DCC0" },
  { s: 0.6, haut: "#A78BFA", bas: "#7C3AED", cheveux: "#6B3F1F", coiffure: "enfant", peau: "#F6D2B0" },
];
const Personne = ({ base, p, grad }: { base: number; p: (typeof FAMILLE)[number]; grad: string }) => {
  const s = p.s;
  const x = 0;
  const tY = base - 44 * s; // centre de la tête
  return (
    <g>
      {/* cheveux longs derrière la tête */}
      {p.coiffure === "long" && <path d={`M${x - 10.5 * s} ${tY - 1 * s} q0 ${-13 * s} ${10.5 * s} ${-13 * s} q${10.5 * s} 0 ${10.5 * s} ${13 * s} v${14 * s} q${-10.5 * s} ${5 * s} ${-21 * s} 0 z`} fill={p.cheveux} />}
      {p.coiffure === "couettes" && (
        <>
          <circle cx={x - 10.5 * s} cy={tY + 2 * s} r={4.2 * s} fill={p.cheveux} />
          <circle cx={x + 10.5 * s} cy={tY + 2 * s} r={4.2 * s} fill={p.cheveux} />
        </>
      )}
      {/* buste aux épaules arrondies */}
      <path d={`M${x - 17 * s} ${base} C${x - 17 * s} ${base - 20 * s} ${x - 12 * s} ${base - 30 * s} ${x} ${base - 30 * s} C${x + 12 * s} ${base - 30 * s} ${x + 17 * s} ${base - 20 * s} ${x + 17 * s} ${base} Z`} fill={`url(#${grad})`} />
      <path d={`M${x - 5 * s} ${base - 29.5 * s} L${x} ${base - 23 * s} L${x + 5 * s} ${base - 29.5 * s}`} fill="none" stroke="#fff" strokeWidth={1.2 * s} strokeLinecap="round" strokeLinejoin="round" opacity={0.7} />
      <path d={`M${x - 11 * s} ${base - 24 * s} C${x - 8 * s} ${base - 27 * s} ${x - 4 * s} ${base - 28.5 * s} ${x - 1 * s} ${base - 28.5 * s}`} fill="none" stroke="#fff" strokeWidth={1.6 * s} strokeLinecap="round" opacity={0.22} />
      {/* cou et tête */}
      <rect x={x - 3.2 * s} y={base - 34 * s} width={6.4 * s} height={6 * s} rx={2 * s} fill={p.peau} />
      <ellipse cx={x} cy={tY} rx={9.5 * s} ry={10.5 * s} fill={p.peau} />
      <ellipse cx={x - 9.3 * s} cy={tY + 1 * s} rx={1.8 * s} ry={2.6 * s} fill={p.peau} />
      <ellipse cx={x + 9.3 * s} cy={tY + 1 * s} rx={1.8 * s} ry={2.6 * s} fill={p.peau} />
      {/* cheveux du dessus */}
      {p.coiffure === "court" && <path d={`M${x - 10 * s} ${tY - 1 * s} C${x - 11 * s} ${tY - 13 * s} ${x + 11 * s} ${tY - 15 * s} ${x + 10 * s} ${tY - 2 * s} C${x + 6 * s} ${tY - 6 * s} ${x - 2 * s} ${tY - 8 * s} ${x - 10 * s} ${tY - 1 * s} Z`} fill={p.cheveux} />}
      {(p.coiffure === "long" || p.coiffure === "couettes") && <path d={`M${x - 10 * s} ${tY} C${x - 10 * s} ${tY - 14 * s} ${x + 10 * s} ${tY - 14 * s} ${x + 10 * s} ${tY} C${x + 5 * s} ${tY - 7 * s} ${x - 1 * s} ${tY - 5 * s} ${x - 10 * s} ${tY} Z`} fill={p.cheveux} />}
      {p.coiffure === "enfant" && (
        <path
          d={`M${x - 9.5 * s} ${tY - 2 * s} C${x - 9 * s} ${tY - 13 * s} ${x + 9 * s} ${tY - 13 * s} ${x + 9.5 * s} ${tY - 2 * s} C${x + 4 * s} ${tY - 6 * s} ${x - 4 * s} ${tY - 6 * s} ${x - 9.5 * s} ${tY - 2 * s} Z`}
          fill={p.cheveux}
        />
      )}
      {/* visage */}
      <circle cx={x - 3.3 * s} cy={tY + 1 * s} r={1.15 * s} fill="#2B1D14" />
      <circle cx={x + 3.3 * s} cy={tY + 1 * s} r={1.15 * s} fill="#2B1D14" />
      <circle cx={x - 5.6 * s} cy={tY + 4 * s} r={1.9 * s} fill="#F472B6" opacity={0.28} />
      <circle cx={x + 5.6 * s} cy={tY + 4 * s} r={1.9 * s} fill="#F472B6" opacity={0.28} />
      <path d={`M${x - 2.6 * s} ${tY + 4.6 * s} q${2.6 * s} ${2.6 * s} ${5.2 * s} 0`} fill="none" stroke="#9A3412" strokeWidth={1 * s} strokeLinecap="round" />
    </g>
  );
};
export function IsometricHouseholdIllustration({ count, surface }: { count: number | null; surface: number }) {
  const id = useId().replace(/:/g, "");
  const n = count ?? 0;
  const vide = count === null;
  const visibles = vide ? 2 : Math.min(5, n);
  const ECART = 31;
  // Le groupe reste centré à droite de la maison, quel que soit le nombre.
  const xs: number[] = [];
  FAMILLE.forEach((p, i) => xs.push(i === 0 ? 0 : xs[i - 1] + ECART * ((p.s + FAMILLE[i - 1].s) / 2)));
  const largeur = xs[Math.max(1, visibles) - 1];
  const x0 = 234 - largeur / 2;
  const BASE = 134;
  return (
    <Cadre>
      <defs>
        <Halo id={`h-${id}`} couleur={OR} />
        <Lueur id={`l-${id}`} />
        {FAMILLE.map((p, i) => (
          <linearGradient key={i} id={`p${i}-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={p.haut} />
            <stop offset="100%" stopColor={p.bas} />
          </linearGradient>
        ))}
        <linearGradient id={`haie-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#86CF76" />
          <stop offset="100%" stopColor="#4FA347" />
        </linearGradient>
      </defs>
      <ellipse cx="234" cy="96" rx="96" ry="58" fill={`url(#h-${id})`} style={{ opacity: 0.2 + Math.min(n, 5) * 0.12, transition: TRANS }} />
      <SolGrille />
      <Flocons />
      <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={vide ? 0.3 : Math.min(1, 0.25 + n * 0.19)} />
      {FAMILLE.map((p, i) => {
        const visible = i < visibles;
        return (
          <g key={i} transform={`translate(${(x0 + xs[i]).toFixed(1)},0)`} style={{ transition: `transform .45s ${REBOND}` }}>
            <g
              style={{
                opacity: visible ? (vide ? 0.35 : 1) : 0,
                transform: visible ? "translateY(0) scale(1)" : "translateY(16px) scale(.5)",
                transformBox: "fill-box",
                transformOrigin: "50% 100%",
                transition: `transform .5s ${REBOND} ${visible ? i * 40 : 0}ms, opacity .3s ease ${visible ? i * 40 : 0}ms`,
              }}
            >
              <Personne base={BASE} p={p} grad={`p${i}-${id}`} />
            </g>
          </g>
        );
      })}
      {/* Petite haie fleurie devant la famille */}
      <g>
        <rect x="164" y="126" width="142" height="22" rx="10" fill={`url(#haie-${id})`} />
        {Array.from({ length: 12 }, (_, i) => (
          <circle key={i} cx={170 + i * 11.8} cy={128} r={6.4} fill={i % 2 ? "#79C66A" : "#8ED47E"} />
        ))}
        {Array.from({ length: 6 }, (_, i) => (
          <circle key={`f${i}`} cx={176 + i * 23} cy={133 + (i % 2) * 4} r={1.7} fill={["#FDE68A", "#FBCFE8", "#fff"][i % 3]} />
        ))}
      </g>
      {/* Petit cœur doré au-dessus du groupe */}
      <g style={{ opacity: n > 0 ? 1 : 0, transition: "opacity .3s ease" }}>
        <g className="iso-coeur" filter={`url(#l-${id})`}>
          <path transform={`translate(${(x0 + largeur / 2).toFixed(1)},${BASE - 78})`} d="M0 4 C -6 -2 -10 2 -10 6 C -10 11 -4 14 0 18 C 4 14 10 11 10 6 C 10 2 6 -2 0 4 Z" fill={OR} />
        </g>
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
