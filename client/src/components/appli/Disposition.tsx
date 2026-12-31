import { createContext, Fragment, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as Doigt, type ReactNode } from "react";
import { Plus, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useRetour, vibrer } from "@/lib/telephone";

/**
 * L'accueil que chacun range à sa façon (Jonas, 30/12), comme les applis d'un iPhone : on appuie longtemps sur un bloc, tout
 * tremble ; on le glisse pour le déplacer, « − » le retire de l'accueil, l'autre bouton le met en ligne ou en carré.
 * « Modifier l'accueil », en bas, fait la même chose. Un bloc `enPlus` n'est pas là au départ : on l'ajoute si on veut.
 * « Terminer » pour finir. Gardé sur l'appareil. Tant qu'on n'a rien rangé, l'ordre d'origine suit l'heure.
 * « Appeler maintenant » se déplace et change de taille, mais ne se retire pas : on raterait un client.
 */
export type BlocAccueil = { cle: string; nom: string; ligne: boolean; fixe?: boolean; enPlus?: boolean; rendu: (ligne: boolean) => ReactNode };
type Rangement = { ordre: string[]; formes: Record<string, "ligne" | "carre">; retires: string[]; /** Blocs en plus que la personne a ajoutés. */ ajoutes?: string[] };
const CLE = "crm-accueil-rangement";
const RIEN: Rangement = { ordre: [], formes: {}, retires: [] };
const lire = (): Rangement => {
  try {
    const r = JSON.parse(localStorage.getItem(CLE) || "null");
    return r && Array.isArray(r.ordre) && Array.isArray(r.retires) ? { ...RIEN, ...r, formes: r.formes ?? {} } : RIEN;
  } catch {
    return RIEN;
  }
};

/** Dans un bloc : est-ce qu'on range l'accueil, et ses deux boutons. */
export const EnRangement = createContext<null | { forme: (cle: string) => "ligne" | "carre"; changer: (cle: string) => void; retirer: (cle: string) => void; fixe: (cle: string) => boolean }>(null);

/** Les blocs à leur place ; un bloc qui n'est pas là en ce moment (le journal le matin…) garde la sienne. */
function ranger(blocs: BlocAccueil[], r: Rangement) {
  if (!r.ordre.length) return blocs.map((b) => b.cle);
  const ordre = [...r.ordre];
  blocs.forEach((b, i) => {
    if (ordre.includes(b.cle)) return;
    const avant = blocs.slice(0, i).reverse().find((x) => ordre.includes(x.cle));
    ordre.splice(avant ? ordre.indexOf(avant.cle) + 1 : 0, 0, b.cle);
  });
  return ordre;
}

