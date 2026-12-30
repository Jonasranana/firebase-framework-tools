import { memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlarmClock, BriefcaseBusiness, CalendarDays, Check, ChevronRight, Clock3, ExternalLink, Euro, FileText, FolderOpen, Lightbulb, Megaphone, PhoneCall, RefreshCw, Star, Zap, type LucideIcon } from "lucide-react";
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
const RUBRIQUES: { k: TypeTache; I: LucideIcon; hex: string; t: (n: number) => string; sous: string }[] = [
  { k: "appel", I: PhoneCall, hex: "#0f8a5f", t: (n) => `${n} client${n > 1 ? "s" : ""} à appeler`, sous: "Rappels, nouveaux leads, sans réponse" },
  { k: "devis", I: Euro, hex: "#b45309", t: (n) => `${n} devis à demander`, sous: "Clients intéressés, devis pas encore parti" },
  { k: "relance", I: RefreshCw, hex: "#7c3aed", t: (n) => `${n} proposition${n > 1 ? "s" : ""} à relancer`, sous: "Envoyées, toujours sans réponse" },
  { k: "papiers", I: FileText, hex: "#0369a1", t: (n) => `${n} dossier${n > 1 ? "s" : ""} sans papiers`, sous: "Il manque des documents" },
  { k: "signe", I: BriefcaseBusiness, hex: "#1f4b7f", t: (n) => `${n} dossier${n > 1 ? "s" : ""} signé${n > 1 ? "s" : ""} à avancer`, sous: "Rien n'a bougé depuis deux semaines" },
  { k: "avis", I: Star, hex: "#a16207", t: (n) => `${n} avis Google à demander`, sous: "Chantiers posés" },
];
const PRAIMY = "https://portail.praimy.fr";

const Ligne = ({ I, hex, t, sous, onClick, actif, cle }: { I: LucideIcon; hex: string; t: string; sous?: string; onClick?: () => void; actif?: boolean; cle: string }) => {
  const dedans = (
    <>
      <i className="tel-pastille" style={teinte(hex)}>
        <I size={20} strokeWidth={2.1} />
      </i>
      <span>
        {t}
        {sous && <small className="dessous">{sous}</small>}
      </span>
      {onClick && <ChevronRight size={19} strokeWidth={2.2} />}
    </>
  );
  return onClick ? (
    <button type="button" data-ligne-jour={cle} aria-pressed={actif} onClick={onClick} className="tel-rang option">
      {dedans}
    </button>
  ) : (
    <div data-ligne-jour={cle} className="tel-rang option">
      {dedans}
    </div>
  );
};

