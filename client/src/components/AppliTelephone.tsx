import { tableauxEnFiches } from "@/lib/tableauxTel";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import "@/crm-telephone.css";
import AppelTel, { WhatsAppTel } from "@/components/AppelTel";
import { lireSerie } from "@/lib/serieAppels";
import Bloc from "@/components/appli/Bloc";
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
import { ouvrirClient } from "@/lib/ficheClient";
import { dateOfYmd, ymdOf } from "@/lib/rappel";
import { repos } from "@/lib/pageAPart";
import { FlecheRetour } from "@/components/appli/Morceaux";
import { RECULER, changerVersion, dire, lireTel, majTel, ouvrirFeuille, poserEcran, useClavier, useRetour, useSansZoom, useTel, type OngletTel } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// Le CRM sur téléphone et tablette, comme une vraie appli. Une barre en bas, la même partout : Clients, Planning,
// « + », Notifs, Menu. Le haut est bleu nuit, le reste une feuille blanche (crm-telephone.css).
//  - Clients et Planning restent prêts derrière les autres pages : on y revient d'un coup, à la même hauteur ;
//  - écrans à onglets (Clients, Planning, PRAIMY…) : ils dessinent leur propre haut (components/appli/Pages.tsx) ;
//  - autres pages : le haut simple d'ici, avec le nom de la page ;
//  - le menu est seulement en bas à droite (Jonas, 29/12 : pas de menu en haut à gauche) ;
//  - Notifs et Menu : par-dessus la page, qui reste à sa place derrière.
// ─────────────────────────────────────────────────────────────────────────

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
  const urgents = useTel((e) => e.urgents);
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
  const surJour = surClients && onglet === "jour";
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

  // ── « Retour » (la flèche en haut à gauche et le bouton du téléphone) : l'écran d'avant, tout simplement (Jonas, 30/12).
  // Les quatre pages de la barre du bas n'ont pas de flèche ; de Clients, Notifs et Menu, le téléphone ramène à l'accueil.
  // `pile` : les écrans par où on est passé depuis la dernière de ces quatre pages. ──
  const base = couche || (surJour ? "jour" : surListe ? "clients" : "");
  const cle = surPlanning && !couche ? "planning" : `${surClients ? `leads|${onglet}` : dessous}|${couche}`;
  const ecran: Vu = { cle, base, page: surPlanning ? "leads" : page, item: activeItem ?? undefined, onglet: surPlanning ? "agenda" : onglet, couche };
  const [pile, setPile] = useState<Vu[]>([]);
  const vu = useRef(ecran);
  const enArriere = useRef(false);
  useEffect(() => {
    const avant = vu.current;
    vu.current = ecran;
    if (avant.cle === cle) return;
    if (base) setPile([]);
    else if (enArriere.current) setPile((p) => p.slice(0, -1));
    else setPile((p) => [...p, avant].slice(-20));
    enArriere.current = false;
  }, [cle]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => majTel({ recul: !base }), [base]);
  const enArriereDUn = () => {
    const e = base ? undefined : pile[pile.length - 1];
    if (!e) return clients("jour");
    enArriere.current = true;
    majTel({ onglet: e.onglet });
    onNavigate(e.page, e.item);
    setPose({ k: e.couche, sur: `${e.page}|${e.item?.id ?? ""}` });
  };
  // Un niveau d'historique par écran à remonter, posé au moment où on touche : « retour » ne quitte jamais l'appli trop tôt.
  const profondeur = base ? (base === "jour" ? 0 : 1) : Math.max(1, pile.length + (pile.length && pile[0].base !== "jour" ? 1 : 0));
  // Revenu après dix minutes : l'appli se rouvre sur « Ma journée » (Jonas, 30/12), sauf si on était en train de faire
  // quelque chose (une fiche, un message ou un formulaire de chantier ouvert).
  const libre = useRef(false);
  libre.current = page !== "terrain" && !action;
  const rouvrir = useRef(() => {});
  rouvrir.current = () => clients("jour");
  useEffect(() => {
    let parti = 0;
    const f = () => {
      if (document.visibilityState === "hidden") return void (parti = Date.now());
      if (parti && Date.now() - parti > 600000 && libre.current && !document.querySelector(".tel-couche, .tel-feuille, [role=dialog]")) {
        rouvrir.current();
      }
      parti = 0;
    };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);

  const reculerRef = useRef(enArriereDUn);
  reculerRef.current = enArriereDUn;
  useEffect(() => {
    const f = () => reculerRef.current();
    window.addEventListener(RECULER, f);
    return () => window.removeEventListener(RECULER, f);
  }, []);

  const actif: EcranTel = couche || (surPlanning || surJour ? "jour" : surListe ? "clients" : "menu");
  const choisir = (e: EcranTel) => {
    if (e === actif && (e === "clients" || (e === "jour" && surJour))) return majTel({ haut: lireTel().haut + 1 });
    if (e === "clients") return clients("liste");
    if (e === "jour") return clients("jour");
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
      {Array.from({ length: profondeur }, (_, n) => (
        <NiveauRetour key={n} fermer={enArriereDUn} />
      ))}
      {sansHaut && (
        <header className="tel-haut tel-haut-page">
          <div className="tel-titre">
            <FlecheRetour />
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

      <BarreTel actif={actif} nonLues={unread} urgents={urgents} onChoisir={choisir} onAjouter={() => setAction("ajouter")} />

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
      <FeuillesTel email={email} />
      <SerieTel email={email} />
      <AppelTel onMessage={dire} />
      <WhatsAppTel />
      <MessageTel />
    </div>
  );
}

/** Un écran par où on est passé. */
type Vu = { cle: string; base: string; page: AdminPage; item?: SideItem; onglet: OngletTel; couche: "" | "notifs" | "menu" };
function NiveauRetour({ fermer }: { fermer: () => void }) {
  useRetour(true, fermer);
  return null;
}

function Ajouts({ onClient, onCommentaire, onRappel, onFormulaire, onSerie }: { onClient: () => void; onCommentaire: () => void; onRappel: () => void; onFormulaire: () => void; onSerie: () => void }) {
  const enCours = lireSerie();
  return (
    <div className="tel-acc menu ajouts">
      <Bloc cle="client" dessin="client" t="Un client" onClick={onClient} />
      <Bloc cle="commentaire" dessin="bulle" t="Un commentaire" onClick={onCommentaire} />
      <Bloc cle="rappel" dessin="reveil" t="Un rappel" onClick={onRappel} />
      <Bloc cle="formulaire" dessin="formulaire" t="Un formulaire" onClick={onFormulaire} />
      <Bloc cle="suite" data-serie-ouvrir="" ligne dessin="robot" t="Appels à la suite" sous={enCours ? `Reprendre, ${enCours.i + 1} sur ${enCours.ids.length}` : "10, 20 ou 30 clients d'affilée"} onClick={onSerie} />
    </div>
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
