import React, { useId } from "react";
import { FenetreD, FenetreG, Flocon, GLACIER, OR, PORTE, Pave, Toit, TRAIT, poly, px, py } from "./IsometricHouseIllustration";

// ─────────────────────────────────────────────────────────────────────────────
// Dessins en 3D légère (vue isométrique) des questions département, foyer,
// revenus et délai du simulateur, dans le style des maisons des premières
// questions. Pur SVG + CSS, aucune librairie ; seuls transform et opacity
// sont animés ; hauteur fixe (rien ne bouge autour).
// ─────────────────────────────────────────────────────────────────────────────

const REBOND = "cubic-bezier(0.34, 1.56, 0.64, 1)";
const TRANS = `transform 0.45s ${REBOND}, opacity 0.35s ease`;
const VITRE = "#DCE8F5";

const CSS = `
  .iso-flocon { animation: iso-flotte 5s ease-in-out infinite; }
  @keyframes iso-flotte { 0%,100% { transform: translateY(-3px); opacity: .35 } 50% { transform: translateY(4px); opacity: 1 } }
  .iso-pin-flotte { animation: iso-pin 2.4s ease-in-out infinite; }
  @keyframes iso-pin { 0%,100% { transform: translateY(-4px) } 50% { transform: translateY(2px) } }
  .iso-radar { animation: iso-radar 1.6s ease-out 2 both; transform-box: fill-box; transform-origin: center; }
  @keyframes iso-radar { 0% { transform: scale(.2); opacity: .9 } 100% { transform: scale(1.6); opacity: 0 } }
  .iso-etoile { animation: iso-monte 2.6s ease-in infinite; }
  @keyframes iso-monte { 0% { transform: translateY(6px); opacity: 0 } 30% { opacity: 1 } 100% { transform: translateY(-26px); opacity: 0 } }
  .iso-aiguille { animation: iso-tour linear infinite; transform-box: view-box; }
  @keyframes iso-tour { to { transform: rotate(360deg) } }
  .iso-flux { animation: iso-flux 1.1s ease-in infinite; }
  @keyframes iso-flux { 0% { transform: translate(0,0); opacity: 0 } 20% { opacity: 1 } 100% { transform: translate(var(--fx), var(--fy)); opacity: 0 } }
  .iso-coeur { animation: iso-coeur 1.8s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
  @keyframes iso-coeur { 0%,100% { transform: scale(1) } 50% { transform: scale(1.12) } }
  @media (prefers-reduced-motion: reduce) { .iso-flocon, .iso-pin-flotte, .iso-radar, .iso-etoile, .iso-aiguille, .iso-flux, .iso-coeur { animation: none !important; } }
`;

// Cadre commun : fond clair dégradé, hauteur fixe, SVG plein cadre.
const Cadre = ({ h, vb, children }: { h: string; vb: string; children: React.ReactNode }) => (
  <div className={`ip5-stage relative ${h} mb-3 rounded-2xl bg-gradient-to-br from-[#eaf2fb] via-white to-[#fdf3d8] border border-slate-100 overflow-hidden`}>
    <style>{CSS}</style>
    <svg viewBox={vb} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full" aria-hidden="true">
      {children}
    </svg>
  </div>
);

const Halo = ({ id, couleur }: { id: string; couleur: string }) => (
  <radialGradient id={id} cx="50%" cy="50%" r="50%">
    <stop offset="0%" stopColor={couleur} stopOpacity="0.8" />
    <stop offset="100%" stopColor={couleur} stopOpacity="0" />
  </radialGradient>
);

const Lueur = ({ id }: { id: string }) => (
  <filter id={id} x="-60%" y="-60%" width="220%" height="220%">
    <feGaussianBlur stdDeviation="1.6" result="b" />
    <feMerge>
      <feMergeNode in="b" />
      <feMergeNode in="SourceGraphic" />
    </feMerge>
  </filter>
);

