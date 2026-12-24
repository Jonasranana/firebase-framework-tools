// La famille de la question « Combien de personnes ? » : cinq personnages dessinés un par un
// (grosse tête, yeux brillants, vraie tenue), pieds posés en y = 0. Seuls transform et opacity sont animés.
import React from "react";

type Coiffure = "meche" | "long" | "epis" | "couettes" | "petit";
type Tenue = "pull" | "robe" | "raye" | "salopette";
type Perso = {
  jambe: number; buste: number; l: number; r: number; // longueurs, demi-largeur du buste, rayon de la tête
  haut: string; haut2: string; bas: string; chaussure: string;
  cheveux: string; reflet: string; peau: string; ombre: string;
  coiffure: Coiffure; tenue: Tenue; delai: number; doudou?: boolean;
};

export const FAMILLE: Perso[] = [
  { jambe: 21, buste: 23, l: 9.6, r: 12, haut: "#3F7FDB", haut2: "#2F66B8", bas: "#D9BC93", chaussure: "#FFFFFF", cheveux: "#4A3022", reflet: "#74503A", peau: "#FAD3B2", ombre: "#EDB38C", coiffure: "meche", tenue: "pull", delai: 0 },
  { jambe: 20, buste: 21, l: 8, r: 11.8, haut: "#F47C6B", haut2: "#DB5E4E", bas: "#FAD9BD", chaussure: "#FFFFFF", cheveux: "#8A4B2A", reflet: "#B56D42", peau: "#FCDCC1", ombre: "#EFB996", coiffure: "long", tenue: "robe", delai: -2.2 },
  { jambe: 12, buste: 15.5, l: 7.4, r: 11, haut: "#2FB58D", haut2: "#FFFFFF", bas: "#35537F", chaussure: "#F9B233", cheveux: "#5A3825", reflet: "#835539", peau: "#FAD3B2", ombre: "#EDB38C", coiffure: "epis", tenue: "raye", delai: -3.6 },
  { jambe: 11, buste: 15, l: 6.6, r: 11, haut: "#FBC13A", haut2: "#EBA21B", bas: "#FAD9BD", chaussure: "#F0648C", cheveux: "#A9673A", reflet: "#CE8D5B", peau: "#FCDCC1", ombre: "#EFB996", coiffure: "couettes", tenue: "robe", delai: -1.2 },
  { jambe: 6.5, buste: 12, l: 6.6, r: 10.4, haut: "#FFF3DF", haut2: "#6C8FE0", bas: "#6C8FE0", chaussure: "#FFFFFF", cheveux: "#B77B45", reflet: "#DCA46C", peau: "#FCDCC1", ombre: "#EFB996", coiffure: "petit", tenue: "salopette", delai: -4.7, doudou: true },
];
// Place de chacun sur le sol : les parents au milieu, un peu derrière, les enfants devant.
export const PLACES: [number, number][] = [[0, -5], [26, -6], [48, 2], [-23, 1], [70, 0]];
export const TAILLE_GENS = 0.82;

export const CSS_FAMILLE = `
  .gens-bras, .gens-corps, .gens-arrive { transform-origin: 0 0; }
  .gens-arrive { animation: gens-arrive .52s ease-out both; }
  @keyframes gens-arrive { 0% { transform: translateY(-20px) scale(.55); opacity: 0 } 45% { transform: translateY(0) scale(1.09,.9); opacity: 1 } 70% { transform: translateY(-3.5px) scale(.97,1.04) } 100% { transform: none; opacity: 1 } }
  .gens-corps { animation: gens-corps 3.6s ease-in-out infinite; }
  @keyframes gens-corps { 0%,100% { transform: rotate(-1.1deg) } 50% { transform: rotate(1.1deg) scale(1,1.012) } }
  .gens-bras { animation: gens-bras 5.5s ease-in-out infinite; }
  @keyframes gens-bras { 0%,60%,96%,100% { transform: rotate(0) } 67% { transform: rotate(-138deg) } 72% { transform: rotate(-112deg) } 77% { transform: rotate(-138deg) } 82% { transform: rotate(-112deg) } 87% { transform: rotate(-134deg) } }
  .gens-yeux { animation: gens-yeux 4.4s linear infinite; transform-box: fill-box; transform-origin: center; }
  @keyframes gens-yeux { 0%,93%,100% { transform: scaleY(1) } 96% { transform: scaleY(.08) } }
  @media (prefers-reduced-motion: reduce) { .gens-arrive, .gens-corps, .gens-bras, .gens-yeux { animation: none !important; } }
`;

