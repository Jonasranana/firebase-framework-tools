import React, { useId } from "react";
import { Socle, GLACIER, MaisonSurface, OR, Pave, TRAIT, UnitePAC, bornesDessin, poly, px, py } from "./IsometricHouseIllustration";

// ─────────────────────────────────────────────────────────────────────────────
// Dessins en 3D légère des questions du simulateur (logement, statut,
// département, foyer, revenus, délai). Tous partagent le même cadre (320 × 150)
// et la même maison, toujours à la même place et à la même taille : celle de
// l'étape surface (plain-pied, extension, étage, villa). Même la plus grande
// maison tient dans le cadre. Le sol quadrillé couvre tout le cadre et
// s'efface au loin. Pur SVG + CSS ; seuls transform et opacity sont animés.
// ─────────────────────────────────────────────────────────────────────────────

import { CSS_FAMILLE, FAMILLE, OmbreGens, PLACES, Personnage, TAILLE_GENS } from "./FamilleSimu";

export const REBOND = "cubic-bezier(0.34, 1.56, 0.64, 1)";
const TRANS = `transform 0.45s ${REBOND}, opacity 0.35s ease`;

// Place de la maison dans le cadre. Boîte de la plus grande maison (étage +
// cheminée + extension), dans le repère du dessin : x 85 → 209, y 37 → 160.
const HK = 0.88; // échelle
const HL = 38; // bord gauche (le buisson de gauche reste dans l'écran du téléphone)
const HB = 133; // sol (bas de la maison)
const TX = HL - 85 * HK;
const TY = HB - 160 * HK;
export const VERS = (x: number, y: number): [number, number] => [TX + x * HK, TY + y * HK];
export const TRANSFORM_MAISON = `translate(${TX.toFixed(1)},${TY.toFixed(1)}) scale(${HK})`;
// Milieu du faîtage (haut du toit), là où se pose le repère du département.
const faitage = (surface: number) => {
  const sol = py(30, 20, 0);
  return VERS(px(30, 20), sol + (py(30, 20, 46) - (surface >= 115 ? 24 * 1.1 : 0) - sol) * tailleMaison(surface));
};
// Haut (faîtage ou cheminée) et bas (pointe du socle) de la maison dans le cadre, pour la poser au milieu.
const bornesMaison = (surface: number, t = tailleMaison(surface)): [number, number] => {
  const [haut, bas] = bornesDessin(surface);
  const sol = py(30, 20, 0);
  return [VERS(0, sol + (haut - sol) * t)[1], VERS(0, sol + (bas - sol) * Math.max(1, t))[1]];
};
// Même hauteur pour ce qui est à côté de la maison (cadran, calendrier, téléphone).
const milieuMaison = (surface: number) => Math.round((bornesMaison(surface)[0] + bornesMaison(surface)[1]) / 2);
export const CENTRE_X = VERS(147, 0)[0];
// Une fois « Maison » choisie, la maison passe au milieu et y reste (« Vous êtes… ? », surface) ;
// elle reglisse à gauche à la question du département, quand il faut de la place à côté d'elle.
export const VERS_MILIEU = 160 - CENTRE_X;
const AuMilieu = ({ children }: { children: React.ReactNode }) => <g transform={`translate(${VERS_MILIEU.toFixed(1)},0)`}>{children}</g>;

const CSS = `
  /* Le dessin est toujours au milieu du cadre, avec le même espace en haut et en bas (--dy) ; il est un peu
     réduit (--r) s'il est trop haut : cadre d'ordinateur et petits téléphones, puis grands téléphones (--rt). */
  [data-centre] { --e: var(--r); transform: scale(var(--e)) translateY(var(--dy)); transform-origin: 160px 75px; transition: transform .45s cubic-bezier(.3,.9,.3,1); }
  @media (max-width: 1023px) and (min-height: 700px) { html.ip5-mod [data-centre] { --e: var(--rt); } }
  [data-centre="glisse"] { animation: iso-glisse .5s cubic-bezier(.3,.9,.3,1) both; }
  @keyframes iso-glisse { from { transform: scale(var(--e)) translateY(var(--dy0)) } }
  .iso-revient { animation: iso-revient .6s cubic-bezier(.3,.9,.3,1) both; }
  @keyframes iso-revient { from { transform: translateX(${VERS_MILIEU.toFixed(1)}px) } to { transform: translateX(0) } }
  .iso-apres { animation: iso-apres .3s ease-out .45s both; }
  @keyframes iso-apres { from { opacity: 0 } to { opacity: 1 } }
  .iso-pin-flotte { animation: iso-pin 2.4s ease-in-out infinite; }
  .iso-cle { animation: iso-cle 2.6s ease-in-out infinite; }
  @keyframes iso-cle { 0%,60%,100% { transform: scaleY(1) } 80% { transform: scaleY(.72) } }
  .iso-cle-tourne { animation: iso-cle-tourne .14s ease-in-out both; }
  @keyframes iso-cle-tourne { from { transform: scaleY(1) } to { transform: scaleY(.22) } }
  @keyframes iso-pin { 0%,100% { transform: translateY(-4px) } 50% { transform: translateY(3px) } }
  .iso-pin-ombre { animation: iso-pin-ombre 2.4s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
  @keyframes iso-pin-ombre { 0%,100% { transform: scale(.7); opacity: .16 } 50% { transform: scale(1.1); opacity: .34 } }
  .iso-pin-saute { animation: iso-pin-saute .55s cubic-bezier(.34,1.56,.64,1) both; }
  @keyframes iso-pin-saute { from { transform: translateY(-9px) } to { transform: translateY(0) } }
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
  @media (prefers-reduced-motion: reduce) { [data-centre] { transition: none; } [data-centre="glisse"], .iso-revient, .iso-apres, .iso-cle, .iso-cle-tourne, .iso-pin-flotte, .iso-pin-ombre, .iso-pin-saute, .iso-radar, .iso-etoile, .iso-aiguille, .iso-flux, .iso-coeur, .iso-respire { animation: none !important; } }
`;

