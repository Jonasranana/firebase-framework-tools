import { startTransition, useCallback, useContext, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { EcranVisible } from "@/components/appli/Ecran";
import MontreGlisser, { aGlisse } from "@/components/appli/Glisser";
import { lireTel, majTel, useTel } from "@/lib/telephone";
import { FlecheRetour } from "@/components/appli/Morceaux";

// ─────────────────────────────────────────────────────────────────────────
// Écran à onglets de l'appli (modèle « P1 », Jonas, 28/12) : le nom de l'écran, puis ses onglets en boutons ; on glisse
// aussi le doigt de l'un à l'autre (défilement du téléphone, donc fluide). Sans titre (Clients), les onglets sont eux-mêmes
// le titre, en grand sur une ligne. Chaque onglet garde sa hauteur de lecture. Utilisé par Clients, Planning, Notifs, Menu,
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
  /** Le nom de l'écran. La flèche « retour » se met devant toute seule. */
  titre?: ReactNode;
  /** Bouton à droite (la loupe). */
  droite?: ReactNode;
  /** Sous les onglets, dans le bleu nuit (la semaine du planning). */
  sous?: ReactNode;
  /** À droite du nom de l'écran (« Toute l'équipe »). */
  aCote?: ReactNode;
  /** Posé par-dessus une autre page (Notifs, Menu). */
  couche?: boolean;
  /** La flèche « retour » de cet écran, au lieu de l'écran d'avant (une page ouverte par-dessus une autre). */
  onRetour?: () => void;
  /** Phrase montrée aux premières ouvertures, avec la page qui glisse toute seule : « Glissez pour voir… ». */
  montrer?: string;
  /** Clients : toucher le nom du groupe ouvert montre tous les groupes. */
  onTitre?: () => void;
};

const doux = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth") as ScrollBehavior;

export default function PagesTel({ nom, pages, page, onPage, titre, droite, sous, aCote, couche, montrer, onTitre, onRetour }: Props) {
  const cadre = useRef<HTMLDivElement>(null);
  const bande = useRef<HTMLDivElement>(null);
  const i = Math.max(0, pages.findIndex((p) => p.k === page));
  const actuel = useRef(i);
  actuel.current = i;
  const grand = titre === undefined; // Clients : les noms des groupes en grand, à la place du titre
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

  // Les onglets suivent le doigt : celui qu'on lit reste au milieu de la rangée.
  const places = useRef<number[]>([]);
  const suivre = useCallback(() => {
    const c = cadre.current;
    const b = bande.current;
    if (!c || !b) return;
    const l = b.children as unknown as HTMLElement[];
    const p = places.current;
    const x = Math.min(l.length - 1, Math.max(0, c.scrollLeft / (c.clientWidth || 1)));
    const n = Math.floor(x);
    if (grand) for (let k = 0; k < l.length; k++) l[k].style.setProperty("--o", String(1 - Math.min(1, Math.abs(x - k)) * 0.45));
    b.scrollLeft = (p[n] ?? 0) + ((p[n + 1] ?? p[n] ?? 0) - (p[n] ?? 0)) * (x - n);
  }, [grand]);

  const doigt = useRef(0);
  const mesurer = useCallback(() => {
    const b = bande.current;
    if (!b) return;
    places.current = Array.from(b.children as unknown as HTMLElement[], (e) => (grand ? e.offsetLeft - (b.children[0] as HTMLElement).offsetLeft : Math.max(0, e.offsetLeft - (b.clientWidth - e.offsetWidth) / 2)));
  }, [grand]);
  // La petite flèche suit l'onglet ouvert et change la largeur des noms : on mesure de nouveau.
  useLayoutEffect(() => {
    mesurer();
    suivre();
  }, [i, mesurer, suivre]);
  const placer = useCallback(() => {
    const c = cadre.current;
    if (!c) return;
    mesurer();
    c.scrollLeft = actuel.current * c.clientWidth;
    suivre();
  }, [mesurer, suivre]);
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
    if (n === i) return onTitre && Math.abs((cadre.current?.scrollLeft ?? 0) - n * (cadre.current?.clientWidth ?? 0)) < 2 ? onTitre() : remonter();
    cible.current = k;
    onPage(k);
    versPage(n);
    window.setTimeout(() => (cible.current = ""), 600);
  };

  // Toucher l'onglet déjà ouvert : retour en haut de la liste. Dans la barre du bas, une 2e fois : retour au premier onglet.
  const remonter = () => {
    cadre.current?.children[actuel.current]?.scrollTo({ top: 0, behavior: doux() });
  };
  const haut = useTel((e) => e.haut);
  const vuHaut = useRef(haut);
  useEffect(() => {
    if (vuHaut.current !== haut && visible) {
      if (actuel.current > 0 && (cadre.current?.children[actuel.current]?.scrollTop ?? 0) < 5) choisir(pages[0].k, 0);
      else queueMicrotask(remonter);
    }
    vuHaut.current = haut;
  }, [haut]);

  return (
    <div className={`tel-cadre ${couche ? "couche" : ""}`} dir="ltr" data-ecran={nom}>
      <header className="tel-haut">
        {titre !== undefined && (
          <div className="tel-titre">
            {!couche && <FlecheRetour onRetour={onRetour} />}
            {typeof titre === "string" ? <h1>{titre}</h1> : <div>{titre}</div>}
            {aCote}
            {droite}
          </div>
        )}
        {(titre === undefined || pages.length > 1) && (
          <div className="tel-rangee">
            {titre === undefined && <FlecheRetour />}
            <div ref={bande} role="tablist" aria-label={nom} className={`tel-onglets ${grand ? "grand" : pages.length < 4 ? "egal" : ""}`}>
              {pages.map((p, n) => (
                <button key={p.k} role="tab" data-onglet-page={p.k} aria-selected={n === i} onClick={() => choisir(p.k, n)}>
                  {p.t}
                  {!!p.n && <sup>{p.n}</sup>}
                  {onTitre && <ChevronDown size={17} strokeWidth={2.6} aria-hidden />}
                </button>
              ))}
            </div>
            {grand && i < pages.length - 1 && (
              <button type="button" tabIndex={-1} aria-label="Page suivante" onClick={() => choisir(pages[i + 1].k, i + 1)} className="tel-suivante">
                <ChevronRight size={19} strokeWidth={2.4} />
              </button>
            )}
            {grand && droite}
          </div>
        )}
        {sous}
      </header>
      <div ref={cadre} className="tel-pages" onScroll={(e) => e.target === e.currentTarget && defile()} onTouchStart={() => (main.current = true)} onTouchEnd={() => window.setTimeout(() => (main.current = false), 700)}>
        {pages.map((p, n) => (
          <section key={p.k} role="tabpanel" aria-label={p.t} aria-hidden={n !== i} data-page={p.k} className="tel-page">
            {p.tete}
            <div className="tel-blanc">{dessinees.current.has(p.k) && p.contenu()}</div>
          </section>
        ))}
      </div>
      {montrer && visible && i === 0 && pages.length > 1 && <MontreGlisser cadre={cadre} bande={bande} texte={montrer} />}
    </div>
  );
}