// Ombre douce du côté droit (même lumière que la maison), commune à tous.
export const OmbreGens = ({ id }: { id: string }) => (
  <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
    <stop offset="45%" stopColor="#0f2a47" stopOpacity="0" />
    <stop offset="100%" stopColor="#0f2a47" stopOpacity="0.2" />
  </linearGradient>
);

const Cheveux = ({ p, dos }: { p: Perso; dos?: boolean }) => {
  const c = p.cheveux;
  if (dos) {
    if (p.coiffure === "long") return <path d="M-12.6 -2 C-13.5 -16 13.5 -16 12.6 -2 C13 5 14.6 9 12.4 14 C9 17.5 5 15 0 15 C-5 15 -9 17.5 -12.4 14 C-14.6 9 -13 5 -12.6 -2 Z" fill={c} />;
    if (p.coiffure === "couettes")
      return (
        <>
          {[-1, 1].map((s) => (
            <g key={s} transform={`scale(${s},1)`}>
              <path d="M10 -5 C16 -9 20.5 -3 18.6 3 C17.8 6.5 15.5 8 14.6 9.5 C13.5 5 10.5 3 10 -5 Z" fill={c} />
              <path d="M14.5 -4.5 C17.5 -3.5 17.8 0 16.6 3" fill="none" stroke={p.reflet} strokeWidth="1.1" strokeLinecap="round" />
              <circle cx="11.4" cy="-4.6" r="2" fill="#F0648C" />
            </g>
          ))}
        </>
      );
    return null;
  }
  switch (p.coiffure) {
    case "meche":
      return (
        <>
          <path d="M-12.4 0.5 C-14.6 -9 -9 -16.4 -1 -15.8 C3 -18.4 13.8 -14.5 12.4 0.5 C11.4 -1.5 11 -4 10.2 -6 C6 -4.2 -1.5 -5 -5.4 -8.4 C-6.6 -5.4 -10.6 -4.6 -12.4 0.5 Z" fill={c} />
          <path d="M-3 -13 C1.5 -14.6 6 -13.4 8.2 -10.4" fill="none" stroke={p.reflet} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case "long":
      return (
        <>
          <path d="M-12.4 3 C-14 -9 -8 -15.4 0 -15.4 C8 -15.4 14 -9 12.4 3 C10.6 0 9.4 -4 8.6 -7.4 C4 -4.6 -2 -4.6 -4.6 -9.6 C-5.4 -5 -10.4 -3 -12.4 3 Z" fill={c} />
          <path d="M1 -12.8 C5 -12.6 8 -10.6 9.4 -7.6" fill="none" stroke={p.reflet} strokeWidth="1.5" strokeLinecap="round" />
        </>
      );
    case "epis":
      return (
        <>
          <path d="M-12.3 0 C-14 -7 -11.4 -11.6 -8.6 -13 L-8.2 -16.2 L-4 -14.6 L-1.4 -18 L2 -14.9 L6.6 -16.6 L7.2 -13 C11.6 -11 13.8 -6.4 12.3 0 C11.4 -2 10.8 -4 9.8 -6 L6.4 -4.6 L4.4 -7 L0.6 -4.8 L-2 -7.2 L-5.6 -4.8 L-7.6 -7 C-9.4 -5.4 -11 -3 -12.3 0 Z" fill={c} strokeLinejoin="round" stroke={c} strokeWidth="0.8" />
          <path d="M-5 -11.6 C-2 -13 2 -13 5 -11.6" fill="none" stroke={p.reflet} strokeWidth="1.4" strokeLinecap="round" />
        </>
      );
    case "couettes":
      return (
        <>
          <path d="M-12.3 1 C-13.8 -9 -8 -15 0 -15 C8 -15 13.8 -9 12.3 1 C11.4 -1.4 10.8 -3.4 9.8 -5 C4 -3.4 -4 -3.4 -9.8 -5 C-10.8 -3.4 -11.4 -1.4 -12.3 1 Z" fill={c} />
          <path d="M-5.4 -11.4 C-2 -13 3 -12.8 6 -10.8" fill="none" stroke={p.reflet} strokeWidth="1.4" strokeLinecap="round" />
        </>
      );
    default:
      return (
        <>
          <path d="M-12 -1.5 C-13 -10.5 -7 -14.6 0 -14.6 C7 -14.6 13 -10.5 12 -1.5 C10.6 -4.6 9 -7 6 -8 C3 -5.8 0 -6.4 -1.4 -8.6 C-4 -6 -9.4 -7 -12 -1.5 Z" fill={c} />
          <path d="M0 -14 C-1.6 -18.6 3.6 -19.4 3.4 -16.4" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M-4 -11.6 C-1 -12.8 2.6 -12.6 5.4 -11" fill="none" stroke={p.reflet} strokeWidth="1.4" strokeLinecap="round" />
        </>
      );
  }
};

export const Personnage = ({ p, ombre }: { p: Perso; ombre: string }) => {
  const { jambe: J, buste: B, l: L, r: R } = p;
  const epaule = -(J + B);
  const tete = epaule - R * 0.8;
  const enfant = J < 15;
  const eb = enfant ? 4.6 : 5.2; // épaisseur d'un bras
  const lb = B * (enfant ? 0.82 : 0.86); // longueur d'un bras
  const manche = p.tenue === "robe" || p.tenue === "raye" ? 0.42 : 1;
  const bord = J * (p.tenue === "robe" ? 0.45 : 0.92);
  const corps =
    p.tenue === "robe"
      ? `M${-L * 0.72} ${epaule + 0.5} Q0 ${epaule - 1.5} ${L * 0.72} ${epaule + 0.5} C${L} ${epaule + 3} ${L * 0.86} ${epaule + B * 0.5} ${L * 0.92} ${epaule + B * 0.6} C${L * 1.1} ${-J - 1} ${L * 1.45} ${-bord - 2} ${L * 1.5} ${-bord} Q0 ${-bord + 3.4} ${-L * 1.5} ${-bord} C${-L * 1.45} ${-bord - 2} ${-L * 1.1} ${-J - 1} ${-L * 0.92} ${epaule + B * 0.6} C${-L * 0.86} ${epaule + B * 0.5} ${-L} ${epaule + 3} ${-L * 0.72} ${epaule + 0.5} Z`
      : `M${-L * 0.6} ${epaule} Q0 ${epaule - 1.5} ${L * 0.6} ${epaule} C${L * 0.98} ${epaule + 1} ${L} ${epaule + 5} ${L} ${-J - 2} Q${L} ${-J + 1.6} ${L - 3} ${-J + 1.6} L${-L + 3} ${-J + 1.6} Q${-L} ${-J + 1.6} ${-L} ${-J - 2} C${-L} ${epaule + 5} ${-L * 0.98} ${epaule + 1} ${-L * 0.6} ${epaule} Z`;
  const bras = (s: 1 | -1) => (
    <g transform={`translate(${s * (L * 0.86)},${epaule + 4}) scale(${s},1)`}>
      <g className={s === 1 && !p.doudou ? "gens-bras" : undefined} style={{ animationDelay: `${p.delai}s` }}>
        <path d={`M0 0 Q3.6 ${lb * 0.5} 2.2 ${lb}`} fill="none" stroke={p.peau} strokeWidth={eb * 0.8} strokeLinecap="round" />
        <circle cx="2.2" cy={lb + 0.6} r={eb * 0.53} fill={p.peau} />
        <path d={manche === 1 ? `M0 0 Q3.6 ${lb * 0.45} 2.6 ${lb * 0.82}` : `M0 0 Q1.8 ${lb * 0.18} 2.1 ${lb * 0.32}`} fill="none" stroke={p.tenue === "robe" || p.tenue === "pull" ? p.haut2 : p.haut} strokeWidth={eb} strokeLinecap="round" />
      </g>
    </g>
  );
  const jambeX = L * 0.46;
  return (
    <g>
      <ellipse cx={1.5} cy={0.6} rx={L * 1.5} ry={3.4} fill="#0f2a47" opacity={0.15} />
      <g className="gens-corps" style={{ animationDelay: `${p.delai}s` }}>
        <g transform={`translate(0,${tete}) scale(${R / 12})`}><Cheveux p={p} dos /></g>
        {/* jambes, chaussettes et baskets */}
        {[-1, 1].map((s) => (
          <g key={s} transform={`translate(${s * jambeX},0)`}>
            <path d={`M0 ${-J} L0 -3`} stroke={p.tenue === "raye" ? p.peau : p.bas} strokeWidth={p.tenue === "robe" || p.tenue === "raye" ? L * 0.52 : L * 0.82} strokeLinecap="butt" />
            {p.tenue === "raye" && <path d={`M0 ${-J} L0 ${-J * 0.42}`} stroke={p.bas} strokeWidth={L * 0.9} />}
            <path d={`M-2.9 -2.8 Q-2.9 -4.6 0 -4.6 Q2.6 -4.6 3 -2.8 Q4 -1.8 ${3.6 + (s > 0 ? 0.6 : 0)} 0.2 L${-3.6 - (s < 0 ? 0.6 : 0)} 0.2 Q-4 -1.8 -2.9 -2.8 Z`} fill={p.chaussure} stroke="#9FB0C6" strokeWidth="0.5" />
            <path d="M-3.8 0.2 H3.8" stroke="#5C718C" strokeWidth="1" strokeLinecap="round" />
          </g>
        ))}
        {bras(-1)}
        {/* tenue */}
        <path d={corps} fill={p.haut} />
        {p.tenue === "pull" && (
          <>
            <path d={`M${-L + 1} ${-J - 0.4} H${L - 1}`} stroke={p.haut2} strokeWidth="2.6" strokeLinecap="round" />
            <path d={`M-4.4 ${epaule - 0.3} L0 ${epaule + 4.6} L4.4 ${epaule - 0.3} Z`} fill="#fff" />
          </>
        )}
        {p.tenue === "robe" && (
          <>
            <path d={`M${-L * 0.9} ${epaule + B * 0.6} Q0 ${epaule + B * 0.6 + 2} ${L * 0.9} ${epaule + B * 0.6}`} fill="none" stroke={p.haut2} strokeWidth="1.8" />
            {[[-0.7, 0.75], [0.1, 0.55], [0.8, 0.8], [-0.2, 0.95]].map(([x, y], i) => (
              <circle key={i} cx={x * L} cy={epaule + B * 0.72 + (-bord - epaule - B * 0.72) * (y - 0.35)} r="0.9" fill="#fff" opacity="0.85" />
            ))}
          </>
        )}
        {p.tenue === "raye" && [0.3, 0.56, 0.82].map((k) => <path key={k} d={`M${-L + 0.2} ${epaule + B * k} Q0 ${epaule + B * k + 1.4} ${L - 0.2} ${epaule + B * k}`} fill="none" stroke={p.haut2} strokeWidth="1.7" />)}
        {p.tenue === "salopette" && (
          <>
            <path d={`M${-L * 0.62} ${epaule + B * 0.36} H${L * 0.62} L${L} ${-J - 3} Q${L} ${-J + 1.8} ${L - 2.6} ${-J + 1.8} H${-L + 2.6} Q${-L} ${-J + 1.8} ${-L} ${-J - 3} Z`} fill={p.haut2} />
            <path d={`M${-L * 0.5} ${epaule + B * 0.4} V${epaule} M${L * 0.5} ${epaule + B * 0.4} V${epaule}`} stroke={p.haut2} strokeWidth="1.7" />
            <circle cx={-L * 0.48} cy={epaule + B * 0.5} r="0.8" fill="#FBC13A" />
            <circle cx={L * 0.48} cy={epaule + B * 0.5} r="0.8" fill="#FBC13A" />
          </>
        )}
        <path d={corps} fill={`url(#${ombre})`} />
        {bras(1)}
        {/* tête */}
        <g transform={`translate(0,${tete}) scale(${R / 12})`}>
          <path d="M-3 8 H3 V13 Q0 15 -3 13 Z" fill={p.ombre} />
          <circle cx="-12" cy="1.6" r="2.5" fill={p.ombre} />
          <circle cx="12" cy="1.6" r="2.5" fill={p.ombre} />
          <path d="M-12 -1 C-12 -15 12 -15 12 -1 C12 7 7 11.6 0 11.6 C-7 11.6 -12 7 -12 -1 Z" fill={p.peau} />
          <circle cx="-7.8" cy="5" r="2.6" fill="#F58A8A" opacity="0.38" />
          <circle cx="7.8" cy="5" r="2.6" fill="#F58A8A" opacity="0.38" />
          <g className="gens-yeux" style={{ animationDelay: `${p.delai}s` }}>
            {[-4.9, 4.9].map((x) => (
              <g key={x}>
                <ellipse cx={x} cy="1.6" rx="1.8" ry="2.4" fill="#33241C" />
                <circle cx={x + 0.6} cy="0.7" r="0.75" fill="#fff" />
              </g>
            ))}
          </g>
          <path d="M-6.8 -2.7 Q-5 -4 -3.2 -3.1 M3.2 -3.1 Q5 -4 6.8 -2.7" fill="none" stroke={p.cheveux} strokeWidth="1" strokeLinecap="round" />
          <path d="M-0.7 4 Q0 4.7 0.7 4" fill="none" stroke={p.ombre} strokeWidth="1" strokeLinecap="round" />
          <path d="M-3.2 6 Q0 6.9 3.2 6 Q2.6 9.5 0 9.5 Q-2.6 9.5 -3.2 6 Z" fill="#A8433F" />
          <path d="M-2.6 6.3 Q0 7 2.6 6.3 L2.3 7.2 Q0 7.7 -2.3 7.2 Z" fill="#fff" />
          <Cheveux p={p} />
        </g>
        {/* doudou du plus petit */}
        {p.doudou && (
          <g transform={`translate(${L + 1.6},${epaule + lb + 3.4}) rotate(8)`}>
            <ellipse cx="0" cy="3.6" rx="2.9" ry="3.3" fill="#C98F5B" />
            <circle cx="-2.4" cy="-3.4" r="1.4" fill="#B57A48" />
            <circle cx="2.4" cy="-3.4" r="1.4" fill="#B57A48" />
            <circle cx="0" cy="-0.8" r="3.3" fill="#C98F5B" />
            <ellipse cx="0" cy="0.4" rx="1.5" ry="1.1" fill="#F2D7B6" />
            <circle cx="-1.2" cy="-1.4" r="0.45" fill="#33241C" />
            <circle cx="1.2" cy="-1.4" r="0.45" fill="#33241C" />
          </g>
        )}
      </g>
    </g>
  );
};
