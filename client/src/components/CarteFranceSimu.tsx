import React, { useId } from "react";
import { CONTOUR, DEPARTEMENTS, HAUTEUR, LARGEUR } from "@/lib/carteFrance";

// Question « Où se trouve votre maison ? » : la France en maquette, inclinée et épaisse, à droite de la maison.
// Les départements possibles s'éclairent dès le premier chiffre, puis celui du client sort de la carte en bloc orange.
// Son numéro est dans une bulle posée dessus ; le nom est écrit en gros sous la question (ip5-sections.tsx).
// Le socle est dessiné une fois : seul le département choisi est animé.
const E = 0.71; // échelle
const PLAN = [E, E * 0.09, -E * 0.1, E * 0.78]; // carte couchée vers l'arrière
const EP = 11; // épaisseur du socle
const HAUT = 8; // hauteur du bloc choisi
const ecran = (x: number, y: number) => [PLAN[0] * (x - LARGEUR / 2) + PLAN[2] * (y - HAUTEUR / 2), PLAN[1] * (x - LARGEUR / 2) + PLAN[3] * (y - HAUTEUR / 2)];
const [OX, OY] = ecran(0, 0);
// La carte, descendue de `z` unités à l'écran.
const plan = (z = 0) => `matrix(${PLAN.map((v) => v.toFixed(4)).join(" ")} ${OX.toFixed(2)} ${(OY + z).toFixed(2)})`;
const NUMEROS = Object.keys(DEPARTEMENTS);
const pas = (n: number) => Array.from({ length: n }, (_, i) => n - i);

const Socle = React.memo(() => (
  <>
    <path d={CONTOUR} transform={plan(EP + 6)} fill="#0f2a47" opacity={0.1} stroke="#0f2a47" strokeWidth={6} strokeOpacity={0.5} strokeLinejoin="round" />
    {pas(EP).map((z) => <path key={z} d={CONTOUR} transform={plan(z)} fill={z > EP - 2 ? "#17406f" : z > 2 ? "#23558F" : "#3569A8"} />)}
    <path d={CONTOUR} transform={plan()} fill="#fff" stroke="#fff" strokeWidth={1.6} strokeLinejoin="round" />
  </>
));

export default function CarteFranceSimu({ numero, trouve }: { numero: string; trouve: boolean }) {
  const id = useId().replace(/:/g, "");
  const corse = (c: string) => c === "2A" || c === "2B";
  const possible = (c: string) => !!numero && !trouve && (c.startsWith(numero) || (numero === "20" && corse(c)));
  const choisi = trouve ? DEPARTEMENTS[numero] : undefined;
  let bloc: React.ReactNode = null;
  if (choisi) {
    const [trace, cx, cy, taille, detail] = choisi;
    const f = Math.max(1.3, 24 / taille); // un peu agrandi, beaucoup pour Paris et la petite couronne
    const demi = (taille * f * PLAN[3]) / 2;
    const [x, y] = ecran(cx, cy);
    const sens = cy < 72 ? 1 : -1; // bulle au-dessus, ou en dessous dans la moitié nord
    const bord = sens * (demi + 1) - (sens < 0 ? HAUT : -2);
    const forme = (z: number, fill: string, bordure = false) => (
      <g key={z} transform={`${plan(z)} translate(${cx} ${cy}) scale(${f.toFixed(2)}) translate(${-cx} ${-cy})${detail ? " scale(.125)" : ""}`}>
        <path d={detail ?? trace} fill={fill} stroke={bordure ? "#FFE0A3" : fill} strokeWidth={1.2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </g>
    );
    bloc = (
      <g key={numero} data-departement={numero} className="iso-chiffre">
        {pas(HAUT).map((i) => forme(i - HAUT + 1, i > HAUT - 2 ? "#9A4B00" : "#D06A00"))}
        {forme(-HAUT, `url(#o-${id})`, true)}
        <g transform={`translate(${x.toFixed(1)} ${(y + bord).toFixed(1)})`}>
          <rect x={-17} y={sens * 17 - 11.5} width={34} height={23} rx={9} fill="#0f2a47" opacity={0.25} transform="translate(0 2.5)" />
          <path d={`M-4.5 ${sens * 7} L0 0 L4.5 ${sens * 7} Z`} fill="#fff" />
          <rect x={-17} y={sens * 17 - 11.5} width={34} height={23} rx={9} fill="#fff" />
          <text y={sens * 17 + 6} textAnchor="middle" fontSize={17} fontWeight="800" fontFamily="inherit" fill="#0f2a47">{numero}</text>
        </g>
      </g>
    );
  }
  return (
    <g>
      <defs>
        <linearGradient id={`b-${id}`} gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="150" y2="160"><stop offset="0" stopColor="#8FC1F3" /><stop offset="1" stopColor="#4A84C6" /></linearGradient>
        <linearGradient id={`o-${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFB83D" /><stop offset="1" stopColor="#ff8a00" /></linearGradient>
      </defs>
      <Socle />
      <g transform={plan()} stroke="#fff" strokeWidth={0.9} strokeLinejoin="round">
        {NUMEROS.map((c) => <path key={c} d={DEPARTEMENTS[c][0]} fill={possible(c) ? "#FFB020" : `url(#b-${id})`} />)}
      </g>
      {bloc}
    </g>
  );
}
