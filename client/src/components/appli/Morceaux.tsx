import { memo, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { CalendarClock, Check, ChevronDown, ChevronRight, Clock } from "lucide-react";
import { aParis, ageLevel, dateEtiquette, statusInfo, telHref, type Lead } from "@/lib/crm";
import { couleurTel, estNeuve, nomCourt, teinte } from "@/lib/etiquetteTel";
import { rappelFait } from "@/components/appli/actions";
import { aRappelerLa, estPerdu, quandAppeler, rappelDu, type Appel } from "@/lib/fileAppel";
import { enBref } from "@/lib/essentielClient";
import { dateOfYmd, pasAvant, ymdOf } from "@/lib/rappel";
import { ouvrirClient } from "@/lib/ficheClient";
import { ouvrirFeuille } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// Les morceaux communs à tous les écrans de l'appli. Une carte par client (maquette « A1 » choisie par Jonas le 28/12) :
// en haut son nom et « Fiche », puis un trait, et deux cases séparées : son étiquette (on la touche pour la changer)
// et « Appeler ». WhatsApp est dans la fiche. Toute la partie du haut ouvre la fiche.
// ─────────────────────────────────────────────────────────────────────────

/** Combiné plein (Appeler). */
export const Combine = ({ taille = 17 }: { taille?: number }) => (
  <svg width={taille} height={taille} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M22 16.920v3a2 2 0 0 1-2.180 2 19.790 19.790 0 0 1-8.630-3.070 19.500 19.500 0 0 1-6-6 19.790 19.790 0 0 1-3.070-8.670A2 2 0 0 1 4.110 2h3a2 2 0 0 1 2 1.720 12.840 12.840 0 0 0 .7 2.810 2 2 0 0 1-.45 2.110L8.090 9.910a16 16 0 0 0 6 6l1.270-1.270a2 2 0 0 1 2.110-.45 12.840 12.840 0 0 0 2.810.7A2 2 0 0 1 22 16.920z" />
  </svg>
);

/** Logo WhatsApp d'une seule couleur. */
export const WhatsAppPlein = ({ taille = 27 }: { taille?: number }) => (
  <svg width={taille} height={taille} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path fillRule="evenodd" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2ZM8.6 7.3c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.4s1 2.8 1.200 3c.1.2 2 3.100 4.900 4.300 2.400.9 2.900.7 3.400.7.5 0 1.600-.7 1.900-1.300.2-.6.2-1.200.2-1.300-.1-.1-.3-.2-.6-.3l-1.900-.9c-.3-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.6.1-.3-.1-1.200-.5-2.300-1.400-.8-.8-1.400-1.700-1.500-2-.2-.3 0-.4.1-.6l.4-.5c.1-.1.2-.3.3-.5.1-.2 0-.4 0-.5l-.8-2Z" />
  </svg>
);

export const EtiquetteTel = ({ texte, hex, onClick, fleche, de }: { texte: string; hex?: string; onClick?: (bouton: Element) => void; /** Montre qu'on peut la changer (fiche). */ fleche?: boolean; de?: string }) => {
  const t = nomCourt(texte) || "Étiquette";
  return onClick ? (
    <button type="button" data-etiquette-client="" onClick={(e) => onClick(e.currentTarget)} aria-label={`Étiquette${de ? ` de ${de}` : ""} : ${texte || "aucune"}`} className="tel-et" data-neuve={estNeuve(texte) || undefined} style={teinte(texte ? hex : undefined)}>
      <span>{t}</span>
      {fleche && <ChevronDown size={13} strokeWidth={2.6} className="shrink-0" />}
    </button>
  ) : (
    <span className="tel-et" data-neuve={estNeuve(texte) || undefined} style={teinte(texte ? hex : undefined)}>
      <span>{t}</span>
    </span>
  );
};

const DAY = 86400000;
const ecart = (ymd: string, now = Date.now()) => Math.round((+dateOfYmd(ymd) - +dateOfYmd(ymdOf(aParis(now)))) / DAY);
const maj = (t: string) => t[0].toUpperCase() + t.slice(1);
/** « Aujourd'hui », « Demain », « Mardi 29 décembre ». */
export const jourLong = (ymd: string) => {
  const n = ecart(ymd);
  return n === 0 ? "Aujourd'hui" : n === 1 ? "Demain" : n === -1 ? "Hier" : maj(dateOfYmd(ymd).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }));
};
/** « Hier », « Demain », « Mar. 29 », « 12/01 ». */
export const jourCourt = (ymd: string) => {
  const n = ecart(ymd);
  if (n === 0) return "Auj.";
  if (n === 1) return "Demain";
  if (n === -1) return "Hier";
  const d = dateOfYmd(ymd);
  return Math.abs(n) > 13 ? d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }) : `${maj(d.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", ""))}. ${d.getDate()}`;
};
/** « dans 4 jours », à droite du nom d'un jour (rien pour aujourd'hui et demain). */
export const dansCombien = (ymd: string) => {
  const n = ecart(ymd);
  return n < 2 ? "" : n < 14 ? `dans ${n} jours` : `dans ${Math.round(n / 7)} semaines`;
};
export const ilya = (iso: string, now: number) => {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (!Number.isFinite(min)) return "";
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  if (min < 1440) return `il y a ${Math.floor(min / 60)} h`;
  const j = Math.floor(min / 1440);
  return j === 1 ? "hier" : j < 60 ? `il y a ${j} jours` : `il y a ${Math.round(j / 30)} mois`;
};
/** Quand l'appeler, en toutes lettres : sous le nom du client. */
export const phraseAppel = (a: Appel, now = Date.now()) => {
  if (a.quand === "libre") return a.neuf ? `reçu ${ilya(a.l.createdAt, now)}` : "";
  const j = jourLong(a.ymd).toLowerCase();
  const h = a.heure ? ` à ${a.heure}` : "";
  // Le client a choisi son heure lui-même, sur le site.
  if (a.neuf && a.quand !== "retard") return `rendez-vous ${j}${h}`;
  return a.quand === "retard" ? `en retard, ${ecart(a.ymd, now) === 0 ? `prévu${h}` : j + h}` : j + h;
};
/** Le moment du rappel en deux mots, à côté de l'étiquette : « Demain à 10:00 », « En retard ». */
const Moment = ({ a }: { a: Appel }) => (
  <span className={a.quand === "retard" ? "rouge" : a.quand === "auj" ? "vert" : ""}>{a.quand === "retard" ? "En retard" : `${a.quand === "auj" ? "Aujourd'hui" : jourCourt(a.ymd)}${a.heure ? ` à ${a.heure}` : ""}`}</span>
);

