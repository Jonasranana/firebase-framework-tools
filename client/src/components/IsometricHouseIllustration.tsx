import React, { useId } from "react";

// ─────────────────────────────────────────────────────────────────────────────
// Étape « Quelle est la surface à chauffer ? » du simulateur : une maison en
// 3D légère (vue isométrique) qui s'agrandit avec la surface choisie.
//   < 80 m²     : maison de plain-pied
//   80–114 m²   : + extension sur le côté
//   115–154 m²  : + étage (le toit monte, les fenêtres s'allument)
//   ≥ 155 m²    : + cheminée, baie vitrée et halo doré plus fort
// Pur SVG + CSS, aucune librairie. Seuls transform et opacity sont animés
// (fluide sur téléphone). Hauteur fixe : rien ne bouge autour quand on glisse.
// ─────────────────────────────────────────────────────────────────────────────

// Projection isométrique : (x, y, z) dans l'espace → point du dessin.
export const K = 1.1; // échelle générale
export const CX = 147; // décalage horizontal du dessin
export const OY = 104; // hauteur du sol au point (0, 0)
export const C30 = 0.866;
export const px = (x: number, y: number) => CX + (x - y) * C30 * K;
export const py = (x: number, y: number, z: number) => OY + ((x + y) * 0.5 - z) * K;
export const pt = (x: number, y: number, z: number) => `${px(x, y).toFixed(1)},${py(x, y, z).toFixed(1)}`;
export const poly = (...p: [number, number, number][]) => p.map(([x, y, z]) => pt(x, y, z)).join(" ");

// Couleurs : façade gauche claire, façade droite ombrée, toit bleu-gris.
export const MUR_G = "#F8FAFC";
export const MUR_D = "#D6DFEA";
export const TRAIT = "#94A3B8";
export const TOIT = "#3B5A8A";
export const TOIT_DOS = "#2A4369";
export const OR = "#F6D365";
export const GLACIER = "#60A5FA";
export const PORTE = "#1E3A5F";

type Box = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };

// Les trois faces visibles d'un pavé : dessus, façade gauche (+y), façade droite (+x).
export const Pave = ({ b, dessus = true }: { b: Box; dessus?: boolean }) => (
  <g strokeWidth={0.6} stroke={TRAIT} strokeLinejoin="round">
    <polygon fill={MUR_G} points={poly([b.x0, b.y1, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1])} />
    <polygon fill={MUR_D} points={poly([b.x1, b.y0, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x1, b.y0, b.z1])} />
    {dessus && <polygon fill="#E2E8F0" points={poly([b.x0, b.y0, b.z1], [b.x1, b.y0, b.z1], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1])} />}
  </g>
);

// Fenêtre sur la façade gauche (plan y = constant) ou droite (plan x = constant).
export const FenetreG = ({ y, x0, x1, z0, z1, fill = "var(--iso-fenetre)" }: { y: number; x0: number; x1: number; z0: number; z1: number; fill?: string }) => (
  <polygon fill={fill} style={{ transition: "fill .25s ease" }} points={poly([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1])} />
);
export const FenetreD = ({ x, y0, y1, z0, z1, fill = "var(--iso-fenetre)" }: { x: number; y0: number; y1: number; z0: number; z1: number; fill?: string }) => (
  <polygon fill={fill} style={{ transition: "fill .25s ease" }} points={poly([x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1])} />
);

// Toit à deux pans, faîtage le long de x.
export const Toit = ({ x0, x1, y0, y1, z, h }: { x0: number; x1: number; y0: number; y1: number; z: number; h: number }) => {
  const ym = (y0 + y1) / 2;
  return (
    <g strokeWidth={0.6} stroke={TRAIT} strokeLinejoin="round">
      <polygon fill={TOIT_DOS} points={poly([x0 - 2, y0 - 3, z], [x1 + 2, y0 - 3, z], [x1 + 2, ym, z + h], [x0 - 2, ym, z + h])} />
      <polygon fill={MUR_D} points={poly([x1, y0, z], [x1, y1, z], [x1, ym, z + h])} />
      <polygon fill={TOIT} points={poly([x0 - 2, ym, z + h], [x1 + 2, ym, z + h], [x1 + 2, y1 + 3, z], [x0 - 2, y1 + 3, z])} />
    </g>
  );
};