// Cadre commun : fond clair, hauteur fixe (le simulateur impose la même à toutes les étapes).
// `bornes` : haut et bas du dessin, à centrer ; `avant` : celles de l'écran d'avant, si le dessin doit glisser
// de l'une à l'autre au lieu de sauter.
export const Cadre = ({ children, dessus, surface = 100, bornes = bornesMaison(surface), avant }: { children: React.ReactNode; dessus?: React.ReactNode; surface?: number; bornes?: [number, number]; avant?: [number, number] }) => {
  const h = bornes[1] - bornes[0];
  const dy = ([a, b]: [number, number]) => `${(75 - (a + b) / 2).toFixed(1)}px`;
  const style = { "--dy": dy(bornes), "--dy0": dy(avant ?? bornes), "--r": Math.min(1, 144 / h).toFixed(3), "--rt": Math.min(1, 200 / h).toFixed(3) } as React.CSSProperties;
  return (
    <div className="ip5-stage relative !h-[135px] mb-3 rounded-2xl bg-gradient-to-b from-[#eaf2fb] to-white border border-slate-100 overflow-hidden" style={{ ["--iso-fenetre" as string]: OR } as React.CSSProperties}>
      <style>{CSS}</style>
      <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <g data-centre={avant ? "glisse" : ""} style={style}>{children}</g>
      </svg>
      {dessus}
    </div>
  );
};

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
  for (let v = -240; v <= 640; v += 20) lignes.push(v);
  return (
    <>
      <defs>
        <linearGradient id={`fv-${id}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="640">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.105" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.235" stopColor="#fff" stopOpacity="1" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`fh-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#000" stopOpacity="1" />
          <stop offset="8%" stopColor="#000" stopOpacity="0" />
          <stop offset="92%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="1" />
        </linearGradient>
        <linearGradient id={`arc-${id}`} gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="480" y2="120">
            <stop offset="0" stopColor="#F59E0B" />
            <stop offset="0.25" stopColor="#F472B6" />
            <stop offset="0.5" stopColor="#A78BFA" />
            <stop offset="0.75" stopColor="#38BDF8" />
            <stop offset="1" stopColor="#34D399" />
        </linearGradient>
        <mask id={`m-${id}`} maskUnits="userSpaceOnUse" x="-400" y="-50" width="1120" height="720">
          <rect x="-400" y="0" width="1120" height="640" fill={`url(#fv-${id})`} />
          
        </mask>
      </defs>
      <g mask={`url(#m-${id})`}>
        <g transform={TRANSFORM_MAISON} stroke={`url(#arc-${id})`} strokeWidth={0.8} opacity={0.4}>
          {lignes.map((v) => (
            <line key={`gx${v}`} x1={px(v, -240)} y1={py(v, -240, 0)} x2={px(v, 640)} y2={py(v, 640, 0)} />
          ))}
          {lignes.map((v) => (
            <line key={`gy${v}`} x1={px(-240, v)} y1={py(-240, v, 0)} x2={px(640, v)} y2={py(640, v, 0)} />
          ))}
        </g>
      </g>
    </>
  );
};

// La maison (forme de l'étape surface) à sa place, avec son ombre au sol.
// La maison grandit en continu avec la surface (40 m² bien petite, 100 m² taille normale, 250 m² la plus
// grande), en plus des changements de forme à 80, 115 et 155 m². Elle grandit depuis le sol et garde sa
// taille dans toutes les questions suivantes.
export function tailleMaison(surface: number) {
  const s = Math.min(250, Math.max(30, Number.isFinite(surface) ? surface : 100));
  return s < 100 ? 0.74 + ((s - 30) / 70) * 0.26 : 1 + ((s - 100) / 150) * 0.12;
}