/** L'heure choisie par le client : on ne l'appelle pas avant. */
export const PasAvant = ({ l }: { l: Lead }) => {
  const t = pasAvant(l);
  return t ? (
    <span className="tel-pasavant" data-pas-avant={l.id}>
      <CalendarClock size={15} strokeWidth={2.4} />
      <span>{t}</span>
    </span>
  ) : null;
};

/** La case verte d'une carte : elle appelle, et ne fait que ça. */
export const BoutonAppel = ({ a, nom }: { a: Appel; nom?: string }) => {
  const tel = telHref(a.l.phone);
  return tel ? (
    <a href={tel} data-client={a.l.id} className={`tel-quand appel ${pasAvant(a.l) ? "attendre" : ""}`} aria-label={`Appeler ${nom || a.l.name || "ce client"}`}>
      <Combine taille={17} /> Appeler
    </a>
  ) : null;
};

/** Le client a été rappelé : un seul geste (Jonas, 28/12). */
export const BoutonRappele = ({ l, onFait }: { l: Lead; onFait?: () => void }) => {
  const [attend, setAttend] = useState(false);
  return (
    <button type="button" data-rappele={l.id} disabled={attend} className="tel-rappele" aria-label={`${l.name || "Ce client"} a été rappelé`} onClick={() => (setAttend(true), void rappelFait(l).then(() => (setAttend(false), onFait?.())))}>
      <i>
        <Check size={14} strokeWidth={3.4} />
      </i>
      Rappelé
    </button>
  );
};
export const EtiquetteDe = ({ l }: { l: Lead }) => {
  const s = statusInfo(l.status);
  return <EtiquetteTel texte={s.label} hex={couleurTel(s)} de={l.name} fleche onClick={(b) => ouvrirFeuille("etiquette", l.id, b)} />;
};

