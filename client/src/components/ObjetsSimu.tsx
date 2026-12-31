import React, { useId } from "react";
import { C30, K, poly, px, py } from "./IsometricHouseIllustration";

// ─────────────────────────────────────────────────────────────────────────────
// Les objets posés à côté de la maison (calendrier, cadran des aides, téléphone,
// panneau « Vendu »). Au premier plan : plus grands que la maison, presque de face, avec une vraie épaisseur.
// Seuls transform et opacity sont animés.
// ─────────────────────────────────────────────────────────────────────────────

const SOUPLE = "cubic-bezier(0.34, 1.56, 0.64, 1)";
const APPARAIT = `transform .3s ${SOUPLE}, opacity .2s ease`;
const visible = (oui: boolean): React.CSSProperties => ({ opacity: oui ? 1 : 0, transform: oui ? "scale(1)" : "scale(.3)", transformBox: "fill-box", transformOrigin: "center", transition: APPARAIT });

export const CSS_OBJETS = `
  .iso-pose { animation: iso-pose .32s cubic-bezier(.3,1.3,.5,1) both; }
  @keyframes iso-pose { from { transform: translateY(5px) scale(.86); opacity: 0 } }
  .iso-chiffre { animation: iso-chiffre .22s cubic-bezier(.3,1.3,.5,1) both; transform-box: fill-box; transform-origin: center; }
  @keyframes iso-chiffre { from { transform: scale(.7); opacity: 0 } }
  .iso-flotte { animation: iso-flotte 3.2s ease-in-out infinite; }
  @keyframes iso-flotte { 50% { transform: translateY(-1.6px) } }
  .iso-jour { animation: iso-jour 1.1s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
  @keyframes iso-jour { 0%,100% { transform: scale(1) } 50% { transform: scale(1.18) } }
  .iso-chaleur { animation: iso-chaleur 2.1s ease-in-out infinite; }
  @keyframes iso-chaleur { 0% { transform: translateY(4px); opacity: 0 } 45% { opacity: .95 } 100% { transform: translateY(-5px); opacity: 0 } }
  @media (prefers-reduced-motion: reduce) { .iso-chaleur, .iso-chiffre, .iso-pose, .iso-flotte, .iso-jour { animation: none !important; } }
`;

// Pose un objet au premier plan, à droite de la maison : grand, presque de face, sans socle. Il flotte
// légèrement au-dessus de son ombre, ou reste posé au sol sans bouger (`pose`). (w, h) : taille de l'objet, `milieu` : hauteur du milieu de la maison.
export const AXE_DROITE = 241.5; // milieu de la place libre à droite de la maison
export const Devant = ({ milieu, w, h, echelle, x = AXE_DROITE, pose = false, children }: { milieu: number; x?: number; pose?: boolean; w: number; h: number; echelle: number; children: React.ReactNode }) => (
  <g transform={`translate(${x},${milieu.toFixed(1)}) scale(${echelle})`}>
    <OmbreSol y={h / 2 + (pose ? 0 : 7)} rx={w * 0.46} />
    <g className="iso-pose"><g className={pose ? undefined : "iso-flotte"}>{children}</g></g>
  </g>
);
export const OmbreSol = ({ y, rx }: { y: number; rx: number }) => (
  <>
    {[1, 0.8, 0.58].map((k) => <ellipse key={k} cx={2} cy={y} rx={rx * k} ry={rx * k * 0.13} fill="#0f2a47" opacity={0.07} />)}
  </>
);
// Plaque épaisse vue presque de face, centrée sur (0,0). Ses enfants se dessinent à plat, en (0,0) → (w,h).
export const PENTE = 0.09;
const Face = ({ w, h, r, ep, cote, face, trait = "#C5D2E2", forme, children }: { w: number; h: number; r: number; ep: number; cote: string; face: string; trait?: string; forme?: string; children?: React.ReactNode }) => {
  const plan = `matrix(.97 ${PENTE} 0 1 ${(-w * 0.485).toFixed(2)} ${(-h / 2 - (w * PENTE) / 2).toFixed(2)})`;
  return (
    <g>
      {Array.from({ length: ep * 2 }, (_, i) => ep - i / 2).map((d) => (
        <g key={d} transform={`translate(${(d * 0.8).toFixed(2)} ${(-d * 0.42).toFixed(2)})`}>{forme ? <path transform={plan} d={forme} fill={cote} /> : <rect transform={plan} width={w} height={h} rx={r} fill={cote} />}</g>
      ))}
      <g transform={plan}>
        {forme ? <path d={forme} fill={face} stroke={trait} strokeWidth={0.4} /> : <rect width={w} height={h} rx={r} fill={face} stroke={trait} strokeWidth={0.4} />}
        {children}
      </g>
    </g>
  );
};

