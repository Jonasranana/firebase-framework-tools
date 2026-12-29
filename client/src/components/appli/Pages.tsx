import { startTransition, useCallback, useContext, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { EcranVisible } from "@/components/appli/Ecran";
import MontreGlisser, { aGlisse } from "@/components/appli/Glisser";
import { lireTel, majTel, reculer, useTel } from "@/lib/telephone";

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
  /** Le nom de l'écran. La flèche « retour » se met devant toute seule dès qu'on vient d'un autre écran. */
  titre?: ReactNode;
  /** Bouton à droite (la loupe). */
  droite?: ReactNode;
  /** Sous les onglets, dans le bleu nuit (la semaine du planning). */
  sous?: ReactNode;
  /** À droite du nom de l'écran (« Toute l'équipe »). */
  aCote?: ReactNode;
  /** Posé par-dessus une autre page (Notifs, Menu). */
  couche?: boolean;
  /** Phrase montrée aux premières ouvertures, avec la page qui glisse toute seule : « Glissez pour voir… ». */
  montrer?: string;
  /**
   * Les pages montrent plusieurs groupes l'un sous l'autre (`data-groupe`) : l'onglet suit celui qu'on lit. `rang` : la
   * ligne lue dans ce groupe. `null` : retour au début d'un onglet.
   */
  onLire?: (k: string, rang: number | null) => void;
  /** Clients : toucher le nom du groupe ouvert montre tous les groupes. */
  onTitre?: () => void;
};

const doux = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth") as ScrollBehavior;