/** L'heure exacte, à gauche de la ligne (planning). Un rappel en retard d'un autre jour dit lequel. */
export const HeureAppel = ({ a }: { a: Appel }) => {
  const autreJour = a.quand === "retard" && ecart(a.ymd) !== 0;
  return (
    <span className={`tel-heure ${a.quand}`}>
      {autreJour && <small>{jourCourt(a.ymd)}</small>}
      {a.heure || (autreJour ? "" : <Clock size={20} strokeWidth={2} />)}
    </span>
  );
};
/** « Klein ? » reste sur la même ligne (espace insécable du français). */
const insecable = (t: ReactNode) => (typeof t === "string" ? t.replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0") : t);

/** La carte d'un client, la même dans tous les tableaux. `aller` : ce que fait le bouton à droite du nom ; `coin` le remplace. */
export const LigneTel = ({ nom, etiquette, infos, texte, rouge, gauche, droite, pied, coin, aller = "Fiche", nonLu, onOuvrir, ...reste }: { nom: string; etiquette?: ReactElement<{ onClick?: (b: Element) => void }>; infos?: ReactNode; texte?: ReactNode; rouge?: boolean; gauche?: ReactNode; droite?: ReactNode; /** Une ligne de plus en bas de la carte. */ pied?: ReactNode; coin?: ReactNode; aller?: string; nonLu?: boolean; onOuvrir?: () => void } & Record<`data-${string}`, string | undefined>) => {
  // Une bande de boutons seulement s'il y a quelque chose à y toucher ; sinon l'étiquette reste sous le nom.
  const bande = !!droite || !!etiquette?.props.onClick;
  return (
    <li className={`tel-l ${nonLu ? "non-lu" : ""}`} {...reste}>
      {onOuvrir && <button type="button" className="ouvre" onClick={onOuvrir} aria-label={`Ouvrir ${nom}`} />}
      <div className="qui">
        {gauche}
        <div>
          <b>{nom}</b>
          {((!bande && etiquette) || infos) && (
            <p>
              {!bande && etiquette}
              {infos && (typeof infos === "string" ? <span>{infos}</span> : infos)}
            </p>
          )}
          {texte && <span className={`txt ${rouge ? "rouge" : ""}`}>{insecable(texte)}</span>}
        </div>
        {coin ?? (onOuvrir && (
          <span aria-hidden className="tel-aller">
            {aller} <ChevronRight size={15} strokeWidth={2.4} />
          </span>
        ))}
      </div>
      {bande && (
        <div className="bande">
          {etiquette}
          {droite}
        </div>
      )}
      {pied && <div className="bande">{pied}</div>}
    </li>
  );
};

/** Depuis quand l'étiquette n'a pas bougé : orange à 6 jours, rouge à 15 (même règle que le tableau de l'ordinateur). */
const Depuis = ({ l }: { l: Lead }) => {
  if (l.status === "nouveau_lead") return <em>{ilya(l.createdAt, Date.now())}</em>;
  const t = dateEtiquette(l);
  const j = Number.isFinite(t) ? Math.floor((Date.now() - t) / DAY) : 0;
  if (j < 1) return null;
  const n = ageLevel(l);
  return <em className={n === "rouge" ? "rouge" : n === "orange" ? "orange" : ""}>depuis {j} j</em>;
};

/** Un client de Pac Pac. Redessiné seulement si sa fiche change : la liste reste fluide. */
export const LigneClient = memo(function LigneClient({ l, neuf = false, agenda, infos, texte, minute: _minute }: { l: Lead; neuf?: boolean; /** Planning : l'heure est à gauche. */ agenda?: boolean; infos?: string; texte?: string; /** Change chaque minute : l'heure d'un rappel vient de passer. */ minute?: number }) {
  const a = { ...quandAppeler(l), neuf };
  const bref = infos ? [l.city !== infos && l.city, infos].filter(Boolean).join(" · ") : enBref(l);
  return (
    <LigneTel
      data-client-ligne={l.id}
      data-lumiere={aRappelerLa(l) ? "" : undefined}
      pied={rappelDu(l) && !estPerdu(l) && !pasAvant(l) ? <BoutonRappele l={l} /> : undefined}
      nom={l.name || "Sans nom"}
      etiquette={<EtiquetteDe l={l} />}
      infos={
        <>
          {bref && <span>{bref}</span>}
          <Depuis l={l} />
        </>
      }
      texte={pasAvant(l) ? <PasAvant l={l} /> : texte ?? (a.quand === "libre" || agenda ? undefined : <Moment a={a} />)}
      gauche={agenda && a.quand !== "libre" ? <HeureAppel a={a} /> : undefined}
      droite={estPerdu(l) && a.quand === "libre" ? null : <BoutonAppel a={a} />}
      onOuvrir={() => ouvrirClient(l.id)}
    />
  );
});

export const Rien = ({ children, court }: { children: ReactNode; court?: boolean }) => <p className={`tel-rien ${court ? "court" : ""}`}>{children}</p>;

/** Titre d'une partie de la liste (un jour, « En retard »…) ; à droite, à qui sont ces appels. */
export const Section = ({ children, nombre, droite, jour, rouge }: { children: ReactNode; nombre?: number; droite?: ReactNode; jour?: string; rouge?: boolean }) => (
  <h2 className={`tel-section ${rouge ? "rouge" : ""}`} data-jour={jour}>
    <span>
      {children} {!!nombre && <small>{nombre}</small>}
    </span>
    {droite}
  </h2>
);

const PAS = 30;
/** Une longue liste : la suite arrive toute seule en descendant. */
export const ListeTel = <T,>({ liste, ligne, depart = PAS }: { liste: T[]; ligne: (x: T) => ReactNode; /** Combien de lignes dessiner tout de suite. */ depart?: number }) => {
  const [n, setN] = useState(depart);
  const fin = useRef<HTMLLIElement>(null);
  const reste = liste.length > n;
  useEffect(() => {
    if (!reste || !fin.current) return;
    const o = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setN((v) => v + PAS), { rootMargin: "900px" });
    o.observe(fin.current);
    return () => o.disconnect();
  }, [reste, n]);
  return (
    <ul className="tel-lignes">
      {liste.slice(0, n).map(ligne)}
      {reste && <li ref={fin} aria-hidden className="tel-suite" />}
    </ul>
  );
};