const Grille = ({ dy = 0 }: { dy?: number }) => (
  <g stroke={GLACIER} strokeWidth={0.6} opacity={0.22} transform={`translate(0,${dy})`}>
    {[-60, -40, -20, 0, 20, 40, 60, 80, 100, 120, 140].map((v) => (
      <line key={`gx${v}`} x1={px(v, -60)} y1={py(v, -60, 0)} x2={px(v, 100)} y2={py(v, 100, 0)} />
    ))}
    {[-60, -40, -20, 0, 20, 40, 60, 80, 100].map((v) => (
      <line key={`gy${v}`} x1={px(-60, v)} y1={py(-60, v, 0)} x2={px(140, v)} y2={py(140, v, 0)} />
    ))}
  </g>
);

// Petite maison : 4 fenêtres qui s'allument une à une (allumees = 0 à 4).
const FEN = [
  { c: "g", a: 30, b: 40 },
  { c: "g", a: 44, b: 54 },
  { c: "d", a: 6, b: 16 },
  { c: "d", a: 24, b: 34 },
] as const;
const MiniMaison = ({ dx, dy, allumees, lueur, couleur = OR, z = 0 }: { dx: number; dy: number; allumees: number; lueur: string; couleur?: string; z?: number }) => (
  <g transform={`translate(${(px(dx, dy) - px(0, 0)).toFixed(1)},${(py(dx, dy, z) - py(0, 0, 0)).toFixed(1)})`}>
    <Pave b={{ x0: 0, x1: 60, y0: 0, y1: 40, z0: 0, z1: 30 }} dessus={false} />
    <FenetreG y={40} x0={12} x1={22} z0={0} z1={20} fill={PORTE} />
    {FEN.map((f, i) =>
      f.c === "g" ? <FenetreG key={i} y={40} x0={f.a} x1={f.b} z0={11} z1={22} fill={VITRE} /> : <FenetreD key={i} x={60} y0={f.a} y1={f.b} z0={11} z1={22} fill={VITRE} />,
    )}
    <g filter={`url(#${lueur})`}>
      {FEN.map((f, i) => (
        <g key={i} style={{ opacity: i < allumees ? 1 : 0, transition: `opacity .3s ease ${i * 60}ms` }}>
          {f.c === "g" ? <FenetreG y={40} x0={f.a} x1={f.b} z0={11} z1={22} fill={couleur} /> : <FenetreD x={60} y0={f.a} y1={f.b} z0={11} z1={22} fill={couleur} />}
        </g>
      ))}
    </g>
    <Toit x0={0} x1={60} y0={0} y1={40} z={30} h={16} />
  </g>
);