export default function PagesTel({ nom, pages, page, onPage, titre, droite, sous, aCote, couche, montrer, onLire, onTitre }: Props) {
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
  const recul = useTel((e) => e.recul > 0);
  const fleche = recul && (
    <button type="button" onClick={reculer} aria-label="Retour" className="tel-retour">
      <ChevronLeft size={27} strokeWidth={2.2} />
    </button>
  );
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

  // ── L'onglet suit la lecture. En descendant, le nom du groupe lu s'éclaire tout de suite ; dès que la page s'arrête, elle
  // devient celle de ce groupe, exactement au même endroit : glisser à gauche ou à droite part alors du groupe qu'on lit. ──
  const pose = useRef(false); // un doigt touche la page
  const attend = useRef(0);
  const lire = (p: HTMLElement, n: number) => {
    if (n !== actuel.current) return;
    const c = cadre.current;
    const b = bande.current;
    if (!c || !b || Math.abs(c.scrollLeft - n * c.clientWidth) > 1) return;
    const haut = p.getBoundingClientRect().top + 2;
    let lu = "";
    for (const g of Array.from(p.querySelectorAll<HTMLElement>("[data-groupe]"))) {
      if (g.getBoundingClientRect().top > haut) break;
      lu = g.dataset.groupe ?? "";
    }
    const m = pages.findIndex((x) => x.k === lu);
    const vise = m < 0 ? n : m;
    if (eclaire.current !== vise) {
      eclaire.current = vise;
      Array.from(b.children as unknown as HTMLElement[]).forEach((e, k) => e.style.setProperty("--o", k === vise ? "1" : ".55"));
      b.scrollTo({ left: places.current[vise] ?? 0, behavior: doux() });
    }
    window.clearTimeout(attend.current);
    if (vise !== n) attend.current = window.setTimeout(() => (pose.current ? undefined : changer(p, lu)), 200);
  };
  const eclaire = useRef(i);
  useEffect(() => {
    eclaire.current = i;
  }, [i]);
  const onLireRef = useRef(onLire);
  onLireRef.current = onLire;
  const clesRef = useRef<string[]>([]);
  clesRef.current = pages.map((p) => p.k);
  const changer = (p: HTMLElement, k: string) => {
    const c = cadre.current;
    if (!c || !p.isConnected || Math.abs(c.scrollLeft - actuel.current * c.clientWidth) > 1) return;
    const lignes = Array.from(p.querySelectorAll<HTMLElement>(".tel-lignes > li"));
    const debut = lignes.findIndex((e) => e.dataset.groupe === k);
    const haut = p.getBoundingClientRect().top;
    // Repère : la première ligne visible du groupe. Elle doit rester au pixel près au même endroit.
    const vue = lignes.findIndex((e, x) => x > debut && e.getBoundingClientRect().bottom > haut + 50);
    if (debut < 0 || vue < 0) return;
    const place = lignes[vue].getBoundingClientRect().top;
    const rang = vue - debut;
    flushSync(() => onLireRef.current?.(k, rang));
    const n = clesRef.current.indexOf(k);
    const s = c.children[n] as HTMLElement | undefined;
    const l = s ? Array.from(s.querySelectorAll<HTMLElement>(".tel-lignes > li")) : [];
    const r = l[l.findIndex((e) => e.dataset.groupe === k) + rang];
    if (!s || !r) return;
    const caler = () => {
      const d = r.getBoundingClientRect().top - place;
      if (Math.abs(d) >= 0.5) s.scrollTop += d;
    };
    caler();
    caler();
    c.scrollLeft = n * c.clientWidth;
    // Les cartes autour viennent d'être dessinées pour de vrai : on rattrape les quelques points d'écart avant l'affichage.
    const y = () => Math.abs(c.scrollLeft - n * c.clientWidth) < 1 && !pose.current;
    requestAnimationFrame(() => y() && (caler(), requestAnimationFrame(() => y() && caler())));
    for (const e of Array.from(c.children)) if (e !== s) e.scrollTop = 0;
  };
  useEffect(() => () => window.clearTimeout(attend.current), []);

  const doigt = useRef(0);
  const placer = useCallback(() => {
    const c = cadre.current;
    const b = bande.current;
    if (!c || !b) return;
    places.current = Array.from(b.children as unknown as HTMLElement[], (e) => (grand ? e.offsetLeft - (b.children[0] as HTMLElement).offsetLeft : Math.max(0, e.offsetLeft - (b.clientWidth - e.offsetWidth) / 2)));
    c.scrollLeft = actuel.current * c.clientWidth;
    suivre();
  }, [suivre, grand]);
  // Au départ, quand la liste des onglets change ou quand le téléphone tourne : on reste sur le même onglet.
  useLayoutEffect(placer, [placer, cles, recul]);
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
    window.clearTimeout(attend.current);
    if (onLire) flushSync(() => onLire(pages[actuel.current].k, null));
    cadre.current?.children[actuel.current]?.scrollTo({ top: 0, behavior: doux() });
  };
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
            {fleche}
            {typeof titre === "string" ? <h1>{titre}</h1> : <div>{titre}</div>}
            {aCote}
            {droite}
          </div>
        )}
        {(titre === undefined || pages.length > 1) && (
          <div className="tel-rangee">
            {grand && fleche}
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
      <div ref={cadre} className="tel-pages" onScroll={(e) => e.target === e.currentTarget && defile()} onTouchStart={() => (main.current = pose.current = true)} onTouchCancel={() => (pose.current = false)} onTouchEnd={() => {
          pose.current = false;
          window.setTimeout(() => (main.current = false), 700);
          // Le doigt s'est levé sans élan : la page est déjà arrêtée.
          const p = cadre.current?.children[actuel.current] as HTMLElement | undefined;
          if (onLire && p) lire(p, actuel.current);
        }}>
        {pages.map((p, n) => (
          <section key={p.k} role="tabpanel" aria-label={p.t} aria-hidden={n !== i} data-page={p.k} className="tel-page" onScroll={onLire && ((e) => e.target === e.currentTarget && lire(e.currentTarget, n))}>
            {p.tete}
            <div className="tel-blanc">{dessinees.current.has(p.k) && p.contenu()}</div>
          </section>
        ))}
      </div>
      {montrer && visible && i === 0 && pages.length > 1 && <MontreGlisser cadre={cadre} bande={bande} texte={montrer} />}
    </div>
  );
}
