import React, { useId } from "react";
import { CONTOUR, DEPARTEMENTS, HAUTEUR, LARGEUR } from "@/lib/carteFrance";
import { OmbreSol, PENTE } from "./ObjetsSimu";

// Question « Où se trouve votre maison ? » : la France debout à droite de la maison, presque de face et épaisse,
// comme le calendrier et le cadran. Les départements possibles s'éclairent dès le premier chiffre, puis celui du
// client avance en bloc orange, son numéro dans une bulle. Le nom est écrit sous la question (ip5-sections.tsx).
const E = 0.104; // échelle
const EP = 9; // épaisseur de la carte
const AVANCE = 6; // le bloc choisi avance vers nous
const ecran = (x: number, y: number) => [0.97 * E * (x - LARGEUR / 2), E * (y - HAUTEUR / 2) + PENTE * E * (x - LARGEUR / 2)];
const [OX, OY] = ecran(0, 0);
// La carte, reculée de `d` (même direction que l'épaisseur des autres objets).
const plan = (d = 0) => `matrix(${0.97 * E} ${PENTE * E} 0 ${E} ${(OX + d * 0.8).toFixed(2)} ${(OY - d * 0.42).toFixed(2)})`;
const NUMEROS = Object.keys(DEPARTEMENTS);
const tranches = (n: number, de = 0) => Array.from({ length: n * 2 }, (_, i) => de + n - i / 2);

const Epaisseur = React.memo(() => (
  <g strokeWidth={14} strokeLinejoin="round">
    {tranches(EP).map((d) => <path key={d} d={CONTOUR} transform={plan(d)} fill={d > EP - 1 ? "#1B3F70" : "#2B5A94"} stroke={d > EP - 1 ? "#1B3F70" : "#2B5A94"} />)}
    <path d={CONTOUR} transform={plan()} fill="#fff" stroke="#fff" />
  </g>
));

export default function CarteFranceSimu({ numero, trouve }: { numero: string; trouve: boolean }) {
  const id = useId().replace(/:/g, "");
  const possible = (c: string) => !!numero && !trouve && (c.startsWith(numero) || (numero === "20" && (c === "2A" || c === "2B")));
  const choisi = trouve ? DEPARTEMENTS[numero] : undefined;
  let bloc: React.ReactNode = null;
  if (choisi) {
    const [trace, cx, cy, taille] = choisi;
    const f = Math.max(1.35, 165 / taille); // un peu agrandi, beaucoup pour Paris et la petite couronne
    const [x, y] = ecran(cx, cy);
    const sens = cy < 430 ? 1 : -1; // bulle au-dessus, ou en dessous dans la moitié nord
    const bord = sens * ((taille * f * E) / 2 + 1.5);
    const forme = (d: number, couleur: string, bordure = couleur) => (
      <g key={d} transform={`${plan(d)} translate(${cx} ${cy}) scale(${f.toFixed(2)}) translate(${-cx} ${-cy})`}>
        <path d={trace} fill={couleur} stroke={bordure} strokeWidth={1.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </g>
    );
    bloc = (
      <g key={numero} data-departement={numero} className="iso-chiffre">
        {tranches(AVANCE, -AVANCE).map((d) => forme(d, "#C96A00"))}
        {forme(-AVANCE, `url(#o-${id})`, "#FFD58A")}
        <g transform={`translate(${(x - AVANCE * 0.8).toFixed(1)} ${(y + AVANCE * 0.42 + bord).toFixed(1)})`}>
          <rect x={-16} y={sens * 16.5 - 11} width={32} height={22} rx={8} fill="#0f2a47" opacity={0.22} transform="translate(0 2.5)" />
          <path d={`M-4.5 ${sens * 7} L0 0 L4.5 ${sens * 7} Z`} fill="#fff" />
          <rect x={-16} y={sens * 16.5 - 11} width={32} height={22} rx={8} fill="#fff" />
          <text y={sens * 16.5 + 5.8} textAnchor="middle" fontSize={16.5} fontWeight="800" fontFamily="inherit" fill="#0f2a47">{numero}</text>
        </g>
      </g>
    );
  }
  return (
    <>
      <defs>
        <linearGradient id={`b-${id}`} gradientUnits="userSpaceOnUse" x1="150" y1="0" x2="850" y2={HAUTEUR}><stop offset="0" stopColor="#8DBDF2" /><stop offset="1" stopColor="#4C86CC" /></linearGradient>
        <linearGradient id={`o-${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFC04D" /><stop offset="1" stopColor="#ff8a00" /></linearGradient>
      </defs>
      <OmbreSol y={(HAUTEUR * E) / 2 + 8} rx={36} />
      <g className="iso-flotte">
        <Epaisseur />
        <g transform={plan()} stroke="#D9E9FA" strokeWidth={5} strokeLinejoin="round">
          {NUMEROS.map((c) => <path key={c} d={DEPARTEMENTS[c][0]} fill={possible(c) ? "#FFB020" : `url(#b-${id})`} />)}
        </g>
        {bloc}
      </g>
    </>
  );
}
