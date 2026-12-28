import { useState, type ReactNode } from "react";
import { Archive, LogOut, Monitor, Moon, Phone, Settings, Sun, Zap } from "lucide-react";
import FeuilleBas from "@/components/FeuilleBas";
import { FeuilleAppel } from "@/components/AppelTel";
import PagesTel from "@/components/appli/Pages";
import { BoutonChercher } from "@/components/appli/Chercher";
import { iconeDe } from "@/pages/AdminSidebar";
import type { AdminPage } from "@/pages/AdminShell";
import type { SideConfig, SideItem } from "@/lib/crmSidebar";
import { useTeam } from "@/lib/crmTeam";
import type { Theme } from "@/lib/crmTheme";
import { DEMO } from "@/lib/demo";
import { nom, PAGE_TITLES, rangementMenu, sousNom } from "@/lib/menuCrm";
import { PAGES_ARCHIVES, pagesCachees } from "@/lib/pagesCrm";
import { changerVersion } from "@/lib/telephone";

// Le menu de l'appli (maquette « M-A » choisie par Jonas le 28/12) : les mêmes rubriques et les mêmes noms que le menu de
// l'ordinateur (lib/menuCrm.ts), chaque page avec son explication, puis les réglages en bas. Pac Pac et Planning sont déjà dans la barre du bas.
export default function MenuTel({ email, userName, config, theme, basculerTheme, aller, onSignOut, actif }: { email: string; userName: string; config: SideConfig; theme: Theme; basculerTheme: () => void; aller: (p: AdminPage, item?: SideItem) => void; onSignOut: () => void; actif: string }) {
  const moi = useTeam()?.find((m) => m.email === email.toLowerCase());
  const [feuille, setFeuille] = useState<"" | "appel" | "sortir">("");
  const rubriques = rangementMenu(config, pagesCachees(email))
    .map((g) => ({ ...g, liste: g.liste.filter((i) => !PAGES_ARCHIVES.includes(i.page) && !(i.core && (i.page === "leads" || i.page === "planning"))) }))
    .filter((g) => g.liste.length);
  const sombre = theme === "sombre";
  const rapides: { k: string; t: string; icone: ReactNode; f: () => void; on?: boolean }[] = [
    { k: "appel", t: "Appels", icone: <Phone size={23} strokeWidth={1.9} />, f: () => setFeuille("appel") },
    { k: "theme", t: sombre ? "Clair" : "Sombre", icone: sombre ? <Sun size={23} strokeWidth={1.9} /> : <Moon size={23} strokeWidth={1.9} />, f: basculerTheme },
    { k: "ordi", t: "Ordinateur", icone: <Monitor size={23} strokeWidth={1.9} />, f: () => changerVersion(true) },
    { k: "parametres", t: "Réglages", icone: <Settings size={23} strokeWidth={1.9} />, f: () => aller("parametres") },
  ];
  const tuile = (k: string, t: string, sous: string, icone: ReactNode, f: () => void, rouge = false) => (
    <button key={k} type="button" data-tuile={k} onClick={f} aria-current={actif === k ? "page" : undefined} className={`tel-tuile ${rouge ? "rouge" : ""}`}>
      {icone}
      <span>
        {t}
        <small>{sous}</small>
      </span>
    </button>
  );
  const prenom = (moi?.name || userName).trim().split(/\s+/)[0] ?? "";
  return (
    <>
      <PagesTel
        nom="Menu"
        titre="Menu"
        aCote={!prenom.includes("@") && <span className="tel-moi">{prenom}</span>}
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
                {rubriques.map((r) => (
                  <section key={r.id} data-rubrique={r.titre}>
                    <h2>{r.titre}</h2>
                    <div className="tel-bloc tel-tuiles">
                      {r.liste.map((it) => {
                        const I = iconeDe(it);
                        return tuile(it.id, nom(it), it.board === "appels_robot" ? "Les leads du robot" : sousNom(it), <I size={22} strokeWidth={1.9} />, () => aller(it.page, it));
                      })}
                    </div>
                  </section>
                ))}
                <section data-rubrique="Réglages">
                  <h2>Réglages</h2>
                  <div className="tel-bloc tel-quatre-reglages">
                    {rapides.map(({ k, t, icone, f }) => (
                      <button key={k} type="button" data-rapide={k} onClick={f}>
                        {icone}
                        {t}
                      </button>
                    ))}
                  </div>
                  <div className="tel-bloc tel-tuiles">
                    {!DEMO && tuile("automatismes", PAGE_TITLES.automatismes, "Ce qui se fait seul", <Zap size={22} strokeWidth={1.9} />, () => aller("automatismes"))}
                    {!DEMO && tuile("archivage", PAGE_TITLES.archivage, "Anciens clients", <Archive size={22} strokeWidth={1.9} />, () => aller("archivage"))}
                    {tuile("sortir", "Se déconnecter", "Quitter l'appli", <LogOut size={22} strokeWidth={1.9} />, () => setFeuille("sortir"), true)}
                  </div>
                </section>
              </div>
            ),
          },
        ]}
      />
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
}
