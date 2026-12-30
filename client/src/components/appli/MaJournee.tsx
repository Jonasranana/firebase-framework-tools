import { memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlarmClock, BriefcaseBusiness, CalendarDays, Check, ChevronDown, ChevronRight, ExternalLink, Euro, FolderOpen, Lightbulb, Megaphone, PhoneCall, Zap, type LucideIcon } from "lucide-react";
import Ciel from "@/components/appli/Ciel";
import { BoutonChercher } from "@/components/appli/Chercher";
import { EcranVisible } from "@/components/appli/Ecran";
import { LogoClaudio } from "@/components/appli/Logos";
import { Combine, WhatsAppPlein } from "@/components/appli/Morceaux";
import { noterMot, tacheFaite } from "@/components/appli/actions";
import JeMenOccupe from "@/components/appli/JeMenOccupe";
import { prisPar } from "@/lib/prisEnCharge";
import { ASSISTANT, enAttente } from "@/lib/assistant";
import { chantiersDe } from "@/lib/agendaChantiers";
import { appelsDepuis } from "@/lib/bilanAppels";
import { aParis, NEWS_VIEWERS, telHref, type Lead } from "@/lib/crm";
import { crmFirestore } from "@/lib/crmDb";
import { memberName, useTeam } from "@/lib/crmTeam";
import { DEMO } from "@/lib/demo";
import { enBref } from "@/lib/essentielClient";
import { teinte } from "@/lib/etiquetteTel";
import { allerPage, ouvrirClient } from "@/lib/ficheClient";
import { moiDans, nouveauxLeads, quandAppeler, quiAppelle } from "@/lib/fileAppel";
import { useGarde } from "@/lib/garde";
import { dansListe, estSigne } from "@/lib/listesCarole";
import { conseilsPour, enCeMoment, FAIT, faitsDuJour, heuresDAppel, ilYa, tachesDe, type Tache, type Urgent } from "@/lib/maJournee";
import { PAGE_TITLES } from "@/lib/menuCrm";
import type { MetaJour } from "@/lib/metaExport";
import { aWhatsApp, lienMot, motsPour, type CleMot } from "@/lib/motsWhatsApp";
import { estJonas } from "@/lib/pagesCrm";
import { ymdOf } from "@/lib/rappel";
import { lireTel, majTel, ouvrirFeuille, useTel, vibrer } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// « Ma journée » (Jonas, 30/12) : le ciel et trois nombres, puis un seul client, le plus utile maintenant, puis quelques
// lignes à toucher. Peu de choses à la fois (« trop d'informations d'un coup ») : le détail s'ouvre quand on le demande. Chaque bouton met le CRM à jour : « C'est fait » demande ce que le client a répondu (son étiquette
// change), « Plus tard » pose un rappel dans sa fiche. La carte suivante arrive toute seule. Le calcul est dans
// lib/maJournee.ts. Jonas voit en plus l'entreprise et ce qu'on peut améliorer dans l'appli ; les autres, un conseil tiré
// de leurs propres appels.
// ─────────────────────────────────────────────────────────────────────────
const PRAIMY = "https://portail.praimy.fr";

/** Petit carré qu'on touche : une icône, un nombre, un mot (Jonas, 30/12 : « des petits blocs carrés, jolis, qu'on puisse choisir »). */
const Tuile = ({ I, hex, n, t, onClick, actif, cle }: { I: LucideIcon; hex: string; n: ReactNode; t: string; onClick?: () => void; actif?: boolean; cle: string }) => {
  const dedans = (
    <>
      <i className="tel-pastille" style={teinte(hex)}>
        <I size={18} strokeWidth={2.2} />
      </i>
      <b>{n}</b>
      <span>{t}</span>
    </>
  );
  return onClick ? (
    <button type="button" data-ligne-jour={cle} aria-pressed={actif} onClick={onClick}>
      {dedans}
    </button>
  ) : (
    <div data-ligne-jour={cle}>{dedans}</div>
  );
};