function Carte({ t, email, aQui, onPasser }: { t: Tache; email: string; aQui: string; onPasser: () => void }) {
  const { l } = t;
  const tel = telHref(l.phone);
  const cle: CleMot | "" = t.type === "papiers" ? "documents" : t.type === "avis" ? "avis" : "";
  const mot = cle && aWhatsApp(l.phone) ? motsPour(l).find((m) => m.k === cle) : undefined;
  const appel = t.type === "appel" || t.type === "relance" || t.type === "signe";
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
      <div className="dire">
        <b>{t.dire.titre}</b>
        {t.dire.texte}
      </div>
      {mot ? (
        <a href={lienMot(l, mot)} target="_blank" rel="noreferrer" data-jour-action="whatsapp" onClick={() => void noterMot(l, mot, email)} className="tel-gros vert">
          <WhatsAppPlein taille={24} /> {t.type === "avis" ? "Demander l'avis" : "Demander ses papiers"}
        </a>
      ) : t.type === "devis" ? (
        <a href={PRAIMY} target="_blank" rel="noreferrer" data-jour-action="praimy" className="tel-gros">
          <ExternalLink size={20} strokeWidth={2.2} /> Ouvrir PRAIMY
        </a>
      ) : tel && (appel || !mot) ? (
        <a href={tel} data-client={l.id} data-jour-action="appeler" className="tel-gros vert">
          <Combine taille={20} /> Appeler
        </a>
      ) : null}
      <div className="deux">
        <button type="button" data-jour-fait="" onClick={fait}>
          <Check size={19} strokeWidth={2.8} /> C'est fait
        </button>
        <button type="button" data-jour-plustard="" onClick={() => ouvrirFeuille("rappel", l.id)}>
          <Clock3 size={18} strokeWidth={2.4} /> Plus tard
        </button>
      </div>
      <button type="button" className="tel-lien" data-jour-passer="" onClick={() => (vibrer(), onPasser())}>
        Voir le suivant
      </button>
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
  const equipe = useTeam();
  const auj = ymdOf(aParis(now));
  const lignes = useMemo(() => {
    const vivants = all.filter((l) => !l.deletedAt && l.group !== "test");
    const appels = appelsDepuis(vivants, now - 26 * 3600000).filter((a) => a.jour === auj);
    const par = new Map<string, number>();
    for (const a of appels) par.set(a.par, (par.get(a.par) ?? 0) + 1);
    const recents = (n: number) => vivants.filter((l) => l.board === "leads" && !/^(led_anciens|rdv_mebarek|contacts)$/.test(l.group) && now - Date.parse(l.createdAt) < n * 86400000).length;
    return {
      appels: Array.from(par).sort((a, b) => b[1] - a[1]),
      attend: nouveauxLeads(vivants.filter((l) => l.board === "leads"), now).filter((a) => a.quand !== "plus" && a.quand !== "auj"),
      semaine: recents(7),
      signes: vivants.filter((l) => l.board === "leads" && estSigne(l) && now - (Date.parse(l.statusChangedAt || "") || 0) < 30 * 86400000).length,
      marges: vivants.filter((l) => l.board === "leads" && dansListe(l, "marges", now)).length,
    };
  }, [all, auj, Math.floor(now / 300000)]); // eslint-disable-line react-hooks/exhaustive-deps
  const prenom = (e: string) => (memberName(e, equipe?.find((m) => m.email === e)?.name) || e).split(/[\s@.]/)[0].replace(/^./, (c) => c.toUpperCase());
  const dernier = pub.reduce((x, j) => (j.jour > x ? j.jour : x), "");
  const duJour = pub.filter((j) => j.jour === dernier && j.canal !== "autre");
  const euros = Math.round(duJour.reduce((x, j) => x + j.depense, 0));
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
      <h2 className="tel-section">L'entreprise aujourd'hui</h2>
      <section className="tel-bloc" data-jour-entreprise="">
        {attend && <Ligne cle="attend" I={AlarmClock} hex="#be123c" t={`${lignes.attend.length} nouveau${lignes.attend.length > 1 ? "x" : ""} lead${s(lignes.attend.length)} pas encore appelé${s(lignes.attend.length)}`} sous={`Le plus ancien est arrivé ${ilYa(Date.parse(attend.l.createdAt), now)}`} onClick={() => majTel({ onglet: "liste", groupe: "nouveaux" })} />}
        <Ligne cle="appels" I={PhoneCall} hex="#0f8a5f" t="Appels de l'équipe" sous={lignes.appels.length ? lignes.appels.map(([e, n]) => `${prenom(e)} ${n}`).join(" · ") : "Aucun appel noté pour l'instant"} onClick={() => allerPage("appels")} />
        {dernier && <Ligne cle="pub" I={Megaphone} hex="#0369a1" t={`Pub : ${prospects} prospect${s(prospects)} le ${Number(dernier.slice(8))}/${dernier.slice(5, 7)}`} sous={`${euros} € dépensés${prospects ? `, ${Math.round(euros / prospects)} € chacun` : ""}`} onClick={() => allerPage("renta")} />}
        <Ligne cle="semaine" I={BriefcaseBusiness} hex="#7c3aed" t={`${lignes.semaine} lead${s(lignes.semaine)} en 7 jours`} sous={`${lignes.signes} signé${s(lignes.signes)} en 30 jours`} />
        {lignes.marges > 0 && <Ligne cle="marges" I={Euro} hex="#b45309" t={`${lignes.marges} signé${s(lignes.marges)} sans marge`} sous="À remplir pour connaître le vrai gain" onClick={() => allerPage("renta")} />}
      </section>
      {(idees.length > 0 || retards.length > 0 || oubliees.length > 0) && (
        <>
          <h2 className="tel-section">Améliorer l'appli</h2>
          <section className="tel-bloc" data-jour-appli="">
            {idees.length > 0 && <Ligne cle="idees" I={Lightbulb} hex="#a16207" t={`${idees.length} idée${s(idees.length)} de l'équipe`} sous={`${idees[0].nom} : ${idees[0].texte}`} onClick={() => allerPage("automatismes")} />}
            {retards.length > 0 && <Ligne cle="retards" I={Zap} hex="#be123c" t={`${retards.length} automatisme${s(retards.length)} en retard`} sous={retards.map((x) => x.titre.replace(/^[^A-Za-zÀ-ÿ0-9«]+/, "")).join(", ")} onClick={() => allerPage("automatismes")} />}
            {oubliees.length > 0 && <Ligne cle="oubliees" I={FolderOpen} hex="#0369a1" t={`${oubliees.length} page${s(oubliees.length)} jamais ouverte${s(oubliees.length)}`} sous={`${oubliees.map((p) => PAGE_TITLES[p]).join(", ")} : personne depuis 3 semaines`} onClick={() => allerPage("activite")} />}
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
    setType(k);
    setPasses([]);
    page.current?.querySelector(".tel-jourpage")?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const date = aParis(now).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase());
  const pilules: [number, string][] = [
    [compte("appel"), "à appeler"],
    [taches.length - compte("appel"), "à avancer"],
    [faits, faits > 1 ? "faits" : "fait"],
  ];
  const bloc = (titre: ReactNode, contenu: ReactNode) => (
    <>
      <h2 className="tel-section">{titre}</h2>
      <section className="tel-bloc">{contenu}</section>
    </>
  );

  return (
    <div className="tel-cadre jour" dir="ltr" data-ecran="Ma journée" ref={page}>
      <Ciel now={now} prenom={prenom} date={date} faits={faits} reste={taches.length} droite={<BoutonChercher email={email} />}>
        <div className="pilules">
          {pilules.map(([n, t]) => (
            <span key={t}>
              <b>{n}</b> {t}
            </span>
          ))}
        </div>
      </Ciel>
      <div className="tel-jourpage">
        <div>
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
          {rubriques.length > 0 &&
            bloc(
              aide ? "Pour aider l'équipe" : "Aujourd'hui",
              rubriques.map((r) => <Ligne key={r.k} cle={r.k} I={r.I} hex={r.hex} t={r.t(r.n)} sous={r.sous} actif={type === r.k} onClick={() => choisir(r.k)} />),
            )}
          <button type="button" data-jour-planning="" onClick={() => majTel({ onglet: "agenda", planning: "rappels" })} className="tel-carte" style={{ marginTop: 12 }}>
            <CalendarDays size={23} strokeWidth={2} />
            <span>
              Mon planning
              <small>{prochain ? `À ${prochain.h}, ${prochain.t}` : rendezVous ? `${rendezVous} aujourd'hui` : "Rien d'autre de prévu aujourd'hui"}</small>
            </span>
            <ChevronRight size={20} strokeWidth={2.2} />
          </button>
          {jonas && <Direction all={all} now={now} visible={visible} />}
          {conseil && (
            <section className="tel-bloc tel-conseil" data-conseil="">
              <h2>
                <Lightbulb size={19} strokeWidth={2.2} /> <span>Pour progresser</span>
              </h2>
              <b>{conseil.titre}</b>
              <p>{conseil.texte}</p>
              {conseils.length > 1 && (
                <button type="button" data-autre-conseil="" onClick={() => setNumero((n) => n + 1)}>
                  Un autre conseil
                </button>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
});
