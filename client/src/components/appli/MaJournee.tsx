import { Fragment, memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlarmClock, BriefcaseBusiness, CalendarDays, ChevronDown, ChevronRight, ExternalLink, Euro, FolderOpen, Lightbulb, Megaphone, PhoneCall, Zap, type LucideIcon } from "lucide-react";
import Ciel from "@/components/appli/Ciel";
import FeuilleBas from "@/components/FeuilleBas";
import { BoutonChercher, Recherche } from "@/components/appli/Chercher";
import Bloc, { Ouvert } from "@/components/appli/Bloc";
import GrilleAccueil, { type BlocAccueil } from "@/components/appli/Disposition";
import { Dessin } from "@/components/appli/Dessins";
import { ouvrirSerie } from "@/components/appli/Serie";
import { lireSerie } from "@/lib/serieAppels";
import { EcranVisible } from "@/components/appli/Ecran";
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
// La page « Accueil » (elle s'appelait « Ma journée »), 30/12 : le ciel, puis des blocs tous de la même hauteur : une ligne, deux
// carrés, une ligne, deux carrés. Peu de choses à la fois (« trop d'informations d'un coup ») : le détail s'ouvre quand on le demande. Chaque bouton met le CRM à jour : « C'est fait » demande ce que le client a répondu (son étiquette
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
function Maintenant({ ligne, urgents, now, moi, email }: { ligne: boolean; urgents: Urgent[]; now: number; moi: string; email: string }) {
  const [ouvert, setOuvert] = useState(false);
  // La nuit, un nouveau lead reste là, sans insister ; un rappel à une heure donnée, lui, insiste toujours.
  const calme = !heuresDAppel(now) && urgents.every((u) => u.dans === undefined);
  // Le premier client se lit et s'appelle sans rien ouvrir ; un rappel à son heure passe devant.
  const [u] = [...urgents].sort((a, b) => Number(b.dans !== undefined) - Number(a.dans !== undefined));
  const attendre = (x: Urgent) => (x.dans ?? 0) > 0 && !!x.l.fields.creneauAppel;
  const m = enMots(u, now);
  const autres = urgents.length - 1;
  return (
    <>
      <Bloc
        cle="urgent"
        ligne={ligne}
        or={!calme}
        ouvert={ouvert}
        onClick={() => setOuvert((x) => !x)}
        dessin={<Dessin d="telephone" n={urgents.length} />}
        t={calme ? "À appeler dès 9 h" : "Appeler maintenant"}
        sous={`${u.dans !== undefined ? `${m.gros}, ` : ""}${u.l.name || "Sans nom"}${autres ? ` et ${autres} autre${autres > 1 ? "s" : ""}` : `, ${m.petit}`}`}
        droite={
          attendre(u) ? (
            <span className="patience">Pas avant {m.gros}</span>
          ) : (
            <a href={telHref(u.l.phone) ?? undefined} data-client={u.l.id} data-appeler-premier="" aria-label={`Appeler ${u.l.name || "ce client"}`}>
              <Combine taille={23} />
            </a>
          )
        }
      />
      {ouvert && (
        <Ouvert cle="urgent" onFermer={() => setOuvert(false)}>
        <section className={`tel-urgent ${calme ? "calme" : ""}`} data-urgent={urgents.length} aria-label="À appeler maintenant">
          <ul>
            {urgents.map((u) => {
              const { l } = u;
              const m = enMots(u, now);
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
                  {attendre(u) ? (
                    // Il a choisi son heure lui-même : jamais avant (Jonas, 28/12).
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
        </section>
        </Ouvert>
      )}
    </>
  );
}

// ── Le petit journal (la veille du soir, page « actus ») : il monte en haut de l'accueil quand il sort et y reste
// jusqu'à 9 h du matin, heure d'Israël (Jonas, 30/12) ; trois heures au moins. Il est toujours dans le menu. ──
const FMT_ISRAEL = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const finJournal = (le: number) => {
  const [h, m] = FMT_ISRAEL.format(le).split(":").map(Number);
  const minutes = (9 * 60 - (h * 60 + m) + 1440) % 1440;
  return le + Math.max(minutes, 180) * 60000;
};
type Journal = { titre: string; le: number };
function useJournal(actif: boolean, now: number): Journal | null {
  const [j, setJ] = useGarde<Journal | null>("accueil-journal", null);
  const quart = Math.floor(now / 600000);
  useEffect(() => {
    if (!actif || DEMO) return;
    void (async () => {
      const { m, db } = await crmFirestore();
      const d = (await m.getDocs(m.query(m.collection(db, "crm_news"), m.orderBy("date", "desc"), m.limit(1)))).docs[0]?.data();
      const items: { title?: string; importance?: string }[] = d?.items ?? [];
      if (d) setJ(items.length ? { titre: (items.find((i) => i.importance === "haute") ?? items[0]).title || d.title || "", le: d.createdAt?.toMillis?.() ?? 0 } : null);
    })().catch(() => {});
  }, [actif, quart]); // eslint-disable-line react-hooks/exhaustive-deps
  return j && j.le && now < finJournal(j.le) ? j : null;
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

function Direction({ all, now, visible, ligne }: { all: Lead[]; now: number; visible: boolean; ligne: boolean }) {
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
      <Bloc cle="entreprise" ligne={ligne} dessin="entreprise" t="L'entreprise" sous={`${lignes.appels} appel${s(lignes.appels)}, ${lignes.semaine} lead${s(lignes.semaine)} en 7 j`} ouvert={ouvert} onClick={() => setOuvert((x) => !x)} />
      {ouvert && <Ouvert cle="entreprise" onFermer={() => setOuvert(false)}><div className="tel-replie">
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
      </div></Ouvert>}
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

  const [passes, setPasses] = useState<string[]>([]);
  // Tout est fermé au départ, chaque bloc à la même taille : on ouvre si on veut.
  const [suite, setSuite] = useState(false);
  const vues = taches;
  // « Voir le suivant » met la carte au bout de la file ; arrivé au bout, on recommence.
  const carte = vues.find((t) => !passes.includes(t.l.id)) ?? vues[0];
  const passer = () => carte && setPasses((p) => (vues.every((t) => t.l.id === carte.l.id || p.includes(t.l.id)) ? [] : [...p, carte.l.id]));
  // Les questions à l'assistant qui attendent une réponse (Jonas les lui transmet).
  const questions = useMemo(() => (jonas ? all.filter((l) => !l.deletedAt && enAttente(l)) : []), [all, jonas]);

  // Claudio (Jonas, 30/12) : on le touche, il demande sur quel client, puis la fiche s'ouvre sur la question à poser.
  const [demander, setDemander] = useState(false);
  const journal = useJournal(visible && direction, now);
  const [conseilOuvert, setConseilOuvert] = useState(false);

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
  // ── Les carrés, dans l'ordre : chacun est là quand il sert. Deux avant « Ensuite », les autres après ; seul, il prend
  // toute la largeur. « Appels à la suite » : aux heures d'appel, du lundi au samedi, ou s'il en reste à finir. ──
  const serie = lireSerie();
  const appelsALaSuite = !!serie || (heuresDAppel(now) && aParis(now).getDay() !== 0);
  const carres: Omit<BlocAccueil, "ligne">[] = [];
  if (appelsALaSuite) carres.push({ cle: "serie", nom: "Appels à la suite", rendu: (ligne) => <Bloc key="serie" cle="serie" ligne={ligne} dessin="robot" t="Appels à la suite" sous={serie ? `Reprendre, ${serie.i + 1} sur ${serie.ids.length}` : "10, 20 ou 30 clients"} onClick={ouvrirSerie} /> });
  carres.push({ cle: "planning", nom: "Planning", rendu: (ligne) => (
    <Bloc
      key="planning"
      cle="planning"
      ligne={ligne}
      dessin={<Dessin d="planning" jour={aParis(now).getDate()} />}
      t="Planning"
      sous={prochain ? `${prochain.h.replace(/^0/, "")}, ${prochain.t}` : rendezVous ? "Tout est passé" : "Rien aujourd'hui"}
      onClick={() => majTel({ onglet: "agenda", planning: "rappels", jour: "" })}
    />
  ) });
  carres.push({ cle: "claudio", nom: ASSISTANT, rendu: (ligne) => <Bloc key="claudio" cle="claudio" ligne={ligne} dessin="claudio" t={ASSISTANT} sous={questions.length ? `${questions.length} question${questions.length > 1 ? "s" : ""} en attente` : "Poser une question"} onClick={() => setDemander(true)} /> });
  if (jonas) carres.push({ cle: "entreprise", nom: "L'entreprise", rendu: (ligne) => <Direction key="entreprise" ligne={ligne} all={all} now={now} visible={visible} /> });
  if (conseil)
    carres.push({ cle: "conseil", nom: "Un conseil", rendu: (ligne) => (
      <Fragment key="conseil">
        <Bloc cle="conseil" ligne={ligne} dessin="conseil" t="Un conseil" sous={conseil.titre} ouvert={conseilOuvert} onClick={() => setConseilOuvert((x) => !x)} />
        {conseilOuvert && (
          <Ouvert cle="conseil" onFermer={() => setConseilOuvert(false)}>
          <section className="tel-bloc tel-acc-conseil" data-conseil="">
            <b>{conseil.titre}</b>
            <p>{conseil.texte}</p>
            {conseils.length > 1 && (
              <button type="button" onClick={() => (vibrer(), setNumero((n) => n + 1))}>
                Un autre conseil
              </button>
            )}
          </section>
          </Ouvert>
        )}
      </Fragment>
    ) });

  // L'ordre d'origine : deux carrés avant « Ensuite », les autres après. Chacun peut le changer (appui long, Disposition.tsx).
  const blocs: BlocAccueil[] = [
    ...(urgents.length ? [{ cle: "urgent", nom: "Appeler maintenant", ligne: true, fixe: true, rendu: (ligne: boolean) => <Maintenant ligne={ligne} urgents={urgents} now={now} moi={moi} email={email} /> }] : []),
    ...(journal ? [{ cle: "journal", nom: "Le petit journal", ligne: true, rendu: (ligne: boolean) => <Bloc cle="journal" ligne={ligne} dessin="journal" t="Le petit journal" sous={journal.titre} onClick={() => allerPage("actus")} /> }] : []),
    ...carres.slice(0, 2).map((b) => ({ ...b, ligne: false })),
    {
      cle: "suite",
      nom: "Ensuite",
      ligne: true,
      rendu: (ligne) => (
        <>
        <Bloc
          cle="suite"
          ligne={ligne}
          dessin="liste"
          t={!carte ? "Tout est fait" : aide ? "Pour aider l'équipe" : urgents.length ? "Ensuite" : "Le prochain client"}
          sous={carte ? carte.l.name || "Un client" : "Les prochains clients arriveront ici tout seuls."}
          ouvert={carte ? suite : undefined}
          onClick={carte ? () => setSuite((x) => !x) : undefined}
        />
        {carte && suite && <Ouvert cle="suite" onFermer={() => setSuite(false)}><Carte key={`${carte.type}-${carte.l.id}`} t={carte} email={email} aQui={moi && !aide ? "" : quiAppelle(carte.l, now)} onPasser={passer} /></Ouvert>}
        </>
      ),
    },
    ...carres.slice(2).map((b) => ({ ...b, ligne: false })),
  ];

  const date = aParis(now).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase());

  return (
    <div className="tel-cadre jour" dir="ltr" data-ecran="Accueil" ref={page}>
      <Ciel now={now} prenom={prenom} date={date} faits={faits} reste={taches.length + urgents.length} droite={<BoutonChercher email={email} />} />
      <GrilleAccueil blocs={blocs} visible={visible} />
      {demander && (
        <FeuilleBas haute sansTitre titre={`Une question sur quel client ?`} onFermer={() => setDemander(false)}>
          <Recherche
            email={email}
            question="Une question sur quel client ?"
            onChoisir={(l) => ouvrirClient(l.id, { assistant: true })}
            avant={questions.length > 0 && { titre: "Une réponse est attendue", clients: questions }}
          />
        </FeuilleBas>
      )}
    </div>
  );
});