// Petit flocon minimaliste.
export const Flocon = ({ x, y, d, dur }: { x: number; y: number; d: string; dur: string }) => (
  <g className="iso-flocon" style={{ animationDuration: dur, animationDelay: d }}>
    <g stroke={GLACIER} strokeWidth={1.2} strokeLinecap="round" opacity={0.85}>
      <line x1={x - 3} y1={y} x2={x + 3} y2={y} />
      <line x1={x - 1.5} y1={y - 2.6} x2={x + 1.5} y2={y + 2.6} />
      <line x1={x + 1.5} y1={y - 2.6} x2={x - 1.5} y2={y + 2.6} />
    </g>
  </g>
);

export const TRANS = "transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.35s ease";

// Maison de base : 60 × 40, 30 de haut. Étage : 24 de haut.
const H = 30;
const HE = 24;

const VITRE = "#DCE8F5";
type Fen = { c: "g" | "d"; p: number; a: number; b: number; z0: number; z1: number };
// Vrai cadre de fenêtre : contour fin et croisillon (les deux traverses), posé sur la vitre.
const CadreFenetre = ({ f }: { f: Fen }) => {
  const m = (f.a + f.b) / 2;
  const zm = (f.z0 + f.z1) / 2;
  const cadre = "#7C8CA3";
  if (f.c === "g") {
    const p = (x: number, z: number) => pt(x, f.p, z);
    return (
      <g fill="none" stroke={cadre} strokeWidth={0.7} strokeLinejoin="round" strokeLinecap="round">
        <polygon points={poly([f.a, f.p, f.z0], [f.b, f.p, f.z0], [f.b, f.p, f.z1], [f.a, f.p, f.z1])} />
        <polyline points={`${p(m, f.z0)} ${p(m, f.z1)}`} />
        <polyline points={`${p(f.a, zm)} ${p(f.b, zm)}`} />
      </g>
    );
  }
  const p = (y: number, z: number) => pt(f.p, y, z);
  return (
    <g fill="none" stroke={cadre} strokeWidth={0.7} strokeLinejoin="round" strokeLinecap="round">
      <polygon points={poly([f.p, f.a, f.z0], [f.p, f.b, f.z0], [f.p, f.b, f.z1], [f.p, f.a, f.z1])} />
      <polyline points={`${p(m, f.z0)} ${p(m, f.z1)}`} />
      <polyline points={`${p(f.a, zm)} ${p(f.b, zm)}`} />
    </g>
  );
};

const Fenetres = ({ liste, lueur, lumiere }: { liste: Fen[]; lueur: string; lumiere: number }) => (
  <>
    {liste.map((f, i) =>
      f.c === "g" ? <FenetreG key={`v${i}`} y={f.p} x0={f.a} x1={f.b} z0={f.z0} z1={f.z1} fill={VITRE} /> : <FenetreD key={`v${i}`} x={f.p} y0={f.a} y1={f.b} z0={f.z0} z1={f.z1} fill={VITRE} />,
    )}
    <g filter={`url(#${lueur})`} style={{ opacity: lumiere, transition: "opacity .35s ease" }}>
      {liste.map((f, i) =>
        f.c === "g" ? <FenetreG key={`o${i}`} y={f.p} x0={f.a} x1={f.b} z0={f.z0} z1={f.z1} /> : <FenetreD key={`o${i}`} x={f.p} y0={f.a} y1={f.b} z0={f.z0} z1={f.z1} />,
      )}
    </g>
    {liste.map((f, i) => <CadreFenetre key={`c${i}`} f={f} />)}
  </>
);

