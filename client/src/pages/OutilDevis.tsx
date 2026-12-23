import { TOTALS_VIEWERS, NEWS_VIEWERS, RENTA_VIEWERS, STATS_VIEWERS } from "@/lib/crm";
import React, { Suspense, lazy, useEffect, useState } from "react";
import {
  LogOut,
  Calculator,
  ShieldAlert,
} from "lucide-react";
import { LogoIP5 } from "./site-chrome";
import LeadsCRM from "./LeadsCRM";
import { memberName } from "@/lib/crmTeam";
import { whenIdle } from "@/lib/netSpeed";
import BrandLoader from "@/components/BrandLoader";
import { chrono } from "@/lib/chrono";

// Chronomètre invisible : fin d'un changement de page (rendu quand le code de la page est chargé).
function FinPage({ page }: { page: string }) {
  useEffect(() => {
    chrono.fin("changement-page", page);
  }, [page]);
  return null;
}
import AdminShell, { initialPage, rememberPage, type AdminPage, type PageTools } from "./AdminShell";
import type { SideItem } from "@/lib/crmSidebar";

// Les pages secondaires ne sont chargées qu'à l'ouverture (démarrage plus rapide).
const GonflageCRM = lazy(() => import("./GonflageCRM"));
const ClientsCRM = lazy(() => import("./ClientsCRM"));
const ArtisansCRM = lazy(() => import("./ArtisansCRM"));
const StatsCRM = lazy(() => import("./StatsCRM"));
const BaremeCRM = lazy(() => import("./BaremeCRM"));
const ArchivesMonday = lazy(() => import("./ArchivesMonday"));
const CorbeilleEtDoublons = lazy(() => import("./CorbeilleEtDoublons"));
const DocumentsPage = lazy(() => import("./DocumentsPage"));
const TeamPage = lazy(() => import("./TeamPage"));
const PraimyCRM = lazy(() => import("./PraimyCRM"));
const RentaMeta = lazy(() => import("./RentaMeta"));
const Chantiers = lazy(() => import("./Chantiers"));
const DossiersBets = lazy(() => import("./DossiersBets"));
const SimulateurMarge = lazy(() => import("./SimulateurMarge"));
const PacPacArchive = lazy(() => import("./PacPacArchive"));
const ActiviteEquipe = lazy(() => import("./ActiviteEquipe"));
const ParrainageCRM = lazy(() => import("./ParrainageCRM"));
const DossierRGE = lazy(() => import("./DossierRGE"));
const Terrain = lazy(() => import("./Terrain"));
const ActusCRM = lazy(() => import("./ActusCRM"));
import Nouveautes from "@/components/Nouveautes";

// ─────────────────────────────────────────────────────────────────────────
// OUTIL INTERNE — Simulateur de marge + aides pour nos devis de pompes à
// chaleur. PRIVÉ : réservé aux e-mails de la liste blanche ci-dessous.
// Non lié depuis le site public, non indexé (noindex). Aucune donnée n'est
// stockée : la vérification de l'e-mail se fait côté navigateur après la
// connexion Google (Firebase Authentication).
// ─────────────────────────────────────────────────────────────────────────

// Liste blanche des personnes autorisées. Pour ajouter/retirer quelqu'un,
// modifier cette liste (en minuscules) puis redéployer.
const ALLOWED_EMAILS = [
  "jonassitbon8@gmail.com",
  "alexis.sitbon@gmail.com",
  "carol.sitbon05@gmail.com",
];

// Injecte <meta name="robots" content="noindex"> le temps où la page est
// affichée (retiré ensuite pour ne pas désindexer le reste du site).
function useNoIndex() {
  useEffect(() => {
    const html = document.documentElement;
    const prevDir = html.style.direction;
    html.style.direction = "ltr";
    document.title = "Espace Pro — IP5 Énergie";
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => {
      html.style.direction = prevDir;
      meta.remove();
    };
  }, []);
}

