import { useState, type ReactNode } from "react";
import { ALargeSmall, Archive, ChevronDown, LogOut, Monitor, Moon, Phone, Settings, Sun, Zap } from "lucide-react";
import FeuilleBas from "@/components/FeuilleBas";
import { FeuilleAppel } from "@/components/AppelTel";
import PagesTel from "@/components/appli/Pages";
import { BoutonChercher } from "@/components/appli/Chercher";
import { iconeDe } from "@/pages/AdminSidebar";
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
// l'ordinateur (lib/menuCrm.ts), chaque page avec son explication, puis les réglages en bas. Pac Pac et Planning sont déjà dans la barre du bas.
// Le même contenu sert à l'onglet « Menu » de la barre du bas et au menu du haut à gauche (Tiroir.tsx).
export type MenuProps = { email: string; userName: string; config: SideConfig; theme: Theme; basculerTheme: () => void; aller: (p: AdminPage, item?: SideItem) => void; onSignOut: () => void; actif: string };
export type ReglageMenu = { k: string; t: string; sous: string; icone: ReactNode; f: () => void; rouge?: boolean; on?: boolean };
export function useMenu({ email, userName, config, theme, basculerTheme, aller, onSignOut }: Omit<MenuProps, "actif">) {
  const moi = useTeam()?.find((m) => m.email === email.toLowerCase());
  const [feuille, setFeuille] = useState<"" | "appel" | "sortir">("");
  const rubriques = rangementMenu(config, pagesCachees(email))
    .map((g) => ({ ...g, liste: g.liste.filter((i) => !PAGES_ARCHIVES.includes(i.page) && !(i.core && (i.page === "leads" || i.page === "planning"))) }))
    .filter((g) => g.liste.length);
  const sombre = theme === "sombre";
  const [grand, basculerGrand] = useGrandTexte();
  const prenom = (moi?.name || userName).trim().split(/\s+/)[0] ?? "";
  const ic = { size: 22, strokeWidth: 1.9 };
  const reglages: ReglageMenu[] = [
    { k: "grand", t: "Grand texte", sous: grand ? "Activé" : "Désactivé", icone: <ALargeSmall {...ic} size={23} />, f: basculerGrand, on: grand },
    { k: "theme", t: "Mode sombre", sous: sombre ? "Activé" : "Désactivé", icone: sombre ? <Sun {...ic} /> : <Moon {...ic} />, f: basculerTheme, on: sombre },
    { k: "appel", t: "Appels", sous: "Appeler avec…", icone: <Phone {...ic} />, f: () => setFeuille("appel") },
    { k: "ordi", t: "Ordinateur", sous: "La version complète", icone: <Monitor {...ic} />, f: () => changerVersion(true) },
    { k: "parametres", t: PAGE_TITLES.parametres, sous: "Profil, équipe, notifs", icone: <Settings {...ic} />, f: () => aller("parametres") },
    ...(DEMO ? [] : [{ k: "automatismes", t: PAGE_TITLES.automatismes, sous: "Ce qui se fait seul", icone: <Zap {...ic} />, f: () => aller("automatismes") }]),
    ...(DEMO ? [] : [{ k: "archivage", t: PAGE_TITLES.archivage, sous: "Anciens clients", icone: <Archive {...ic} />, f: () => aller("archivage") }]),
    { k: "sortir", t: "Se déconnecter", sous: "Quitter l'appli", icone: <LogOut {...ic} />, f: () => setFeuille("sortir"), rouge: true },
  ];
  const feuilles = (
    <>
      {feuille === "appel" && <FeuilleAppel onFermer={() => setFeuille("")} />}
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

/** L'explication d'une page, la même dans les deux menus. */
export const sousDe = (it: SideItem) => (it.board === "appels_robot" ? "Les leads du robot" : sousNom(it));

export default function MenuTel(props: MenuProps) {
  const { email, actif, aller } = props;
  const { rubriques, reglages, feuilles, prenom } = useMenu(props);
  const [ouvert, setOuvert] = useState("");
  const tuile = (k: string, t: string, sous: string, icone: ReactNode, f: () => void, rouge = false, on?: boolean) => (
    <button key={k} type="button" data-tuile={k} onClick={f} aria-current={actif === k ? "page" : undefined} aria-pressed={on} className={`tel-tuile ${rouge ? "rouge" : ""}`}>
      {icone}
      <span>
        {t}
        <small>{sous}</small>
      </span>
    </button>
  );
  // Les pages de tous les jours en grand (choix de Jonas du 29/12) ; les autres rangées dessous, on touche pour ouvrir.
  const tous = rubriques.flatMap((r) => r.liste);
  const enGrand = EN_GRAND.map((p) => tous.find((i) => i.core && i.page === p)).filter((i): i is SideItem => !!i);
  const reste = rubriques.map((r) => ({ ...r, liste: r.liste.filter((i) => !enGrand.includes(i)) })).filter((r) => r.liste.length);
  const pageDe = (it: SideItem) => {
    const I = iconeDe(it);
    return tuile(it.id, nom(it), sousDe(it), <I size={22} strokeWidth={1.9} />, () => aller(it.page, it));
  };
  const rang = (k: string, t: string, sous: string, contenu: () => ReactNode) => {
    const la = ouvert === k;
    return (
      <section key={k} className="tel-bloc tel-plier" data-rubrique={t}>
        <button type="button" aria-expanded={la} onClick={() => setOuvert(la ? "" : k)}>
          <span>
            {t}
            {!la && <small>{sous}</small>}
          </span>
          <ChevronDown size={20} strokeWidth={2.2} />
        </button>
        {la && <div className="tel-tuiles">{contenu()}</div>}
      </section>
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
              <div data-ecran-menu="" className="tel-blocs">
                <div className="tel-grandes">
                  {enGrand.map((it) => {
                    const I = iconeDe(it);
                    return (
                      <button key={it.id} type="button" data-tuile={it.id} aria-current={actif === it.id ? "page" : undefined} onClick={() => aller(it.page, it)} className="tel-bloc">
                        <i>
                          <I size={25} strokeWidth={1.9} />
                        </i>
                        {nom(it)}
                        <small>{sousNom(it)}</small>
                      </button>
                    );
                  })}
                </div>
                {reste.map((r) => rang(r.id, r.titre, r.liste.map(nom).join(", "), () => r.liste.map(pageDe)))}
                {rang("reglages", "Réglages", "Grand texte, mode sombre, ordinateur…", () => (
                  <>{reglages.map((r) => tuile(r.k, r.t, r.sous, r.icone, r.f, r.rouge, r.on))}</>
                ))}
              </div>
            ),
          },
        ]}
      />
      {feuilles}
    </>
  );
}
