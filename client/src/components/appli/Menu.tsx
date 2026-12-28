import { useState, type ReactNode } from "react";
import { Archive, LogOut, Monitor, Moon, Settings, Sun, Zap } from "lucide-react";
import FeuilleBas from "@/components/FeuilleBas";
import { FeuilleAppel } from "@/components/AppelTel";
import PagesTel from "@/components/appli/Pages";
import { BoutonChercher } from "@/components/appli/Chercher";
import { Combine } from "@/components/appli/Morceaux";
import { iconeDe } from "@/pages/AdminSidebar";
import type { AdminPage } from "@/pages/AdminShell";
import type { SideConfig, SideItem } from "@/lib/crmSidebar";
import { useTeam } from "@/lib/crmTeam";
import type { Theme } from "@/lib/crmTheme";
import { DEMO } from "@/lib/demo";
import { nom, rangementMenu } from "@/lib/menuCrm";
import { PAGES_ARCHIVES, pagesCachees } from "@/lib/pagesCrm";
import { changerVersion } from "@/lib/telephone";

// Le menu de l'appli : les réglages qu'on touche souvent, puis les mêmes rubriques et les mêmes noms que le menu de
// l'ordinateur (lib/menuCrm.ts). Pac Pac et Planning sont déjà dans la barre du bas.
// Le même contenu sert à l'onglet « Menu » de la barre du bas et au menu du haut à gauche (Tiroir.tsx).
export type MenuProps = { email: string; userName: string; config: SideConfig; theme: Theme; basculerTheme: () => void; aller: (p: AdminPage, item?: SideItem) => void; onSignOut: () => void; actif: string };
export function useMenu({ email, userName, config, theme, basculerTheme, aller, onSignOut }: Omit<MenuProps, "actif">) {
  const moi = useTeam()?.find((m) => m.email === email.toLowerCase());
  const [feuille, setFeuille] = useState<"" | "appel" | "sortir">("");
  const rubriques = rangementMenu(config, pagesCachees(email))
    .map((g) => ({ ...g, liste: g.liste.filter((i) => !PAGES_ARCHIVES.includes(i.page) && !(i.core && (i.page === "leads" || i.page === "planning"))) }))
    .filter((g) => g.liste.length);
  const sombre = theme === "sombre";
  const rapides: { k: string; t: string; icone: ReactNode; f: () => void; on?: boolean }[] = [
    { k: "appel", t: "Appels", icone: <Combine taille={22} />, f: () => setFeuille("appel") },
    { k: "theme", t: sombre ? "Clair" : "Sombre", icone: sombre ? <Sun size={24} strokeWidth={1.9} /> : <Moon size={24} strokeWidth={1.9} />, f: basculerTheme },
    { k: "ordi", t: "Ordinateur", icone: <Monitor size={24} strokeWidth={1.9} />, f: () => changerVersion(true) },
    { k: "parametres", t: "Réglages", icone: <Settings size={24} strokeWidth={1.9} />, f: () => aller("parametres") },
  ];
  const prenom = (moi?.name || userName).trim().split(/\s+/)[0] || "Menu";
  const reglages: { k: string; t: string; icone: ReactNode; f: () => void; rouge?: boolean }[] = [
    ...(DEMO ? [] : [{ k: "automatismes", t: "Automatismes", icone: <Zap size={24} strokeWidth={1.8} />, f: () => aller("automatismes") }]),
    ...(DEMO ? [] : [{ k: "archivage", t: "Archives", icone: <Archive size={24} strokeWidth={1.8} />, f: () => aller("archivage") }]),
    { k: "sortir", t: "Se déconnecter", icone: <LogOut size={24} strokeWidth={1.8} />, f: () => setFeuille("sortir"), rouge: true },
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
  return { rubriques, rapides, reglages, feuilles, prenom: prenom.includes("@") ? "Menu" : prenom };
}

export default function MenuTel(props: MenuProps) {
  const { email, actif, aller } = props;
  const { rubriques, rapides, reglages, feuilles, prenom } = useMenu(props);
  const tuile = (k: string, t: string, icone: ReactNode, f: () => void, rouge = false) => (
    <button key={k} type="button" data-tuile={k} onClick={f} aria-current={actif === k ? "page" : undefined} className={`tel-tuile ${rouge ? "rouge" : ""}`}>
      {icone} {t}
    </button>
  );
  return (
    <>
      <PagesTel
        nom="Menu"
        titre={prenom}
        couche
        page="menu"
        onPage={() => {}}
        droite={<BoutonChercher email={email} />}
        pages={[
          {
            k: "menu",
            t: "Menu",
            tete: (
              <div className="tel-tete courte">
                <div className="tel-rapide">
                  {rapides.map(({ k, t, icone, f }) => (
                    <button key={k} type="button" data-rapide={k} onClick={f}>
                      <span className="tel-rond">{icone}</span>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            ),
            contenu: () => (
              <div data-ecran-menu="" className="tel-blocs">
                {rubriques.map((r) => (
                  <section key={r.id} data-rubrique={r.titre} className="tel-bloc">
                    <h2>{r.titre}</h2>
                    <div className="tel-tuiles">
                      {r.liste.map((it) => {
                        const I = iconeDe(it);
                        return tuile(it.id, nom(it), <I size={24} strokeWidth={1.8} />, () => aller(it.page, it));
                      })}
                    </div>
                  </section>
                ))}
                <section className="tel-bloc">
                <h2>Réglages</h2>
                <div className="tel-tuiles">
                  {reglages.map((r) => tuile(r.k, r.t, r.icone, r.f, r.rouge))}
                </div>
                </section>
              </div>
            ),
          },
        ]}
      />
      {feuilles}
    </>
  );
}