type FirebaseUser = {
  email: string | null;
  displayName?: string | null;
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
  getIdTokenResult: () => Promise<{ claims: Record<string, unknown> }>;
} | null;

// Message clair selon l'erreur Firebase (surtout la configuration manquante).
function authErrorMessage(e: any): string {
  switch (e?.code) {
    case "auth/operation-not-allowed":
      return "Connexion Google non activée dans Firebase (Authentication → Sign-in method → Google → Activer).";
    case "auth/unauthorized-domain":
      return "Domaine non autorisé : ajoutez ip5-energie.web.app dans Firebase (Authentication → Settings → Authorized domains).";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "";
    default:
      return "Connexion impossible. Vérifiez votre compte Google.";
  }
}

// ── Page : gère la connexion Google + la liste blanche ─────────────────────
// Version pro (CRM) : barre du navigateur et logo de l'onglet en orange, remis à l'état normal en quittant.
function useCrmTabColor() {
  useEffect(() => {
    const ORANGE = "#173a5e"; // barre du navigateur : bleu nuit, couleur de la marque du CRM
    // CRM sur téléphone : comme une appli, l'écran reste à la taille du téléphone (pas de dézoom / zoom).
    const vp = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const vpAvant = vp?.content;
    if (vp) vp.content = "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover";
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const createdMeta = !meta;
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    const oldColor = meta.content;
    meta.content = ORANGE;
    // Icône de l'onglet : le vrai logo IP5 Énergie (les arcs), en orange.
    const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]'));
    const olds = links.map((l) => ({ l, href: l.href }));
    links.forEach((l) => (l.href = "/favicon-crm.png"));
    // Appli installable (« Ajouter à l'écran d'accueil ») : manifeste du CRM, seulement sur /admin.
    const manifest = document.createElement("link");
    manifest.rel = "manifest";
    manifest.href = "/crm.webmanifest";
    document.head.appendChild(manifest);
    const appleIcon = document.createElement("link");
    appleIcon.rel = "apple-touch-icon";
    appleIcon.href = "/crm-icon-192.png";
    document.head.appendChild(appleIcon);
    // Service worker des notifications (déjà enregistré si elles ont été activées) : gardé à jour.
    if ("serviceWorker" in navigator) navigator.serviceWorker.getRegistration("/").then((r) => r?.update()).catch(() => {});
    return () => {
      if (vp && vpAvant) vp.content = vpAvant;
      manifest.remove();
      appleIcon.remove();
      if (createdMeta) meta?.remove();
      else if (meta) meta.content = oldColor;
      olds.forEach(({ l, href }) => (l.href = href));
    };
  }, []);
}

// Lien d'une notification (/admin?lead=<id>) : ouvre directement la fiche dans Pac Pac.
// Fait avant le choix de la page de départ (initialPage lit ensuite #leads).
function useLeadFromUrl() {
  try {
    const u = new URL(window.location.href);
    const id = u.searchParams.get("lead");
    if (!id) return;
    sessionStorage.setItem("crm-open-lead", id);
    // &bulle=1 (mail ou notification d'un message) : ouvre la bulle de la fiche.
    if (u.searchParams.has("bulle")) sessionStorage.setItem("crm-open-bulle", "1");
    u.searchParams.delete("lead");
    u.searchParams.delete("bulle");
    window.history.replaceState(null, "", `${u.pathname}${u.search}#leads`);
  } catch {
    /* non essentiel */
  }
}