// Plaque debout à coins ronds, tournée comme la façade de la maison. Ses enfants sont dessinés à plat, en
// (0,0) → (w,h), et prennent la perspective tout seuls.
const Plaque = ({ x, y, z, w, h, r, ep, cote, face, trait = "#C5D2E2", children }: { x: number; y: number; z: number; w: number; h: number; r: number; ep: number; cote: string; face: string; trait?: string; children?: React.ReactNode }) => {
  const plan = `matrix(${(C30 * K).toFixed(4)} ${(0.5 * K).toFixed(4)} 0 ${K} ${px(x, y).toFixed(2)} ${py(x, y, z + h).toFixed(2)})`;
  const tranches = Array.from({ length: ep * 2 }, (_, i) => ep - i / 2);
  return (
    <g>
      {tranches.map((d) => (
        <g key={d} transform={`translate(${(d * C30 * K).toFixed(2)} ${(-d * 0.5 * K).toFixed(2)})`}>
          <rect transform={plan} width={w} height={h} rx={r} fill={cote} />
        </g>
      ))}
      <g transform={plan}>
        <rect width={w} height={h} rx={r} fill={face} stroke={trait} strokeWidth={0.5} />
        {children}
      </g>
    </g>
  );
};

const Coche = ({ x, y, r = 7 }: { x: number; y: number; r?: number }) => (
  <>
    <circle cx={x} cy={y} r={r} fill="#22C55E" stroke="#fff" strokeWidth={1.5} />
    <path d={`M${x - r * 0.42} ${y} l${r * 0.3} ${r * 0.32} l${r * 0.55} ${-r * 0.6}`} fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
  </>
);

// ── Calendrier ───────────────────────────────────────────────────────────────
export const LC = 58;
export const HC = 52;
export const Calendrier = ({ choix }: { choix: "asap" | "6months" | "research" | null }) => {
  const jours = Array.from({ length: 20 }, (_, i) => i);
  return (
    <g>
      <Face w={LC} h={HC} r={6} ep={5} cote="#B4C5DA" face="#fff">
        <path d={`M0 15 V6 a6 6 0 0 1 6 -6 H${LC - 6} a6 6 0 0 1 6 6 V15 Z`} fill="#2563EB" />
        <text x="6" y="11.2" textAnchor="start" fontSize="6.2" fontWeight="800" fill="#fff" fontFamily="inherit">Votre projet</text>
        {[12, LC - 12].map((x) => <rect key={x} x={x - 1.6} y={-4} width="3.2" height="8" rx="1.6" fill="#8FA3BC" stroke="#fff" strokeWidth={0.5} />)}
        {jours.map((i) => {
          const col = i % 5;
          const or = choix === "asap" && i === 1;
          const chemin = choix === "6months" && i < 17;
          const but = choix === "6months" && i === 17;
          return (
            <rect
              key={i}
              className={or ? "iso-jour" : undefined}
              x={5 + col * 9.9}
              y={19.5 + Math.floor(i / 5) * 7.6}
              width={8.4}
              height={6}
              rx={1.8}
              fill={or ? "#FFB020" : but ? "#22C55E" : chemin ? "#CDEFD9" : "#E3EAF3"}
              style={{ transition: `fill .16s ease ${choix === "6months" ? i * 14 : 0}ms` }}
            />
          );
        })}
        <g style={visible(choix === "asap")}>
          <circle cx={LC - 3} cy="3" r="8" fill="#FFB020" stroke="#fff" strokeWidth={1.5} />
          <path d={`M${LC - 2} -2.6 l-4.4 6.2 h3.4 l-1.2 4.6 l4.8 -6.4 h-3.5 z`} fill="#fff" />
        </g>
        <g style={visible(choix === "6months")}><Coche x={LC - 3} y={3} r={8} /></g>
        <g style={visible(choix === "research")}>
          <circle cx={LC - 3} cy="3" r="8" fill="#5B7394" stroke="#fff" strokeWidth={1.5} />
          <g fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round"><circle cx={LC - 4} cy="2" r="3" /><path d={`M${LC - 1.7} 4.3 l2.5 2.5`} /></g>
        </g>
      </Face>
    </g>
  );
};

