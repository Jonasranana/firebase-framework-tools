import React, { useId } from "react";
import { FenetreD, FenetreG, OR, PORTE, Socle } from "./IsometricHouseIllustration";
import { Cadre, Halo, Lueur, MaisonCadree, Pave, SolGrille, TRAIT, TRANSFORM_MAISON, poly } from "./IsometricStepScenes";
import { px, py } from "./IsometricHouseIllustration";

// ─────────────────────────────────────────────────────────────────────────────
// Question « Quel est votre type de logement ? » : la maison (même place et
// même forme que dans les autres étapes) et un immeuble, en 3D légère.
//   activeType = null          → les deux bâtiments, équilibrés
//   choisi (réponse touchée)  → l'autre s'efface ; la maison reste à sa place, l'immeuble glisse au milieu
//   activeType = "maison"      → la maison s'allume (même taille qu'aux autres étapes), l'immeuble recule
//   activeType = "appartement" → l'immeuble avance, ses fenêtres s'allument
//                                en cascade, la maison recule
// Pur SVG + CSS. Seuls transform et opacity sont animés. Hauteur fixe.
// ─────────────────────────────────────────────────────────────────────────────

export type TypeLogement = "maison" | "appartement";

const TRANS = "transform 0.55s cubic-bezier(0.3, 1.15, 0.4, 1), opacity 0.3s ease";
const VITRE = "#DCE8F5";

// Immeuble : 40 × 34, 6 étages de 15, posé à droite (repère de la maison) :
// plus haut que la maison, comme en vrai.
const ETAGES = 6;
const HE = 15;
const HI = ETAGES * HE;
const BX = 112;
const BY = -108;

// Décalages horizontaux pour une image symétrique (mesurés dans le cadre de
// 320 de large) : maison à la même place et à la même taille qu'aux autres étapes, immeuble au-dessus de
// « Appartement » (vers 241, comme tous les dessins de droite), l'un et l'autre centrés en hauteur.
const DX_IMMEUBLE = -19;
const DY_IMMEUBLE = 35;
const IMMEUBLE_VERS_MILIEU = -81.5;

export default function IsometricHousingTypeIllustration({ activeType = null, choisi = false, surface = 100 }: { choisi?: boolean; activeType?: TypeLogement | null; surface?: number }) {
  const id = useId().replace(/:/g, "");
  const maison = activeType === "maison";
  const appart = activeType === "appartement";

  const styleBat = (actif: boolean, autre: boolean, milieu: number, grossit = 1.06): React.CSSProperties => ({
    transform: choisi && actif ? `translateX(${milieu.toFixed(1)}px)` : choisi && autre ? "scale(0.8)" : actif ? `scale(${grossit}) translateY(${grossit > 1 ? -3 : 0}px)` : autre ? "scale(0.94)" : "none",
    opacity: autre ? (choisi ? 0 : 0.45) : 1,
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
    <Cadre surface={surface}>
      <defs>
        <Halo id={`halo-${id}`} couleur={OR} />
        <Lueur id={`lueur-${id}`} />
      </defs>
      <SolGrille />

      {/* Maison individuelle, à gauche */}
      <g id="iso-house" style={styleBat(maison, appart, 0, 1)}>
        <MaisonCadree surface={surface} lueur={`lueur-${id}`} lumiere={maison ? 1 : 0.35} />
      </g>

      {/* Immeuble, à droite */}
      <g id="iso-apartment" style={styleBat(appart, maison, IMMEUBLE_VERS_MILIEU)}>
        <g transform={`translate(${DX_IMMEUBLE},${DY_IMMEUBLE}) ${TRANSFORM_MAISON}`}>
          <g transform={`translate(${((BX - BY) * 0.866 * 1.1).toFixed(1)},${((BX + BY) * 0.5 * 1.1).toFixed(1)})`}>
            <Socle x0={-9} x1={49} y0={-9} y1={43} arbre={false} />
            <Pave b={{ x0: 0, x1: 40, y0: 0, y1: 34, z0: 0, z1: HI }} />
            <polygon fill="none" stroke={TRAIT} strokeWidth={0.6} points={poly([2, 2, HI], [38, 2, HI], [38, 32, HI], [2, 32, HI])} />
            <Pave b={{ x0: 8, x1: 18, y0: 8, y1: 16, z0: HI, z1: HI + 5 }} />
            <FenetreG y={34} x0={16} x1={24} z0={0} z1={11} fill="#6FA3E3" />
            <FenetreG y={34} x0={19.6} x1={20.4} z0={0} z1={11} fill="#3E6FB0" />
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