// La maison de l'étape surface, réutilisée telle quelle dans les étapes suivantes :
// une fois la surface choisie, la maison garde la même forme jusqu'au résultat.
//   < 80 m² plain-pied · 80–114 + extension · 115–154 + étage · ≥ 155 + cheminée et baie vitrée
// lumiere : 0 (fenêtres éteintes) à 1 (toutes allumées, couleur --iso-fenetre, or par défaut).
export const MaisonSurface = ({ surface, lueur, lumiere = 1 }: { surface: number; lueur: string; lumiere?: number }) => {
  const s = Number.isFinite(surface) ? surface : 100;
  const extension = s >= 80;
  const etage = s >= 115;
  const villa = s >= 155;
  return (
    <g>
      <g id="house-base">
        <Pave b={{ x0: 0, x1: 60, y0: 0, y1: 40, z0: 0, z1: H }} dessus={false} />
        <FenetreG y={40} x0={12} x1={22} z0={0} z1={20} fill={PORTE} />
        <Fenetres lueur={lueur} lumiere={lumiere} liste={[{ c: "g", p: 40, a: 34, b: 48, z0: 11, z1: 23 }, { c: "d", p: 60, a: 5, b: 14, z0: 11, z1: 23 }]} />
      </g>
      <g id="house-second-floor" style={{ opacity: etage ? 1 : 0, transform: `translateY(${etage ? 0 : 6}px)`, transition: TRANS }}>
        <Pave b={{ x0: 0, x1: 60, y0: 0, y1: 40, z0: H, z1: H + HE }} dessus={false} />
        <g style={{ opacity: etage ? 1 : 0, transition: "opacity 0.35s ease 80ms" }}>
          <Fenetres lueur={lueur} lumiere={lumiere} liste={[{ c: "g", p: 40, a: 10, b: 22, z0: H + 7, z1: H + 18 }, { c: "g", p: 40, a: 36, b: 48, z0: H + 7, z1: H + 18 }]} />
        </g>
      </g>
      <g id="house-roof" style={{ transform: `translateY(${etage ? -HE * K : 0}px)`, transition: TRANS }}>
        <Toit x0={0} x1={60} y0={0} y1={40} z={H} h={16} />
        <g style={{ opacity: villa ? 1 : 0, transition: TRANS }}>
          <Pave b={{ x0: 42, x1: 49, y0: 6, y1: 13, z0: H + 6, z1: H + 24 }} />
        </g>
        {/* Le pan avant repasse devant le bas de la cheminée */}
        <polygon fill={TOIT} stroke={TRAIT} strokeWidth={0.6} points={poly([-2, 20, H + 16], [62, 20, H + 16], [62, 43, H], [-2, 43, H])} />
      </g>
      <g id="house-villa-extras" style={{ opacity: villa ? 1 : 0, transition: TRANS }}>
        <Fenetres lueur={lueur} lumiere={lumiere} liste={[{ c: "d", p: 60, a: 3, b: 16, z0: 3, z1: 24 }]} />
      </g>
      {/* Extension sur le côté : elle glisse depuis la maison */}
      <g
        id="house-extension"
        style={{
          opacity: extension ? 1 : 0,
          transform: extension ? "translate(0px, 0px)" : `translate(${(18 * C30 * K).toFixed(1)}px, ${(-9 * K).toFixed(1)}px)`,
          transition: TRANS,
        }}
      >
        <Pave b={{ x0: 6, x1: 36, y0: 40, y1: 66, z0: 0, z1: 22 }} dessus={false} />
        <Toit x0={6} x1={36} y0={40} y1={66} z={22} h={10} />
        <FenetreG y={66} x0={24} x1={31} z0={0} z1={15} fill={PORTE} />
        <Fenetres lueur={lueur} lumiere={lumiere} liste={[{ c: "g", p: 66, a: 10, b: 20, z0: 7, z1: 17 }]} />
      </g>
    </g>
  );
};