// ── Cadran des aides, avec sa pile de pièces ─────────────────────────────────
export const LG = 68;
export const HG = 47;
export const Cadran = ({ secteurs, actif, texte }: { secteurs: { cle: string; couleur: string }[]; actif: number | null; texte: string }) => {
  const [X, Y, R] = [LG / 2, 32, 23];
  const p = (a: number, r = R) => `${(X + r * Math.cos((a * Math.PI) / 180)).toFixed(2)} ${(Y - r * Math.sin((a * Math.PI) / 180)).toFixed(2)}`;
  const angle = actif === null ? 90 : 180 - (actif + 0.5) * 45;
  const couleur = actif === null ? "#4A6079" : secteurs[actif].couleur;
  const pieces = actif === null ? 0 : actif + 1;
  const [bx, by] = [LG / 2 + 2, HG / 2 + 7];
  return (
    <g>
      <Face w={LG} h={HG} r={7} ep={5} cote="#B4C5DA" face="#fff">
        {secteurs.map((s, i) => (
          <path
            key={s.cle}
            d={`M${p(180 - i * 45 - (i ? 2 : 0))} A${R} ${R} 0 0 1 ${p(180 - (i + 1) * 45 + (i < 3 ? 2 : 0))}`}
            fill="none"
            stroke={s.couleur}
            strokeWidth={actif === i ? 9 : 7}
            opacity={actif === null || actif === i ? 1 : 0.24}
            style={{ transition: "opacity .2s ease, stroke-width .2s ease" }}
          />
        ))}
        {[22.5, 45, 67.5, 90, 112.5, 135, 157.5].map((a) => <path key={a} d={`M${p(a, 16.6)} L${p(a, a % 45 ? 15.2 : 14)}`} stroke="#B8C6D6" strokeWidth={0.8} strokeLinecap="round" />)}
        <g style={{ transform: `rotate(${-angle}deg)`, transformOrigin: `${X}px ${Y}px`, transition: `transform .45s ${SOUPLE}` }}>
          <path d={`M${X} ${Y - 1.9} L${X + 17} ${Y - 0.35} a.4 .4 0 0 1 0 .7 L${X} ${Y + 1.9} Z`} fill="#17324F" />
        </g>
        <circle cx={X} cy={Y} r="3.8" fill="#17324F" />
        <circle cx={X} cy={Y} r="1.5" fill="#fff" />
        <text x={X - 1.5} y="43.2" textAnchor="middle" fontSize="6.2" fontWeight="800" fill={couleur} fontFamily="inherit">{texte}</text>
      </Face>
      {/* Une pièce de plus à chaque niveau d'aides : elles tombent l'une après l'autre */}
      <ellipse cx={bx + 2} cy={by + 1.5} rx="9" ry="3.4" fill="#0f2a47" opacity={pieces ? 0.14 : 0} style={{ transition: "opacity .2s" }} />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} style={{ opacity: i < pieces ? 1 : 0, transform: i < pieces ? "translateY(0)" : "translateY(-14px)", transition: `transform .24s cubic-bezier(.4,0,.6,1.3) ${i * 60}ms, opacity .1s ease ${i * 60}ms` }}>
          <path d={`M${bx - 8} ${by - 4 - i * 4} v4 a8 3 0 0 0 16 0 v-4 z`} fill="#D98A0B" />
          <ellipse cx={bx} cy={by - 4 - i * 4} rx="8" ry="3" fill="#FFC53D" stroke="#E79A14" strokeWidth={0.6} />
          <ellipse cx={bx} cy={by - 4 - i * 4} rx="5.3" ry="1.8" fill="none" stroke="#E79A14" strokeWidth={0.7} />
        </g>
      ))}
    </g>
  );
};

