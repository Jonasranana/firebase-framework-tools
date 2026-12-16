import React, { useId } from "react";
import { FenetreD, FenetreG, Flocon, GLACIER, OR, PORTE, Pave, Toit, TRAIT, poly, px, py } from "./IsometricHouseIllustration";

// ─────────────────────────────────────────────────────────────────────────────
// Question « Quel est votre type de logement ? » : une maison et un immeuble
// en 3D légère, même style que la maison de l'étape surface.
//   activeType = null          → les deux bâtiments, équilibrés, respirent
//   activeType = "maison"      → la maison avance et s'allume, l'immeuble recule
//   activeType = "appartement" → l'immeuble avance, ses fenêtres s'allument
//                                en cascade, la maison recule
// Pur SVG + CSS. Seuls transform et opacity sont animés. Hauteur fixe.
// ─────────────────────────────────────────────────────────────────────────────

export type TypeLogement = "maison" | "appartement";

const TRANS = "transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.3s ease";
const VITRE = "#DCE8F5";

// Immeuble : 40 × 34, 4 étages de 16.
const ETAGES = 4;
const HE = 16;
const HI = ETAGES * HE;

export default function IsometricHousingTypeIllustration({ activeType = null }: { activeType?: TypeLogement | null }) {
  const id = useId().replace(/:/g, "");
  const maison = activeType === "maison";
  const appart = activeType === "appartement";

  const avant = "scale(1.08) translateY(-4px)";
  const recul = "scale(0.92)";
  const styleBat = (actif: boolean, autre: boolean): React.CSSProperties => ({
    transform: actif ? avant : autre ? recul : "none",
    opacity: autre ? 0.45 : 1,
    transformBox: "fill-box",
    transformOrigin: "50% 100%",
    transition: TRANS,
  });

  // Fenêtres de l'immeuble : 2 par étage sur chaque façade visible.
  const fenetresImmeuble: { cote: "g" | "d"; a: number; b: number; z0: number; z1: number }[] = [];
  for (let e = 0; e < ETAGES; e++) {
    const z0 = e * HE + 5;
    const z1 = z0 + 8;
    fenetresImmeuble.push({ cote: "g", a: 6, b: 15, z0, z1 }, { cote: "g", a: 24, b: 33, z0, z1 });
    fenetresImmeuble.push({ cote: "d", a: 5, b: 13, z0, z1 }, { cote: "d", a: 20, b: 28, z0, z1 });
  }

  return (
    <div className="ip5-stage relative !h-[135px] mb-3 rounded-2xl bg-gradient-to-br from-[#eaf2fb] via-white to-[#fdf3d8] border border-slate-100 overflow-hidden">
      <style>{`
        .iso-flocon { animation: iso-flotte 5s ease-in-out infinite; }
        @keyframes iso-flotte { 0%,100% { transform: translateY(-3px); opacity: .35 } 50% { transform: translateY(4px); opacity: 1 } }
        .iso-respire { animation: iso-respire 4.5s ease-in-out infinite; }
        @keyframes iso-respire { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-1.5px) } }
        @media (prefers-reduced-motion: reduce) { .iso-flocon, .iso-respire { animation: none !important; } }
      `}</style>
      <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`halo-${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={OR} stopOpacity="0.8" />
            <stop offset="100%" stopColor={OR} stopOpacity="0" />
          </radialGradient>
          <filter id={`lueur-${id}`} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="1.6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Ambiance : halos derrière le bâtiment mis en avant, grille, flocons */}
        <ellipse cx="102" cy="92" rx="78" ry="54" fill={`url(#halo-${id})`} style={{ opacity: maison ? 0.85 : appart ? 0 : 0.3, transition: TRANS }} />
        <ellipse cx="220" cy="84" rx="72" ry="60" fill={`url(#halo-${id})`} style={{ opacity: appart ? 0.85 : maison ? 0 : 0.3, transition: TRANS }} />
        <g stroke={GLACIER} strokeWidth={0.6} opacity={0.22} transform="translate(0,-12)">
          {[-60, -40, -20, 0, 20, 40, 60, 80, 100, 120, 140].map((v) => (
            <line key={`gx${v}`} x1={px(v, -60)} y1={py(v, -60, 0)} x2={px(v, 100)} y2={py(v, 100, 0)} />
          ))}
          {[-60, -40, -20, 0, 20, 40, 60, 80, 100].map((v) => (
            <line key={`gy${v}`} x1={px(-60, v)} y1={py(-60, v, 0)} x2={px(140, v)} y2={py(140, v, 0)} />
          ))}
        </g>
        <Flocon x={24} y={26} d="0s" dur="5.2s" />
        <Flocon x={150} y={14} d="1.2s" dur="6s" />
        <Flocon x={300} y={30} d="0.6s" dur="5.4s" />
        <Flocon x={18} y={96} d="2.2s" dur="6.2s" />
        <Flocon x={292} y={110} d="3s" dur="4.9s" />

        {/* Maison individuelle, à gauche */}
        <g id="iso-house" style={styleBat(maison, appart)}>
          <g className="iso-respire">
            <g transform="translate(-55,-22)">
              <Pave b={{ x0: 0, x1: 60, y0: 0, y1: 40, z0: 0, z1: 30 }} dessus={false} />
              <FenetreG y={40} x0={12} x1={22} z0={0} z1={20} fill={PORTE} />
              <FenetreG y={40} x0={34} x1={48} z0={11} z1={23} fill={VITRE} />
              <FenetreD x={60} y0={12} y1={26} z0={11} z1={23} fill={VITRE} />
              <g filter={`url(#lueur-${id})`} style={{ opacity: maison ? 1 : 0.35, transition: "opacity 0.3s ease" }}>
                <FenetreG y={40} x0={34} x1={48} z0={11} z1={23} fill={OR} />
                <FenetreD x={60} y0={12} y1={26} z0={11} z1={23} fill={OR} />
              </g>
              <Toit x0={0} x1={60} y0={0} y1={40} z={30} h={16} />
            </g>
          </g>
        </g>

        {/* Immeuble, à droite */}
        <g id="iso-apartment" style={styleBat(appart, maison)}>
          <g className="iso-respire" style={{ animationDelay: "-2.2s" }}>
            <g transform="translate(70,-10)">
              <Pave b={{ x0: 0, x1: 40, y0: 0, y1: 34, z0: 0, z1: HI }} />
              {/* Acrotère et petit local technique sur le toit plat */}
              <polygon fill="none" stroke={TRAIT} strokeWidth={0.6} points={poly([2, 2, HI], [38, 2, HI], [38, 32, HI], [2, 32, HI])} />
              <Pave b={{ x0: 8, x1: 18, y0: 8, y1: 16, z0: HI, z1: HI + 5 }} />
              <FenetreG y={34} x0={16} x1={24} z0={0} z1={11} fill={PORTE} />
              {fenetresImmeuble.map((f, i) =>
                f.cote === "g" ? (
                  <FenetreG key={`v${i}`} y={34} x0={f.a} x1={f.b} z0={f.z0} z1={f.z1} fill={VITRE} />
                ) : (
                  <FenetreD key={`v${i}`} x={40} y0={f.a} y1={f.b} z0={f.z0} z1={f.z1} fill={VITRE} />
                ),
              )}
              <g filter={`url(#lueur-${id})`}>
                {fenetresImmeuble.map((f, i) => (
                  <g key={`o${i}`} style={{ opacity: appart ? 1 : 0.3, transition: `opacity 0.25s ease ${appart ? i * 35 : 0}ms` }}>
                    {f.cote === "g" ? (
                      <FenetreG y={34} x0={f.a} x1={f.b} z0={f.z0} z1={f.z1} fill={OR} />
                    ) : (
                      <FenetreD x={40} y0={f.a} y1={f.b} z0={f.z0} z1={f.z1} fill={OR} />
                    )}
                  </g>
                ))}
              </g>
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