// Petit jardin autour de la maison, le même à toutes les étapes : un arbre
// derrière, un buisson et un chemin de pierres devant, l'unité extérieure de
// la pompe à chaleur sur le côté. Dans le repère de la maison.
const Arbre = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => {
  const bx = px(x, y);
  const by = py(x, y, 0);
  return (
    <g>
      <ellipse cx={bx + 6 * k} cy={by + 2} rx={14 * k} ry={5 * k} fill="#0f2a47" opacity={0.1} />
      <rect x={bx - 2.2 * k} y={by - 22 * k} width={4.4 * k} height={22 * k} rx={2 * k} fill="#8B5E3C" />
      <circle cx={bx} cy={by - 34 * k} r={15 * k} fill="#5DAA52" />
      <circle cx={bx - 8 * k} cy={by - 27 * k} r={10 * k} fill="#6DBB5E" />
      <circle cx={bx + 8 * k} cy={by - 28 * k} r={11 * k} fill="#4E9A45" />
      <circle cx={bx - 4 * k} cy={by - 40 * k} r={8 * k} fill="#86CF76" />
      <circle cx={bx - 7 * k} cy={by - 43 * k} r={3 * k} fill="#fff" opacity={0.22} />
    </g>
  );
};
// Unité extérieure : dos collé au mur, ventilateur face à nous. À dessiner dans le même groupe
// que la maison, pour rester contre le mur quand elle grandit.
const PAC = { x0: 61, x1: 69, y0: 20, y1: 38, z0: 2, z1: 18 };
export const UnitePAC = ({ tour = "2.4s" }: { tour?: string }) => {
  // Façade avant dessinée à plat (18 de large, 16 de haut), puis posée en perspective.
  const plan = `matrix(${C30 * K} ${-0.5 * K} 0 ${K} ${px(PAC.x1, PAC.y1)} ${py(PAC.x1, PAC.y1, PAC.z1)})`;
  return (
    <g data-pac>
      <style>{`
        .iso-helice { transform-box: view-box; transform-origin: 7.2px 8px; animation: iso-helice 2.4s linear infinite; }
        @keyframes iso-helice { to { transform: rotate(360deg) } }
        @media (prefers-reduced-motion: reduce) { .iso-helice { animation: none } }
      `}</style>
      {/* Ombre au sol, goulotte le long du mur et socle */}
      <polygon points={poly([60, 17, 0], [73, 17, 0], [73, 41, 0], [60, 41, 0])} fill="#0f2a47" opacity={0.16} />
      <polygon points={poly([60.3, 17.4, 0], [60.3, 19, 0], [60.3, 19, 27], [60.3, 17.4, 27])} fill="#fff" stroke={TRAIT} strokeWidth={0.4} />
      <Pave b={{ x0: 61, x1: 70, y0: 21, y1: 24, z0: 0, z1: 2 }} />
      <Pave b={{ x0: 61, x1: 70, y0: 34, y1: 37, z0: 0, z1: 2 }} />
      {/* Caisson */}
      <g stroke="#7C8CA3" strokeWidth={0.6} strokeLinejoin="round">
        <polygon fill="#DDE5EE" points={poly([PAC.x0, PAC.y1, PAC.z0], [PAC.x1, PAC.y1, PAC.z0], [PAC.x1, PAC.y1, PAC.z1], [PAC.x0, PAC.y1, PAC.z1])} />
        <polygon fill="#fff" points={poly([PAC.x0, PAC.y0, PAC.z1], [PAC.x1, PAC.y0, PAC.z1], [PAC.x1, PAC.y1, PAC.z1], [PAC.x0, PAC.y1, PAC.z1])} />
      </g>
      <g transform={plan}>
        <rect width="18" height="16" rx="0.6" fill="#F4F7FA" stroke="#7C8CA3" strokeWidth={0.55} />
        <circle cx="7.2" cy="8" r="6.4" fill="#334B68" stroke="#B6C2D1" strokeWidth={0.7} />
        <svg x="0" y="0" width="18" height="16" viewBox="0 0 18 16" overflow="visible">
          <g className="iso-helice" style={{ animationDuration: tour }}>
            {[0, 120, 240].map((a) => (
              <path key={a} transform={`rotate(${a} 7.2 8)`} d="M7.2 8C5 6.4 5 3.6 7.6 2.3 10.2 3 10.2 6 7.2 8Z" fill="#9FB3CA" />
            ))}
          </g>
        </svg>
        <g fill="none" stroke="#E8EEF5" strokeWidth={0.3} opacity={0.75}>
          <circle cx="7.2" cy="8" r="4.7" />
          <circle cx="7.2" cy="8" r="3" />
        </g>
        <circle cx="7.2" cy="8" r="1.3" fill="#F4F7FA" stroke="#7C8CA3" strokeWidth={0.3} />
        <g stroke="#A9B7C8" strokeWidth={0.45} strokeLinecap="round">
          {[8, 9.6, 11.2, 12.8].map((y) => <line key={y} x1="14.9" x2="16.9" y1={y} y2={y} />)}
        </g>
        <circle cx="15.9" cy="3.2" r="0.75" fill="#22C55E" />
      </g>
    </g>
  );
};
// Le jardin s'écarte quand la maison grandit : elle ne passe jamais devant l'arbre ni le buisson.
const ecart = (surface: number) => {
  const s = Math.min(250, Math.max(100, Number.isFinite(surface) ? surface : 100));
  return s < 115 ? (s - 100) / 15 * 0.68 : 0.68 + ((s - 115) / 135) * 0.32; // 0 (≤ 100 m²) → 1 (250 m²)
};
const pousse = (dx: number, dy = 0): React.CSSProperties => ({ transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`, transition: TRANS });
export const JardinDerriere = ({ surface = 100 }: { surface?: number }) => (
  <g data-arbre style={pousse(-42 * ecart(surface))}><Arbre x={-48} y={-2} k={1.1} /></g>
);
// Brins d'herbe : toujours les mêmes places (pas de hasard à l'affichage), plus nombreux vers le bord,
// regroupés en trois tracés pour rester légers. Coordonnées dans l'ellipse de la pelouse (rayon 1).
const BRINS = (() => {
  let g = 7;
  const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const traces = ["", "", ""];
  for (let i = 0; i < 210; i++) {
    const bord = i % 5 < 3;
    const r = bord ? 0.76 + alea() * 0.16 : Math.sqrt(alea()) * 0.76;
    const angle = alea() * Math.PI * 2;
    const x = Math.cos(angle) * r * 110;
    const y = Math.sin(angle) * r * 46;
    const h = 1.7 + alea() * 1.9;
    const brin = (dx: number, k: number) => `M${(x + dx * 0.4).toFixed(1)} ${y.toFixed(1)}q${(dx * 0.2).toFixed(1)} ${(-h * k * 0.6).toFixed(1)} ${dx.toFixed(1)} ${(-h * k).toFixed(1)}`;
    traces[i % 3] += brin(-1.1, 0.8) + brin(0.1, 1) + brin(1.2, 0.75);
  }
  return traces;
})();
const VERTS_BRINS = ["#4C8A3C", "#69A64E", "#A3CC74"];
// Pelouse aux bords doux, petite clôture blanche au fond et quelques fleurs devant : posées sous la maison.
const FLEURS: [number, number, string][] = [[-6, 78, "#F472B6"], [4, 88, "#FBBF24"], [62, 74, "#FBBF24"], [54, 82, "#F472B6"], [-24, 50, "#fff"], [82, 48, "#fff"]];
// `simple` : sans la clôture ni les fleurs de la maison (pied de l'immeuble).
export const Pelouse = ({ surface = 100, simple = false }: { surface?: number; simple?: boolean }) => {
  const id = useId().replace(/:/g, "");
  const cx = px(28, 34);
  const cy = py(28, 34, 0);
  const cloture = (de: [number, number], a: [number, number], n: number) => {
    const p = (t: number, z: number) => pt(de[0] + (a[0] - de[0]) * t, de[1] + (a[1] - de[1]) * t, z);
    return (
      <g stroke="#fff" strokeLinecap="round">
        <polyline points={`${p(0, 3)} ${p(1, 3)}`} strokeWidth={1.3} />
        <polyline points={`${p(0, 7)} ${p(1, 7)}`} strokeWidth={1.3} />
        {Array.from({ length: n + 1 }, (_, i) => (
          <polyline key={i} points={`${p(i / n, 0)} ${p(i / n, 9.5)}`} strokeWidth={2} />
        ))}
      </g>
    );
  };
  const e = ecart(surface);
  return (
    <g data-pelouse>
      <defs>
        <radialGradient id={`p-${id}`}>
          <stop offset="0" stopColor="#6FB155" />
          <stop offset="0.7" stopColor="#84C067" stopOpacity="0.97" />
          <stop offset="0.86" stopColor="#97CB79" stopOpacity="0.75" />
          <stop offset="1" stopColor="#B5DB9B" stopOpacity="0" />
        </radialGradient>
        {/* Bandes de tonte, dans le sens de la maison */}
        <pattern id={`t-${id}`} width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="matrix(1 0.5 -1 0.5 0 0)">
          <rect width="11" height="22" fill="#fff" />
        </pattern>
        <radialGradient id={`f-${id}`}>
          <stop offset="0.6" stopColor="#fff" stopOpacity="0.13" />
          <stop offset="0.92" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id={`m-${id}`} maskUnits="userSpaceOnUse" x={cx - 110} y={cy - 46} width="220" height="92">
          <ellipse cx={cx} cy={cy} rx="110" ry="46" fill={`url(#f-${id})`} />
        </mask>
      </defs>
      <g style={{ transform: `scale(${(1 + e * 0.14).toFixed(3)})`, transformOrigin: `${cx.toFixed(1)}px ${cy.toFixed(1)}px`, transition: TRANS }}>
        <ellipse cx={cx} cy={cy} rx="110" ry="46" fill={`url(#p-${id})`} />
        <rect x={cx - 110} y={cy - 46} width="220" height="92" fill={`url(#t-${id})`} mask={`url(#m-${id})`} />
        <g transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)})`} fill="none" strokeWidth={0.6} strokeLinecap="round" opacity={0.75}>
          {BRINS.map((d, i) => <path key={i} d={d} stroke={VERTS_BRINS[i]} />)}
        </g>
        {!simple && (
          <g filter="drop-shadow(0 1px 0.6px rgba(15,42,71,.35))">
            {cloture([-34, -30], [-34, 34], 7)}
            {cloture([-34, -30], [66, -30], 10)}
          </g>
        )}
        {!simple && FLEURS.map(([x, y, c], i) => (
          <g key={i}>
            <path d={`M${px(x, y)} ${py(x, y, 0)}v-4`} stroke="#4E9A45" strokeWidth={0.9} />
            <circle cx={px(x, y)} cy={py(x, y, 5)} r="2" fill={c} />
            <circle cx={px(x, y)} cy={py(x, y, 5)} r="0.7" fill="#B45309" />
          </g>
        ))}
      </g>
    </g>
  );
};
// Allée de pierres : elle part de la porte vers l'avant (porte de l'extension
// quand la maison en a une), sans jamais passer sous la maison.
export const Allee = ({ surface = 100 }: { surface?: number }) => {
  const ext = surface >= 80;
  const dx = ext ? 27.5 : 17;
  const y0 = ext ? 71 : 45;
  return (
    <g>
      {[0, 8, 16].map((d, i) => (
        <ellipse key={i} cx={px(dx, y0 + d)} cy={py(dx, y0 + d, 0)} rx="4.6" ry="2.2" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth={0.6} />
      ))}
    </g>
  );
};
// Couleur de l'énergie choisie à la 1re question (halo et fenêtres).
export type Energie = "fioul" | "gaz" | "electrique" | "autre";
const TEINTES: Record<Energie, string> = {
  fioul: "#F97316",
  gaz: "#38BDF8",
  electrique: "#A855F7",
  autre: OR,
};

export default function IsometricHouseIllustration({
  surface,
  energie = null,
  compact = false,
  fete = false,
}: {
  surface: number;
  energie?: Energie | null;
  compact?: boolean;
  // Écran final : halo doré et vert, pompe à chaleur à fond, confettis qui jaillissent.
  fete?: boolean;
}) {
  const d0 = -240; // début des lignes du sol, au loin
  const lignes = Array.from({ length: (640 - d0) / 20 + 1 }, (_, i) => d0 + i * 20);
  const id = useId().replace(/:/g, "");
  const s = Number.isFinite(surface) ? surface : 100;
  const t = Math.min(1, Math.max(0, (s - 30) / (250 - 30)));
  const extension = s >= 80;
  const etage = s >= 115;
  const villa = s >= 155;
  const echelle = 0.94 + t * 0.1;
  const vagues = fete ? "1s" : (2.2 - t * 1.1).toFixed(2) + "s";

  // Centre de la maison, pour le halo et la mise à l'échelle.
  const hx = px(30, 35);
  const hy = py(30, 35, 18);

  return (
    <div
      className={`ip5-stage relative ${fete ? "!h-[140px] mb-3" : compact ? "!h-[120px] mb-3" : "!h-[160px] mb-5"} rounded-2xl bg-gradient-to-b from-[#eaf2fb] to-white border border-slate-100 overflow-hidden`}
      style={{ ["--iso-fenetre" as string]: energie ? TEINTES[energie] : OR } as React.CSSProperties}
    >
      <style>{`
        .iso-flocon { animation: iso-flotte 5s ease-in-out infinite; }
        @keyframes iso-flotte { 0%,100% { transform: translateY(-3px); opacity: .35 } 50% { transform: translateY(4px); opacity: 1 } }
        .iso-confetti { animation: iso-jaillit 1.6s cubic-bezier(.2,.7,.3,1) both; }
        @keyframes iso-jaillit { 0% { transform: translate(0,0) rotate(0); opacity: 0 } 12% { opacity: 1 } 100% { transform: translate(var(--cx), var(--cy)) rotate(var(--cr)); opacity: 0 } }
        @media (prefers-reduced-motion: reduce) { .iso-flocon, .iso-confetti { animation: none !important; } }
      `}</style>
      <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <defs>
          <radialGradient id={`froid-${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={GLACIER} stopOpacity="0.55" />
            <stop offset="100%" stopColor={GLACIER} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`chaud-${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={OR} stopOpacity="0.8" />
            <stop offset="100%" stopColor={OR} stopOpacity="0" />
          </radialGradient>
          {(Object.keys(TEINTES) as Energie[]).map((e) => (
            <radialGradient key={e} id={`e-${e}-${id}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={TEINTES[e]} stopOpacity="0.75" />
              <stop offset="100%" stopColor={TEINTES[e]} stopOpacity="0" />
            </radialGradient>
          ))}
          <linearGradient id={`solv-${id}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="660">
            <stop offset="0" stopColor="#fff" stopOpacity={0} />
            <stop offset="0.12" stopColor="#fff" stopOpacity={0.55} />
            <stop offset="0.27" stopColor="#fff" stopOpacity="1" />
            <stop offset="0.55" stopColor="#fff" stopOpacity="0.75" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`solh-${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#000" stopOpacity="1" />
            <stop offset="8%" stopColor="#000" stopOpacity="0" />
            <stop offset="92%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#000" stopOpacity="1" />
          </linearGradient>
          <linearGradient id={`arc-${id}`} gradientUnits="userSpaceOnUse" x1="-20" y1="0" x2="340" y2="90">
            <stop offset="0" stopColor="#F59E0B" />
            <stop offset="0.25" stopColor="#F472B6" />
            <stop offset="0.5" stopColor="#A78BFA" />
            <stop offset="0.75" stopColor="#38BDF8" />
            <stop offset="1" stopColor="#34D399" />
          </linearGradient>
          <mask id={`sol-${id}`} maskUnits="userSpaceOnUse" x="-400" y={-50} width="1120" height={740}>
            <rect x="-400" y={0} width="1120" height={660} fill={`url(#solv-${id})`} />
            
          </mask>
          <radialGradient id={`vert-${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#34D399" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
          </radialGradient>
          <filter id={`lueur-${id}`} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="1.6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* 1. Arrière-plan : grille du sol et flocons (pas de tache de couleur) */}
        <g id="bg-layer">
          {/* Sol quadrillé sur tout le cadre, qui s'efface au loin et sur les bords */}
          <g mask={`url(#sol-${id})`}>
            <g stroke={`url(#arc-${id})`} strokeWidth={0.7} opacity={0.4}>
              {lignes.map((v) => (
                <line key={`gx${v}`} x1={px(v, d0)} y1={py(v, d0, 0)} x2={px(v, 640)} y2={py(v, 640, 0)} />
              ))}
              {lignes.map((v) => (
                <line key={`gy${v}`} x1={px(d0, v)} y1={py(d0, v, 0)} x2={px(640, v)} y2={py(640, v, 0)} />
              ))}
            </g>
          </g>
          <Flocon x={28} y={34} d="0s" dur="5.2s" />
          <Flocon x={62} y={14} d="1.1s" dur="6s" />
          <Flocon x={262} y={22} d="0.5s" dur="5.6s" />
          <Flocon x={292} y={58} d="1.8s" dur="4.8s" />
          <Flocon x={18} y={92} d="2.4s" dur="6.4s" />
          <Flocon x={238} y={10} d="3s" dur="5s" />
        </g>

        <g style={{ transform: `scale(${echelle.toFixed(3)})`, transformOrigin: `${hx.toFixed(1)}px ${py(40, 40, 0).toFixed(1)}px`, transition: TRANS }}>
          <Pelouse surface={s} />
          <JardinDerriere surface={s} />
          <g data-maison><MaisonSurface surface={s} lueur={`lueur-${id}`} /></g>
          <UnitePAC tour={vagues} />
          <Allee surface={s} />
        </g>
        {fete && (
          <g>
            {Array.from({ length: 26 }, (_, i) => {
              const a = (i / 26) * Math.PI * 2 + (i % 3) * 0.3;
              const d = 70 + (i * 37) % 60;
              return (
                <rect
                  key={i}
                  className="iso-confetti"
                  x={hx - 2}
                  y={hy - 10}
                  width={i % 2 ? 4 : 3}
                  height={i % 2 ? 6 : 4}
                  rx={1}
                  fill={["#F6D365", "#60A5FA", "#34D399", "#A855F7", "#F59E0B"][i % 5]}
                  style={{
                    animationDelay: `${(i % 6) * 0.06}s`,
                    transformBox: "fill-box",
                    transformOrigin: "center",
                    ["--cx" as string]: `${(Math.cos(a) * d).toFixed(0)}px`,
                    ["--cy" as string]: `${(Math.sin(a) * d * 0.6 + 20).toFixed(0)}px`,
                    ["--cr" as string]: `${(i * 47) % 360}deg`,
                  } as React.CSSProperties}
                />
              );
            })}
          </g>
        )}
      </svg>
    </div>
  );
}
