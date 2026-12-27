import { useEffect, useState, type ReactNode } from "react";
import { AlarmClock, ChevronLeft, ClipboardCheck, MessageSquarePlus, UserPlus } from "lucide-react";
import "@/crm-telephone.css";
import AppelTel from "@/components/AppelTel";
import BarreTel, { type EcranTel } from "@/components/appli/Barre";
import { PlaceBarre } from "@/components/BarrePage";
import BrandLoader from "@/components/BrandLoader";
import FeuilleBas from "@/components/FeuilleBas";
import FeuillesTel from "@/components/appli/Feuilles";
import MenuTel from "@/components/appli/Menu";
import NotifsTel from "@/components/appli/Notifs";
import { BoutonChercher, Recherche } from "@/components/appli/Chercher";
import type { AdminPage } from "@/pages/AdminShell";
import type { Lead } from "@/lib/crm";
import { openNotifTarget, useNotifs } from "@/lib/crmNotifs";
import type { SideConfig, SideItem } from "@/lib/crmSidebar";
import type { Theme } from "@/lib/crmTheme";
import { useApresAppel } from "@/lib/apresAppel";
import { teinte } from "@/lib/etiquetteTel";
import { ouvrirClient } from "@/lib/ficheClient";
import { changerVersion, dire, lireTel, majTel, ouvrirFeuille, poserEcran, retourMenu, useClavier, useRetour, useSansZoom, useTel, type OngletTel } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// Le CRM sur téléphone et tablette, comme une vraie appli. Une barre en bas, la même partout : Clients, Planning,
// « + », Notifs, Menu. Le haut est bleu nuit, le reste une feuille blanche (crm-telephone.css).
//  - écrans à onglets (Clients, Planning, PRAIMY…) : ils dessinent leur propre haut (components/appli/Pages.tsx) ;
//  - autres pages : le haut simple d'ici, avec le nom de la page et le retour au menu ;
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
  children: ReactNode;
}) {
  // Posé avant l'affichage : les écrans enfants en ont besoin dès leur ouverture.
  useState(() => {
    document.documentElement.classList.add("crm-appli");
    poserEcran("appli");
  });
  useEffect(() => {
    document.documentElement.classList.add("crm-appli");
    // Barre d'état du téléphone : le même bleu nuit que le haut de l'appli, en clair comme en sombre.
    const meta = document.querySelector('meta[name="theme-color"]');
    const avant = meta?.getAttribute("content") ?? "";
    meta?.setAttribute("content", "#173a5e");
    return () => {
      document.documentElement.classList.remove("crm-appli");
      meta?.setAttribute("content", avant);
    };
  }, []);
  useClavier();
  useSansZoom();
  useApresAppel();

  const { onglet, pages } = useTel();
  const { unread } = useNotifs();
  const [couche, setCouche] = useState<"" | "notifs" | "menu">("");
  const [place, setPlace] = useState<HTMLElement | null>(null);
  const [action, setAction] = useState<"" | "ajouter" | "commentaire" | "rappel">("");

  useEffect(() => setCouche(""), [page, activeItem?.id]);
  useEffect(() => {
    const f = () => setCouche("menu");
    window.addEventListener("tel-menu", f);
    return () => window.removeEventListener("tel-menu", f);
  }, []);
  // Le planning est un écran de l'appli (rappels et chantiers ensemble) : la page de l'ordinateur y mène.
  useEffect(() => {
    if (page !== "planning") return;
    majTel({ onglet: "agenda", planning: "chantiers" });
    onNavigate("leads");
  }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  const surClients = page === "leads" && !activeItem?.board;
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
  // « Retour » du téléphone : l'écran du dessus se ferme, puis on revient aux clients.
  useRetour(!surListe, () => clients("liste"));
  useRetour(!!couche, () => setCouche(""));

  const actif: EcranTel = couche || (surPlanning ? "planning" : surListe ? "clients" : "menu");
  const choisir = (e: EcranTel) => {
    if (e === actif && (e === "clients" || e === "planning")) return majTel({ haut: lireTel().haut + 1 });
    if (e === "clients") return clients("liste");
    if (e === "planning") return clients("agenda");
    setCouche(couche === e ? "" : e);
  };

  return (
    <div data-appli="" className="relative flex min-h-[100dvh] flex-col" dir="ltr">
      {pages === 0 && (
        <header className="tel-haut tel-haut-page">
          <div className="tel-titre">
            {surListe || surPlanning ? (
              <span className="tel-rond" />
            ) : (
              <button type="button" onClick={retourMenu} aria-label="Retour" className="tel-rond">
                <ChevronLeft size={27} strokeWidth={2.2} />
              </button>
            )}
            <h1>{surListe ? "Clients" : surPlanning ? "Planning" : title}</h1>
            <BoutonChercher email={email} />
          </div>
          <div ref={setPlace} />
          <i aria-hidden className="tel-coins" />
        </header>
      )}
      <main data-crm-page="" className="relative w-full min-w-0 flex-1">
        <PlaceBarre.Provider value={place}>{attente || page === "planning" ? <BrandLoader /> : children}</PlaceBarre.Provider>
      </main>

      {couche && (
        <div className="fixed inset-0 z-40">
          {couche === "notifs" ? (
            <NotifsTel email={email} onOuvrir={(n) => openNotifTarget(n, () => (setCouche(""), majTel({ planning: "chantiers" }), clients("agenda")))} />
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
          />
        </FeuilleBas>
      )}
      {(action === "commentaire" || action === "rappel") && (
        <FeuilleBas haute titre={action === "rappel" ? "Rappeler quel client ?" : "Écrire à propos de qui ?"} onFermer={() => setAction("")}>
          <Recherche email={email} onChoisir={(l: Lead) => (action === "rappel" ? ouvrirFeuille("rappel", l.id) : ouvrirClient(l.id))} />
        </FeuilleBas>
      )}
      <FeuillesTel email={email} />
      <AppelTel onMessage={dire} />
      <MessageTel />
    </div>
  );
}

function Ajouts({ onClient, onCommentaire, onRappel, onFormulaire }: { onClient: () => void; onCommentaire: () => void; onRappel: () => void; onFormulaire: () => void }) {
  return (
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
  );
}

// Petit message en bas de l'écran ; « Annuler » revient en arrière.
function MessageTel() {
  const { message } = useTel();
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