/** Une ligne simple : une icône, un nom, ce qu'il faut savoir. Le détail s'ouvre quand on la touche. */
const Rang = ({ I, hex, t, sous, rouge, ouvert, onClick, cle }: { I: LucideIcon | typeof LogoClaudio; hex: string; t: string; sous: string; rouge?: boolean; ouvert?: boolean; onClick: () => void; cle: string }) => (
  <button type="button" className="tel-jourrang" data-rang={cle} aria-expanded={ouvert} onClick={() => (vibrer(), onClick())}>
    <i className="tel-pastille" style={teinte(hex)}>
      <I size={19} strokeWidth={2.2} />
    </i>
    <span>
      <b>{t}</b>
      <small className={rouge ? "rouge" : ""}>{sous}</small>
    </span>
    {ouvert === undefined ? <ChevronRight size={19} strokeWidth={2.2} /> : <ChevronDown size={19} strokeWidth={2.2} className={ouvert ? "haut" : ""} />}
  </button>
);

function Carte({ t, email, aQui, onPasser }: { t: Tache; email: string; aQui: string; onPasser: () => void }) {
  const { l } = t;
  const tel = telHref(l.phone);
  const cle: CleMot | "" = t.type === "papiers" ? "documents" : t.type === "avis" ? "avis" : "";
  const mot = cle && aWhatsApp(l.phone) ? motsPour(l).find((m) => m.k === cle) : undefined;
  const fait = () => (t.type === "appel" || t.type === "relance" ? ouvrirFeuille("apres", l.id) : void tacheFaite(l, FAIT[t.type], email));
  const [conseil, setConseil] = useState(false);
  return (
    <article className="tel-bloc tel-jourcarte" data-tache={t.type} data-tache-client={l.id}>
      <button type="button" className="nom" data-voir-fiche="" onClick={() => ouvrirClient(l.id)} aria-label={`Ouvrir la fiche de ${l.name || "ce client"}`}>
        <span>
          <em className={t.presse ? "presse" : ""}>{t.titre}</em>
          <b>{l.name || "Sans nom"}</b>
          <small>{[enBref(l), aQui].filter(Boolean).join(" · ")}</small>
        </span>
        <span className="fiche">
          Fiche <ChevronRight size={17} strokeWidth={2.4} />
        </span>
      </button>
      <p>{t.pourquoi}</p>
      {mot ? (
        <a href={lienMot(l, mot)} target="_blank" rel="noreferrer" data-jour-action="whatsapp" onClick={() => void noterMot(l, mot, email)} className="grand vert">
          <WhatsAppPlein taille={23} /> Écrire sur WhatsApp
        </a>
      ) : t.type === "devis" ? (
        <a href={PRAIMY} target="_blank" rel="noreferrer" data-jour-action="praimy" className="grand bleu">
          <ExternalLink size={20} strokeWidth={2.3} /> Ouvrir PRAIMY
        </a>
      ) : tel ? (
        <a href={tel} data-client={l.id} data-jour-action="appeler" className="grand vert">
          <Combine taille={20} /> Appeler
        </a>
      ) : null}
      <div className="gestes">
        <button type="button" data-jour-fait="" onClick={fait}>
          {t.oubli ? "Déjà appelé" : "C'est fait"}
        </button>
        <button type="button" data-jour-plustard="" onClick={() => ouvrirFeuille("rappel", l.id)}>
          Plus tard
        </button>
        <button type="button" data-jour-passer="" onClick={() => (vibrer(), onPasser())}>
          Suivant
        </button>
      </div>
      <button type="button" className="quoi" data-jour-dire="" aria-expanded={conseil} onClick={() => (vibrer(), setConseil((x) => !x))}>
        {t.type === "appel" || t.type === "relance" ? "Quoi lui dire ?" : "Un conseil ?"} <ChevronDown size={17} strokeWidth={2.4} />
      </button>
      {conseil && (
        <p className="dire">
          <b>{t.dire.titre} :</b> {t.dire.texte.charAt(0).toLowerCase() + t.dire.texte.slice(1)}
        </p>
      )}
    </article>
  );
}