// ── Devis (premier écran de /pac) : ce que la personne y gagne ────────────────
export const LD = 86;
export const HD = 66;
export const Devis = () => (
  <Face w={LD} h={HD} r={7} ep={5} cote="#B4C5DA" face="#fff">
    <g fontFamily="inherit" fill="#0f2a47">
      <text x="8" y="13" fontSize="7.2" fontWeight="600" fill="#5b6b80">Votre devis</text>
      <text x="8" y="26" fontSize="7.9" fontWeight="700">Pompe à chaleur</text>
      <rect x="8" y="33" width={LD - 16} height="26" rx="6" fill="#DDF5E8" />
      <text x="14" y="44.6" fontSize="10" fontWeight="800" fill="#0b6b43">Prime CEE*</text>
      <text x="14" y="54" fontSize="7.4" fontWeight="600" fill="#0b6b43">déduite du devis</text>
    </g>
  </Face>
);

// ── L'appel (étape du téléphone) : une conseillère, 5 minutes ────────────────
// Photo libre de droits (Pexels 6535381), pas Carole : ne pas écrire de prénom dessus, et garder
// « Photo d'illustration » sous le formulaire. Avec une vraie photo de Carole, remplacer le fichier.
export const PHOTO_APPEL = "/images/illustration/conseillere.jpg";
export const LV = 86;
export const HV = 84;
export const CarteAppel = () => {
  const id = useId().replace(/:/g, "");
  return (
    <Face w={LV} h={HV} r={8} ep={5} cote="#B4C5DA" face="#fff">
      <defs><clipPath id={`app-${id}`}><rect x="4" y="4" width={LV - 8} height="60" rx="5" /></clipPath></defs>
      <rect x="4" y="4" width={LV - 8} height="60" rx="5" fill="#E3EDF9" />
      <image href={PHOTO_APPEL} x="4" y="3" width={LV - 8} height="62" preserveAspectRatio="xMidYMid slice" clipPath={`url(#app-${id})`} />
      <text x={LV / 2} y="77" fontSize="9" fontWeight="750" textAnchor="middle" fontFamily="inherit" fill="#1F4B7F">Appel de 5 min</text>
    </Face>
  );
};

// ── Téléphone ────────────────────────────────────────────────────────────────
export const LT = 38;
export const HT = 70;
export const Telephone = ({ remplis }: { remplis: number }) => {
  const pret = remplis >= 3;
  const ligne = (k: number, y: number, w: number) => (
    <g key={k}>
      <rect x="6" y={y} width={LT - 12} height="7" rx="2.2" fill="#EDF2F8" />
      <rect x="8.5" y={y + 2.3} width={w} height="2.4" rx="1.2" fill="#3B6EA8" style={{ transform: remplis > k ? "scaleX(1)" : "scaleX(0)", transformBox: "fill-box", transformOrigin: "0% 50%", transition: "transform .25s ease-out" }} />
    </g>
  );
  return (
    <g>
      <Face w={LT} h={HT} r={6.5} ep={5} cote="#0B1D33" face="#1E3A5F" trait="#41608A">
        <rect x="2.4" y="2.4" width={LT - 4.8} height={HT - 4.8} rx="4.4" fill="#fff" />
        <rect x={LT / 2 - 5} y="4.2" width="10" height="2.4" rx="1.2" fill="#1E3A5F" />
        <circle cx="11" cy="16" r="5" fill="#DBEAFE" />
        <circle cx="11" cy="14.6" r="1.8" fill="#2563EB" />
        <path d="M7.7 19.4 a3.3 3 0 0 1 6.6 0" fill="#2563EB" />
        <rect x="19" y="12.4" width="13" height="2.8" rx="1.4" fill="#1E3A5F" />
        <rect x="19" y="17" width="9" height="2.2" rx="1.1" fill="#A9B8CA" />
        {ligne(0, 25, 13)}
        {ligne(1, 34, 17)}
        {ligne(2, 43, 20)}
        <rect x="6" y="54" width={LT - 12} height="9" rx="4.5" fill={pret ? "#22C55E" : "#FFB020"} style={{ transition: "fill .2s ease" }} />
        <rect x={LT / 2 - 6.5} y="57.4" width="13" height="2.2" rx="1.1" fill="#fff" />
        <g style={visible(pret)}><Coche x={LT - 2} y={3} r={7.5} /></g>
      </Face>
    </g>
  );
};

