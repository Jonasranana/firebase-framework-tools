import { Fragment, useState, type ReactNode } from "react";
import Bloc from "@/components/appli/Bloc";
import { DESSIN_RUBRIQUE, dessinDe, type NomDessin } from "@/components/appli/Dessins";
import FeuilleBas from "@/components/FeuilleBas";
import { FeuilleAppel, FeuilleWhatsApp } from "@/components/AppelTel";
import { choixPossible, nomWhatsApp, useWhatsApp } from "@/lib/whatsapp";
import PagesTel from "@/components/appli/Pages";
import { BoutonChercher } from "@/components/appli/Chercher";
import type { AdminPage } from "@/pages/AdminShell";
import type { SideConfig, SideItem } from "@/lib/crmSidebar";
import { useTeam } from "@/lib/crmTeam";
import { useGrandTexte, type Theme } from "@/lib/crmTheme";
import { DEMO } from "@/lib/demo";
import { nom, PAGE_TITLES, rangementMenu, sousNom } from "@/lib/menuCrm";
import { PAGES_ARCHIVES, pagesCachees } from "@/lib/pagesCrm";
import { changerVersion } from "@/lib/telephone";

/** Les quatre pages de tous les jours, en grand en haut du menu. */
const EN_GRAND: AdminPage[] = ["praimy", "loan", "terrain", "renta"];

// Le menu de l'appli (maquette « M-A » choisie par Jonas le 28/12) : les mêmes rubriques et les mêmes noms que le menu de
// l'ordinateur (lib/menuCrm.ts), chaque page avec son explication, puis les réglages en bas. Depuis le 30/12, les mêmes blocs et les mêmes dessins que l'accueil. Pac Pac et Planning sont déjà dans la barre du bas.
export type MenuProps = { email: string; userName: string; config: SideConfig; theme: Theme; basculerTheme: () => void; aller: (p: AdminPage, item?: SideItem) => void; onSignOut: () => void; actif: string };
type ReglageMenu = { k: string; t: string; sous: string; dessin: NomDessin; f: () => void; rouge?: boolean; on?: boolean };
function useMenu({ email, userName, config, theme, basculerTheme, aller, onSignOut }: Omit<MenuProps, "actif">) {
  const moi = useTeam()?.find((m) => m.email === email.toLowerCase());
  const [feuille, setFeuille] = useState<"" | "appel" | "whatsapp" | "sortir">("");
  const whatsapp = useWhatsApp();
  const rubriques = rangementMenu(config, pagesCachees(email))
    .map((g) => ({ ...g, liste: g.liste.filter((i) => !PAGES_ARCHIVES.includes(i.page) && !(i.core && (i.page === "leads" || i.page === "planning"))) }))
    .filter((g) => g.liste.length);
  const sombre = theme === "sombre";
  const [grand, basculerGrand] = useGrandTexte();
  const prenom = (moi?.name || userName).trim().split(/\s+/)[0] ?? "";
  const reglages: ReglageMenu[] = [
    { k: "grand", t: "Grand texte", sous: grand ? "Activé" : "Désactivé", dessin: "grandTexte", f: basculerGrand, on: grand },
    { k: "theme", t: "Mode sombre", sous: sombre ? "Activé" : "Désactivé", dessin: "lune", f: basculerTheme, on: sombre },
    { k: "appel", t: "Appeler avec", sous: "Quel téléphone", dessin: "telephone", f: () => setFeuille("appel") },
    ...(choixPossible() ? [{ k: "whatsapp", t: "WhatsApp avec", sous: nomWhatsApp(whatsapp), dessin: "bulle" as const, f: () => setFeuille("whatsapp") }] : []),
    { k: "ordi", t: "Ordinateur", sous: "La version complète", dessin: "ordinateur", f: () => changerVersion(true) },
    { k: "parametres", t: PAGE_TITLES.parametres, sous: "Profil, équipe, notifs", dessin: "roue", f: () => aller("parametres") },
    ...(DEMO ? [] : [{ k: "automatismes", t: PAGE_TITLES.automatismes, sous: "Ce qui se fait seul", dessin: "eclair" as const, f: () => aller("automatismes") }]),
    ...(DEMO ? [] : [{ k: "archivage", t: PAGE_TITLES.archivage, sous: "Anciens clients", dessin: "archives" as const, f: () => aller("archivage") }]),
    { k: "sortir", t: "Se déconnecter", sous: "Quitter l'appli", dessin: "sortie", f: () => setFeuille("sortir"), rouge: true },
  ];
  const feuilles = (
    <>
      {feuille === "appel" && <FeuilleAppel onFermer={() => setFeuille("")} />}
      {feuille === "whatsapp" && <FeuilleWhatsApp onFermer={() => setFeuille("")} />}
      {feuille === "sortir" && (
        <FeuilleBas titre="Se déconnecter ?" sousTitre={DEMO ? "La démonstration sera fermée." : "Il faudra se reconnecter avec Google."} onFermer={() => setFeuille("")}>
          <button type="button" onClick={onSignOut} className="tel-gros rouge">
            Se déconnecter
          </button>
          <button type="button" onClick={() => setFeuille("")} className="tel-lien">
            Rester
          </button>
        </FeuilleBas>
      )}
    </>
  );
  return { rubriques, reglages, feuilles, prenom: prenom.includes("@") ? "" : prenom };
}

