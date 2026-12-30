import { memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlarmClock, ArrowRight, BriefcaseBusiness, CalendarDays, Check, Clock3, ExternalLink, Euro, FileText, FolderOpen, Lightbulb, Megaphone, PhoneCall, RefreshCw, Star, Zap, type LucideIcon } from "lucide-react";
import Ciel from "@/components/appli/Ciel";
import { BoutonChercher } from "@/components/appli/Chercher";
import { EcranVisible } from "@/components/appli/Ecran";
import { Combine, EtiquetteDe, WhatsAppPlein } from "@/components/appli/Morceaux";
import { noterMot, tacheFaite } from "@/components/appli/actions";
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
import { conseilsPour, FAIT, faitsDuJour, ilYa, tachesDe, type Tache, type TypeTache } from "@/lib/maJournee";
import { PAGE_TITLES } from "@/lib/menuCrm";
import type { MetaJour } from "@/lib/metaExport";
import { aWhatsApp, lienMot, motsPour, type CleMot } from "@/lib/motsWhatsApp";
import { estJonas } from "@/lib/pagesCrm";
import { ymdOf } from "@/lib/rappel";
import { lireTel, majTel, ouvrirFeuille, useTel, vibrer } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// « Ma journée » (Jonas, 30/12) : le ciel de l'heure qu'il est, puis une carte à la fois, le plus utile maintenant, avec
// de gros boutons. Chaque bouton met le CRM à jour : « C'est fait » demande ce que le client a répondu (son étiquette
// change), « Plus tard » pose un rappel dans sa fiche. La carte suivante arrive toute seule. Le calcul est dans
// lib/maJournee.ts. Jonas voit en plus l'entreprise et ce qu'on peut améliorer dans l'appli ; les autres, un conseil tiré
// de leurs propres appels.
// ─────────────────────────────────────────────────────────────────────────
const RUBRIQUES: { k: TypeTache; I: LucideIcon; hex: string; t: string }[] = [
  { k: "appel", I: PhoneCall, hex: "#0f8a5f", t: "À appeler" },
  { k: "devis", I: Euro, hex: "#b45309", t: "Devis" },
  { k: "relance", I: RefreshCw, hex: "#7c3aed", t: "À relancer" },
  { k: "papiers", I: FileText, hex: "#0369a1", t: "Papiers" },
  { k: "signe", I: BriefcaseBusiness, hex: "#1f4b7f", t: "Signés" },
  { k: "avis", I: Star, hex: "#a16207", t: "Avis Google" },
];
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
  return (
    <article className="tel-bloc tel-jourcarte" data-tache={t.type} data-tache-client={l.id}>
      <div className="haut">
        <em className={t.presse ? "presse" : ""}>{t.titre}</em>
        <EtiquetteDe l={l} />
      </div>
      <button type="button" className="nom" data-voir-fiche="" onClick={() => ouvrirClient(l.id)} aria-label={`Ouvrir la fiche de ${l.name || "ce client"}`}>
        <span>
          <b>{l.name || "Sans nom"}</b>
          <small>{[enBref(l), aQui].filter(Boolean).join(" · ")}</small>
        </span>
        <span aria-hidden className="tel-rondc">
          <FileText size={21} strokeWidth={2} />
        </span>
      </button>
      <p>{t.pourquoi}</p>
      <p className="dire">
        <b>{t.dire.titre} :</b> {t.dire.texte.charAt(0).toLowerCase() + t.dire.texte.slice(1)}
      </p>
      <div className="gestes">
        {mot ? (
          <a href={lienMot(l, mot)} target="_blank" rel="noreferrer" data-jour-action="whatsapp" onClick={() => void noterMot(l, mot, email)} className="vert">
            <WhatsAppPlein taille={24} /> WhatsApp
          </a>
        ) : t.type === "devis" ? (
          <a href={PRAIMY} target="_blank" rel="noreferrer" data-jour-action="praimy" className="bleu">
            <ExternalLink size={22} strokeWidth={2.2} /> PRAIMY
          </a>
        ) : tel ? (
          <a href={tel} data-client={l.id} data-jour-action="appeler" className="vert">
            <Combine taille={21} /> Appeler
          </a>
        ) : null}
        <button type="button" data-jour-fait="" onClick={fait} className="fait">
          <Check size={22} strokeWidth={2.8} /> C'est fait
        </button>
        <button type="button" data-jour-plustard="" onClick={() => ouvrirFeuille("rappel", l.id)}>
          <Clock3 size={21} strokeWidth={2.3} /> Plus tard
        </button>
        <button type="button" data-jour-passer="" onClick={() => (vibrer(), onPasser())}>
          <ArrowRight size={22} strokeWidth={2.3} /> Suivant
        </button>
      </div>
    </article>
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
  const attend = lignes.attend[lignes.attend.length - 1];
  const s = (n: number) => (n > 1 ? "s" : "");

  const idees = (auto?.idees ?? []).filter((i) => !i.fait);
  const retards = (auto?.taches ?? []).filter((t) => t.actif && t.enRetard);
  // Pages que personne n'a ouvertes en trois semaines : à simplifier ou à retirer du menu.
  const vues = new Set(activite.flatMap((j) => Object.keys(j.pages ?? {})));
  const oubliees = activite.length > 20 ? PAGES_SUIVIES.filter((p) => !vues.has(p)) : [];
  return (
    <>
      <h2 className="tel-section">L'entreprise</h2>
      <section className="tel-carres" data-jour-entreprise="">
        {attend && <Tuile cle="attend" I={AlarmClock} hex="#be123c" n={lignes.attend.length} t="Pas appelés" onClick={() => majTel({ onglet: "liste", groupe: "nouveaux" })} />}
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

  const moi = moiDans(email);
  const jonas = estJonas(email);
  const direction = NEWS_VIEWERS.includes(email.toLowerCase());
  const membre = useTeam()?.find((m) => m.email === email.toLowerCase());
  const nom = moi || (memberName(email, membre?.name || "").split(/\s+/)[0] ?? "");
  const prenom = DEMO || /@|^contact|^ip5|^compte/i.test(nom) ? "" : nom;

  const miennes = useMemo(() => tachesDe(all, now, moi, direction), [all, now, moi, direction]);
  // Plus rien pour soi : on peut avancer les clients des autres (Alexis en a peu à son nom). Jamais pour Mebarek.
  const aide = !miennes.length && !!moi && direction;
  const taches = useMemo(() => (aide ? tachesDe(all, now, "", true) : miennes), [all, now, aide, miennes]);
  const faits = useMemo(() => faitsDuJour(all, now, email), [all, Math.floor(now / 300000), email]); // eslint-disable-line react-hooks/exhaustive-deps
  const conseils = useMemo(() => (visible && !jonas ? conseilsPour(all, now, email, moi) : []), [visible, all, email, moi, jonas]); // eslint-disable-line react-hooks/exhaustive-deps
  const [numero, setNumero] = useState(0);
  const conseil = conseils[numero % (conseils.length || 1)];

  const [type, setType] = useState<TypeTache | "">("");
  const [passes, setPasses] = useState<string[]>([]);
  const choisies = type ? taches.filter((t) => t.type === type) : taches;
  const vues = choisies.length ? choisies : taches;
  // « Voir le suivant » met la carte au bout de la file ; arrivé au bout, on recommence.
  const carte = vues.find((t) => !passes.includes(t.l.id)) ?? vues[0];
  const passer = () => carte && setPasses((p) => (vues.every((t) => t.l.id === carte.l.id || p.includes(t.l.id)) ? [] : [...p, carte.l.id]));
  const rubriques = RUBRIQUES.map((r) => ({ ...r, n: taches.filter((t) => t.type === r.k).length })).filter((r) => r.n);
  const compte = (k: TypeTache) => rubriques.find((r) => r.k === k)?.n ?? 0;

  const { rendezVous, prochain } = useMemo(() => {
    const p = aParis(now);
    const auj = ymdOf(p);
    const h = `${String(p.getHours()).padStart(2, "0")}:${String(p.getMinutes()).padStart(2, "0")}`;
    const chantiers = direction ? chantiersDe(all, email).filter((c) => c.ymd === auj) : [];
    const appels = all.filter((l) => !l.deletedAt && l.group !== "test" && String(l.rappelLe || "").slice(0, 10) === auj && (!moi || quiAppelle(l, now) === moi)).map((l) => quandAppeler(l, now)).filter((a) => a.quand === "auj");
    const suite = [...chantiers.filter((c) => c.heure > h).map((c) => ({ h: c.heure, t: `${c.nom} chez ${c.l.name}` })), ...appels.filter((a) => a.heure).map((a) => ({ h: a.heure, t: `rappeler ${a.l.name || "un client"}` }))].sort((a, b) => a.h.localeCompare(b.h));
    return { rendezVous: chantiers.length + appels.length, prochain: suite[0] };
  }, [all, now, email, moi, direction]);

  const page = useRef<HTMLDivElement>(null);
  const haut = useTel((e) => e.haut);
  useEffect(() => {
    if (visible) page.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [haut]); // eslint-disable-line react-hooks/exhaustive-deps
  const choisir = (k: TypeTache) => {
    vibrer();
    // Toucher une deuxième fois : on revient à tout, le plus utile d'abord.
    setType((t) => (t === k ? "" : k));
    setPasses([]);
  };
  const date = aParis(now).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase());

  return (
    <div className="tel-cadre jour" dir="ltr" data-ecran="Ma journée" ref={page}>
      <Ciel now={now} prenom={prenom} date={date} faits={faits} reste={taches.length} droite={<BoutonChercher email={email} />} />
      <div className="tel-jourpage">
        <div>
          {aide && <h2 className="tel-section">Pour aider l'équipe</h2>}
          <section className="tel-carres" data-jour-choix="">
            {rubriques.map((r) => (
              <Tuile key={r.k} cle={r.k} I={r.I} hex={r.hex} n={r.n} t={r.t} actif={type === r.k} onClick={() => choisir(r.k)} />
            ))}
            <Tuile cle="planning" I={CalendarDays} hex="#be123c" n={prochain ? prochain.h.replace(/^0/, "") : rendezVous} t="Planning" onClick={() => majTel({ onglet: "agenda", planning: "rappels" })} />
            {/* Jamais un carré tout seul sur sa ligne. */}
            {rubriques.length % 4 !== 3 && <Tuile cle="faits" I={Check} hex="#4b5d73" n={faits} t={faits > 1 ? "Faits" : "Fait"} />}
          </section>
          {carte ? (
            <Carte key={`${carte.type}-${carte.l.id}`} t={carte} email={email} aQui={moi && !aide ? "" : quiAppelle(carte.l, now)} onPasser={passer} />
          ) : (
            <section className="tel-bloc tel-jourvide" data-jour-vide="">
              <i>
                <Check size={30} strokeWidth={2.8} />
              </i>
              <b>Tout est fait</b>
              <p>Rien d'urgent pour l'instant. Les prochains clients arriveront ici tout seuls.</p>
            </section>
          )}
        </div>
        <div>
          {jonas && <Direction all={all} now={now} visible={visible} />}
          {conseil && (
            <button type="button" className="tel-conseil" data-conseil="" onClick={() => (vibrer(), setNumero((n) => n + 1))}>
              <i className="tel-pastille" style={teinte("#a16207")}>
                <Lightbulb size={18} strokeWidth={2.2} />
              </i>
              <span>
                <b>{conseil.titre}</b>
                {conseil.texte}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
});