export default function GrilleAccueil({ blocs, visible }: { blocs: BlocAccueil[]; visible: boolean }) {
  const [r, setR] = useState(lire);
  const [range, setRange] = useState(false);
  const [pris, setPris] = useState("");
  const grille = useRef<HTMLDivElement>(null);
  const poser = useCallback((f: (r: Rangement) => Rangement) => setR((a) => {
    const n = f(a);
    try {
      localStorage.setItem(CLE, JSON.stringify(n));
    } catch {
      /* non essentiel */
    }
    return n;
  }), []);
  const finir = useCallback(() => (setRange(false), setPris("")), []);
  useEffect(() => {
    if (!visible) finir();
  }, [visible, finir]);

  const ordre = ranger(blocs, r);
  const la = new Map(blocs.map((b) => [b.cle, b]));
  const retire = (b: BlocAccueil) => !b.fixe && (r.retires.includes(b.cle) || (!!b.enPlus && !r.ajoutes?.includes(b.cle)));
  const vus = ordre.map((c) => la.get(c)).filter((b): b is BlocAccueil => !!b && !retire(b));
  const forme = (b: BlocAccueil) => r.formes[b.cle] ?? (b.ligne ? "ligne" : "carre");
  // Un carré resté seul prend toute la largeur, sauf si la personne l'a voulu carré.
  const carres = vus.filter((b) => forme(b) === "carre");
  const seul = carres.length % 2 && !r.formes[carres[carres.length - 1].cle] ? carres[carres.length - 1].cle : "";
  const enLigne = (b: BlocAccueil) => forme(b) === "ligne" || b.cle === seul;

  // Chaque changement glisse : on note où étaient les blocs, puis on les amène à leur nouvelle place.
  const places = useRef(new Map<string, { x: number; y: number }>());
  const signe = vus.map((b) => b.cle + enLigne(b)).join("|");
  useLayoutEffect(() => {
    const g = grille.current;
    if (!g) return;
    const n = new Map<string, { x: number; y: number }>();
    g.querySelectorAll<HTMLElement>(":scope > [data-bloc]").forEach((e) => {
      const c = e.dataset.bloc!;
      const p = { x: e.offsetLeft, y: e.offsetTop };
      const a = places.current.get(c);
      n.set(c, p);
      if (range && a && c !== pris && (a.x !== p.x || a.y !== p.y) && !window.matchMedia("(prefers-reduced-motion: reduce)").matches)
        e.animate([{ translate: `${a.x - p.x}px ${a.y - p.y}px` }, { translate: "0 0" }], { duration: 220, easing: "cubic-bezier(.22,.8,.3,1)" });
    });
    places.current = n;
  }, [signe, range, pris]);

  // ── Le doigt : appui long pour commencer, puis le bloc le suit. ──
  const doigt = useRef<{ cle: string; id: number; x: number; y: number; dx: number; dy: number; attente?: number; suit: boolean; sur: string } | null>(null);
  const element = (c: string) => grille.current?.querySelector<HTMLElement>(`:scope > [data-bloc="${c}"]`) ?? null;
  const suivre = useCallback(() => {
    const d = doigt.current;
    const g = grille.current;
    if (!d?.suit || !g) return;
    const e = g.querySelector<HTMLElement>(`:scope > [data-bloc="${d.cle}"]`);
    if (!e) return;
    const b = g.getBoundingClientRect();
    e.style.translate = `${d.x - b.left - e.offsetLeft - d.dx}px ${d.y - b.top - e.offsetTop - d.dy}px`;
  }, []);
  useLayoutEffect(suivre, [signe, pris, suivre]);
  const attraper = () => {
    const d = doigt.current;
    const e = d && element(d.cle);
    const b = grille.current?.getBoundingClientRect();
    if (!d || !e || !b) return;
    d.dx = d.x - b.left - e.offsetLeft;
    d.dy = d.y - b.top - e.offsetTop;
    d.suit = true;
    setPris(d.cle);
  };
  const lacher = () => {
    const d = doigt.current;
    doigt.current = null;
    if (!d) return;
    window.clearTimeout(d.attente);
    const e = element(d.cle);
    if (d.suit && e) {
      const t = e.style.translate;
      e.style.translate = "";
      if (t) e.animate([{ translate: t }, { translate: "0 0" }], { duration: 180, easing: "ease-out" });
    }
    setPris("");
  };
  const baisse = (ev: Doigt<HTMLDivElement>) => {
    if (!ev.isPrimary || (ev.target as Element).closest(".outil")) return;
    const e = (ev.target as Element).closest<HTMLElement>("[data-bloc]");
    if (!e || e.parentElement !== grille.current) return;
    const d = { cle: e.dataset.bloc!, id: ev.pointerId, x: ev.clientX, y: ev.clientY, dx: 0, dy: 0, suit: false, sur: "", attente: 0 };
    doigt.current = d;
    d.attente = window.setTimeout(() => {
      if (doigt.current !== d) return;
      vibrer(18);
      setRange(true);
      attraper();
    }, range ? 90 : 480);
  };
  const bouge = (ev: Doigt<HTMLDivElement>) => {
    const d = doigt.current;
    if (!d || ev.pointerId !== d.id) return;
    const loin = Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 9;
    if (!d.suit) {
      if (!loin) return;
      if (!range) return lacher(); // il fait défiler la page
      window.clearTimeout(d.attente);
      attraper();
    }
    d.x = ev.clientX;
    d.y = ev.clientY;
    suivre();
    const g = grille.current!;
    const b = g.getBoundingClientRect();
    const [x, y] = [d.x - b.left, d.y - b.top];
    const sur = Array.from(g.querySelectorAll<HTMLElement>(":scope > [data-bloc]")).find((e) => x > e.offsetLeft && x < e.offsetLeft + e.offsetWidth && y > e.offsetTop && y < e.offsetTop + e.offsetHeight)?.dataset.bloc ?? "";
    if (!sur || sur === d.cle || sur === d.sur) return void (sur === d.cle && (d.sur = ""));
    d.sur = sur;
    vibrer();
    const o = ordre.filter((c) => c !== d.cle);
    o.splice(o.indexOf(sur) + (ordre.indexOf(d.cle) < ordre.indexOf(sur) ? 1 : 0), 0, d.cle);
    poser((a) => ({ ...a, ordre: o }));
  };
  // Pendant qu'on tient un bloc, la page ne défile pas sous le doigt ; en haut ou en bas de l'écran, elle avance toute seule.
  useEffect(() => {
    const g = grille.current;
    if (!g) return;
    const stop = (e: TouchEvent) => doigt.current?.suit && e.cancelable && e.preventDefault();
    g.addEventListener("touchmove", stop, { passive: false });
    return () => g.removeEventListener("touchmove", stop);
  }, []);
  useEffect(() => {
    if (!pris) return;
    const t = window.setInterval(() => {
      const d = doigt.current;
      if (!d?.suit) return;
      const v = d.y < 90 ? -7 : d.y > window.innerHeight - 130 ? 7 : 0;
      if (!v) return;
      let e: HTMLElement | null = grille.current;
      while (e && !(e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement;
      (e ?? window).scrollBy(0, v);
      suivre();
    }, 16);
    return () => window.clearInterval(t);
  }, [pris, suivre]);

  const figer = (a: Rangement): Rangement => ({ ...a, ordre: a.ordre.length ? a.ordre : ordre });
  const outils = useMemo(
    () =>
      range
        ? {
            forme: (c: string) => (vus.some((b) => b.cle === c && enLigne(b)) ? ("ligne" as const) : ("carre" as const)),
            changer: (c: string) => (vibrer(), poser((a) => ({ ...figer(a), formes: { ...a.formes, [c]: vus.some((b) => b.cle === c && enLigne(b)) ? "carre" : "ligne" } }))),
            retirer: (c: string) => (vibrer(), poser((a) => ({ ...figer(a), retires: [...a.retires.filter((x) => x !== c), c], ajoutes: a.ajoutes?.filter((x) => x !== c) }))),
            fixe: (c: string) => !!la.get(c)?.fixe,
          }
        : null,
    [range, signe, poser], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const absents = blocs.filter(retire);
  const change = r.ordre.length > 0 || r.retires.length > 0 || !!r.ajoutes?.length || Object.keys(r.formes).length > 0;

  return (
    <EnRangement.Provider value={outils}>
      <div
        ref={grille}
        className={`tel-jourpage tel-acc ${range ? "range" : ""}`}
        data-rangement={range ? "" : undefined}
        data-pris={pris || undefined}
        onPointerDown={baisse}
        onPointerMove={bouge}
        onPointerUp={lacher}
        onPointerCancel={lacher}
        onContextMenu={(e) => (e.target as Element).closest("[data-bloc]") && e.preventDefault()}
      >
        {pris && <style>{`.tel-jourpage > [data-bloc="${pris}"] { z-index: 5; animation: none; scale: 1.04; }`}</style>}
        {vus.map((b) => (
          <Fragment key={b.cle}>{b.rendu(enLigne(b))}</Fragment>
        ))}
        {!range && (
          <button type="button" className="tel-modifier" data-modifier-accueil="" onClick={() => (vibrer(), setRange(true))}>
            <SlidersHorizontal size={19} strokeWidth={2.1} aria-hidden /> Modifier l'accueil
          </button>
        )}
        {range && (
          <section className="tel-remettre">
            <p>{absents.length ? "Touchez pour ajouter à l'accueil." : "Glissez un bloc pour le déplacer."}</p>
            <div>
              {absents.map((b) => (
                <button key={b.cle} type="button" data-remettre={b.cle} onClick={() => (vibrer(), poser((a) => ({ ...a, retires: a.retires.filter((x) => x !== b.cle), ajoutes: b.enPlus ? [...(a.ajoutes ?? []), b.cle] : a.ajoutes })))}>
                  <Plus size={18} strokeWidth={2.4} aria-hidden />
                  {b.nom}
                </button>
              ))}
              {change && (
                <button type="button" className="debut" data-remettre-tout="" onClick={() => (vibrer(), poser(() => RIEN))}>
                  <RotateCcw size={16} strokeWidth={2.3} aria-hidden />
                  Comme au début
                </button>
              )}
            </div>
          </section>
        )}
      </div>
      {range && <Terminer onFermer={finir} />}
    </EnRangement.Provider>
  );
}

function Terminer({ onFermer }: { onFermer: () => void }) {
  useRetour(true, onFermer);
  return (
    <button type="button" className="tel-terminer" data-terminer="" onClick={() => (vibrer(), onFermer())}>
      Terminer
    </button>
  );
}
