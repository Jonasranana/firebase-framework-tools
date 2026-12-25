import React, { Suspense, lazy, useEffect, useId } from "react";
import { Socle, GLACIER, MaisonSurface, OR, OmbreMaison, Pave, TRAIT, UnitePAC, bornesDessin, poly, px, py } from "./IsometricHouseIllustration";
import { AXE_DROITE, CSS_OBJETS, Cadran, Calendrier, Devant, HC, HG, HT, LC, LG, LK, HK as HAUT_CLES, LM, HM, LR, HR, LT, MetreRuban, PanneauVendu, Radiateur, Telephone, Trousseau } from "./ObjetsSimu";

// ─────────────────────────────────────────────────────────────────────────────
// Dessins en 3D légère des questions du simulateur (logement, statut,
// département, foyer, revenus, délai). Tous partagent le même cadre (320 × 150)
// et la même maison, toujours à la même place et à la même taille : celle de
// l'étape surface (plain-pied, extension, étage, villa). Même la plus grande
// maison tient dans le cadre. Le sol quadrillé couvre tout le cadre et
// s'efface au loin. Pur SVG + CSS ; seuls transform et opacity sont animés.
// ─────────────────────────────────────────────────────────────────────────────

// La carte de France est chargée à part, dès la question de la surface (juste avant).
const chargerCarte = () => import("./CarteFranceSimu");
const CarteFranceSimu = lazy(chargerCarte);

import { CSS_FAMILLE, FAMILLE, OmbreGens, PLACES, Personnage } from "./FamilleSimu";

export const REBOND = "cubic-bezier(0.34, 1.56, 0.64, 1)";
const TRANS = `transform 0.45s ${REBOND}, opacity 0.35s ease`;

// Place de la maison dans le cadre. Boîte de la plus grande maison (étage +
// cheminée + extension), dans le repère du dessin : x 85 → 209, y 37 → 160.
// Proportions (cadre de 320) : maison de 12 à 164, puis dessin de droite centré sur AXE_DROITE, avec la même
// marge à gauche et à droite que les boutons.
const HK = 0.815; // échelle
const HL = 38; // bord gauche (socle aligné sur le bord des boutons)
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
// La maison reste au même endroit à toutes les questions, un peu à gauche : les dessins viennent à sa droite.

const CSS = `
  /* Le dessin est toujours au milieu du cadre, avec le même espace en haut et en bas (--dy) ; il est un peu
     réduit (--r) s'il est trop haut : cadre d'ordinateur et petits téléphones, puis grands téléphones (--rt). */
  [data-centre] { --e: var(--r); transform: scale(var(--e)) translateY(var(--dy)); transform-origin: 160px 75px; transition: transform .45s cubic-bezier(.3,.9,.3,1); }
  @media (max-width: 1023px) and (min-height: 700px) { html.ip5-mod [data-centre] { --e: var(--rt); } }
  [data-centre="glisse"] { animation: iso-glisse .5s cubic-bezier(.3,.9,.3,1) both; }
  @keyframes iso-glisse { from { transform: scale(var(--e)) translateY(var(--dy0)) } }
  .iso-apres { animation: iso-apres .3s ease-out .15s both; }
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
  @media (prefers-reduced-motion: reduce) { [data-centre] { transition: none; } [data-centre="glisse"], .iso-apres, .iso-cle, .iso-cle-tourne, .iso-pin-flotte, .iso-pin-ombre, .iso-pin-saute, .iso-radar { animation: none !important; } }
`;

// Cadre commun : fond clair, hauteur fixe (le simulateur impose la même à toutes les étapes).
// `bornes` : haut et bas du dessin, à centrer ; `avant` : celles de l'écran d'avant, si le dessin doit glisser
// de l'une à l'autre au lieu de sauter. `fixe` : objet qui ne suit pas la maison quand elle grandit.
export const Cadre = ({ children, dessus, fixe, surface = 100, bornes = bornesMaison(surface), avant }: { children: React.ReactNode; fixe?: React.ReactNode; dessus?: React.ReactNode; surface?: number; bornes?: [number, number]; avant?: [number, number] }) => {
  const h = bornes[1] - bornes[0];
  const dy = ([a, b]: [number, number]) => `${(75 - (a + b) / 2).toFixed(1)}px`;
  const style = { "--dy": dy(bornes), "--dy0": dy(avant ?? bornes), "--r": Math.min(1, 144 / h).toFixed(3), "--rt": Math.min(1, 200 / h).toFixed(3) } as React.CSSProperties;
  return (
    <div className="ip5-stage relative !h-[135px] mb-3 rounded-2xl bg-gradient-to-b from-[#eaf2fb] to-white border border-slate-100 overflow-hidden" style={{ ["--iso-fenetre" as string]: OR } as React.CSSProperties}>
      <style>{CSS + CSS_OBJETS}</style>
      <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <g data-centre={avant ? "glisse" : ""} style={style}>{children}</g>
        {fixe}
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
      <OmbreMaison surface={surface} />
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
      <g style={{ opacity: bientot ? 1 : 0, transform: bientot ? "translateY(0)" : "translateY(-10px)", transition: `transform .25s ${REBOND}, opacity .15s ease` }}>
        <g transform={TRANSFORM_MAISON}><PanneauVendu /></g>
      </g>
      {/* Au premier plan : le trousseau de clés */}
      <Devant milieu={milieuMaison(surface) + 2} w={LK} h={HAUT_CLES} echelle={1.5}><Trousseau eteint={loc} /></Devant>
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
    </Cadre>
  );
}