export const MaisonCadree = ({ surface, lueur, lumiere = 1, couleur, taille = tailleMaison(surface) }: { surface: number; lueur: string; lumiere?: number; couleur?: string; taille?: number }) => (
  <g transform={TRANSFORM_MAISON} style={couleur ? ({ ["--iso-fenetre" as string]: couleur } as React.CSSProperties) : undefined}>
    <Socle taille={taille} />
    <g data-maison style={{ transform: `scale(${taille.toFixed(3)})`, transformOrigin: `${px(30, 20).toFixed(1)}px ${py(30, 20, 0).toFixed(1)}px`, transition: TRANS }}>
      <ellipse cx={px(32, 40)} cy={py(32, 40, 0) + 4} rx="64" ry="20" fill="#0f2a47" opacity={0.07} />
      <MaisonSurface surface={surface} lueur={lueur} lumiere={lumiere} />
      <UnitePAC />
    </g>
  </g>
);

// ── « Vous êtes… ? » : la maison et sa clé dorée ─────────────────────────────
//   propriétaire         → la clé, déjà dans la serrure, tourne et la porte s’ouvre tout de suite
//   bientôt propriétaire → panneau « Vendu », la clé reste dans la serrure
//   locataire            → la clé ressort, grisée
export type Statut = "proprietaire" | "bientot" | "locataire";
export function IsometricOwnerIllustration({ statut, surface }: { statut: Statut | null; surface: number }) {
  const id = useId().replace(/:/g, "");
  const proprio = statut === "proprietaire";
  const bientot = statut === "bientot";
  const loc = statut === "locataire";
  // Porte visible : celle de l'extension quand la maison en a une (repère maison).
  const ext = surface >= 80;
  const P = ext ? { y: 66, x0: 24, x1: 31, h: 15 } : { y: 40, x0: 12, x1: 22, h: 20 };
  const pt = (x: number, y: number, z: number) => VERS(px(x, y), py(x, y, z));
  // Serrure côté opposé aux gonds, à hauteur de poignée.
  const [serX, serY] = pt(P.x1 - 1.6, P.y, P.h * 0.45);
  // La clé est déjà dans la serrure (sa tige est presque toute rentrée), dans l'axe du mur : vers le haut à
  // droite à l'écran (-30°). Au toucher, il ne reste qu'à tourner. Locataire : elle ressort.
  const AXE = -30;
  const devant = (d: number, e: number) => `translate(${(serX - d * 0.866).toFixed(1)}px, ${(serY + d * 0.5).toFixed(1)}px) rotate(${AXE}deg) scale(${e})`;
  const cle = loc ? devant(9, 1.1) : devant(-5.8, 1.1);
  // Porte ouverte : ouverture éclairée + battant tourné vers l'extérieur (gonds en x0).
  const w = P.x1 - P.x0;
  const ang = (72 * Math.PI) / 180;
  const bx = P.x0 + w * Math.cos(ang);
  const by = P.y + w * Math.sin(ang);
  const polyV = (pts: [number, number, number][]) => pts.map(([x, y, z]) => pt(x, y, z).map((v) => v.toFixed(1)).join(",")).join(" ");
  const ouverture = polyV([[P.x0, P.y, 0], [P.x1, P.y, 0], [P.x1, P.y, P.h], [P.x0, P.y, P.h]]);
  const battant = polyV([[P.x0, P.y, 0], [bx, by, 0], [bx, by, P.h], [P.x0, P.y, P.h]]);
  const flaque = polyV([[P.x0, P.y, 0], [P.x1, P.y, 0], [P.x1 + 3, P.y + 9, 0], [P.x0 - 1, P.y + 9, 0]]);
  const halo = proprio ? OR : bientot ? GLACIER : "#CBD5E1";
  return (
    <Cadre bornes={bornesMaison(surface, 1)}>
      <defs>
        <Halo id={`h-${id}`} couleur={halo} />
        <Lueur id={`l-${id}`} />
        <linearGradient id={`int-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id={`cle-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={loc ? "#E2E8F0" : "#FDE68A"} />
          <stop offset="55%" stopColor={loc ? "#CBD5E1" : "#FBBF24"} />
          <stop offset="100%" stopColor={loc ? "#94A3B8" : "#D97706"} />
        </linearGradient>
      </defs>
      <SolGrille />
      <AuMilieu>
      {/* Taille normale : la clé et la serrure sont posées sur la porte. */}
      <MaisonCadree surface={surface} taille={1} lueur={`l-${id}`} lumiere={proprio ? 1 : bientot ? 0.65 : loc ? 0.2 : 0.5} />
      {/* Serrure dorée sur la porte */}
      <circle cx={serX} cy={serY} r={0.9} fill={OR} stroke="#92400E" strokeWidth={0.3} />
      {/* Porte qui s'ouvre (propriétaire), une fois la clé tournée */}
      <g style={{ opacity: proprio ? 1 : 0, transition: `opacity .12s ease ${proprio ? ".13s" : "0s"}` }}>
        <polygon points={flaque} fill={OR} opacity={0.35} filter={`url(#l-${id})`} />
        <polygon points={ouverture} fill={`url(#int-${id})`} />
        <polygon points={battant} fill="#2B4C75" stroke={TRAIT} strokeWidth={0.5} strokeLinejoin="round" />
      </g>
      {/* Panneau « Vendu » (bientôt propriétaire) */}
      <g style={{ opacity: bientot ? 1 : 0, transform: bientot ? "translateY(0) scale(1)" : "translateY(10px) scale(.6)", transformBox: "fill-box", transformOrigin: "50% 100%", transition: TRANS }}>
        <ellipse cx="176" cy="143" rx="9" ry="2.6" fill="#0f2a47" opacity={0.15} />
        <rect x="174.5" y="108" width="3" height="35" rx="1.5" fill="#64748B" />
        <rect x="152" y="90" width="48" height="25" rx="5" fill="#fff" stroke="#2563EB" strokeWidth={1.8} />
        <text x="176" y="107" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#2563EB" fontFamily="inherit" letterSpacing=".5">
          VENDU
        </text>
      </g>
      {/* La clé : elle tourne dans la serrure, puis la porte s'ouvre. */}
      <g style={{ transform: cle, transformBox: "view-box", transformOrigin: "0 0", transition: `transform .16s ease-out, opacity .1s ease ${proprio ? ".14s" : "0s"}`, opacity: proprio ? 0 : loc ? 0.65 : 1 }}>
        <g>
          {/* Anneau et collet (restent dehors, tournent d'un quart de tour) */}
          <g className={proprio ? "iso-cle-tourne" : loc ? undefined : "iso-cle"} style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}>
            <circle cx={-13} cy={0} r={4.4} fill={`url(#cle-${id})`} stroke={loc ? "#94A3B8" : "#B45309"} strokeWidth={0.4} />
            <circle cx={-13.6} cy={0} r={1.5} fill="#fff" />
            <path d="M-15.6,-2.6 A3.3,3.3 0 0 1 -11,-3.4" fill="none" stroke="#fff" strokeWidth={0.6} opacity={0.6} strokeLinecap="round" />
            <rect x={-9.2} y={-1.6} width={1.6} height={3.2} rx={0.5} fill={`url(#cle-${id})`} stroke={loc ? "#94A3B8" : "#B45309"} strokeWidth={0.3} />
          </g>
          {/* Tige et panneton (entrent dans la serrure) */}
          <g style={{ transform: loc ? "none" : "scaleX(.3)", transition: "transform .16s ease-out", transformBox: "fill-box", transformOrigin: "0% 50%" }}>
            <path
              d="M-7.6,-0.9 H-0.6 L0,0 V0.9 H-1.2 V2.2 H-2.2 V1.3 H-3.2 V2.6 H-4.4 V1.5 H-5.3 V2.1 H-6.2 V0.9 H-7.6 Z"
              fill={`url(#cle-${id})`}
              stroke={loc ? "#94A3B8" : "#B45309"}
              strokeWidth={0.3}
              strokeLinejoin="round"
            />
          </g>
        </g>
      </g>
      </AuMilieu>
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
  // Pointe du repère : toujours nettement au-dessus du toit. Il compte dans la hauteur à centrer.
  const pinY = toitY - 13;
  const maison = bornesMaison(surface);
  const [nomNum, ...nomReste] = departement.split(" - ");
  const nom = nomReste.join(" - ");
  const [piedX, piedY] = VERS(px(30, 34), py(30, 34, 0));
  const route = (pts: [number, number][], c: string, bord: string, w: number) => (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <polyline points={zone(...pts)} stroke={bord} strokeWidth={w + 2.4} />
      <polyline points={zone(...pts)} stroke={c} strokeWidth={w} />
    </g>
  );
  return (
    <Cadre
      bornes={[pinY - 35, maison[1]]}
      avant={maison}
      dessus={
        // Étiquette du département (HTML : la carte s'adapte toujours à la longueur du nom).
        <div
          className="absolute top-2.5 right-2.5 max-lg:top-5 max-lg:right-4 flex items-center gap-2 rounded-xl pl-1.5 pr-3 py-1.5 max-w-[62%]"
          style={{
            background: "#fff",
            boxShadow: "0 6px 16px -6px rgba(15,42,71,.28), 0 1px 2px rgba(15,42,71,.08)",
            opacity: choisi ? 1 : 0,
            transform: choisi ? "translateY(0) scale(1)" : "translateY(-6px) scale(.92)",
            transformOrigin: "100% 0%",
            transition: `transform .45s ${REBOND}, opacity .3s ease`,
          }}
          aria-hidden="true"
        >
          <span className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "linear-gradient(135deg,#FB7185,#E11D48)" }}>
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
          </span>
          <span className="min-w-0 leading-tight text-left">
            <span className="block text-[9px] font-bold uppercase tracking-wide" style={{ color: "#64748B" }}>
              Votre département
            </span>
            <span className="block truncate text-[13px] font-extrabold" style={{ color: "#0F2A47" }}>
              {nomNum} · {nom}
            </span>
          </span>
        </div>
      }
    >
      <defs>
        <Halo id={`h-${id}`} couleur={OR} />
        <Lueur id={`l-${id}`} />
        <linearGradient id={`pin-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#E11D48" />
        </linearGradient>
        <linearGradient id={`fc-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0" />
          <stop offset="38%" stopColor="#fff" stopOpacity="1" />
          <stop offset="74%" stopColor="#fff" stopOpacity="1" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <filter id={`o-${id}`} x="-20%" y="-30%" width="140%" height="190%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f2a47" floodOpacity="0.16" />
        </filter>
        <mask id={`mc-${id}`} maskUnits="userSpaceOnUse" x="-400" y="-50" width="1120" height="250">
          <rect x="-400" y="0" width="1120" height="150" fill={`url(#fc-${id})`} />
        </mask>
      </defs>
      {/* Le plan, dans le repère de la maison, estompé en haut et en bas (pas de bord net) */}
      <g mask={`url(#mc-${id})`} className="ip5-plan">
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
      {choisi && (
        <g key={departement} fill="none" stroke="#E11D48" strokeWidth={1.6}>
          <ellipse className="iso-radar" cx={piedX} cy={piedY} rx="34" ry="16" />
          <ellipse className="iso-radar" cx={piedX} cy={piedY} rx="34" ry="16" style={{ animationDelay: ".5s" }} />
        </g>
      )}
      <g className="iso-revient">
        <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={choisi ? 1 : 0.35} />
      </g>
      <g className="iso-apres">
      {/* Repère : il vole au-dessus de la maison, son ombre sur le toit suit le mouvement */}
      <ellipse className="iso-pin-ombre" cx={pinX} cy={toitY + 2} rx="8" ry="2.8" fill="#0b1a2c" />
      <g key={departement} className={choisi ? "iso-pin-saute" : undefined}>
        <g className="iso-pin-flotte">
          <g transform={`translate(${pinX.toFixed(1)},${pinY.toFixed(1)}) scale(1.1)`} filter={`url(#l-${id})`}>
            <path d="M0 0 C -8 -10 -10 -14 -10 -19 A 10 10 0 1 1 10 -19 C 10 -14 8 -10 0 0 Z" fill={`url(#pin-${id})`} stroke="#fff" strokeWidth={1.4} />
            <circle cx="0" cy="-19" r="3.8" fill="#fff" />
          </g>
        </g>
      </g>
      </g>
    </Cadre>
  );
}