// ── Panneau « Vendu », planté sur le socle devant la maison ──────────────────
export const PanneauVendu = () => (
  <g>
    <polygon points={poly([58, 67, 0], [61, 67, 0], [66, 72, 0], [63, 72, 0])} fill="#0f2a47" opacity={0.16} />
    <polygon points={poly([58.5, 66, 0], [61, 66, 0], [61, 66, 12], [58.5, 66, 12])} fill="#5B7394" />
    <Plaque x={42} y={67} z={9} w={35} h={14} r={2.6} ep={2} cote="#1746A8" face="#2563EB" trait="#2563EB">
      <text x="17.5" y="10.2" textAnchor="middle" fontSize="8.6" fontWeight="800" fill="#fff" fontFamily="inherit" letterSpacing=".4">VENDU</text>
    </Plaque>
  </g>
);

// ── Radiateur à eau (question des radiateurs) : colonnes en relief, robinet, chaleur qui monte ──
export const LR = 66;
export const HR = 52;
const MONTANTS = [0, 1, 2, 3, 4, 5, 6];
export const Radiateur = () => {
  const id = useId().replace(/:/g, "");
  const plan = `matrix(.97 ${PENTE} 0 1 ${-LR * 0.485} ${-HR / 2 - (LR * PENTE) / 2})`;
  return (
    <g>
      <defs>
        <linearGradient id={`c-${id}`}><stop offset="0" stopColor="#fff" /><stop offset=".55" stopColor="#EEF3F9" /><stop offset="1" stopColor="#BCCADB" /></linearGradient>
        <linearGradient id={`t-${id}`}><stop offset="0" stopColor="#C98A4B" /><stop offset="1" stopColor="#E9B67C" /></linearGradient>
      </defs>
      {/* Tuyau d'eau et pieds */}
      <g transform={plan}>
        <path d="M-1 44 H-7 V60" fill="none" stroke={`url(#t-${id})`} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
        <rect x={7} y={49} width={4} height={9} rx={1.4} fill="#8FA3BA" />
        <rect x={55} y={49} width={4} height={9} rx={1.4} fill="#8FA3BA" />
      </g>
      {/* Épaisseur */}
      {Array.from({ length: 12 }, (_, i) => 6 - i / 2).map((d) => (
        <g key={d} transform={`translate(${(d * 0.8).toFixed(2)} ${(-d * 0.42).toFixed(2)})`}>
          <g transform={plan} fill={d > 5.5 ? "#C3D0DF" : "#A9BACD"}>{MONTANTS.map((i) => <rect key={i} x={i * 9.4} width={8.6} height={HR} rx={4.1} />)}</g>
        </g>
      ))}
      <g transform={plan}>
        <rect x={3} y={7} width={60} height={5} fill="#D3DDE9" />
        <rect x={3} y={40} width={60} height={5} fill="#D3DDE9" />
        {MONTANTS.map((i) => (
          <g key={i}>
            <rect x={i * 9.4} width={8.6} height={HR} rx={4.1} fill={`url(#c-${id})`} stroke="#B7C5D6" strokeWidth={0.4} />
            <rect x={i * 9.4 + 2} y={5} width={1.5} height={HR - 10} rx={0.75} fill="#fff" />
          </g>
        ))}
        {/* Robinet */}
        <rect x={-6.5} y={39.5} width={7} height={8} rx={2} fill="#F8FAFC" stroke="#9FB1C6" strokeWidth={0.5} />
        <circle cx={-3} cy={43.5} r={1.5} fill="#ff8a00" />
      </g>
      {/* Chaleur */}
      {[-17, 1, 19].map((x, i) => (
        <path key={x} className="iso-chaleur" style={{ animationDelay: `${i * 0.35}s` }} d={`M${x} ${-33 + i * 1.6} q-3.4 -3.5 0 -7 t0 -7`} fill="none" stroke="#ff8a00" strokeWidth={2.3} strokeLinecap="round" />
      ))}
    </g>
  );
};

