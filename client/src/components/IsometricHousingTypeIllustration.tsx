import React, { useId } from "react";
import { FenetreD, FenetreG, OR, PORTE } from "./IsometricHouseIllustration";
import { Cadre, Flocons, Halo, Lueur, MaisonCadree, Pave, SolGrille, TRAIT, TRANSFORM_MAISON, poly } from "./IsometricStepScenes";

// ─────────────────────────────────────────────────────────────────────────────
// Question « Quel est votre type de logement ? » : la maison (même place et
// même forme que dans les autres étapes) et un immeuble, en 3D légère.
//   activeType = null          → les deux bâtiments, équilibrés
//   activeType = "maison"      → la maison avance et s'allume, l'immeuble recule
//   activeType = "appartement" → l'immeuble avance, ses fenêtres s'allument
//                                en cascade, la maison recule
// Pur SVG + CSS. Seuls transform et opacity sont animés. Hauteur fixe.
// ─────────────────────────────────────────────────────────────────────────────

export type TypeLogement = "maison" | "appartement";

const TRANS = "transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.3s ease";
const VITRE = "#DCE8F5";

// Immeuble : 40 × 34, 4 étages de 16, posé à droite (repère de la maison).
const ETAGES = 4;
const HE = 16;
const HI = ETAGES * HE;
const BX = 128;
const BY = -101;

export default function IsometricHousingTypeIllustration({ activeType = null, surface = 100 }: { activeType?: TypeLogement | null; surface?: number }) {
  const id = useId().replace(/:/g, "");
  const maison = activeType === "maison";
  const appart = activeType === "appartement";

  const styleBat = (actif: boolean, autre: boolean): React.CSSProperties => ({
    transform: actif ? "scale(1.06) translateY(-3px)" : autre ? "scale(0.94)" : "none",
    opacity: autre ? 0.45 : 1,
    transformBox: "fill-box",
    transformOrigin: "50% 100%",
    transition: TRANS,
  });

  const fenetresImmeuble: { cote: "g" | "d"; a: number; b: number; z0: number; z1: number }[] = [];
  for (let e = 0; e < ETAGES; e++) {
    const z0 = e * HE + 5;
    const z1 = z0 + 8;
    fenetresImmeuble.push({ cote: "g", a: 6, b: 15, z0, z1 }, { cote: "g", a: 24, b: 33, z0, z1 });
    fenetresImmeuble.push({ cote: "d", a: 5, b: 13, z0, z1 }, { cote: "d", a: 20, b: 28, z0, z1 });
  }

  return (
    <Cadre>
      <defs>
        <Halo id={`halo-${id}`} couleur={OR} />
        <Lueur id={`lueur-${id}`} />
      </defs>
      <ellipse cx="70" cy="92" rx="80" ry="56" fill={`url(#halo-${id})`} style={{ opacity: maison ? 0.85 : appart ? 0 : 0.3, transition: TRANS }} />
      <ellipse cx="240" cy="88" rx="70" ry="58" fill={`url(#halo-${id})`} style={{ opacity: appart ? 0.85 : maison ? 0 : 0.3, transition: TRANS }} />
      <SolGrille />
      <Flocons />

      {/* Maison individuelle, à gauche */}
      <g id="iso-house" style={styleBat(maison, appart)}>
        <MaisonCadree surface={surface} lueur={`lueur-${id}`} lumiere={maison ? 1 : 0.35} />
      </g>

      {/* Immeuble, à droite */}
      <g id="iso-apartment" style={styleBat(appart, maison)}>
        <g transform={TRANSFORM_MAISON}>
          <g transform={`translate(${((BX - BY) * 0.866 * 1.1).toFixed(1)},${((BX + BY) * 0.5 * 1.1).toFixed(1)})`}>
            <Pave b={{ x0: 0, x1: 40, y0: 0, y1: 34, z0: 0, z1: HI }} />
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
    </Cadre>
  );
}