// ── « Combien de personnes composent votre foyer ? » ────────────────────────
// Une petite famille (FamilleSimu.tsx) debout sur le sol quadrillé à droite de la
// maison : chacun arrive d'un petit saut, un par un, cligne des yeux et, de
// temps en temps l'un d'eux fait coucou de la main. La maison s'allume avec le foyer.
export function IsometricHouseholdIllustration({ count, surface }: { count: number | null; surface: number }) {
  const id = useId().replace(/:/g, "");
  const n = count ?? 0;
  const vide = count === null;
  const visibles = vide ? 2 : Math.min(5, n);
  // Le groupe reste centré à droite de la maison, quel que soit le nombre.
  const xsVis = PLACES.slice(0, Math.max(1, visibles)).map(([x]) => x * TAILLE_GENS);
  const milieu = (Math.min(...xsVis) + Math.max(...xsVis)) / 2;
  const OX = 240 - milieu;
  const OY = 140;
  // Ordre d'affichage : ceux du fond d'abord.
  const ordre = FAMILLE.map((_, i) => i).sort((a, b) => PLACES[a][1] - PLACES[b][1]);
  return (
    <Cadre surface={surface} avant={[faitage(surface)[1] - 48, bornesMaison(surface)[1]]}>
      <style>{CSS_FAMILLE}</style>
      <defs>
        <Halo id={`h-${id}`} couleur={OR} />
        <Lueur id={`l-${id}`} />
        <OmbreGens id={`og-${id}`} />
      </defs>
      <SolGrille />
      <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={vide ? 0.3 : Math.min(1, 0.25 + n * 0.19)} />
      <g style={{ transform: `translateX(${OX.toFixed(1)}px)`, transition: `transform .5s ${REBOND}` }}>
        {ordre.map((i) => {
          const p = FAMILLE[i];
          const visible = i < visibles;
          return (
            <g key={i} transform={`translate(${PLACES[i][0] * TAILLE_GENS},${OY + PLACES[i][1] * TAILLE_GENS}) scale(${TAILLE_GENS})`}>
              <g
                className={visible ? "gens-arrive" : undefined}
                style={{
                  opacity: visible ? 1 : 0,
                  transform: visible ? "none" : "translateY(-8px) scale(0.3)",
                  transformOrigin: "0 0",
                  animationDelay: `${i * 45}ms`,
                  transition: "transform .28s ease-in, opacity .24s ease-in",
                }}
              >
                <Personnage p={p} ombre={`og-${id}`} />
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
  // Petit cadran, de la même taille que le calendrier de la question suivante.
  const GX = 236;
  const GY = milieuMaison(surface) + 7.5;
  const R = 29;
  const angle = activeProfile ? 180 - (ORDRE.indexOf(activeProfile) + 0.5) * 45 : 90;
  const L = 52; // demi-largeur de la carte
  return (
    <Cadre surface={surface}>
      <defs>
        <Halo id={`h-${id}`} couleur={activeProfile ? couleur : OR} />
        <Lueur id={`l-${id}`} />
        <filter id={`o-${id}`} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#0f2a47" floodOpacity="0.16" />
        </filter>
        <linearGradient id={`ai-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0F2A47" />
        </linearGradient>
      </defs>
      <SolGrille />
      <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={activeProfile ? (fort ? 1 : 0.7) : 0.45} />
      <ellipse cx={GX} cy={GY + 34} rx={34} ry={4} fill="#0f2a47" opacity={0.08} />
      <g className="iso-respire" style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
        {/* Carte blanche */}
        <g filter={`url(#o-${id})`}>
          <rect x={GX - L} y={GY - R - 14} width={2 * L} height={R + 42} rx="10" fill="#fff" />
        </g>
        {/* Piste grise puis les 4 profils, séparés par un fin espace */}
        <path d={arc(GX, GY, R, 180, 0)} fill="none" stroke="#EEF2F7" strokeWidth={8} />
        {ORDRE.map((p, i) => {
          const a0 = 180 - i * 45 - (i === 0 ? 0 : 1.6);
          const a1 = 180 - (i + 1) * 45 + (i === 3 ? 0 : 1.6);
          const actif = activeProfile === p;
          return (
            <path
              key={p}
              d={arc(GX, GY, R, a0, a1)}
              fill="none"
              stroke={COULEURS_PROFIL[p]}
              strokeWidth={actif ? 9.5 : 8}
              filter={actif ? `url(#l-${id})` : undefined}
              style={{ opacity: !activeProfile ? 0.9 : actif ? 1 : 0.25, transition: "opacity .3s ease, stroke-width .3s ease" }}
            />
          );
        })}
        {/* Petites graduations */}
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => {
          const a = ((180 - k * 22.5) * Math.PI) / 180;
          const r0 = R - 8.5;
          const r1 = R - (k % 2 === 0 ? 12 : 10.5);
          return (
            <line key={k} x1={GX + r0 * Math.cos(a)} y1={GY - r0 * Math.sin(a)} x2={GX + r1 * Math.cos(a)} y2={GY - r1 * Math.sin(a)} stroke="#CBD5E1" strokeWidth={0.8} strokeLinecap="round" />
          );
        })}
        <text x={GX - R} y={GY + 9} textAnchor="middle" fontSize="7" fontWeight="800" fill="#94A3B8" fontFamily="inherit">−</text>
        <text x={GX + R} y={GY + 9} textAnchor="middle" fontSize="7" fontWeight="800" fill="#94A3B8" fontFamily="inherit">+</text>
        {/* Aiguille fine et effilée */}
        <g style={{ transform: `rotate(${-angle}deg)`, transformOrigin: `${GX}px ${GY}px`, transition: `transform .7s ${REBOND}`, opacity: activeProfile ? 1 : 0.55 }}>
          <path d={`M${GX - 4} ${GY} L${GX} ${GY - 1.6} L${GX + R - 9} ${GY - 0.4} Q${GX + R - 7.6} ${GY} ${GX + R - 9} ${GY + 0.4} L${GX} ${GY + 1.6} Z`} fill={`url(#ai-${id})`} />
        </g>
        <circle cx={GX} cy={GY} r="4.2" fill="#fff" stroke="#0F2A47" strokeWidth={1.8} />
        <circle cx={GX} cy={GY} r="1.4" fill={couleur} style={{ transition: "fill .3s ease" }} />
        {/* Niveau d'aides */}
        <text x={GX} y={GY + 20} textAnchor="middle" fontSize="7.6" fontWeight="800" fill={couleur} fontFamily="inherit" style={{ transition: "fill .3s ease" }}>
          {activeProfile ? NIVEAU[activeProfile] : "Vos aides"}
        </text>
      </g>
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

// ── « C'est pour quand ? » : la maison et un grand calendrier ───────────
export type Delai = "asap" | "6months" | "research";
export function IsometricTimelineIllustration({ activeTimeline, surface }: { activeTimeline: Delai | null; surface: number }) {
  const id = useId().replace(/:/g, "");
  const asap = activeTimeline === "asap";
  const mois = activeTimeline === "6months";
  const rech = activeTimeline === "research";
  // Petite feuille de calendrier, juste pour l'image : une bande, deux anneaux,
  // quelques cases sans chiffres, et un badge rond selon la réponse.
  const CX0 = 206;
  const CY0 = milieuMaison(surface) - 32;
  const CW = 66;
  const CH = 64;
  const case_ = (c: number, r: number) => ({ x: CX0 + 9 + c * 17, y: CY0 + 26 + r * 12 });
  const ici = { c: 0, r: 0 };
  const tard = { c: 2, r: 2 };
  const [mx, my] = VERS(147, 100);
  const badge = asap ? OR : mois ? "#22C55E" : rech ? "#94A3B8" : null;
  const bX = CX0 + CW - 4;
  const bY = CY0 + 4;
  return (
    <Cadre surface={surface}>
      <defs>
        <Lueur id={`l-${id}`} />
        <filter id={`o-${id}`} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#0f2a47" floodOpacity="0.16" />
        </filter>
      </defs>
      <SolGrille />
      <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={asap ? 1 : mois ? 0.75 : rech ? 0.45 : 0.5} />
      <ellipse cx={CX0 + CW / 2} cy={CY0 + CH + 6} rx={26} ry={4} fill="#0f2a47" opacity={0.08} />
      <g className="iso-respire" style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
        <g filter={`url(#o-${id})`}>
          <rect x={CX0} y={CY0} width={CW} height={CH} rx="9" fill="#fff" />
        </g>
        <path d={`M${CX0} ${CY0 + 9} a9 9 0 0 1 9 -9 h${CW - 18} a9 9 0 0 1 9 9 v7 h${-CW} z`} fill="#2563EB" />
        <rect x={CX0 + 16} y={CY0 - 4} width="3.6" height="9" rx="1.8" fill="#94A3B8" />
        <rect x={CX0 + CW - 19.6} y={CY0 - 4} width="3.6" height="9" rx="1.8" fill="#94A3B8" />
        {[0, 1, 2].flatMap((r) =>
          [0, 1, 2].map((c) => {
            const { x, y } = case_(c, r);
            const or = asap && c === ici.c && r === ici.r;
            const vert = mois && c === tard.c && r === tard.r;
            return <rect key={`${r}${c}`} x={x} y={y} width={13} height={8} rx={2.5} fill={or ? OR : vert ? "#22C55E" : "#EEF2F7"} style={{ transition: "fill .3s ease" }} />;
          }),
        )}
      </g>
      {/* Badge rond selon la réponse : éclair, coche ou loupe */}
      <g style={{ opacity: badge ? 1 : 0, transform: badge ? "scale(1)" : "scale(.3)", transformBox: "fill-box", transformOrigin: "center", transition: TRANS }}>
        <circle cx={bX} cy={bY} r={9} fill={badge || "#94A3B8"} stroke="#fff" strokeWidth={2} style={{ transition: "fill .3s ease" }} />
        {asap && <path d={`M${bX + 1} ${bY - 5} l-4.2 5.6 h3.4 l-1.2 4.4 l4.4 -6 h-3.4 z`} fill="#fff" />}
        {mois && <path d={`M${bX - 3.6} ${bY} l2.5 2.6 l4.8 -5`} fill="none" stroke="#fff" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />}
        {rech && (
          <g fill="none" stroke="#fff" strokeWidth={1.7} strokeLinecap="round">
            <circle cx={bX - 1} cy={bY - 1} r={3.2} />
            <path d={`M${bX + 1.4} ${bY + 1.4} l2.6 2.6`} />
          </g>
        )}
      </g>
      {/* Flux doré du calendrier vers la maison (dès que possible) */}
      <g style={{ opacity: asap ? 1 : 0, transition: "opacity .3s ease" }} filter={`url(#l-${id})`}>
        {[0, 0.4, 0.8].map((d) => (
          <circle
            key={d}
            className="iso-flux"
            cx={case_(ici.c, ici.r).x}
            cy={case_(ici.c, ici.r).y + 4}
            r="2.4"
            fill={OR}
            style={{ animationDelay: `${d}s`, ["--fx" as string]: `${(mx - case_(ici.c, ici.r).x).toFixed(0)}px`, ["--fy" as string]: `${(my - case_(ici.c, ici.r).y - 4).toFixed(0)}px` } as React.CSSProperties}
          />
        ))}
      </g>
    </Cadre>
  );
}

// ── « À qui envoyer votre estimation ? » : la maison et un téléphone ──────
// Petit téléphone posé à droite : l'écran se remplit au fil de la saisie
// (une ligne par case remplie) ; quand tout est rempli, il sonne doucement
// et une coche verte apparaît.
export function IsometricContactIllustration({ remplis, surface }: { remplis: number; surface: number }) {
  const id = useId().replace(/:/g, "");
  const pret = remplis >= 3;
  const PX0 = 214;
  const PY0 = milieuMaison(surface) - 42;
  const PW = 48;
  const PH = 84;
  const ligne = (k: number, y: number, w: number, c = "#CBD5E1") => (
    <rect x={PX0 + 9} y={y} width={w} height={4} rx={2} fill={c} style={{ opacity: remplis > k ? 1 : 0.25, transition: "opacity .3s ease" }} />
  );
  return (
    <Cadre surface={surface}>
      <defs>
        <Lueur id={`l-${id}`} />
        <filter id={`o-${id}`} x="-40%" y="-30%" width="180%" height="160%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#0f2a47" floodOpacity="0.18" />
        </filter>
      </defs>
      <SolGrille />
      <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={pret ? 1 : 0.55} />
      <ellipse cx={PX0 + PW / 2} cy={PY0 + PH + 8} rx={22} ry={3.5} fill="#0f2a47" opacity={0.08} />
      {/* Ondes quand tout est rempli */}
      <g style={{ opacity: pret ? 1 : 0, transition: "opacity .3s ease" }}>
        {[0, 0.5].map((d) => (
          <rect key={d} className={pret ? "iso-radar" : undefined} x={PX0 - 4} y={PY0 - 4} width={PW + 8} height={PH + 8} rx={13} fill="none" stroke="#22C55E" strokeWidth={1.4} style={{ animationDelay: `${d}s` }} />
        ))}
      </g>
      <g className="iso-respire" style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
        <g filter={`url(#o-${id})`}>
          <rect x={PX0} y={PY0} width={PW} height={PH} rx={9} fill="#1E3A5F" />
        </g>
        <rect x={PX0 + 3} y={PY0 + 6} width={PW - 6} height={PH - 12} rx={5} fill="#fff" />
        <rect x={PX0 + PW / 2 - 6} y={PY0 + 2.2} width={12} height={1.8} rx={0.9} fill="#475569" />
        {/* Conseiller */}
        <circle cx={PX0 + 14} cy={PY0 + 18} r={5} fill="#DBEAFE" />
        <circle cx={PX0 + 14} cy={PY0 + 16.6} r={1.9} fill="#2563EB" />
        <path d={`M${PX0 + 10.6} ${PY0 + 21.4} a3.4 3 0 0 1 6.8 0`} fill="#2563EB" />
        <rect x={PX0 + 22} y={PY0 + 14} width={18} height={3.4} rx={1.7} fill="#1E3A5F" opacity={0.8} />
        <rect x={PX0 + 22} y={PY0 + 19.6} width={12} height={2.6} rx={1.3} fill="#94A3B8" />
        {/* Une ligne par case remplie */}
        {ligne(0, PY0 + 32, 30)}
        {ligne(1, PY0 + 40, 24)}
        {ligne(2, PY0 + 48, 28)}
        {/* Bouton vert « estimation » */}
        <rect x={PX0 + 8} y={PY0 + 59} width={PW - 16} height={9} rx={4.5} fill={pret ? "#22C55E" : "#E2E8F0"} style={{ transition: "fill .3s ease" }} />
        <rect x={PX0 + 15} y={PY0 + 62.3} width={PW - 30} height={2.4} rx={1.2} fill="#fff" opacity={pret ? 0.95 : 0.6} />
      </g>
      {/* Coche verte quand tout est rempli */}
      <g style={{ opacity: pret ? 1 : 0, transform: pret ? "scale(1)" : "scale(.3)", transformBox: "fill-box", transformOrigin: "center", transition: TRANS }}>
        <circle cx={PX0 + PW - 2} cy={PY0 + 2} r={8.5} fill="#22C55E" stroke="#fff" strokeWidth={2} />
        <path d={`M${PX0 + PW - 5.6} ${PY0 + 2} l2.5 2.6 l4.8 -5`} fill="none" stroke="#fff" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </Cadre>
  );
}

// Pour l'immeuble de la question logement.
export { Pave, poly, TRAIT };

// Surface : la même maison au même endroit, elle grandit avec le curseur.
export function IsometricSurfaceIllustration({ surface }: { surface: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <Cadre surface={surface}>
      <defs>
        <Lueur id={`l-${id}`} />
      </defs>
      <SolGrille />
      <AuMilieu>
        <MaisonCadree surface={surface} lueur={`l-${id}`} />
      </AuMilieu>
    </Cadre>
  );
}
