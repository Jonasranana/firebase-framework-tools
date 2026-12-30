import { memo, type ReactNode } from "react";
import { bonjourDe, cielDe, estLeSoir, heureFrancaise } from "@/lib/ciel";

// Le haut de « Ma journée » : le vrai ciel de Paris (lib/ciel.ts), avec l'heure française toujours écrite : c'est elle qui
// compte pour appeler. L'arc du soleil va du matin au soir ; le soir, juste « Bonne soirée ». Il se redessine chaque minute ; les étoiles et les
// nuages bougent avec de simples animations du téléphone (transform et opacité), coupées si on demande moins d'animations.
const CX = 195;
const CY = 170;
// L'arc passe toujours autour du texte, sans le toucher, soleil compris (Jonas, 30/12) : à remesurer si une taille change.
const RX = 154;
const RY = 136;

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
const Nuage = ({ n }: { n: number }) => (
  <svg className={`nuage n${n}`} viewBox="0 0 120 40" aria-hidden>
    <path d="M18 34a11 11 0 0 1 1-22 17 17 0 0 1 32-5 14 14 0 0 1 24 5 11 11 0 0 1 20 4 9 9 0 0 1 4 18Z" fill="#fff" />
  </svg>
);

export default function Ciel({ now, prenom, date, droite, faits, reste, children }: { now: number; prenom: string; date: string; droite?: ReactNode; faits: number; reste: number; children?: ReactNode }) {
  const c = cielDe(now);
  const { bonjour, mot } = bonjourDe(now, faits, reste);
  const soir = estLeSoir(now);
  // Avant le lever, le soleil attend au bord de l'arc.
  const a = Math.PI * (1 - (c.nuit ? 0 : Math.min(1, Math.max(0, c.place))));
  const x = CX + RX * Math.cos(a);
  const y = CY - RY * Math.sin(a);
  return (
    <header className="tel-ciel" data-ciel={c.nuit ? "nuit" : "jour"} data-garder-couleurs="" style={{ background: `linear-gradient(${c.couleurs[0]} 0, ${c.couleurs[1]} 56%, ${c.couleurs[2]} 100%)` }}>
      <div className="etoiles" aria-hidden style={{ opacity: c.etoiles }}>
        {c.etoiles > 0 && <Etoiles />}
      </div>
      <div aria-hidden style={{ opacity: (1 - c.etoiles) * 0.5 }}>
        <Nuage n={1} />
        <Nuage n={2} />
      </div>
      <div className="ligne">
        <span className="heure" data-heure-francaise="">
          <b>{heureFrancaise(now)}</b> heure française
          <small>{date}</small>
        </span>
        {droite}
      </div>
      <div className={soir ? "voute soir" : "voute"}>
        {!soir && <svg viewBox="0 0 390 197" aria-hidden>
          <defs>
            <radialGradient id="ciel-halo">
              <stop offset="0" stopColor="#ffe2a0" stopOpacity=".55" />
              <stop offset="1" stopColor="#ffe2a0" stopOpacity="0" />
            </radialGradient>
          </defs>
          <path d={`M${CX - RX} ${CY}A${RX} ${RY} 0 0 1 ${CX + RX} ${CY}`} fill="none" stroke="#fff" strokeOpacity=".42" strokeWidth="1.8" strokeDasharray="1 7" strokeLinecap="round" />
          <path d={`M${CX - RX} ${CY}A${RX} ${RY} 0 0 1 ${x} ${y}`} fill="none" stroke="#ffd98a" strokeWidth="2.6" strokeLinecap="round" />
          <path d={`M${CX - RX - 26} ${CY}H${CX + RX + 26}`} stroke="#fff" strokeOpacity=".26" />
          <circle cx={x} cy={y} r="28" fill="url(#ciel-halo)" />
          <circle cx={x} cy={y} r="11" fill="#ffe7ae" />
          <text x={CX - RX} y={CY + 19}>{c.nuit ? c.fin : c.debut}</text>
          <text x={CX + RX} y={CY + 19}>{c.nuit ? "" : c.fin}</text>
        </svg>}
        <div className="bonjour">
          <h1>
            <span>{bonjour}</span> <span>{prenom}</span>
          </h1>
          <p>{mot}</p>
        </div>
      </div>
      {children}
    </header>
  );
}