// ── « Où se trouve votre maison ? » : la maison, son repère et la carte de France ─────
// (CarteFranceSimu). Le repère flotte bien au-dessus du toit,
// puis se pose avec un rebond quand le département est choisi.
// Repère compact : la maison ne descend presque pas par rapport aux autres questions.
const REPERE_ECART = 10; // pointe au-dessus du toit
const REPERE_HAUT = 36; // place gardée au-dessus du toit
// `saisie` : chiffres déjà tapés, avant que le département soit trouvé.
export function IsometricLocationIllustration({ departement, saisie = "", surface }: { departement: string; saisie?: string; surface: number }) {
  const id = useId().replace(/:/g, "");
  const choisi = !!departement;
  const [pinX, toitY] = faitage(surface);
  // Pointe du repère : toujours nettement au-dessus du toit. Il compte dans la hauteur à centrer.
  const pinY = toitY - REPERE_ECART;
  const maison = bornesMaison(surface);
  const nomNum = departement.split(" - ")[0];
  const [piedX, piedY] = VERS(px(30, 34), py(30, 34, 0));
  return (
    <Cadre
      bornes={[toitY - REPERE_HAUT, maison[1]]}
      avant={maison}
    >
      <defs>
        <Halo id={`h-${id}`} couleur={OR} />
        <Lueur id={`l-${id}`} />
        <linearGradient id={`pin-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#E11D48" />
        </linearGradient>
      </defs>
      <SolGrille />
      {choisi && (
        <g key={departement} fill="none" stroke="#E11D48" strokeWidth={1.6}>
          <ellipse className="iso-radar" cx={piedX} cy={piedY} rx="34" ry="16" />
          <ellipse className="iso-radar" cx={piedX} cy={piedY} rx="34" ry="16" style={{ animationDelay: ".5s" }} />
        </g>
      )}
      <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={choisi ? 1 : 0.35} />
      <g className="iso-apres">
      {/* Repère : il vole au-dessus de la maison, son ombre sur le toit suit le mouvement */}
      <ellipse className="iso-pin-ombre" cx={pinX} cy={toitY + 2} rx="8" ry="2.8" fill="#0b1a2c" />
      <g key={departement} className={choisi ? "iso-pin-saute" : undefined}>
        <g className="iso-pin-flotte">
          <g transform={`translate(${pinX.toFixed(1)},${pinY.toFixed(1)})`} filter={`url(#l-${id})`}>
            <path d="M0 0 C -8 -10 -10 -14 -10 -19 A 10 10 0 1 1 10 -19 C 10 -14 8 -10 0 0 Z" fill={`url(#pin-${id})`} stroke="#fff" strokeWidth={1.4} />
            <circle cx="0" cy="-19" r="3.8" fill="#fff" />
          </g>
        </g>
      </g>
      </g>
      {/* Le département, sur la carte de France, à droite de la maison */}
      <g transform={`translate(${AXE_DROITE - 2} ${milieuMaison(surface)})`}><Suspense fallback={null}><g className="iso-pose"><CarteFranceSimu numero={choisi ? nomNum : saisie} trouve={choisi} /></g></Suspense></g>
    </Cadre>
  );
}

// ── « Combien de personnes composent votre foyer ? » ────────────────────────
// Une petite famille (FamilleSimu.tsx) debout sur le sol quadrillé à droite de la
// maison : chacun arrive d'un petit saut, un par un, cligne des yeux et, de
// temps en temps l'un d'eux fait coucou de la main. La maison s'allume avec le foyer.
// La famille est au premier plan : plus grande que l'échelle de la maison.
// À deux ou trois, ils sont un peu plus grands ; à cinq, un peu plus petits : le groupe garde sa place.
const GENS = [1.22, 1.22, 1.2, 1.16, 1.1, 1.0];
export function IsometricHouseholdIllustration({ count, surface }: { count: number | null; surface: number }) {
  const id = useId().replace(/:/g, "");
  const n = count ?? 0;
  const vide = count === null;
  const visibles = vide ? 2 : Math.min(5, n);
  // Le groupe reste centré à droite de la maison, quel que soit le nombre.
  const G = GENS[visibles];
  const xsVis = PLACES.slice(0, Math.max(1, visibles)).map(([x]) => x);
  const milieu = (Math.min(...xsVis) + Math.max(...xsVis)) / 2;
  const OX = AXE_DROITE - milieu * G;
  // Hauteur des pieds : la famille est centrée sur la maison.
  const OY = milieuMaison(surface) + 38 * G;
  // Ordre d'affichage : ceux du fond d'abord.
  const ordre = FAMILLE.map((_, i) => i).sort((a, b) => PLACES[a][1] - PLACES[b][1]);
  return (
    <Cadre surface={surface} avant={[faitage(surface)[1] - REPERE_HAUT, bornesMaison(surface)[1]]}>
      <style>{CSS_FAMILLE}</style>
      <defs>
        <Halo id={`h-${id}`} couleur={OR} />
        <Lueur id={`l-${id}`} />
        <OmbreGens id={`og-${id}`} />
      </defs>
      <SolGrille />
      <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={vide ? 0.3 : Math.min(1, 0.25 + n * 0.19)} />
      <g style={{ transform: `translate(${OX.toFixed(1)}px, ${OY.toFixed(1)}px) scale(${G})`, transition: `transform .5s ${REBOND}` }}>
        {ordre.map((i) => {
          const p = FAMILLE[i];
          const visible = i < visibles;
          return (
            <g key={i} transform={`translate(${PLACES[i][0]},${PLACES[i][1]})`}>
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
  bleu: "Aides maximales",
  jaune: "Aides élevées",
  violet: "Aides moyennes",
  rose: "Prime CEE",
};
export function IsometricIncomeIllustration({ activeProfile, surface }: { activeProfile: ProfilAides | null; surface: number }) {
  const id = useId().replace(/:/g, "");
  const fort = activeProfile === "bleu" || activeProfile === "jaune";
  return (
    <Cadre surface={surface}>
      <defs><Lueur id={`l-${id}`} /></defs>
      <SolGrille />
      <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={activeProfile ? (fort ? 1 : 0.7) : 0.45} />
      <Devant milieu={milieuMaison(surface)} w={LG} h={HG} echelle={1.4} x={AXE_DROITE - 6}>
        <Cadran secteurs={ORDRE.map((p) => ({ cle: p, couleur: COULEURS_PROFIL[p] }))} actif={activeProfile ? ORDRE.indexOf(activeProfile) : null} texte={activeProfile ? NIVEAU[activeProfile] : "Vos aides"} />
      </Devant>
    </Cadre>
  );
}

// ── « C'est pour quand ? » : la maison et un grand calendrier ───────────
export type Delai = "asap" | "6months" | "research";
export function IsometricTimelineIllustration({ activeTimeline, surface }: { activeTimeline: Delai | null; surface: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <Cadre surface={surface}>
      <defs><Lueur id={`l-${id}`} /></defs>
      <SolGrille />
      <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={activeTimeline === "asap" ? 1 : activeTimeline === "6months" ? 0.75 : 0.5} />
      <Devant milieu={milieuMaison(surface) + 4} w={LC} h={HC} echelle={1.58} x={AXE_DROITE - 2}>
        <Calendrier choix={activeTimeline} />
      </Devant>
    </Cadre>
  );
}

// ── « À qui envoyer votre estimation ? » : la maison et un téléphone ──────
// Petit téléphone posé à droite : l'écran se remplit au fil de la saisie
// (une ligne par case remplie) ; quand tout est rempli, il sonne doucement
// et une coche verte apparaît.
export function IsometricContactIllustration({ remplis, surface }: { remplis: number; surface: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <Cadre surface={surface}>
      <defs><Lueur id={`l-${id}`} /></defs>
      <SolGrille />
      <MaisonCadree surface={surface} lueur={`l-${id}`} lumiere={remplis >= 3 ? 1 : 0.55} />
      <Devant milieu={milieuMaison(surface) + 2} w={LT} h={HT} echelle={1.32}>
        <Telephone remplis={remplis} />
      </Devant>
    </Cadre>
  );
}

// Pour l'immeuble de la question logement.
export { Pave, poly, TRAIT };

// Surface : la même maison au même endroit, elle grandit avec le curseur.
export function IsometricSurfaceIllustration({ surface }: { surface: number }) {
  useEffect(() => void chargerCarte().catch(() => {}), []);
  const id = useId().replace(/:/g, "");
  return (
    <Cadre surface={surface} fixe={<Devant pose milieu={75} w={LM} h={HM} echelle={1.5}><MetreRuban surface={surface} /></Devant>}>
      <defs>
        <Lueur id={`l-${id}`} />
      </defs>
      <SolGrille />
      <MaisonCadree surface={surface} lueur={`l-${id}`} />
    </Cadre>
  );
}

// Radiateurs à eau (chauffage électrique ou autre) : la maison et un radiateur.
export function IsometricRadiateurIllustration() {
  const id = useId().replace(/:/g, "");
  return (
    <Cadre surface={100}>
      <defs><Lueur id={`l-${id}`} /></defs>
      <SolGrille />
      <MaisonCadree surface={100} lueur={`l-${id}`} />
      <Devant milieu={milieuMaison(100) + 4} w={LR} h={HR} echelle={1.3}><Radiateur /></Devant>
    </Cadre>
  );
}
