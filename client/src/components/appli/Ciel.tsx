import { memo, type ReactNode } from "react";
import { bonjourDe, cielDe, estLeSoir, heureFrancaise } from "@/lib/ciel";

// Le haut de « Ma journée » : le vrai ciel de Paris (lib/ciel.ts), avec l'heure française toujours écrite : c'est elle qui
// compte pour appeler. L'arc du soleil va du matin au soir ; le soir, juste « Bonne soirée ». Il se redessine chaque minute ; les étoiles et les
// nuages bougent avec de simples animations du téléphone (transform et opacité), coupées si on demande moins d'animations.
const CX = 195;
const CY = 160;
// L'arc passe toujours autour du texte, sans le toucher, soleil compris (Jonas, 30/12) : à remesurer si une taille change.
const RX = 158;
const RY = 138;

const ETOILES = Array.from({ length: 46 }, (_, i) => {
  // Toujours les mêmes places : le ciel ne saute pas d'une minute à l'autre.
  const h = (n: number) => ((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1 + 1) % 1;
  return { x: h(1) * 100, y: h(2) * 78, r: 1 + h(3) * 1.5, d: h(4) * 4, o: 0.45 + h(5) * 0.55 };
});
const Etoiles = memo(function Etoiles() {
  return (
    <>
      {ETOILES.map((e, i) => (
        <i key={i} style={{ left: `${e.x}%`, top: `${e.y}%`, width: e.r, height: e.r, opacity: e.o, animationDelay: `-${e.d}s` }} />
      ))}
    </>
  );
});
// L'arc en petits points réguliers (Jonas, 30/12, d'après une appli qu'il aime bien) : dorés là où le soleil est passé.
const points = (() => {
  const l = Array.from({ length: 721 }, (_, i) => {
    const a = Math.PI * (1 - i / 720);
    return { a, x: CX + RX * Math.cos(a), y: CY - RY * Math.sin(a) };
  });
  let trajet = 0;
  return l.filter((p, i) => {
    if (i) trajet += Math.hypot(p.x - l[i - 1].x, p.y - l[i - 1].y);
    if (i && trajet < 8.6) return false;
    trajet = 0;
    return true;
  });
})();

export default function Ciel({ now, prenom, date, droite, faits, reste, children }: { now: number; prenom: string; date: string; droite?: ReactNode; faits: number; reste: number; children?: ReactNode }) {
  const c = cielDe(now);
  const { bonjour, mot } = bonjourDe(now, faits, reste);
  const soir = estLeSoir(now);
  // Avant le lever, le soleil attend au bord de l'arc.
  const a = Math.PI * (1 - (c.nuit ? 0 : Math.min(1, Math.max(0, c.place))));
  const x = CX + RX * Math.cos(a);
  const y = CY - RY * Math.sin(a);
  const jour = ["#0f4f9e", "#1a5fb4", "#2b74c6"];
  const fond = soir || c.nuit ? c.couleurs : jour;
  return (
    <header className="tel-ciel" data-ciel={c.nuit ? "nuit" : "jour"} data-garder-couleurs="" style={{ background: `linear-gradient(${fond[0]} 0, ${fond[1]} 56%, ${fond[2]} 100%)` }}>
      <div className="etoiles" aria-hidden style={{ opacity: c.etoiles }}>
        {c.etoiles > 0 && <Etoiles />}
      </div>
      {!soir && (
        <div className="voiles" aria-hidden>
          <i />
          <i />
        </div>
      )}
      <div className="ligne">
        <span className="heure" data-heure-francaise="">
          {date}
          <small>
            <b>{heureFrancaise(now)}</b> heure française
          </small>
        </span>
        {droite}
      </div>
      <div className={soir ? "voute soir" : "voute"}>
        {!soir && (
          <svg viewBox="0 0 390 168" aria-hidden>
            <defs>
              <radialGradient id="ciel-halo">
                <stop offset="0" stopColor="#ffd978" stopOpacity=".75" />
                <stop offset=".45" stopColor="#ffd978" stopOpacity=".32" />
                <stop offset="1" stopColor="#ffd978" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="ciel-soleil" cx=".4" cy=".34">
                <stop offset="0" stopColor="#ffe7a3" />
                <stop offset="1" stopColor="#fbbf33" />
              </radialGradient>
            </defs>
            {points.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r="1.55" fill={p.a >= a ? "#ffd766" : "#fff"} opacity={p.a >= a ? 1 : 0.5} />
            ))}
            <circle cx={x} cy={y} r="27" fill="url(#ciel-halo)" />
            <circle cx={x} cy={y} r="11.500" fill="url(#ciel-soleil)" />
          </svg>
        )}
        <div className="bonjour">
          <h1>
            {bonjour} {prenom}
          </h1>
          <p>{mot}</p>
        </div>
      </div>
      {children}
    </header>
  );
}
