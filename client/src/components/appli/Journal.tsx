import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { Dessin } from "@/components/appli/Dessins";
import { Attente } from "@/components/appli/Ecran";
import { RetourAccueil } from "@/components/appli/Morceaux";
import { aParis } from "@/lib/crm";
import { ymdOf } from "@/lib/rappel";
import { vibrer } from "@/lib/telephone";
import type { NewsDay, NewsItem } from "@/pages/ActusCRM";

// ─────────────────────────────────────────────────────────────────────────
// Le petit journal sur téléphone et tablette (Jonas, 30/12) : une vraie page de journal, sur tout l'écran, sans cadres :
// le grand titre du jour, puis de petits articles séparés par un trait. L'écriture s'agrandit et se réduit avec deux
// doigts (ou avec les deux A) ; la taille choisie reste sur l'appareil.
// ─────────────────────────────────────────────────────────────────────────
const TAILLE = "crm-journal-taille";
const CONSEIL = "crm-journal-doigts";
const MIN = 0.8;
const MAX = 2;
const lire = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const noter = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* non essentiel */
  }
};
const borne = (n: number) => Math.min(MAX, Math.max(MIN, n || 1));

/** L'écriture suit les deux doigts : la ligne qu'on regarde reste à sa place. Rien ne se redessine dans React pendant le geste. */
function useTaille() {
  const page = useRef<HTMLDivElement>(null);
  const taille = useRef(borne(Number(lire(TAILLE)) || 1));
  const [conseil, setConseil] = useState(() => !lire(CONSEIL));
  const regler = (n: number, y?: number) => {
    const p = page.current;
    if (!p) return;
    const avant = taille.current;
    taille.current = borne(n);
    if (taille.current === avant) return;
    const point = y ?? p.clientHeight / 3;
    const part = (p.scrollTop + point) / p.scrollHeight;
    p.style.setProperty("--j", String(taille.current));
    p.scrollTop = part * p.scrollHeight - point;
  };
  const garder = () => {
    noter(TAILLE, taille.current.toFixed(2));
    noter(CONSEIL, "1");
    setConseil(false);
  };
  useEffect(() => {
    const p = page.current;
    if (!p) return;
    p.style.setProperty("--j", String(taille.current));
    let depart = 0;
    let base = 1;
    const ecart = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const debut = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      depart = ecart(e.touches);
      base = taille.current;
    };
    const bouge = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !depart) return;
      e.preventDefault();
      regler((base * ecart(e.touches)) / depart, (e.touches[0].clientY + e.touches[1].clientY) / 2 - p.getBoundingClientRect().top);
    };
    const fin = (e: TouchEvent) => {
      if (!depart || e.touches.length > 1) return;
      depart = 0;
      garder();
    };
    // Safari agrandirait toute la page à la place de l'écriture.
    const safari = (e: Event) => e.preventDefault();
    p.addEventListener("touchstart", debut, { passive: true });
    p.addEventListener("touchmove", bouge, { passive: false });
    p.addEventListener("touchend", fin);
    p.addEventListener("touchcancel", fin);
    p.addEventListener("gesturestart", safari);
    return () => {
      p.removeEventListener("touchstart", debut);
      p.removeEventListener("touchmove", bouge);
      p.removeEventListener("touchend", fin);
      p.removeEventListener("touchcancel", fin);
      p.removeEventListener("gesturestart", safari);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pas = (n: number) => {
    vibrer();
    regler(taille.current + n);
    garder();
  };
  return { page, pas, conseil };
}

function Article({ a, une }: { a: NewsItem; une?: boolean }) {
  return (
    <article className={une ? "une" : ""}>
      {(a.category || a.importance === "haute") && (
        <p className="genre">
          {a.category}
          {a.importance === "haute" && <em>Important</em>}
        </p>
      )}
      {a.title && <h2>{a.title}</h2>}
      {a.summary && <p>{a.summary}</p>}
      {a.impact && (
        <p className="nous">
          <b>Pour nous</b> {a.impact}
        </p>
      )}
      {a.url && (
        <a href={a.url} target="_blank" rel="noopener noreferrer">
          {a.sourceName || "Lire la source"} <ExternalLink size={15} strokeWidth={2.2} />
        </a>
      )}
    </article>
  );
}

const jourDe = (d: NewsDay) => (d.date ?? d.id).slice(0, 10);
const enLettres = (ymd: string) => new Date(`${ymd}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase());

export default function JournalTel({ jours, erreur }: { jours: NewsDay[] | null; erreur: string }) {
  const { page, pas, conseil } = useTaille();
  const [n, setN] = useState(0);
  const d = jours?.[Math.min(n, jours.length - 1)];
  const aller = (i: number) => {
    vibrer();
    setN(i);
    page.current?.scrollTo({ top: 0 });
  };
  // Le plus important fait la une.
  const articles = useMemo(() => [...(d?.items ?? [])].sort((a, b) => Number(b.importance === "haute") - Number(a.importance === "haute")), [d]);
  const dernier = !!jours && n >= jours.length - 1;
  return (
    <div className="tel-journal" data-journal="" dir="ltr">
      <header>
        <RetourAccueil />
        <span />
        <button type="button" className="lettre" onClick={() => pas(-0.15)} aria-label="Réduire l'écriture">
          A
        </button>
        <button type="button" className="lettre grande" onClick={() => pas(0.15)} aria-label="Agrandir l'écriture">
          A
        </button>
      </header>
      <div className="papier" ref={page}>
        <div className="titre">
          <Dessin d="journal" />
          <h1>Le petit journal</h1>
        </div>
        {!!jours?.length && d && (
          <div className="date">
            <button type="button" onClick={() => aller(n + 1)} disabled={dernier} aria-label="Le journal d'avant">
              <ChevronLeft size={24} strokeWidth={2.2} />
            </button>
            <span>
              {enLettres(jourDe(d))}
              {jourDe(d) === ymdOf(aParis()) && <small>Aujourd'hui</small>}
            </span>
            <button type="button" onClick={() => aller(n - 1)} disabled={!n} aria-label="Le journal d'après">
              <ChevronRight size={24} strokeWidth={2.2} />
            </button>
          </div>
        )}
        {conseil && !!articles.length && <p className="doigts">Écartez deux doigts pour agrandir l'écriture.</p>}
        {erreur ? <p className="vide">{erreur}</p> : jours === null ? <Attente /> : !d && <p className="vide">Le premier journal arrive ce soir, vers 20 h.</p>}
        {d && (
          <div className="pages" key={d.id}>
            {(d.title || d.summary) && (
              <section className="edito">
                {d.title && <h2>{d.title}</h2>}
                {d.summary && <p>{d.summary}</p>}
              </section>
            )}
            {!articles.length && <p className="vide">Rien de nouveau ce jour-là.</p>}
            {articles.map((a, i) => (
              <Article key={i} a={a} une={!i} />
            ))}
          </div>
        )}
        {d && !dernier && (
          <button type="button" className="avant" onClick={() => aller(n + 1)}>
            Lire le journal d'avant
          </button>
        )}
      </div>
    </div>
  );
}