// ── 1. « Où se trouve votre maison ? » : carte, maison et repère ─────────────
export function IsometricLocationIllustration({ departement }: { departement: string }) {
  const id = useId().replace(/:/g, "");
  const choisi = !!departement;
  const num = departement.split(" - ")[0] || "";
  // Maison posée au centre de la tuile (dalle de 4 d'épaisseur).
  const MX = 0;
  const MY = -10;
  const E = 4;
  const cx = px(MX + 30, MY + 20);
  const sol = py(MX + 30, MY + 20, E);
  const haut = py(MX + 30, MY + 20, E + 46);
  return (
    <Cadre h="!h-[135px]" vb="0 0 320 150">
      <defs>
        <Halo id={`h-${id}`} couleur={OR} />
        <Lueur id={`l-${id}`} />
        <linearGradient id={`pin-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <g transform="translate(0,-6)">
        <ellipse cx={cx} cy={sol} rx="96" ry="52" fill={`url(#h-${id})`} style={{ opacity: choisi ? 0.75 : 0.3, transition: TRANS }} />
        {/* Tuile de carte : dalle bleu nuit, quadrillage, routes */}
        <Pave b={{ x0: -50, x1: 110, y0: -50, y1: 60, z0: 0, z1: E }} dessus={false} />
        <polygon fill="#1E3A5F" points={poly([-50, -50, E], [110, -50, E], [110, 60, E], [-50, 60, E])} />
        <g stroke={GLACIER} strokeWidth={0.5} opacity={0.25}>
          {[-30, -10, 10, 30, 50, 70, 90].map((v) => (
            <line key={`a${v}`} x1={px(v, -50)} y1={py(v, -50, E)} x2={px(v, 60)} y2={py(v, 60, E)} />
          ))}
          {[-30, -10, 10, 30, 50].map((v) => (
            <line key={`b${v}`} x1={px(-50, v)} y1={py(-50, v, E)} x2={px(110, v)} y2={py(110, v, E)} />
          ))}
        </g>
        <g fill="none" stroke="#94A3B8" strokeLinecap="round" strokeLinejoin="round" opacity={0.75}>
          <polyline strokeWidth={3} points={`${pt2(-50, 38)} ${pt2(70, 38)} ${pt2(110, 0)}`} />
          <polyline strokeWidth={2} points={`${pt2(80, -50)} ${pt2(80, 60)}`} />
          <polyline strokeWidth={1.6} points={`${pt2(-50, -30)} ${pt2(-10, -30)} ${pt2(-10, 60)}`} />
        </g>
        {/* Ondes « radar » au pied de la maison, une fois le département choisi */}
        {choisi && (
          <g key={departement} fill="none" stroke={OR} strokeWidth={1.6}>
            <ellipse className="iso-radar" cx={cx} cy={sol} rx="34" ry="17" />
            <ellipse className="iso-radar" cx={cx} cy={sol} rx="34" ry="17" style={{ animationDelay: ".5s" }} />
          </g>
        )}
        <MiniMaison dx={MX} dy={MY} z={E} allumees={choisi ? 4 : 1} lueur={`l-${id}`} />
        {/* Repère : flotte au-dessus, puis se pose sur la maison avec un rebond */}
        <g style={{ transform: choisi ? "translateY(0)" : "translateY(-14px)", transition: `transform .55s ${REBOND}` }}>
          <g className={choisi ? "" : "iso-pin-flotte"}>
            <g transform={`translate(${cx},${haut})`} filter={`url(#l-${id})`}>
              <path d="M0 0 C -9 -11 -11 -16 -11 -21 A 11 11 0 1 1 11 -21 C 11 -16 9 -11 0 0 Z" fill={`url(#pin-${id})`} stroke="#fff" strokeWidth={1.4} />
              <circle cx="0" cy="-21" r="4.2" fill="#fff" />
            </g>
          </g>
        </g>
      </g>
      {/* Badge du département */}
      <g style={{ opacity: choisi ? 1 : 0, transform: choisi ? "scale(1)" : "scale(.6)", transformBox: "fill-box", transformOrigin: "center", transition: TRANS }}>
        <rect x="262" y="10" width="48" height="24" rx="12" fill="#1E3A5F" />
        <text x="286" y="26.5" textAnchor="middle" fontSize="12.5" fontWeight="800" fill={OR} fontFamily="inherit">
          {num}
        </text>
      </g>
      <Flocon x={22} y={22} d="0s" dur="5.2s" />
      <Flocon x={300} y={118} d="1.4s" dur="6s" />
    </Cadre>
  );
}
const pt2 = (x: number, y: number) => `${px(x, y).toFixed(1)},${py(x, y, 4).toFixed(1)}`;

// ── 2. « Combien de personnes composent votre foyer ? » ─────────────────────
// Une petite famille arrive devant la maison : 2 adultes puis les enfants,
// chacun avec sa couleur ; plus il y a de monde, plus la maison s'allume.
const FAMILLE = [
  { h: 58, haut: "#1E3A5F", bas: "#3B5A8A", cheveux: "#3F2A1D", x: 0 },
  { h: 54, haut: "#F59E0B", bas: "#D97706", cheveux: "#7C4A21", x: 26 },
  { h: 40, haut: "#60A5FA", bas: "#2563EB", cheveux: "#3F2A1D", x: 49 },
  { h: 34, haut: "#34D399", bas: "#059669", cheveux: "#A0612B", x: 68 },
  { h: 28, haut: "#A855F7", bas: "#7C3AED", cheveux: "#7C4A21", x: 85 },
];
const Personne = ({ x, sol, h, haut, bas, cheveux, id }: { x: number; sol: number; h: number; haut: string; bas: string; cheveux: string; id: string }) => {
  const k = h / 58;
  const tete = 7.2 * k;
  const epaules = 10 * k;
  const cou = sol - h + tete * 2 + 1;
  return (
    <g>
      <ellipse cx={x} cy={sol + 1} rx={11 * k} ry={3.2 * k} fill="#0f2a47" opacity={0.14} />
      {/* jambes */}
      <rect x={x - 5.5 * k} y={sol - h * 0.42} width={4.6 * k} height={h * 0.42} rx={2.2 * k} fill={bas} />
      <rect x={x + 0.9 * k} y={sol - h * 0.42} width={4.6 * k} height={h * 0.42} rx={2.2 * k} fill={bas} />
      {/* buste arrondi avec dégradé */}
      <path d={`M${x - epaules} ${sol - h * 0.38} v${-(h * 0.62 - tete * 2 - 3) + epaules} a${epaules} ${epaules} 0 0 1 ${epaules * 2} 0 v${h * 0.62 - tete * 2 - 3 - epaules} z`} fill={`url(#${id})`} />
      {/* bras */}
      <rect x={x - epaules - 2.6 * k} y={cou + 3 * k} width={3.4 * k} height={h * 0.34} rx={1.7 * k} fill={haut} />
      <rect x={x + epaules - 0.8 * k} y={cou + 3 * k} width={3.4 * k} height={h * 0.34} rx={1.7 * k} fill={haut} />
      {/* tête et cheveux */}
      <circle cx={x} cy={sol - h + tete} r={tete} fill="#FCE3C4" />
      <path d={`M${x - tete} ${sol - h + tete} a${tete} ${tete} 0 0 1 ${tete * 2} 0 q${-tete * 0.6} ${-tete * 0.5} ${-tete * 2} 0 z`} fill={cheveux} />
      <circle cx={x - tete * 0.35} cy={sol - h + tete * 1.15} r={0.8 * k} fill="#3F2A1D" />
      <circle cx={x + tete * 0.35} cy={sol - h + tete * 1.15} r={0.8 * k} fill="#3F2A1D" />
      <path d={`M${x - tete * 0.3} ${sol - h + tete * 1.5} q${tete * 0.3} ${tete * 0.28} ${tete * 0.6} 0`} fill="none" stroke="#C2410C" strokeWidth={0.7 * k} strokeLinecap="round" />
    </g>
  );
};
export function IsometricHouseholdIllustration({ count }: { count: number | null }) {
  const id = useId().replace(/:/g, "");
  const n = count ?? 0;
  const vide = count === null;
  const SOL = 128;
  const X0 = 56;
  // Le groupe reste centré devant la maison, quel que soit le nombre de personnes.
  const largeur = FAMILLE[Math.max(1, Math.min(5, vide ? 2 : n)) - 1].x;
  const decale = -largeur / 2;
  return (
    <Cadre h="!h-[135px]" vb="0 0 320 150">
      <defs>
        <Halo id={`h-${id}`} couleur={OR} />
        <Lueur id={`l-${id}`} />
        {FAMILLE.map((p, i) => (
          <linearGradient key={i} id={`p${i}-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={p.haut} />
            <stop offset="100%" stopColor={p.bas} />
          </linearGradient>
        ))}
      </defs>
      <ellipse cx="190" cy="84" rx="96" ry="58" fill={`url(#h-${id})`} style={{ opacity: 0.2 + Math.min(n, 5) * 0.13, transition: TRANS }} />
      <Grille dy={-10} />
      <Flocon x={22} y={22} d="0s" dur="5.2s" />
      <Flocon x={302} y={26} d="1.2s" dur="6s" />
      <g transform="translate(46,-14)">
        <MiniMaison dx={20} dy={-40} allumees={vide ? 1 : Math.min(4, n)} lueur={`l-${id}`} />
      </g>
      {/* Chemin doré de la porte vers la famille */}
      <path d="M150 112 q-30 14 -70 16" fill="none" stroke={OR} strokeWidth={5} strokeLinecap="round" opacity={0.35} />
      <g transform={`translate(${X0 + decale + 20},0)`} style={{ transition: `transform .45s ${REBOND}` }}>
        {FAMILLE.map((p, i) => {
          const visible = vide ? i < 2 : i < n;
          return (
            <g
              key={i}
              style={{
                opacity: visible ? (vide ? 0.3 : 1) : 0,
                transform: visible ? "translateY(0) scale(1)" : "translateY(14px) scale(.5)",
                transformBox: "fill-box",
                transformOrigin: "50% 100%",
                transition: `transform .5s ${REBOND} ${visible ? i * 40 : 0}ms, opacity .3s ease ${visible ? i * 40 : 0}ms`,
              }}
            >
              <Personne x={p.x} sol={SOL - (i % 2) * 3} h={p.h} haut={p.haut} bas={p.bas} cheveux={p.cheveux} id={`p${i}-${id}`} />
            </g>
          );
        })}
        {/* Petit cœur doré au-dessus du groupe */}
        <g style={{ opacity: n > 0 ? 1 : 0, transform: `translateX(${largeur / 2}px)`, transition: `opacity .3s ease, transform .45s ${REBOND}` }}>
          <g className="iso-coeur" filter={`url(#l-${id})`}>
            <path transform={`translate(0,${SOL - 86})`} d="M0 4 C -6 -2 -10 2 -10 6 C -10 11 -4 14 0 18 C 4 14 10 11 10 6 C 10 2 6 -2 0 4 Z" fill={OR} />
          </g>
        </g>
      </g>
    </Cadre>
  );
}

// ── 3. « Quel est le revenu fiscal de votre foyer ? » ───────────────────────
export type ProfilAides = "bleu" | "jaune" | "violet" | "rose";
export const COULEURS_PROFIL: Record<ProfilAides, string> = {
  bleu: "#2563EB",
  jaune: "#F59E0B",
  violet: "#7C3AED",
  rose: "#EC4899",
};
const PIECES: Record<ProfilAides, number> = { bleu: 6, jaune: 5, violet: 3, rose: 2 };
export function IsometricIncomeIllustration({ activeProfile }: { activeProfile: ProfilAides | null }) {
  const id = useId().replace(/:/g, "");
  const couleur = activeProfile ? COULEURS_PROFIL[activeProfile] : OR;
  const nb = activeProfile ? PIECES[activeProfile] : 3;
  const fort = activeProfile === "bleu" || activeProfile === "jaune";
  // Pile de pièces à droite (pièce : ellipse de 30 × 12, 5 d'épaisseur).
  const PX = 222;
  const PY = 108;
  return (
    <Cadre h="!h-[125px] max-lg:!h-[104px] max-lg:!mb-1.5" vb="0 0 320 140">
      <defs>
        {(Object.keys(COULEURS_PROFIL) as ProfilAides[]).map((p) => (
          <Halo key={p} id={`h-${p}-${id}`} couleur={COULEURS_PROFIL[p]} />
        ))}
        <Halo id={`h-or-${id}`} couleur={OR} />
        <Lueur id={`l-${id}`} />
        <linearGradient id={`piece-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="55%" stopColor="#FCD34D" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <ellipse cx={PX} cy={PY - 30} rx="78" ry="56" fill={`url(#h-or-${id})`} style={{ opacity: activeProfile ? 0 : 0.35, transition: "opacity .35s ease" }} />
      {(Object.keys(COULEURS_PROFIL) as ProfilAides[]).map((p) => (
        <ellipse key={p} cx={PX} cy={PY - 30} rx="80" ry="58" fill={`url(#h-${p}-${id})`} style={{ opacity: activeProfile === p ? (fort ? 0.6 : 0.4) : 0, transition: "opacity .35s ease" }} />
      ))}
      <Grille dy={-14} />
      <g transform="translate(-6,-16)">
        <MiniMaison dx={-62} dy={-8} allumees={activeProfile ? 4 : 2} lueur={`l-${id}`} />
      </g>
      {/* Bouclier d'aides derrière la pile, plus marqué pour les profils bleu et jaune */}
      <g style={{ opacity: fort ? 1 : 0.35, transition: "opacity .35s ease" }} filter={`url(#l-${id})`}>
        <path
          d={`M${PX + 34} ${PY - 74} l18 6 v14 c0 13 -8 21 -18 25 c-10 -4 -18 -12 -18 -25 v-14 z`}
          fill="#fff"
          stroke={couleur}
          strokeWidth={2}
          style={{ transition: "stroke .35s ease" }}
        />
        <text x={PX + 34} y={PY - 50} textAnchor="middle" fontSize="15" fontWeight="800" fill={couleur} fontFamily="inherit" style={{ transition: "fill .35s ease" }}>
          €
        </text>
      </g>
      {Array.from({ length: 6 }, (_, i) => {
        const visible = i < nb;
        const y = PY - i * 6;
        return (
          <g
            key={i}
            style={{
              opacity: visible ? 1 : 0,
              transform: visible ? "translateY(0)" : "translateY(-34px)",
              transition: `transform .5s ${REBOND} ${visible ? i * 60 : 0}ms, opacity .25s ease ${visible ? i * 60 : 0}ms`,
            }}
          >
            <path d={`M${PX - 16} ${y} v-5 a16 6.5 0 0 0 32 0 v5 a16 6.5 0 0 1 -32 0 z`} fill="#D97706" />
            <ellipse cx={PX} cy={y - 5} rx="16" ry="6.5" fill={`url(#piece-${id})`} stroke="#B45309" strokeWidth={0.5} />
            <text x={PX} y={y - 3} textAnchor="middle" fontSize="7" fontWeight="800" fill="#92400E" fontFamily="inherit">
              €
            </text>
          </g>
        );
      })}
      {/* Petites étoiles qui montent : le calcul des aides */}
      <g style={{ opacity: fort ? 1 : activeProfile ? 0.45 : 0, transition: "opacity .35s ease" }}>
        {[
          [PX - 30, PY - 40, "0s"],
          [PX + 22, PY - 52, ".7s"],
          [PX - 12, PY - 62, "1.3s"],
          [PX + 40, PY - 24, "1.9s"],
        ].map(([x, y, d], i) => (
          <g key={i} className="iso-etoile" style={{ animationDelay: d as string }}>
            <path transform={`translate(${x},${y})`} d="M0 -4 L1.2 -1.2 L4 0 L1.2 1.2 L0 4 L-1.2 1.2 L-4 0 L-1.2 -1.2 Z" fill={OR} />
          </g>
        ))}
      </g>
    </Cadre>
  );
}

// ── 4. « C'est pour quand ? » : maison, calendrier et chrono ────────────────
export type Delai = "asap" | "6months" | "research";
export function IsometricTimelineIllustration({ activeTimeline }: { activeTimeline: Delai | null }) {
  const id = useId().replace(/:/g, "");
  const asap = activeTimeline === "asap";
  const mois = activeTimeline === "6months";
  const halo = asap ? OR : mois ? GLACIER : "#CBD5E1";
  // Calendrier posé à droite (panneau face à nous, plan y = constant).
  const C = { x0: 40, x1: 86, y: -10, z0: 0, z1: 46 };
  const cel = (c: number, r: number) => {
    const x0 = C.x0 + 4 + c * 14;
    const z1 = C.z1 - 14 - r * 10;
    return poly([x0, C.y, z1 - 7], [x0 + 10, C.y, z1 - 7], [x0 + 10, C.y, z1], [x0, C.y, z1]);
  };
  // Chrono au-dessus du calendrier.
  const chx = px(C.x1, C.y) + 16;
  const chy = py(C.x1, C.y, C.z1) - 6;
  const maisonX = px(-40, 0) + 40;
  const maisonY = py(-40, 0, 20) - 30;
  return (
    <Cadre h="!h-[130px]" vb="0 0 320 140">
      <defs>
        <Halo id={`h-${id}`} couleur={OR} />
        <Halo id={`hb-${id}`} couleur={GLACIER} />
        <Halo id={`hn-${id}`} couleur="#CBD5E1" />
        <Lueur id={`l-${id}`} />
      </defs>
      {[`h-${id}`, `hb-${id}`, `hn-${id}`].map((g, i) => (
        <ellipse
          key={g}
          cx="200"
          cy="70"
          rx="96"
          ry="58"
          fill={`url(#${g})`}
          style={{ opacity: (i === 0 && asap) || (i === 1 && mois) ? 0.85 : i === 2 && !asap && !mois ? (activeTimeline ? 0.7 : 0.4) : 0, transition: "opacity .35s ease" }}
        />
      ))}
      <Grille dy={-18} />
      <g transform="translate(0,-18)">
        <MiniMaison dx={-80} dy={-20} allumees={asap ? 4 : mois ? 3 : 2} lueur={`l-${id}`} />
        {/* Calendrier : panneau blanc, en-tête bleu nuit, 3 × 3 jours */}
        <Pave b={{ x0: C.x0, x1: C.x1, y0: C.y - 4, y1: C.y, z0: C.z0, z1: C.z1 }} />
        <polygon fill="#1E3A5F" points={poly([C.x0, C.y, C.z1 - 9], [C.x1, C.y, C.z1 - 9], [C.x1, C.y, C.z1], [C.x0, C.y, C.z1])} />
        {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <polygon key={`${r}${c}`} fill="#E2E8F0" points={cel(c, r)} />))}
        {/* Date clé (dans les 6 mois) qui s'allume avec un rebond */}
        <g style={{ opacity: mois ? 1 : 0, transform: mois ? "scale(1)" : "scale(.4)", transformBox: "fill-box", transformOrigin: "center", transition: TRANS }} filter={`url(#l-${id})`}>
          <polygon fill="#22C55E" points={cel(2, 1)} />
        </g>
        <g style={{ opacity: asap ? 1 : 0, transition: "opacity .3s ease" }}>
          <polygon fill={OR} points={cel(0, 0)} />
        </g>
      </g>
      {/* Chrono : l'aiguille tourne plus vite pour « dès que possible » */}
      <g transform="translate(0,-18)">
        <circle cx={chx} cy={chy} r="13" fill="#fff" stroke={asap ? OR : TRAIT} strokeWidth={2} style={{ transition: "stroke .3s ease" }} />
        <rect x={chx - 3} y={chy - 18} width="6" height="4" rx="1.5" fill={TRAIT} />
        <line
          className="iso-aiguille"
          x1={chx}
          y1={chy}
          x2={chx}
          y2={chy - 9}
          stroke={asap ? "#D97706" : "#1E3A5F"}
          strokeWidth={1.8}
          strokeLinecap="round"
          style={{ transformOrigin: `${chx}px ${chy}px`, animationDuration: asap ? "1.4s" : activeTimeline === "research" ? "12s" : "6s" }}
        />
        <circle cx={chx} cy={chy} r="1.8" fill="#1E3A5F" />
      </g>
      {/* Flux doré du chrono vers la maison (dès que possible) */}
      <g style={{ opacity: asap ? 1 : 0, transition: "opacity .3s ease" }} filter={`url(#l-${id})`}>
        {[0, 0.35, 0.7].map((d) => (
          <circle
            key={d}
            className="iso-flux"
            cx={chx - 16}
            cy={chy - 14}
            r="2.6"
            fill={OR}
            style={{ animationDelay: `${d}s`, ["--fx" as string]: `${(maisonX - chx + 16).toFixed(0)}px`, ["--fy" as string]: `${(maisonY - chy + 14).toFixed(0)}px` } as React.CSSProperties}
          />
        ))}
      </g>
      <Flocon x={24} y={20} d="0s" dur="5.2s" />
      <Flocon x={300} y={120} d="1.2s" dur="6s" />
    </Cadre>
  );
}