export default function OutilDevis() {
  useLeadFromUrl();
  useNoIndex();
  useCrmTabColor();
  // Démarrage en parallèle de la connexion : la base de données (et son cache local) s'initialise tout de suite,
  // puis, au repos et seulement sur bonne connexion, les pages les plus ouvertes se préchargent.
  useEffect(() => {
    import("@/lib/crmDb").then((m) => m.crmFirestore()).catch(() => {});
    whenIdle(() => {
      import("./StatsCRM").catch(() => {});
      import("./CorbeilleEtDoublons").catch(() => {});
      import("./DocumentsPage").catch(() => {});
    });
  }, []);
  const [status, setStatus] = useState<
    "loading" | "signed-out" | "authorized" | "denied"
  >("loading");
  const [email, setEmail] = useState("");
  const [userName, setUserName] = useState("");
  const [authApi, setAuthApi] = useState<any>(null);
  const [error, setError] = useState("");
  const [page, setPage] = useState<AdminPage>(initialPage);
  const [activeItem, setActiveItem] = useState<SideItem | null>(null);
  const navigate = (p: AdminPage, item?: SideItem) => {
    setPage(p);
    setActiveItem(item ?? null);
    rememberPage(p, item);
  };

  useEffect(() => {
    let unsub = () => {};
    (async () => {
      const [{ getEspaceProApp }, auth] = await Promise.all([
        import("@/lib/espacePro"),
        import("firebase/auth"),
      ]);
      // App Firebase dédiée à l'outil : authDomain = domaine du site public,
      // pour que la connexion se fasse en même origine (session persistante)
      // et que l'outil vive sur ip5-energie.web.app (pas de « kachoto »
      // visible). Nécessite d'avoir ajouté l'URI de redirection
      // https://ip5-energie.web.app/__/auth/handler côté OAuth Google.
      // Réutilisée par l'onglet Clients (Firestore) pour partager la même
      // session authentifiée.
      const app = await getEspaceProApp();
      const authInstance = auth.getAuth(app);
      setAuthApi({ ...auth, authInstance });
      // Connexion uniquement par pop-up (voir signIn) : pas de
      // getRedirectResult, qui pouvait resurgir une vieille erreur de
      // redirection restée coincée dans le stockage du navigateur.
      unsub = auth.onAuthStateChanged(authInstance, async (user: FirebaseUser) => {
        const mail = (user?.email ?? "").toLowerCase();
        if (!user || !mail) {
          setStatus("signed-out");
          return;
        }
        // Accès : administrateur d'origine, ou personne ajoutée à l'équipe (claim
        // crm). Une personne tout juste ajoutée reçoit son claim à la première
        // connexion (fonction claimTeamAccess).
        let ok = ALLOWED_EMAILS.includes(mail);
        if (!ok) {
          try {
            ok = (await user.getIdTokenResult()).claims.crm === true;
            if (!ok) {
              const { getFunctions, httpsCallable } = await import("firebase/functions");
              const r = await httpsCallable(getFunctions(app, "europe-west9"), "claimTeamAccess")();
              if ((r.data as { ok?: boolean }).ok) {
                await user.getIdToken(true);
                ok = true;
              }
            }
          } catch (e) {
            console.error(e);
          }
        }
        setEmail(mail);
        setUserName(memberName(mail, user.displayName ?? ""));
        if (ok) {
          // Prépare tout de suite la base du CRM (cache local) pour que les
          // tableaux s'affichent sans attendre.
          import("@/lib/crmDb").then((m) => m.crmFirestore()).catch(() => {});
          import("@/lib/activite").then(({ demarrerActivite }) => demarrerActivite(mail)).catch(() => {});
          import("@/lib/chrono").then(({ chrono }) => {
            chrono.utilisateur(mail);
            chrono.depuisOuverture("connexion");
          });
          setStatus("authorized");
        } else {
          setStatus("denied");
        }
      });
    })().catch((e) => {
      console.error(e);
      setError("Impossible d'initialiser la connexion. Réessayez.");
      setStatus("signed-out");
    });
    return () => unsub();
  }, []);

  const signIn = async () => {
    if (!authApi) return;
    setError("");
    const provider = new authApi.GoogleAuthProvider();
    // Toujours proposer le choix du compte Google (sinon Chrome reprend le compte du profil, ex. contact@).
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      // Uniquement pop-up : session fiable même quand le domaine du site
      // diffère de l'authDomain Firebase, et aucun résidu de redirection.
      await authApi.signInWithPopup(authApi.authInstance, provider);
    } catch (e: any) {
      if (e?.code === "auth/popup-blocked") {
        setError(
          "Votre navigateur a bloqué la fenêtre de connexion. Autorisez les pop-ups pour ce site, puis réessayez.",
        );
        return;
      }
      setError(authErrorMessage(e));
    }
  };

  const signOut = async () => {
    // La copie rapide des fiches reste sur l'appareil seulement tant qu'on est connecté.
    await import("@/lib/copieFiches").then((c) => c.effacerCopies()).catch(() => {});
    if (authApi) await authApi.signOut(authApi.authInstance);
  };

  if (status === "authorized") {
    // La station de gonflage a sa propre mise en page plein écran : le menu
    // n'y est pas affiché, le bouton retour ramène aux leads.
    if (page === "gonflage") {
      return (
        <Suspense fallback={<BrandLoader full />}>
          <GonflageCRM email={email} onBack={() => navigate("leads")} />
        </Suspense>
      );
    }
    const narrow = (node: React.ReactNode) => <div className="max-w-2xl mx-auto">{node}</div>;
    // Contenu d'une page (utilisé par l'écran principal et par « Ouvrir en superposition »).
    const renderPage = (p: AdminPage, item: SideItem | null, tools: PageTools) => (
      <Suspense fallback={<BrandLoader />}>
        <FinPage page={item?.id ?? p} />
        {p === "leads" && (
          <LeadsCRM
            key={item?.id ?? "leads"}
            email={email}
            boardView={item?.kind === "view" ? item.view : undefined}
            boardId={item?.kind === "view" ? item.board : undefined}
            onBoardViewChange={item?.kind === "view" ? (v) => tools.updateItem(item.id, { view: v }) : undefined}
          />
        )}
        {p === "artisans" && <ArtisansCRM email={email} />}
        {p === "corbeille" && (
          <CorbeilleEtDoublons
            email={email}
            onOpenLead={(id) => {
              try {
                sessionStorage.setItem("crm-open-lead", id);
              } catch {}
              navigate("leads");
            }}
          />
        )}
        {p === "bareme" && <BaremeCRM />}
        {p === "archives" && <ArchivesMonday email={email} />}
        {p === "stats" &&
          (STATS_VIEWERS.includes(email.toLowerCase()) ? (
            <StatsCRM email={email} />
          ) : (
            <p className="text-center text-gray-500 text-sm py-10">Les statistiques sont réservées aux administrateurs.</p>
          ))}
        {p === "documents" && <DocumentsPage />}
        {p === "equipe" && (
          <TeamPage
            email={email}
            onOpenLead={(id) => {
              try {
                sessionStorage.setItem("crm-open-lead", id);
              } catch {}
              navigate("leads");
            }}
          />
        )}
        {p === "marges" && (TOTALS_VIEWERS.includes(email.toLowerCase()) ? <SimulateurMarge email={email} /> : <p className="text-sm text-gray-500 py-10 text-center">Cette page est réservée aux administrateurs.</p>)}
        {p === "clients" && narrow(<ClientsCRM email={email} />)}
        {p === "praimy" && <PraimyCRM email={email} />}
        {p === "parrainage" && <ParrainageCRM email={email} />}
        {p === "terrain" && (
          <Terrain
            email={email}
            onOpenLead={(id) => {
              try {
                sessionStorage.setItem("crm-open-lead", id);
              } catch {}
              navigate("leads");
            }}
          />
        )}
        {p === "rge" && (NEWS_VIEWERS.includes(email.toLowerCase()) ? <DossierRGE email={email} /> : <p className="text-sm text-gray-500 py-10 text-center">Cette page est réservée à la direction.</p>)}
        {p === "activite" &&
          (email.toLowerCase() === "jonassitbon8@gmail.com" ? (
            <ActiviteEquipe />
          ) : (
            <p className="text-sm text-gray-500 py-10 text-center">Cette page est réservée à Jonas.</p>
          ))}
        {p === "pacarchive" && (
          <PacPacArchive
            email={email}
            onOpenLead={(id) => {
              try {
                sessionStorage.setItem("crm-open-lead", id);
              } catch {}
              navigate("leads");
            }}
          />
        )}
        {p === "bets" && (
          <DossiersBets
            email={email}
            onOpenLead={(id) => {
              try {
                sessionStorage.setItem("crm-open-lead", id);
              } catch {}
              navigate("leads");
            }}
          />
        )}
        {(p === "planning" || p === "loan") &&
          (NEWS_VIEWERS.includes(email.toLowerCase()) ? (
            <Chantiers
              email={email}
              ongletDepart={p === "loan" ? "tournees" : undefined}
              onOpenLead={(id) => {
                try {
                  sessionStorage.setItem("crm-open-lead", id);
                } catch {}
                navigate("leads");
              }}
            />
          ) : (
            <p className="text-sm text-gray-500 py-10 text-center">Cette page est réservée à la direction.</p>
          ))}
        {p === "renta" && (RENTA_VIEWERS.includes(email.toLowerCase()) ? <RentaMeta email={email} /> : <p className="text-sm text-gray-500 py-10 text-center">Cette page est réservée à la direction.</p>)}
        {p === "actus" && (NEWS_VIEWERS.includes(email.toLowerCase()) ? <ActusCRM /> : <p className="text-sm text-gray-500 py-10 text-center">Cette page est réservée à la direction.</p>)}
      </Suspense>
    );
    return (
      <>
      <Nouveautes email={email} />
      <AdminShell
        email={email}
        userName={userName}
        page={page}
        activeItem={activeItem}
        onNavigate={navigate}
        onSignOut={signOut}
        renderPage={renderPage}
      />
      </>
    );
  }

  // Démarrage : écran de chargement animé (pas de petite carte avec un rond qui tourne).
  if (status === "loading") return <BrandLoader full />;

  // Écran de connexion / accès refusé
  return (
    <div
      dir="ltr"
      className="min-h-screen bg-gray-50 flex items-center justify-center px-4"
    >
      <div className="max-w-sm w-full bg-white rounded-3xl border border-gray-100 shadow-sm p-8 text-center">
        <LogoIP5 className="h-10 mx-auto mb-6" />

        {status === "signed-out" && (
          <>
            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#2b5a8f] flex items-center justify-center mx-auto mb-4">
              <Calculator size={26} />
            </div>
            <h1 className="text-xl font-bold text-gray-900 mb-2">
              Espace Pro
            </h1>
            <p className="text-sm text-gray-500 mb-6">
              Accès réservé aux professionnels IP5 Énergie. Connectez-vous
              avec votre compte Google autorisé.
            </p>
            <button
              onClick={signIn}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#2b5a8f] text-white font-semibold px-6 py-3 rounded-full hover:bg-blue-800 transition-colors"
            >
              Se connecter avec Google
            </button>
            {error && <p className="text-red-600 text-xs mt-4">{error}</p>}
          </>
        )}

        {status === "denied" && (
          <>
            <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mx-auto mb-4">
              <ShieldAlert size={26} />
            </div>
            <h1 className="text-xl font-bold text-gray-900 mb-2">
              Accès non autorisé
            </h1>
            <p className="text-sm text-gray-500 mb-6">
              Ce compte n'a pas accès à cet outil.
            </p>
            <button
              onClick={signOut}
              className="w-full inline-flex items-center justify-center gap-2 bg-gray-100 text-gray-700 font-semibold px-6 py-3 rounded-full hover:bg-gray-200 transition-colors"
            >
              <LogOut size={16} /> Se déconnecter
            </button>
          </>
        )}
      </div>
    </div>
  );
}
