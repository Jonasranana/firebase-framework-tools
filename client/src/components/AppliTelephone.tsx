import { tableauxEnFiches } from "@/lib/tableauxTel";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AlarmClock, ChevronLeft, ClipboardCheck, MessageSquarePlus, PhoneForwarded, UserPlus } from "lucide-react";
import "@/crm-telephone.css";
import AppelTel from "@/components/AppelTel";
import { lireSerie } from "@/lib/serieAppels";
import BarreTel, { type EcranTel } from "@/components/appli/Barre";
import { PlaceBarre } from "@/components/BarrePage";
import FeuilleBas from "@/components/FeuilleBas";
import FeuillesTel from "@/components/appli/Feuilles";
import SerieTel, { ouvrirSerie } from "@/components/appli/Serie";
import { Attente, Ecran } from "@/components/appli/Ecran";
import MenuTel from "@/components/appli/Menu";
import NotifsTel from "@/components/appli/Notifs";
import { BoutonChercher, Recherche } from "@/components/appli/Chercher";
import type { AdminPage } from "@/pages/AdminShell";
import { aParis, type Lead } from "@/lib/crm";
import { openNotifTarget, useNotifs, type CrmNotif } from "@/lib/crmNotifs";
import { estPacPac, type SideConfig, type SideItem } from "@/lib/crmSidebar";
import { poserGrandTexte, type Theme } from "@/lib/crmTheme";
import { useApresAppel } from "@/lib/apresAppel";
import { teinte } from "@/lib/etiquetteTel";
import { ouvrirClient } from "@/lib/ficheClient";
import { dateOfYmd, ymdOf } from "@/lib/rappel";
import { repos } from "@/lib/pageAPart";
import { changerVersion, dire, lireTel, majTel, ouvrirFeuille, poserEcran, reculer, useClavier, useRetour, useSansZoom, useTel, type OngletTel } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// Le CRM sur téléphone et tablette, comme une vraie appli. Une barre en bas, la même partout : Clients, Planning,
// « + », Notifs, Menu. Le haut est bleu nuit, le reste une feuille blanche (crm-telephone.css).
//  - Clients et Planning restent prêts derrière les autres pages : on y revient d'un coup, à la même hauteur ;
//  - écrans à onglets (Clients, Planning, PRAIMY…) : ils dessinent leur propre haut (components/appli/Pages.tsx) ;
//  - autres pages : le haut simple d'ici, avec le nom de la page et le retour au menu ;
//  - Notifs et Menu : par-dessus la page, qui reste à sa place derrière.
// ─────────────────────────────────────────────────────────────────────────

type Lieu = { page: AdminPage; item: SideItem | null; onglet: OngletTel; couche: "" | "notifs" | "menu" };
const ACCUEIL: Lieu = { page: "leads", item: null, onglet: "liste", couche: "" };
const cleDe = (l: Lieu) => l.couche || (estPacPac(l.page, l.item) ? l.onglet : `${l.page}|${l.item?.id ?? ""}`);
/** Un écran derrière : le bouton retour du téléphone y ramène. */
const RetourTel = () => (useRetour(true, reculer), null);