// ── Trousseau de clés (« Vous êtes… ? ») : deux clés et un porte-clés maison ──
export const LK = 58;
export const HK = 62;
const CLE = "M0 0 a8 8 0 1 1 5 0 V24 l-2.5 3 l-2.5 -3 V22 h-4 v-3.4 h4 v-2.6 h-3 v-3.4 h3 Z";
const Epais = ({ d, cote, face, trait, n = 7, regle }: { d: string; cote: string; face: string; trait: string; n?: number; regle?: "evenodd" }) => (
  <>
    {Array.from({ length: n }, (_, i) => (n - i) / 2).map((k) => <path key={k} d={d} transform={`translate(${(k * 0.8).toFixed(2)} ${(-k * 0.42).toFixed(2)})`} fill={cote} fillRule={regle} />)}
    <path d={d} fill={face} fillRule={regle} stroke={trait} strokeWidth={0.4} strokeLinejoin="round" />
  </>
);
export const Trousseau = ({ eteint }: { eteint: boolean }) => {
  const id = useId().replace(/:/g, "");
  const or = `url(#o-${id})`;
  const ar = `url(#a-${id})`;
  const trou = "M4.7 -7.6 a2.2 2.2 0 1 0 -4.4 0 a2.2 2.2 0 1 0 4.4 0 Z";
  return (
    <g style={{ opacity: eteint ? 0.45 : 1, transition: "opacity .15s ease" }}>
      <defs>
        <linearGradient id={`o-${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFE9A8" /><stop offset=".5" stopColor="#FBBF24" /><stop offset="1" stopColor="#F09A0B" /></linearGradient>
        <linearGradient id={`a-${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#B9C7D8" /></linearGradient>
      </defs>
      {/* Anneau, derrière */}
      <circle cx={0} cy={-20} r={10.5} fill="none" stroke="#8296AE" strokeWidth={2.6} />
      <circle cx={-0.4} cy={-20.3} r={10.5} fill="none" stroke="#DCE5EF" strokeWidth={1.5} />
      <g transform="translate(9 -4.5) rotate(-30) scale(1.12)"><Epais d={CLE + trou} regle="evenodd" cote="#7E92AA" face={ar} trait="#8FA3BA" /></g>
      <g transform="translate(-2.5 0) rotate(2) scale(1.22)"><Epais d={CLE + trou} regle="evenodd" cote="#B8720A" face={or} trait="#C77F0E" /></g>
      {/* Porte-clés maison */}
      <g transform="translate(-19 -1) rotate(14)">
        <path d="M5 -13 L0 -4" stroke="#8296AE" strokeWidth={1.6} strokeLinecap="round" />
        <Epais n={8} d="M0 -5 L11 5 H8 V16 a2 2 0 0 1 -2 2 H-6 a2 2 0 0 1 -2 -2 V5 H-11 Z" cote="#173f86" face="#2563EB" trait="#1D4FBF" />
        <rect x={-2.6} y={8.5} width={5.2} height={9.5} rx={0.9} fill="#fff" />
      </g>
      {/* Devant de l'anneau : passe dans les clés */}
      <path d="M-8.5 -13.9 A10.5 10.5 0 0 0 6.5 -11.8" fill="none" stroke="#DCE5EF" strokeWidth={2} strokeLinecap="round" />
    </g>
  );
};

// ── Mètre ruban (surface) : le boîtier est posé au sol et ne bouge pas,
// seul le ruban se déroule quand la surface augmente. Il sort du bec, en bas à gauche du boîtier ──
export const LM = 62;
export const HM = 48;
const BOITIER = "M11 0H31A11 11 0 0 1 42 11V31A11 11 0 0 1 31 42H-3.5A2 2 0 0 1 -5.5 40V30.5A2 2 0 0 1 -3.5 28.5H-3A3 3 0 0 0 0 25.5V11A11 11 0 0 1 11 0Z"; // avec le bec du ruban, en bas à gauche
const PLAN_BOITIER = `matrix(.97 ${PENTE} 0 1 -20.37 -22.89)`; // même plan que la face du boîtier
export const MetreRuban = ({ surface }: { surface: number }) => {
  const id = useId().replace(/:/g, "");
  const long = 18 + (Math.min(300, Math.max(30, surface)) - 30) * 0.056; // ruban sorti, de 18 à 33
  return (
    <g>
      <defs>
        <linearGradient id={`j-${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFD55E" /><stop offset="1" stopColor="#FFA51F" /></linearGradient>
        <clipPath id={`r-${id}`}><rect x={-50} y={26} width={50} height={18} /></clipPath>
      </defs>
      <g transform="translate(10 0)">
        {/* Ruban : glisse hors du bec */}
        <g transform={PLAN_BOITIER}>
          <g clipPath={`url(#r-${id})`}>
            <g style={{ transform: `translateX(${(-long).toFixed(1)}px)`, transition: "transform .35s cubic-bezier(.3,.9,.3,1)" }}>
              <path d="M0 31.5L1.6 30.3H50V31.5Z" fill="#C98A08" />
              <rect x={0} y={31.5} width={50} height={7.6} fill="#FFE27A" />
              <rect x={0} y={37.9} width={50} height={1.2} fill="#F2C445" />
              {Array.from({ length: 16 }, (_, i) => <rect key={i} x={2.8 + i * 3} y={31.5} width={0.8} height={i % 5 === 4 ? 5 : i % 2 ? 3.4 : 2.3} fill={i % 5 === 4 ? "#E11D48" : "#17324F"} />)}
              <rect x={-1.4} y={30.4} width={2.4} height={11.2} rx={0.8} fill="#5B7394" />
              <rect x={-1.4} y={30.4} width={1} height={11.2} rx={0.5} fill="#A9BACD" />
            </g>
          </g>
        </g>
        {/* Boîtier */}
        <Face w={42} h={42} r={11} ep={8} cote="#D97B06" face={`url(#j-${id})`} trait="#E08A10" forme={BOITIER}>
          <circle data-boitier cx={22} cy={20} r={16} fill="#173a5e" />
          <circle cx={22} cy={20} r={13.8} fill="#fff" />
          {/* Un chiffre approximatif suffit (Jonas, 25/12) */}
          <g textAnchor="middle" fontSize="8.2" fontWeight="800" fill="#173a5e" fontFamily="inherit" letterSpacing="-.2">
            <text x={22} y={19}>à peu</text>
            <text x={22} y={27.4}>près</text>
          </g>
        </Face>
        {/* Fente du bec : le ruban passe dedans */}
        {[2, 1, 0].map((d) => (
          <g key={d} transform={`translate(${(d * 0.8).toFixed(1)} ${(-d * 0.42).toFixed(1)})`}><rect transform={PLAN_BOITIER} x={-6.3} y={29.4} width={2.4} height={11.8} rx={1} fill={d ? "#0c2540" : "#173a5e"} /></g>
        ))}
      </g>
    </g>
  );
};