// ── « Appeler maintenant » : les rappels à leur heure et tous les nouveaux leads, bien visibles ──
const enMots = (u: Urgent, now: number) =>
  u.dans === undefined
    ? { gros: "Nouveau", petit: ilYa(Date.parse(u.l.createdAt) || now, now) }
    : { gros: u.heure.replace(/^0/, ""), petit: u.dans > 0 ? `dans ${u.dans} min` : u.dans === 0 ? "c'est l'heure" : `il y a ${-u.dans} min` };
function Maintenant({ urgents, now, moi, email }: { urgents: Urgent[]; now: number; moi: string; email: string }) {
  const [tout, setTout] = useState(false);
  // La nuit, un nouveau lead reste là, sans insister ; un rappel à une heure donnée, lui, insiste toujours.
  const calme = !heuresDAppel(now) && urgents.every((u) => u.dans === undefined);
  // Un seul client à la fois (Jonas, 30/12) : le reste est derrière « Voir les autres ». Un rappel à son heure ne se cache jamais.
  const premiers = urgents.filter((u) => u.dans !== undefined);
  const vus = tout ? urgents : premiers.length ? premiers : urgents.slice(0, 1);
  const caches = urgents.length - (premiers.length || 1);
  return (
    <section className={`tel-urgent ${calme ? "calme" : ""}`} data-urgent={urgents.length} aria-label="À appeler maintenant">
      <h2>
        <i aria-hidden />
        {calme ? "À appeler dès 9 h" : "Appeler maintenant"}
        {urgents.length > 1 && <em>{urgents.length}</em>}
      </h2>
      <ul>
        {vus.map((u) => {
          const { l } = u;
          const m = enMots(u, now);
          // Il a choisi son heure lui-même : jamais avant (Jonas, 28/12).
          const attend = (u.dans ?? 0) > 0 && !!l.fields.creneauAppel;
          return (
            <li key={l.id} data-urgent-client={l.id} data-dans={u.dans}>
              <button type="button" className="ouvre" onClick={() => ouvrirClient(l.id)} aria-label={`Ouvrir la fiche de ${l.name || "ce client"}`} />
              <span className={`quand ${u.dans === undefined ? "neuf" : ""}`}>
                <b>{m.gros}</b>
                {m.petit}
              </span>
              <span className="qui">
                <b>{l.name || "Sans nom"}</b>
                <small>{[u.neuf && u.dans !== undefined ? "Nouveau lead" : "", enBref(l), u.qui && u.qui !== moi ? u.qui : ""].filter(Boolean).join(" · ")}</small>
              </span>
              {attend ? (
                <span className="patience">Pas avant {m.gros}</span>
              ) : (
                <a href={telHref(l.phone) ?? undefined} data-client={l.id} data-urgent-appeler="" aria-label={`Appeler ${l.name || "ce client"}`}>
                  <Combine taille={21} />
                </a>
              )}
              {u.neuf && <JeMenOccupe lead={l} email={email} />}
            </li>
          );
        })}
      </ul>
      {caches > 0 && (
        <button type="button" className="plus" aria-expanded={tout} onClick={() => (vibrer(), setTout((x) => !x))}>
          {tout ? "Voir moins" : caches === 1 ? "Voir l'autre" : `Voir les ${caches} autres`} <ChevronDown size={17} strokeWidth={2.4} />
        </button>
      )}
    </section>
  );
}