/** L'explication d'une page. */
const sousDe = (it: SideItem) => (it.board === "appels_robot" ? "Les leads du robot" : sousNom(it));

export default function MenuTel(props: MenuProps) {
  const { email, actif, aller } = props;
  const { rubriques, reglages, feuilles, prenom } = useMenu(props);
  const [ouvert, setOuvert] = useState("");
  // Les pages de tous les jours en grand (choix de Jonas du 29/12) ; les autres rangées dessous, on touche pour ouvrir.
  const tous = rubriques.flatMap((r) => r.liste);
  const enGrand = EN_GRAND.map((p) => tous.find((i) => i.core && i.page === p)).filter((i): i is SideItem => !!i);
  const reste = rubriques.map((r) => ({ ...r, liste: r.liste.filter((i) => !enGrand.includes(i)) })).filter((r) => r.liste.length);
  const pageDe = (it: SideItem, ligne = false) => <Bloc key={it.id} cle={it.id} data-tuile={it.id} ligne={ligne} dessin={dessinDe(it)} t={nom(it)} sous={sousDe(it)} aria-current={actif === it.id ? "page" : undefined} onClick={() => aller(it.page, it)} />;
  // Une rubrique est une ligne ; on la touche, ses pages s'ouvrent dessous en carrés (la dernière en ligne si elle est seule).
  const rubrique = (k: string, t: string, sous: string, n: number, contenu: (seul: (i: number) => boolean) => ReactNode) => {
    const la = ouvert === k;
    return (
      <Fragment key={k}>
        <Bloc cle={k} ligne data-rubrique={t} dessin={DESSIN_RUBRIQUE[k] ?? "tableau"} t={t} sous={la ? undefined : sous} ouvert={la} onClick={() => setOuvert(la ? "" : k)} />
        {la && contenu((i) => n % 2 === 1 && i === n - 1)}
      </Fragment>
    );
  };
  return (
    <>
      <PagesTel
        nom="Menu"
        titre="Menu"
        aCote={prenom && <span className="tel-moi">{prenom}</span>}
        couche
        page="menu"
        onPage={() => {}}
        droite={<BoutonChercher email={email} />}
        pages={[
          {
            k: "menu",
            t: "Menu",
            contenu: () => (
              <div data-ecran-menu="" className="tel-acc menu">
                {enGrand.map((it) => pageDe(it))}
                {reste.map((r) => rubrique(r.id, r.titre, r.liste.map(nom).join(", "), r.liste.length, (seul) => r.liste.map((it, i) => pageDe(it, seul(i)))))}
                {rubrique("reglages", "Réglages", "Grand texte, mode sombre, ordinateur…", reglages.length, (seul) => reglages.map((r, i) => <Bloc key={r.k} cle={r.k} data-tuile={r.k} ligne={seul(i)} rouge={r.rouge} dessin={r.dessin} t={r.t} sous={r.sous} aria-pressed={r.on} onClick={r.f} />))}
              </div>
            ),
          },
        ]}
      />
      {feuilles}
    </>
  );
}
