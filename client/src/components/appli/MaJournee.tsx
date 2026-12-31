import { Fragment, memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, ExternalLink } from "lucide-react";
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
import Entreprise from "@/components/appli/Entreprise";
import JeMenOccupe from "@/components/appli/JeMenOccupe";
import { prisPar } from "@/lib/prisEnCharge";
import { ASSISTANT, enAttente } from "@/lib/assistant";
import { chantiersDe } from "@/lib/agendaChantiers";
import { aParis, NEWS_VIEWERS, telHref, type Lead } from "@/lib/crm";
import { crmFirestore } from "@/lib/crmDb";
import { memberName, useTeam } from "@/lib/crmTeam";
import { DEMO } from "@/lib/demo";
import { enBref } from "@/lib/essentielClient";
import { allerPage, ouvrirClient } from "@/lib/ficheClient";
import { moiDans, quandAppeler, quiAppelle } from "@/lib/fileAppel";
import { useGarde } from "@/lib/garde";
import { conseilsPour, enCeMoment, FAIT, faitsDuJour, heuresDAppel, ilYa, tachesDe, type Tache, type Urgent } from "@/lib/maJournee";
import { aWhatsApp, lienMot, motsPour, type CleMot } from "@/lib/motsWhatsApp";
import { estJonas } from "@/lib/pagesCrm";
import { ymdOf } from "@/lib/rappel";
import { lireTel, majTel, ouvrirFeuille, useTel, vibrer } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// La page « Accueil » (elle s'appelait « Ma journée »), 30/12 : le ciel, puis des blocs tous de la même hauteur : à appeler,
// planning, l'entreprise (Jonas), Claudio ; le reste s'ajoute avec « Modifier l'accueil ». Peu de choses à la fois (« trop d'informations d'un coup ») : le détail s'ouvre quand on le demande. Chaque bouton met le CRM à jour : « C'est fait » demande ce que le client a répondu (son étiquette
// change), « Plus tard » pose un rappel dans sa fiche. La carte suivante arrive toute seule. Le calcul est dans
// lib/maJournee.ts. Jonas voit en plus l'entreprise et ce qu'on peut améliorer dans l'appli ; les autres, un conseil tiré
// de leurs propres appels.
// ─────────────────────────────────────────────────────────────────────────
const PRAIMY = "https://portail.praimy.fr";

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
  // ── Les carrés, deux par ligne ; seul, il prend toute la largeur. Une série d'appels commencée revient toute seule. ──
  const serie = lireSerie();
  const carres: Omit<BlocAccueil, "ligne">[] = [];
  carres.push({ cle: "planning", nom: "Planning", rendu: (ligne) => (
    <Bloc
      key="planning"
      cle="planning"
      ligne={ligne}
      dessin={<Dessin d="planning" jour={aParis(now).getDate()} />}
      t="Planning"
      sous={prochain ? `${prochain.h.replace(/^0/, "")}, ${prochain.t}` : rendezVous ? `${rendezVous} ${rendezVous > 1 ? "rappels ou visites" : "rappel ou visite"}` : "Rien aujourd'hui"}
      onClick={() => majTel({ onglet: "agenda", planning: "rappels", jour: "" })}
    />
  ) });
  if (jonas) carres.push({ cle: "entreprise", nom: "L'entreprise", rendu: (ligne) => <Entreprise key="entreprise" ligne={ligne} all={all} now={now} /> });
  carres.push({ cle: "claudio", nom: ASSISTANT, rendu: (ligne) => <Bloc key="claudio" cle="claudio" ligne={ligne} dessin="claudio" t={ASSISTANT} sous={questions.length ? `${questions.length} question${questions.length > 1 ? "s" : ""} en attente` : "Poser une question"} onClick={() => setDemander(true)} /> });
  if (conseil)
    carres.push({ cle: "conseil", nom: "Un conseil", enPlus: true, rendu: (ligne) => (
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

  // Peu de blocs au départ (Jonas, 30/12) ; les autres (`enPlus`) s'ajoutent avec « Modifier l'accueil » (Disposition.tsx).
  const blocSerie = (enPlus: boolean): BlocAccueil => ({ cle: "serie", nom: "Appels à la suite", ligne: true, enPlus, rendu: (ligne) => <Bloc key="serie" cle="serie" ligne={ligne} dessin="robot" t="Appels à la suite" sous={serie ? `Reprendre, ${serie.i + 1} sur ${serie.ids.length}` : "10, 20 ou 30 clients"} onClick={ouvrirSerie} /> });
  const blocs: BlocAccueil[] = [
    ...(urgents.length ? [{ cle: "urgent", nom: "Appeler maintenant", ligne: true, fixe: true, rendu: (ligne: boolean) => <Maintenant ligne={ligne} urgents={urgents} now={now} moi={moi} email={email} /> }] : []),
    ...(journal ? [{ cle: "journal", nom: "Le petit journal", ligne: true, rendu: (ligne: boolean) => <Bloc cle="journal" ligne={ligne} dessin="journal" t="Le petit journal" sous={journal.titre} onClick={() => allerPage("actus")} /> }] : []),
    ...(serie ? [blocSerie(false)] : []),
    ...carres.map((b) => ({ ...b, ligne: false })),
    ...(serie ? [] : [blocSerie(true)]),
    {
      cle: "suite",
      nom: "Le prochain client",
      ligne: true,
      enPlus: true,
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