// ── Pour Jonas : l'entreprise, et ce qu'on peut améliorer dans l'appli ──
type JourActivite = { jour: string; pages?: Record<string, number> };
type Automatismes = { taches: { titre: string; actif: boolean; enRetard?: boolean }[]; idees?: { texte: string; nom: string; fait: boolean }[] };
function useDirection(visible: boolean) {
  const [pub, setPub] = useGarde<MetaJour[]>("jour-pub", []);
  const [activite, setActivite] = useGarde<JourActivite[]>("jour-activite", []);
  const [auto, setAuto] = useGarde<Automatismes | null>("automatismes", null);
  const lu = useRef(0);
  useEffect(() => {
    if (!visible || DEMO || Date.now() - lu.current < 15 * 60000) return;
    lu.current = Date.now();
    const depuis = (n: number) => ymdOf(aParis(Date.now() - n * 86400000));
    void (async () => {
      const { m, db } = await crmFirestore();
      const lire = async <T,>(col: string, n: number) => (await m.getDocs(m.query(m.collection(db, col), m.where("jour", ">=", depuis(n))))).docs.map((d: { data: () => unknown }) => d.data() as T);
      lire<MetaJour>("crm_meta_jours", 8).then(setPub, () => {});
      lire<JourActivite>("crm_activite", 21).then((l) => setActivite(l.map(({ jour, pages }) => ({ jour, pages }))), () => {});
    })().catch(() => {});
    import("@/pages/Automatismes").then((x) => x.lireListe()).then(setAuto, () => {});
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  return { pub, activite, auto };
}
const PAGES_SUIVIES = ["praimy", "bets", "parrainage", "loan", "terrain", "renta", "appels", "marges", "bareme", "rge", "documents", "actus"] as const;

function Direction({ all, now, visible }: { all: Lead[]; now: number; visible: boolean }) {
  const { pub, activite, auto } = useDirection(visible);
  const auj = ymdOf(aParis(now));
  const lignes = useMemo(() => {
    const vivants = all.filter((l) => !l.deletedAt && l.group !== "test");
    const appels = appelsDepuis(vivants, now - 26 * 3600000).filter((a) => a.jour === auj);
    const recents = (n: number) => vivants.filter((l) => l.board === "leads" && !/^(led_anciens|rdv_mebarek|contacts)$/.test(l.group) && now - Date.parse(l.createdAt) < n * 86400000).length;
    return {
      appels: appels.length,
      attend: nouveauxLeads(vivants.filter((l) => l.board === "leads"), now).filter((a) => a.quand !== "plus" && a.quand !== "auj"),
      semaine: recents(7),
      signes: vivants.filter((l) => l.board === "leads" && estSigne(l) && now - (Date.parse(l.statusChangedAt || "") || 0) < 30 * 86400000).length,
      marges: vivants.filter((l) => l.board === "leads" && dansListe(l, "marges", now)).length,
    };
  }, [all, auj, Math.floor(now / 300000)]); // eslint-disable-line react-hooks/exhaustive-deps
  const dernier = pub.reduce((x, j) => (j.jour > x ? j.jour : x), "");
  const duJour = pub.filter((j) => j.jour === dernier && j.canal !== "autre");
  const prospects = duJour.reduce((x, j) => x + j.leads, 0);
  const s = (n: number) => (n > 1 ? "s" : "");

  const idees = (auto?.idees ?? []).filter((i) => !i.fait);
  const retards = (auto?.taches ?? []).filter((t) => t.actif && t.enRetard);
  // Pages que personne n'a ouvertes en trois semaines : à simplifier ou à retirer du menu.
  const vues = new Set(activite.flatMap((j) => Object.keys(j.pages ?? {})));
  const oubliees = activite.length > 20 ? PAGES_SUIVIES.filter((p) => !vues.has(p)) : [];
  const [ouvert, setOuvert] = useState(false);
  const attente = lignes.attend.length;
  return (
    <>
      <Rang cle="entreprise" I={BriefcaseBusiness} hex="#1f4b7f" t="L'entreprise" sous={`${lignes.appels} appel${s(lignes.appels)} aujourd'hui, ${lignes.semaine} lead${s(lignes.semaine)} en 7 jours`} ouvert={ouvert} onClick={() => setOuvert((x) => !x)} />
      {ouvert && <div className="tel-replie">
      <section className="tel-carres" data-jour-entreprise="">
        {attente > 0 && <Tuile cle="attend" I={AlarmClock} hex="#be123c" n={lignes.attend.length} t="Pas appelés" onClick={() => majTel({ onglet: "liste", groupe: "nouveaux" })} />}
        <Tuile cle="appels" I={PhoneCall} hex="#0f8a5f" n={lignes.appels} t="Appels" onClick={() => allerPage("appels")} />
        {dernier && <Tuile cle="pub" I={Megaphone} hex="#0369a1" n={prospects} t={`Pub ${Number(dernier.slice(8))}/${dernier.slice(5, 7)}`} onClick={() => allerPage("renta")} />}
        <Tuile cle="semaine" I={CalendarDays} hex="#7c3aed" n={lignes.semaine} t="Leads 7 j" onClick={() => majTel({ onglet: "liste", groupe: "nouveaux" })} />
        <Tuile cle="signes" I={BriefcaseBusiness} hex="#1f4b7f" n={lignes.signes} t="Signés 30 j" onClick={() => majTel({ onglet: "agenda", planning: "organiser" })} />
        {lignes.marges > 0 && <Tuile cle="marges" I={Euro} hex="#b45309" n={lignes.marges} t="Sans marge" onClick={() => allerPage("renta")} />}
      </section>
      {(idees.length > 0 || retards.length > 0 || oubliees.length > 0) && (
        <>
          <h2 className="tel-section">Améliorer l'appli</h2>
          <section className="tel-carres" data-jour-appli="">
            {idees.length > 0 && <Tuile cle="idees" I={Lightbulb} hex="#a16207" n={idees.length} t={`Idée${s(idees.length)}`} onClick={() => allerPage("automatismes")} />}
            {retards.length > 0 && <Tuile cle="retards" I={Zap} hex="#be123c" n={retards.length} t="En retard" onClick={() => allerPage("automatismes")} />}
            {oubliees.length > 0 && <Tuile cle="oubliees" I={FolderOpen} hex="#0369a1" n={oubliees.length} t="Oubliées" onClick={() => allerPage("activite")} />}
          </section>
        </>
      )}
      </div>}
    </>
  );
}

export default memo(function MaJournee({ email, all, now }: { email: string; all: Lead[]; now: number }) {
  const visible = useContext(EcranVisible);
  // Cet écran a son propre haut : celui des pages simples se cache (AppliTelephone).
  useLayoutEffect(() => {
    if (!visible) return;
    majTel({ pages: lireTel().pages + 1 });
    return () => majTel({ pages: lireTel().pages - 1 });
  }, [visible]);

  const page = useRef<HTMLDivElement>(null);
  const moi = moiDans(email);
  const jonas = estJonas(email);
  const direction = NEWS_VIEWERS.includes(email.toLowerCase());
  const membre = useTeam()?.find((m) => m.email === email.toLowerCase());
  const nom = moi || (memberName(email, membre?.name || "").split(/\s+/)[0] ?? "");
  const prenom = DEMO || /@|^contact|^ip5|^compte/i.test(nom) ? "" : nom;

  const miennes = useMemo(() => tachesDe(all, now, moi, direction), [all, now, moi, direction]);
  // Plus rien pour soi : on peut avancer les clients des autres (Alexis en a peu à son nom). Jamais pour Mebarek.
  const aide = !miennes.length && !!moi && direction;
  const toutes = useMemo(() => (aide ? tachesDe(all, now, "", true) : miennes), [all, now, aide, miennes]);
  // Un nouveau lead qu'un autre a pris quitte la page pendant 30 minutes, puis revient si rien n'est noté.
  const ailleurs = (l: Lead) => !!prisPar(l, now) && prisPar(l, now) !== email;
  const urgents = useMemo(() => enCeMoment(all, now, moi, direction).filter((u) => !ailleurs(u.l)), [all, now, moi, direction]); // eslint-disable-line react-hooks/exhaustive-deps
  // Déjà en haut de la page : pas une deuxième fois dans la carte.
  const taches = useMemo(() => {
    const la = new Set(urgents.map((u) => u.l.id));
    return toutes.filter((t) => !la.has(t.l.id) && !ailleurs(t.l));
  }, [toutes, urgents]);
  const connus = useRef<Set<string> | null>(null);
  useEffect(() => {
    majTel({ urgents: urgents.length });
    // Un client vient d'arriver dans « Appeler maintenant » : le téléphone vibre, et la page remonte s'il n'y a rien d'ouvert.
    const neuf = connus.current && urgents.some((u) => !connus.current!.has(u.l.id));
    connus.current = new Set(urgents.map((u) => u.l.id));
    if (!neuf || !visible) return;
    vibrer(60);
    if (!document.querySelector(".tel-couche, .tel-feuille")) page.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [urgents]); // eslint-disable-line react-hooks/exhaustive-deps
  const faits = useMemo(() => faitsDuJour(all, now, email), [all, Math.floor(now / 300000), email]); // eslint-disable-line react-hooks/exhaustive-deps
  const conseils = useMemo(() => (visible && !jonas ? conseilsPour(all, now, email, moi) : []), [visible, all, email, moi, jonas]); // eslint-disable-line react-hooks/exhaustive-deps
  const [numero, setNumero] = useState(0);
  const conseil = conseils[numero % (conseils.length || 1)];

  const [type, setType] = useState<"" | "appel" | "avancer">("");
  const [passes, setPasses] = useState<string[]>([]);
  // Des clients à appeler maintenant : la suite de la journée reste fermée, on l'ouvre si on veut.
  const [suite, setSuite] = useState(false);
  const choisies = type ? taches.filter((t) => (t.type === "appel") === (type === "appel")) : taches;
  const vues = choisies.length ? choisies : taches;
  // « Voir le suivant » met la carte au bout de la file ; arrivé au bout, on recommence.
  const carte = vues.find((t) => !passes.includes(t.l.id)) ?? vues[0];
  const passer = () => carte && setPasses((p) => (vues.every((t) => t.l.id === carte.l.id || p.includes(t.l.id)) ? [] : [...p, carte.l.id]));
  const aAppeler = taches.filter((t) => t.type === "appel").length + urgents.length;
  const aAvancer = taches.filter((t) => t.type !== "appel").length;
  // Les questions à l'assistant qui attendent une réponse (Jonas les lui transmet).
  const questions = useMemo(() => (jonas ? all.filter((l) => !l.deletedAt && enAttente(l)) : []), [all, jonas]);

  const { rendezVous, prochain } = useMemo(() => {
    const p = aParis(now);
    const auj = ymdOf(p);
    const h = `${String(p.getHours()).padStart(2, "0")}:${String(p.getMinutes()).padStart(2, "0")}`;
    const chantiers = direction ? chantiersDe(all, email).filter((c) => c.ymd === auj) : [];
    const appels = all.filter((l) => !l.deletedAt && l.group !== "test" && String(l.rappelLe || "").slice(0, 10) === auj && (!moi || quiAppelle(l, now) === moi)).map((l) => quandAppeler(l, now)).filter((a) => a.quand === "auj");
    const suite = [...chantiers.filter((c) => c.heure > h).map((c) => ({ h: c.heure, t: `${c.nom} chez ${c.l.name}` })), ...appels.filter((a) => a.heure).map((a) => ({ h: a.heure, t: `rappeler ${a.l.name || "un client"}` }))].sort((a, b) => a.h.localeCompare(b.h));
    return { rendezVous: chantiers.length + appels.length, prochain: suite[0] };
  }, [all, now, email, moi, direction]);

  const haut = useTel((e) => e.haut);
  useEffect(() => {
    if (visible) page.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [haut]); // eslint-disable-line react-hooks/exhaustive-deps
  const choisir = (k: "appel" | "avancer") => {
    vibrer();
    // Toucher une deuxième fois : on revient à tout, le plus utile d'abord.
    setType((t) => (t === k ? "" : k));
    setPasses([]);
    setSuite(true);
  };
  const date = aParis(now).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase());

  return (
    <div className="tel-cadre jour" dir="ltr" data-ecran="Ma journée" ref={page}>
      <Ciel now={now} prenom={prenom} date={date} faits={faits} reste={taches.length + urgents.length} droite={<BoutonChercher email={email} />}>
        <div className="pastilles" data-jour-choix="">
          <button type="button" data-ligne-jour="appel" aria-pressed={type === "appel"} disabled={!aAppeler} onClick={() => choisir("appel")}>
            <b>{aAppeler}</b> à appeler
          </button>
          <button type="button" data-ligne-jour="avancer" aria-pressed={type === "avancer"} disabled={!aAvancer} onClick={() => choisir("avancer")}>
            <b>{aAvancer}</b> à avancer
          </button>
          <span data-ligne-jour="faits">
            <b>{faits}</b> fait{faits > 1 ? "s" : ""}
          </span>
        </div>
      </Ciel>
      <div className="tel-jourpage">
        <div>
          {urgents.length > 0 && <Maintenant urgents={urgents} now={now} moi={moi} email={email} />}
          {urgents.length > 0 && carte && (
            <div className="tel-bloc tel-joursuite">
              <Rang cle="suite" I={Check} hex="#0f8a5f" t={aide ? "Pour aider l'équipe" : "Ensuite"} sous={carte.l.name || "Un client"} ouvert={suite} onClick={() => setSuite((x) => !x)} />
            </div>
          )}
          {aide && !urgents.length && <h2 className="tel-section">Pour aider l'équipe</h2>}
          {carte && urgents.length > 0 && !suite ? null : carte ? (
            <Carte key={`${carte.type}-${carte.l.id}`} t={carte} email={email} aQui={moi && !aide ? "" : quiAppelle(carte.l, now)} onPasser={passer} />
          ) : (
            <section className="tel-bloc tel-jourvide" data-jour-vide="">
              <i>
                <Check size={30} strokeWidth={2.8} />
              </i>
              <b>{urgents.length ? "Rien d'autre pour l'instant" : "Tout est fait"}</b>
              <p>{urgents.length ? "Commence par les appels juste au-dessus." : "Rien d'urgent pour l'instant. Les prochains clients arriveront ici tout seuls."}</p>
            </section>
          )}
        </div>
        <div className="tel-bloc tel-jourliste">
          <Rang cle="planning" I={CalendarDays} hex="#be123c" t="Planning" sous={prochain ? `${prochain.h.replace(/^0/, "")}, ${prochain.t}` : rendezVous ? `${rendezVous} aujourd'hui, tout est passé` : "Rien de prévu aujourd'hui"} onClick={() => majTel({ onglet: "agenda", planning: "rappels" })} />
          {questions.length > 0 && <Rang cle="questions" I={LogoClaudio} hex="#c2571f" t={ASSISTANT} sous={questions.length > 1 ? `${questions.length} questions attendent une réponse` : `Une question sur ${questions[0].name || "un client"}`} onClick={() => ouvrirClient(questions[0].id, { assistant: true })} />}
          {jonas && <Direction all={all} now={now} visible={visible} />}
          {conseil && <Rang cle="conseil" I={Lightbulb} hex="#a16207" t={conseil.titre} sous={conseil.texte} onClick={() => setNumero((n) => n + 1)} />}
        </div>
      </div>
    </div>
  );
});
