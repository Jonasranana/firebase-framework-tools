import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { jourLong } from "@/components/appli/Morceaux";
import { dateOfYmd, ymdOf } from "@/lib/rappel";
import { vibrer } from "@/lib/telephone";

/**
 * Le calendrier du planning (Jonas, 30/12) : un mois à la fois, on glisse le doigt pour changer de mois, on touche un jour
 * pour voir ses clients dessous. Un point de couleur par sorte de chose à faire.
 */
export type Sorte = "appeler" | "rappeler" | "rdv";
export type Points = Map<string, Partial<Record<Sorte, number>>>;
const SORTES: Sorte[] = ["appeler", "rappeler", "rdv"];
export const NOM_SORTE: Record<Sorte, string> = { appeler: "À appeler", rappeler: "À rappeler", rdv: "Rendez-vous" };

const AVANT = 12;
const MOIS = 25;
const maj = (t: string) => t[0].toUpperCase() + t.slice(1);
/** Les cases d'un mois, du lundi au dimanche : semaines entières. */
const casesDe = (an: number, mois: number) => {
  const vide = (new Date(an, mois, 1).getDay() + 6) % 7;
  const jours = new Date(an, mois + 1, 0).getDate();
  return Array.from({ length: Math.ceil((vide + jours) / 7) * 7 }, (_, i) => {
    const d = new Date(an, mois, 1 - vide + i);
    return { y: ymdOf(d), n: d.getDate(), dehors: d.getMonth() !== mois };
  });
};

export default function Calendrier({ jour, auj, points, onJour }: { jour: string; auj: string; points: Points; onJour: (ymd: string) => void }) {
  const mois = useMemo(() => {
    const d = dateOfYmd(auj);
    return Array.from({ length: MOIS }, (_, i) => new Date(d.getFullYear(), d.getMonth() - AVANT + i, 1));
  }, [auj.slice(0, 7)]); // eslint-disable-line react-hooks/exhaustive-deps
  const rang = (ymd: string) => {
    const d = dateOfYmd(ymd);
    return Math.min(MOIS - 1, Math.max(0, (d.getFullYear() - mois[0].getFullYear()) * 12 + d.getMonth() - mois[0].getMonth()));
  };
  const [vu, setVu] = useState(() => rang(jour));
  const bande = useRef<HTMLDivElement>(null);
  const vers = (i: number, doux: boolean) => {
    const b = bande.current;
    if (b) b.scrollTo({ left: i * b.clientWidth, behavior: doux && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto" });
  };
  const vuRef = useRef(vu);
  vuRef.current = vu;
  // Un jour choisi ailleurs (« Aujourd'hui », notification) : son mois s'affiche. Au départ et quand l'écran tourne : sans glisser.
  const prete = useRef(false);
  useLayoutEffect(() => {
    vers(rang(jour), prete.current);
    prete.current = true;
  }, [jour, mois]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let large = bande.current?.clientWidth ?? 0;
    const o = new ResizeObserver(() => {
      const l = bande.current?.clientWidth ?? 0;
      if (l && l !== large) vers(vuRef.current, false);
      large = l || large;
    });
    if (bande.current) o.observe(bande.current);
    return () => o.disconnect();
  }, []);

  const m = mois[vu];
  const semaines = casesDe(m.getFullYear(), m.getMonth()).length / 7;
  const aller = (n: number) => (vibrer(), vers(vu + n, true));
  return (
    <section className="tel-cal" data-mois={`${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`} aria-label="Calendrier">
      <header>
        <h2>{maj(m.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }))}</h2>
        {(jour !== auj || vu !== rang(auj)) && (
          <button type="button" className="auj" data-aujourdhui="" onClick={() => (vibrer(), onJour(auj), vers(rang(auj), true))}>
            Aujourd'hui
          </button>
        )}
        <button type="button" aria-label="Mois d'avant" disabled={!vu} onClick={() => aller(-1)}>
          <ChevronLeft size={25} strokeWidth={2.2} />
        </button>
        <button type="button" aria-label="Mois d'après" disabled={vu === MOIS - 1} onClick={() => aller(1)}>
          <ChevronRight size={25} strokeWidth={2.2} />
        </button>
      </header>
      <div className="noms" aria-hidden>
        {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((x) => (
          <span key={x}>{x}</span>
        ))}
      </div>
      <div
        ref={bande}
        className="mois"
        style={{ height: `calc(${semaines} * var(--case))` }}
        onScroll={(e) => {
          const b = e.currentTarget;
          const i = Math.round(b.scrollLeft / (b.clientWidth || 1));
          if (b.clientWidth && i !== vuRef.current) setVu(i);
        }}
      >
        {mois.map((d, i) => (
          <div key={i} className="grille" aria-hidden={i !== vu}>
            {Math.abs(i - vu) < 2 &&
              casesDe(d.getFullYear(), d.getMonth()).map(({ y, n, dehors }) => {
                const p = points.get(y);
                const total = SORTES.reduce((x, s) => x + (p?.[s] ?? 0), 0);
                return (
                  <button key={y} type="button" data-ymd={dehors ? undefined : y} className={`${dehors ? "dehors" : ""} ${y === auj ? "auj" : ""}`} aria-current={y === jour ? "date" : undefined} aria-label={`${jourLong(y)}, ${total || "rien"}`} tabIndex={i === vu ? undefined : -1} onClick={() => (vibrer(), onJour(y))}>
                    <b>{n}</b>
                    <span>{SORTES.map((s) => !!p?.[s] && <i key={s} className={s} />)}</span>
                  </button>
                );
              })}
          </div>
        ))}
      </div>
    </section>
  );
}