export default function AppliTelephone({
  email,
  userName,
  page,
  activeItem,
  title,
  config,
  theme,
  basculerTheme,
  onNavigate,
  onSignOut,
  attente,
  accueil,
  children,
}: {
  email: string;
  userName: string;
  page: AdminPage;
  activeItem: SideItem | null;
  title: string;
  config: SideConfig;
  theme: Theme;
  basculerTheme: () => void;
  onNavigate: (p: AdminPage, item?: SideItem) => void;
  onSignOut: () => void;
  attente: boolean;
  /** Clients et Planning (Pac Pac), gardés ouverts derrière les autres pages. */
  accueil: ReactNode;
  children: ReactNode;
}) {
  // Les tableaux d'ordinateur trop larges deviennent des cartes, sur toutes les pages.
  const [pageVue, pageOuverte] = useState<HTMLElement | null>(null);
  useEffect(() => (pageVue ? tableauxEnFiches(pageVue) : undefined), [pageVue]);
  // Posé avant l'affichage : les écrans enfants en ont besoin dès leur ouverture.
  useState(() => {
    document.documentElement.classList.add("crm-appli");
    poserGrandTexte();
    poserEcran("appli");
  });
  useEffect(() => {
    document.documentElement.classList.add("crm-appli");
    // Barre d'état du téléphone : le même bleu nuit que le haut de l'appli, en clair comme en sombre.
    const meta = document.querySelector('meta[name="theme-color"]');
    const avant = meta?.getAttribute("content") ?? "";
    meta?.setAttribute("content", "#173a5e");
    return () => {
      document.documentElement.classList.remove("crm-appli", "crm-grand");
      meta?.setAttribute("content", avant);
    };
  }, []);
  useClavier();
  useSansZoom();
  useApresAppel();

  const onglet = useTel((e) => e.onglet);
  const sansHaut = useTel((e) => e.pages === 0);
  const { unread } = useNotifs();
  const [place, setPlace] = useState<HTMLElement | null>(null);
  const [action, setAction] = useState<"" | "ajouter" | "commentaire" | "rappel">("");

  // Notifs et Menu sont posés sur une page : elle change, ils se ferment.
  const dessous = `${page}|${activeItem?.id ?? ""}`;
  const [pose, setPose] = useState<{ k: "" | "notifs" | "menu"; sur: string }>({ k: "", sur: "" });
  const couche = pose.sur === dessous ? pose.k : "";
  const setCouche = (k: "" | "notifs" | "menu") => setPose({ k, sur: dessous });
  // Le planning est un écran de l'appli (rappels et chantiers ensemble) : la page de l'ordinateur y mène.
  useEffect(() => {
    if (page !== "planning") return;
    majTel({ onglet: "agenda", planning: "rappels" });
    onNavigate("leads");
  }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  const surClients = estPacPac(page, activeItem);
  // Un tableau ajouté a ses propres étiquettes : Pac Pac lui laisse la place (une seule liste d'étiquettes à la fois).
  const autreTableau = !!activeItem?.board && activeItem.board !== "leads";
  const [accueilPret, setAccueilPret] = useState(surClients);
  useEffect(() => {
    if (accueilPret) return;
    if (surClients) return setAccueilPret(true);
    let fini = false;
    void repos().then(() => !fini && setAccueilPret(true));
    return () => {
      fini = true;
    };
  }, [surClients, accueilPret]);
  const surListe = surClients && onglet === "liste";
  const surPlanning = (surClients && onglet === "agenda") || page === "planning";
  const aller = (p: AdminPage, item?: SideItem) => {
    setCouche("");
    if (p !== page || (item?.id ?? "") !== (activeItem?.id ?? "")) onNavigate(p, item);
    window.scrollTo({ top: 0 });
  };
  const clients = (o: OngletTel) => {
    majTel({ onglet: o });
    aller("leads");
  };

  // ── « Retour » ramène toujours à l'écran d'où l'on vient, avec la flèche du haut ou le retour du téléphone (Jonas,
  // 28/12). Chaque écran ouvert se range derrière le précédent ; la barre du bas, elle, revient à un écran déjà ouvert. ──
  const ici: Lieu = { page, item: activeItem, onglet: surClients ? onglet : "liste", couche };
  const [pile, setPile] = useState<Lieu[]>([]);
  const pileRef = useRef(pile);
  const poserPile = (p: Lieu[]) => setPile((pileRef.current = p));
  const avant = useRef<Lieu | null>(null);
  const sens = useRef({ k: "", vers: "" });
  useLayoutEffect(() => {
    if (page === "planning") return; // aussitôt remplacé par l'écran Planning
    const de = avant.current;
    const { k, vers } = sens.current;
    avant.current = ici;
    sens.current = { k: "", vers: "" };
    const cle = cleDe(ici);
    if (!de) return void (cle !== cleDe(ACCUEIL) && poserPile([ACCUEIL]));
    if (vers === cle && k === "retour") return;
    if (vers === cle && k === "barre") {
      if (cle === cleDe(ACCUEIL)) return poserPile([]);
      const i = pileRef.current.findIndex((l) => cleDe(l) === cle);
      if (i >= 0) return poserPile(pileRef.current.slice(0, i));
    }
    poserPile([...pileRef.current, de].slice(-12));
  }, [cleDe(ici)]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => majTel({ recul: pile.length }), [pile.length]);
  const enArriere = useRef(() => {});
  enArriere.current = () => {
    const l = pileRef.current[pileRef.current.length - 1] ?? ACCUEIL;
    poserPile(pileRef.current.slice(0, -1));
    sens.current = { k: "retour", vers: cleDe(l) };
    if (l.page === "leads" && !l.item) majTel({ onglet: l.onglet });
    if (l.page !== page || (l.item?.id ?? "") !== (activeItem?.id ?? "")) onNavigate(l.page, l.item ?? undefined);
    setPose({ k: l.couche, sur: `${l.page}|${l.item?.id ?? ""}` });
  };
  useEffect(() => {
    const f = () => enArriere.current();
    window.addEventListener("tel-reculer", f);
    return () => window.removeEventListener("tel-reculer", f);
  }, []);
  const parLaBarre = (l: Partial<Lieu>) => (sens.current = { k: "barre", vers: cleDe({ ...ACCUEIL, ...l }) });
  // Revenu après plus de deux heures : l'appli se rouvre sur les nouveaux leads, sauf si on était en train de faire quelque chose.
  const libre = useRef(false);
  libre.current = surClients && !couche && !action;
  useEffect(() => {
    let parti = 0;
    const f = () => {
      if (document.visibilityState === "hidden") return void (parti = Date.now());
      if (parti && Date.now() - parti > 7200000 && libre.current && !document.querySelector(".tel-couche, .tel-feuille, [role=dialog]")) {
        parLaBarre({});
        majTel({ onglet: "liste", groupe: "*" });
      }
      parti = 0;
    };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);

  const actif: EcranTel = couche || (surPlanning ? "planning" : surListe ? "clients" : "menu");
  const choisir = (e: EcranTel) => {
    if (e === actif && (e === "clients" || e === "planning")) {
      if (e === "clients") poserPile([]);
      return majTel({ haut: lireTel().haut + 1 });
    }
    if (e === "clients") return parLaBarre({}), clients("liste");
    if (e === "planning") return parLaBarre({ onglet: "agenda" }), clients("agenda");
    if (couche === e) return enArriere.current();
    parLaBarre({ couche: e });
    setCouche(e);
  };

  // « Demain : 2 poses » : le planning s'ouvre sur ce jour-là.
  const voirPlanning = (n: CrmNotif) => {
    const j = dateOfYmd(ymdOf(aParis(n.at)));
    j.setDate(j.getDate() + 1);
    setCouche("");
    majTel({ planning: "rappels", jour: ymdOf(j) });
    clients("agenda");
  };

  return (
    <div data-appli="" className="relative flex min-h-[100dvh] flex-col" dir="ltr">
      {sansHaut && (
        <header className="tel-haut tel-haut-page">
          <div className="tel-titre">
            {pile.length > 0 && (
              <button type="button" onClick={reculer} aria-label="Retour" className="tel-retour">
                <ChevronLeft size={27} strokeWidth={2.2} />
              </button>
            )}
            <h1>{surListe ? "Clients" : surPlanning ? "Planning" : title}</h1>
            <BoutonChercher email={email} />
          </div>
          <div ref={setPlace} />
        </header>
      )}
      <main ref={pageOuverte} data-crm-page="" className="relative w-full min-w-0 flex-1">
        {accueilPret && !autreTableau && <Ecran visible={surClients && !attente}>{accueil}</Ecran>}
        <PlaceBarre.Provider value={place}>{attente ? <Attente /> : children}</PlaceBarre.Provider>
      </main>

      {couche && (
        <div className="fixed inset-0 z-40">
          {couche === "notifs" ? (
            <NotifsTel email={email} onOuvrir={(n) => openNotifTarget(n, () => voirPlanning(n))} />
          ) : (
            <MenuTel email={email} userName={userName} config={config} theme={theme} basculerTheme={basculerTheme} aller={aller} onSignOut={onSignOut} actif={activeItem?.id ?? page} />
          )}
        </div>
      )}

      <BarreTel actif={actif} nonLues={unread} onChoisir={choisir} onAjouter={() => setAction("ajouter")} />

      {action === "ajouter" && (
        <FeuilleBas titre="Ajouter" onFermer={() => setAction((a) => (a === "ajouter" ? "" : a))}>
          <Ajouts
            onClient={() => (setAction(""), setCouche(""), clients("liste"), majTel({ nouveau: 1 }))}
            onCommentaire={() => setAction("commentaire")}
            onRappel={() => setAction("rappel")}
            onFormulaire={() => (setAction(""), aller("terrain"))}
            onSerie={() => (setAction(""), ouvrirSerie())}
          />
        </FeuilleBas>
      )}
      {(action === "commentaire" || action === "rappel") && (
        <FeuilleBas haute sansTitre titre={action === "rappel" ? "Rappeler quel client ?" : "Écrire à propos de qui ?"} onFermer={() => setAction("")}>
          <Recherche email={email} question={action === "rappel" ? "Rappeler quel client ?" : "Écrire à propos de qui ?"} onChoisir={(l: Lead) => (action === "rappel" ? ouvrirFeuille("rappel", l.id) : ouvrirClient(l.id, { bulle: true, ecrire: true }))} />
        </FeuilleBas>
      )}
      {pile.map((_, i) => (
        <RetourTel key={i} />
      ))}
      <FeuillesTel email={email} />
      <SerieTel email={email} />
      <AppelTel onMessage={dire} />
      <MessageTel />
    </div>
  );
}

function Ajouts({ onClient, onCommentaire, onRappel, onFormulaire, onSerie }: { onClient: () => void; onCommentaire: () => void; onRappel: () => void; onFormulaire: () => void; onSerie: () => void }) {
  const enCours = lireSerie();
  return (
    <>
    <div className="tel-choix">
      {(
        [
          [UserPlus, "Un client", onClient],
          [MessageSquarePlus, "Un commentaire", onCommentaire],
          [AlarmClock, "Un rappel", onRappel],
          [ClipboardCheck, "Un formulaire", onFormulaire],
        ] as const
      ).map(([I, t, f]) => (
        <button key={t} type="button" onClick={f} className="tel-case res">
          <i className="tel-pastille" style={teinte("#1f4b7f")}>
            <I size={22} strokeWidth={2.1} />
          </i>
          {t}
        </button>
      ))}
    </div>
    <button type="button" data-serie-ouvrir="" onClick={onSerie} className="tel-gros vert" style={{ marginTop: 12 }}>
      <PhoneForwarded size={21} strokeWidth={2.3} /> {enCours ? `Reprendre les appels (${enCours.i + 1} sur ${enCours.ids.length})` : "Appeler à la suite"}
    </button>
    </>
  );
}

// Petit message en bas de l'écran ; « Annuler » revient en arrière.
function MessageTel() {
  const message = useTel((e) => e.message);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => majTel({ message: null }), message.annuler ? 6000 : 4200);
    return () => clearTimeout(t);
  }, [message]);
  if (!message) return null;
  return (
    <div role="status" className="tel-message">
      <span>{message.t}</span>
      {message.annuler && (
        <button type="button" onClick={() => (majTel({ message: null }), message.annuler?.())}>
          Annuler
        </button>
      )}
    </div>
  );
}

// Version ordinateur affichée sur un téléphone : gros bouton pour revenir à l'appli.
export const RetourAppli = () => (
  <button onClick={() => changerVersion(false)} className="fixed bottom-8 right-8 z-[70] rounded-full bg-[#1f4b7f] px-10 py-6 text-[34px] font-extrabold text-white shadow-2xl active:bg-[#173a5e]" dir="ltr">
    Revenir à l'appli
  </button>
);
