import { startTransition, useCallback, useContext, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { EcranVisible } from "@/components/appli/Ecran";
import MontreGlisser, { aGlisse } from "@/components/appli/Glisser";
import { lireTel, majTel, useTel } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// Écran à onglets de l'appli : les onglets sont le titre, et on glisse le doigt de l'un à l'autre (défilement du
// téléphone, donc fluide). Chaque onglet garde sa hauteur de lecture. Utilisé par Clients, Planning, Notifs, Menu,
// PRAIMY, BETS et les tableaux ajoutés : à réutiliser pour tout nouvel écran à onglets.
// ─────────────────────────────────────────────────────────────────────────
export type PageTel = {
  k: string;
  t: string;
  n?: number;
  /** Zone bleu nuit au-dessus de la feuille blanche (le client à appeler, un grand chiffre…). */
  tete?: ReactNode;
  /** Dessiné seulement quand l'onglet est affiché, ou juste à côté. */
  contenu: () => ReactNode;
};

type Props = {
  /** Lu par les lecteurs d'écran. */
  nom: string;
  pages: PageTel[];
  page: string;
  onPage: (k: string) => void;
  /** Écran ouvert depuis le menu : son nom au milieu, et le retour à gauche. */
  titre?: ReactNode;
  onRetour?: () => void;
  /** Bouton à droite (la loupe). */
  droite?: ReactNode;
  /** Sous les onglets, dans le bleu nuit (la semaine du planning). */
  sous?: ReactNode;
  /** Posé par-dessus une autre page (Notifs, Menu). */
  couche?: boolean;
  /** Phrase montrée aux premières ouvertures, avec la page qui glisse toute seule : « Glissez pour voir… ». */
  montrer?: string;
  /** Une page a défilé de haut en bas. */
  onDefile?: (page: HTMLElement) => void;
};

const doux = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth") as ScrollBehavior;

export default function PagesTel({ nom, pages, page, onPage, titre, onRetour, droite, sous, couche, montrer, onDefile }: Props) {
  const cadre = useRef<HTMLDivElement>(null);
  const bande = useRef<HTMLDivElement>(null);
  const i = Math.max(0, pages.findIndex((p) => p.k === page));
  const actuel = useRef(i);
  actuel.current = i;
  const cles = pages.map((p) => p.k).join("|");
  const dessinees = useRef(new Set<string>());
  for (const n of [i - 1, i, i + 1]) if (pages[n]) dessinees.current.add(pages[n].k);

  // Cet écran a son propre haut : celui des pages simples se cache (AppliTelephone). Gardé prêt derrière un autre, il ne compte pas.
  const visible = useContext(EcranVisible);
  useLayoutEffect(() => {
    if (couche || !visible) return;
    majTel({ pages: lireTel().pages + 1 });
    return () => majTel({ pages: lireTel().pages - 1 });
  }, [couche, visible]);

  // Les onglets suivent le doigt : le nom choisi se range à gauche, les autres s'estompent.
  const places = useRef<number[]>([]);
  const suivre = useCallback(() => {
    const c = cadre.current;
    const b = bande.current;
    if (!c || !b) return;
    const l = b.children as unknown as HTMLElement[];
    const p = places.current;
    const x = Math.min(l.length - 1, Math.max(0, c.scrollLeft / (c.clientWidth || 1)));
    const n = Math.floor(x);
    b.scrollLeft = (p[n] ?? 0) + ((p[n + 1] ?? p[n] ?? 0) - (p[n] ?? 0)) * (x - n);
    for (let k = 0; k < l.length; k++) l[k].style.setProperty("--o", String(1 - Math.min(1, Math.abs(x - k)) * 0.45));
  }, []);

  const doigt = useRef(0);
  const placer = useCallback(() => {
    const c = cadre.current;
    const b = bande.current;
    if (!c || !b) return;
    places.current = Array.from(b.children as unknown as HTMLElement[], (e) => e.offsetLeft - 20);
    c.scrollLeft = actuel.current * c.clientWidth;
    suivre();
  }, [suivre]);
  // Au départ, quand la liste des onglets change ou quand le téléphone tourne : on reste sur le même onglet.
  useLayoutEffect(placer, [placer, cles]);
  useEffect(() => {
    const o = new ResizeObserver(placer);
    if (cadre.current) o.observe(cadre.current);
    document.fonts?.ready.then(placer).catch(() => {});
    return () => o.disconnect();
  }, [placer]);

  const versPage = useCallback((n: number) => {
    const c = cadre.current;
    if (!c) return;
    const x = c.scrollLeft / (c.clientWidth || 1);
    if (Math.abs(x - n) < 0.02) return;
    // Loin : on se place juste à côté, puis on glisse d'un seul cran.
    if (Math.abs(x - n) > 1.5) c.scrollLeft = (n - Math.sign(n - x)) * c.clientWidth;
    c.scrollTo({ left: n * c.clientWidth, behavior: doux() });
  }, []);
  // Onglet choisi ailleurs (recherche, bouton) : on y va. Pendant un glissement du doigt, c'est lui qui décide.
  useEffect(() => {
    if (Date.now() - doigt.current > 260) versPage(i);
  }, [i, versPage]);

  const defile = () => {
    suivre();
    const c = cadre.current;
    if (!c) return;
    doigt.current = Date.now();
    const n = Math.round(c.scrollLeft / (c.clientWidth || 1));
    const k = pages[n]?.k;
    if (k && n !== actuel.current && !(cible.current && cible.current !== k)) {
      if (!cible.current && main.current) aGlisse();
      cible.current = "";
      startTransition(() => onPage(k));
    }
  };
  const cible = useRef("");
  const main = useRef(false); // le doigt est sur la page : c'est la personne qui glisse, pas l'appli
  const choisir = (k: string, n: number) => {
    if (n === i) return remonter();
    cible.current = k;
    onPage(k);
    versPage(n);
    window.setTimeout(() => (cible.current = ""), 600);
  };

  // Toucher l'onglet déjà ouvert : retour en haut de la liste. Dans la barre du bas, une 2e fois : retour au premier onglet.
  const remonter = () => cadre.current?.children[actuel.current]?.scrollTo({ top: 0, behavior: doux() });
  const haut = useTel((e) => e.haut);
  const vuHaut = useRef(haut);
  useEffect(() => {
    if (vuHaut.current !== haut && visible) {
      if (actuel.current > 0 && (cadre.current?.children[actuel.current]?.scrollTop ?? 0) < 5) choisir(pages[0].k, 0);
      else remonter();
    }
    vuHaut.current = haut;
  }, [haut]);

  return (
    <div className={`tel-cadre ${couche ? "couche" : ""}`} dir="ltr" data-ecran={nom}>
      <header className="tel-haut">
        {titre !== undefined && (
          <div className="tel-titre">
            {onRetour ? (
              <button onClick={onRetour} aria-label="Retour" className="tel-rond">
                <ChevronLeft size={27} strokeWidth={2.2} />
              </button>
            ) : (
              <span className="tel-rond" />
            )}
            {typeof titre === "string" ? <h1>{titre}</h1> : <div>{titre}</div>}
            {droite ?? <span className="tel-rond" />}
          </div>
        )}
        {(titre === undefined || pages.length > 1) && (
          <div ref={bande} role="tablist" aria-label={nom} className={`tel-onglets ${titre === undefined && droite ? "loupe" : ""}`}>
            {pages.map((p, n) => (
              <button key={p.k} role="tab" data-onglet-page={p.k} aria-selected={n === i} onClick={() => choisir(p.k, n)}>
                {p.t}
                {!!p.n && <sup>{p.n}</sup>}
              </button>
            ))}
          </div>
        )}
        {/* Il y a une page à droite : on peut glisser, ou toucher la flèche. */}
        {titre === undefined && pages.length > 1 && (
          <button type="button" tabIndex={-1} aria-hidden={i === pages.length - 1} aria-label="Page suivante" onClick={() => pages[i + 1] && choisir(pages[i + 1].k, i + 1)} className={`tel-suivante ${i === pages.length - 1 ? "fini" : ""} ${droite ? "loupe" : ""}`}>
            <ChevronRight size={19} strokeWidth={2.4} />
          </button>
        )}
        {titre === undefined && droite && <div className="tel-loupe">{droite}</div>}
        {sous}
        <i aria-hidden className="tel-coins" />
      </header>
      <div ref={cadre} className="tel-pages" onScroll={(e) => e.target === e.currentTarget && defile()} onTouchStart={() => (main.current = true)} onTouchEnd={() => window.setTimeout(() => (main.current = false), 700)}>
        {pages.map((p, n) => (
          <section key={p.k} role="tabpanel" aria-label={p.t} aria-hidden={n !== i} data-page={p.k} className="tel-page" onScroll={onDefile && ((e) => e.target === e.currentTarget && n === i && onDefile(e.currentTarget))}>
            {p.tete}
            <div className="tel-blanc">{dessinees.current.has(p.k) && p.contenu()}</div>
          </section>
        ))}
      </div>
      {montrer && visible && i === 0 && pages.length > 1 && <MontreGlisser cadre={cadre} bande={bande} texte={montrer} />}
    </div>
  );
}
