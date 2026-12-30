import { TOTALS_VIEWERS, NEWS_VIEWERS, RENTA_VIEWERS, STATS_VIEWERS } from "@/lib/crm";
import React, { Suspense, useEffect, useRef, useState } from "react";
import LeadsCRM from "./LeadsCRM";
import { nom } from "@/lib/menuCrm";
import { memberName } from "@/lib/crmTeam";
import AccueilCRM from "@/components/AccueilCRM";
import BrandLoader from "@/components/BrandLoader";
import { chrono } from "@/lib/chrono";
import { COMPTE_DEMO, DEMO, chargerFonctions, entrerDemo, quitterDemo } from "@/lib/demo";
import { pagesCachees } from "@/lib/pagesCrm";
import { dansAppliIos, demanderIphone, pastille } from "@/lib/appliIos";
import { oublierGarde, relireGarde } from "@/lib/garde";
import { preparerPages } from "@/lib/pageAPart";
import { majTel } from "@/lib/telephone";

// Chronomètre invisible : fin d'un changement de page (rendu quand le code de la page est chargé).
function FinPage({ page }: { page: string }) {
  useEffect(() => {
    chrono.fin("changement-page", page);
  }, [page]);
  return null;
}
import AdminShell, { initialPage, rememberPage, type AdminPage, type PageTools } from "./AdminShell";
import type { SideItem } from "@/lib/crmSidebar";

// Les pages secondaires sont chargées à part (démarrage plus rapide), puis préparées quand l'appareil se repose.
import { ActiviteEquipe, ActusCRM, Archives, ArtisansCRM, Automatismes, BaremeCRM, BilanAppels, Chantiers, ClientsCRM, DocumentsPage, DossierRGE, DossiersBets, GonflageCRM, Parametres, ParrainageCRM, PraimyCRM, RentaMeta, SimulateurMarge, StatsCRM, TeamPage, Terrain, aPreparer } from "./pagesAPart";
import Nouveautes from "@/components/Nouveautes";
import ClientHote from "@/components/ClientHote";
import SuiviWhatsApp from "@/components/SuiviWhatsApp";
import { ouvrirClient } from "@/lib/ficheClient";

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
  uid: string;
  email: string | null;
  displayName?: string | null;
  metadata?: { creationTime?: string };
  delete?: () => Promise<void>;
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
    // Création de comptes fermée dans Firebase : cette adresse n'a pas été ajoutée par la direction.
    case "auth/admin-restricted-operation":
      return "Ce compte Google n'a pas accès au CRM.";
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
    // Onglet, écran d'accueil et application installée : logo orange du CRM à la place du bleu du site.
    const olds = Object.entries({ icon: "/crm-app-onglet-96.png", "apple-touch-icon": "/crm-app-apple-180.png", manifest: "/crm.webmanifest" }).flatMap(([rel, href]) => {
      const l = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!l) return [];
      const avant = l.href;
      l.href = href;
      return [{ l, href: avant }];
    });
    // Service worker des notifications (déjà enregistré si elles ont été activées) : gardé à jour.
    if ("serviceWorker" in navigator) navigator.serviceWorker.getRegistration("/").then((r) => r?.update()).catch(() => {});
    return () => {
      if (vp && vpAvant) vp.content = vpAvant;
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
    // Raccourcis de l'icône de l'appli Apple : /admin?raccourci=client | rappels | formulaire.
    const raccourci = u.searchParams.get("raccourci");
    if (raccourci) {
      u.searchParams.delete("raccourci");
      window.history.replaceState(null, "", `${u.pathname}${u.search}#${raccourci === "formulaire" ? "terrain" : "leads"}`);
      if (raccourci === "client") majTel({ onglet: "liste", nouveau: 1 });
      if (raccourci === "rappels") majTel({ onglet: "agenda" });
      return;
    }
    const id = u.searchParams.get("lead");
    if (!id) return;
    sessionStorage.setItem("crm-open-lead", id);
    // &bulle=1 (mail ou notification d'un message) : ouvre la bulle de la fiche.
    if (u.searchParams.has("bulle")) sessionStorage.setItem("crm-open-bulle", "1");
    // &prendre=1 (« Je m'en occupe » d'une notification).
    if (u.searchParams.has("prendre")) sessionStorage.setItem("crm-prendre", id);
    u.searchParams.delete("lead");
    u.searchParams.delete("bulle");
    u.searchParams.delete("prendre");
    window.history.replaceState(null, "", `${u.pathname}${u.search}#leads`);
  } catch {
    /* non essentiel */
  }
}

export default function OutilDevis() {
  useLeadFromUrl();
  useNoIndex();
  useCrmTabColor();
  // Démarrage en parallèle de la connexion : la base de données (et son cache local) s'initialise tout de suite.
  useEffect(() => {
    import("@/lib/crmDb").then((m) => m.crmFirestore()).catch(() => {});
  }, []);
  const [status, setStatus] = useState<
    "loading" | "signed-out" | "authorized" | "denied"
  >(DEMO ? "authorized" : "loading");
  const refuse = useRef(false); // compte refusé : l'écran « pas accès » reste affiché une fois le compte déconnecté
  const parGoogle = useRef(false); // connexion Google lancée depuis cet écran
  const [email, setEmail] = useState(DEMO ? COMPTE_DEMO : "");
  const [userName, setUserName] = useState(DEMO ? "Compte Démo" : "");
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
    if (DEMO) return; // démonstration : aucune session Firebase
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
          setStatus(refuse.current ? "denied" : "signed-out");
          return;
        }
        // Compte de démonstration : l'e-mail et le mot de passe sont bons, on le déconnecte et on ouvre les clients inventés.
        if (mail === COMPTE_DEMO) {
          await authInstance.signOut();
          entrerDemo();
          return;
        }
        // Accès : administrateur d'origine, ou personne ajoutée à l'équipe (claim
        // crm). Une personne tout juste ajoutée reçoit son claim à la première
        // connexion (fonction claimTeamAccess).
        let ok = ALLOWED_EMAILS.includes(mail);
        let inconnu = false; // le serveur a répondu : cette personne ne fait pas partie de l'équipe
        if (!ok) {
          try {
            ok = (await user.getIdTokenResult()).claims.crm === true;
            if (!ok) {
              const { getFunctions, httpsCallable } = await chargerFonctions();
              const r = await httpsCallable(getFunctions(app, "europe-west9"), "claimTeamAccess")();
              if ((r.data as { ok?: boolean }).ok) {
                await user.getIdToken(true);
                ok = true;
              } else inconnu = true;
            }
          } catch (e) {
            console.error(e);
          }
        }
        setEmail(mail);
        setUserName(memberName(mail, user.displayName ?? ""));
        if (ok) {
          // Prépare tout de suite la base du CRM (cache local) pour que les
          // tableaux s'affichent sans attendre, et ce que chaque page a lu la dernière fois.
          import("@/lib/crmDb").then((m) => m.crmFirestore()).catch(() => {});
          relireGarde(user.uid);
          import("@/lib/pannes").then((m) => m.envoyerPannes()).catch(() => {}); // panne notée sans réseau
          import("@/lib/activite").then(({ demarrerActivite }) => demarrerActivite(mail)).catch(() => {});
          import("@/lib/chrono").then(({ chrono }) => {
            chrono.utilisateur(mail);
            chrono.depuisOuverture("connexion");
          });
          setStatus("authorized");
        } else {
          refuse.current = true;
          setStatus("denied");
          // Aucun compte ne se crée depuis le CRM : celui que Google vient d'ouvrir pour un inconnu est supprimé aussitôt.
          // Tout autre compte (plus ancien, espace client du site, démonstration) est seulement déconnecté, jamais supprimé.
          const neuf = parGoogle.current && mail !== COMPTE_DEMO && Date.now() - Date.parse(user.metadata?.creationTime ?? "") < 60_000;
          if (inconnu) await (neuf && user.delete ? user.delete() : authInstance.signOut()).catch(() => authInstance.signOut());
        }
      });
    })().catch((e) => {
      console.error(e);
      setError("Impossible d'initialiser la connexion. Réessayez.");
      setStatus("signed-out");
    });
    return () => unsub();
  }, []);

  // Une fois le CRM affiché : les autres pages se préparent l'une après l'autre, pour s'ouvrir ensuite d'un coup.
  useEffect(() => {
    if (status !== "authorized") return;
    const t = setTimeout(() => void preparerPages(aPreparer(email)), 1200);
    return () => clearTimeout(t);
  }, [status, email]);

  const signIn = async () => {
    if (!authApi) return;
    setError("");
    refuse.current = false;
    parGoogle.current = true;
    const provider = new authApi.GoogleAuthProvider();
    // Toujours proposer le choix du compte Google (sinon Chrome reprend le compte du profil, ex. contact@).
    provider.setCustomParameters({ prompt: "select_account" });
    if (dansAppliIos()) {
      try {
        const idToken = await demanderIphone("google");
        await authApi.signInWithCredential(authApi.authInstance, authApi.GoogleAuthProvider.credential(idToken));
      } catch (e: any) {
        if (!/annule/.test(String(e?.message ?? e))) setError(e?.code ? authErrorMessage(e) : "Connexion impossible. Réessayez.");
      }
      return;
    }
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

  // Accès de démonstration seulement : l'équipe passe toujours par Google.
  const signInDemo = async (mail: string, motDePasse: string) => {
    setError("");
    refuse.current = false;
    parGoogle.current = false;
    if (!authApi) return setError("Connexion impossible. Réessayez.");
    if (mail.trim().toLowerCase() !== COMPTE_DEMO) return setError("Cet accès est réservé au compte de démonstration.");
    try {
      await authApi.signInWithEmailAndPassword(authApi.authInstance, COMPTE_DEMO, motDePasse);
    } catch (e: any) {
      setError(e?.code === "auth/network-request-failed" ? "Pas de connexion internet." : e?.code === "auth/too-many-requests" ? "Trop d'essais. Réessayez dans quelques minutes." : "Mot de passe incorrect.");
    }
  };

  const signOut = async () => {
    if (DEMO) return quitterDemo();
    refuse.current = false;
    setStatus("signed-out");
    // Les copies rapides (fiches, pages) restent sur l'appareil seulement tant qu'on est connecté.
    oublierGarde();
    await import("@/lib/copieFiches").then((c) => c.effacerCopies()).catch(() => {});
    pastille(0);
    if (authApi) await authApi.signOut(authApi.authInstance);
  };

  if (status === "authorized") {
    const permise = (p: AdminPage) => !DEMO || !(pagesCachees(email) as string[]).includes(p);
    // La station de gonflage a sa propre mise en page plein écran : le menu
    // n'y est pas affiché, le bouton retour ramène aux leads.
    if (page === "gonflage" && permise(page)) {
      return (
        <Suspense fallback={<BrandLoader full />}>
          <GonflageCRM email={email} onBack={() => navigate("leads")} />
        </Suspense>
      );
    }
    const narrow = (node: React.ReactNode) => <div className="max-w-2xl mx-auto">{node}</div>;
    // Contenu d'une page (utilisé par l'écran principal et par « Ouvrir en superposition »).
    const renderPage = (p: AdminPage, item: SideItem | null, tools: PageTools) => !permise(p) ? <p className="py-10 text-center text-sm text-gray-500">Cette page ne fait pas partie de la démonstration.</p> : (
      <Suspense fallback={<BrandLoader />}>
        <FinPage page={item?.id ?? p} />
        {p === "leads" && (
          <LeadsCRM
            key={item?.id ?? "leads"}
            email={email}
            boardView={item?.kind === "view" ? item.view : undefined}
            boardId={item?.kind === "view" ? item.board : undefined}
            onBoardViewChange={item?.kind === "view" ? (v) => tools.updateItem(item.id, { view: v }) : undefined}
            titre={item?.kind === "view" ? nom(item) : undefined}
          />
        )}
        {p === "artisans" && <ArtisansCRM email={email} />}
        {p === "automatismes" && <Automatismes />}
        {p === "parametres" && <Parametres email={email} tools={tools} onNavigate={(it) => navigate(it.page as AdminPage, it)} />}
        {(p === "archivage" || p === "corbeille" || p === "archives" || p === "pacarchive") && (
          <Archives email={email} depart={p === "corbeille" ? "corbeille" : p === "archives" ? "monday" : p === "pacarchive" ? "colonnes" : undefined} />
        )}
        {p === "bareme" && <BaremeCRM />}
        {p === "appels" &&
          (STATS_VIEWERS.includes(email.toLowerCase()) ? <BilanAppels /> : <p className="text-sm text-gray-500 py-10 text-center">Cette page est réservée à la direction.</p>)}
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
            onOpenLead={(id) => ouvrirClient(id)}
          />
        )}
        {p === "marges" && (TOTALS_VIEWERS.includes(email.toLowerCase()) ? <SimulateurMarge email={email} /> : <p className="text-sm text-gray-500 py-10 text-center">Cette page est réservée aux administrateurs.</p>)}
        {p === "clients" && narrow(<ClientsCRM email={email} />)}
        {p === "praimy" && <PraimyCRM email={email} />}
        {p === "parrainage" && <ParrainageCRM email={email} />}
        {p === "terrain" && (
          <Terrain
            email={email}
            onOpenLead={(id) => ouvrirClient(id)}
          />
        )}
        {p === "rge" && (NEWS_VIEWERS.includes(email.toLowerCase()) ? <DossierRGE email={email} /> : <p className="text-sm text-gray-500 py-10 text-center">Cette page est réservée à la direction.</p>)}
        {p === "activite" &&
          (email.toLowerCase() === "jonassitbon8@gmail.com" ? (
            <ActiviteEquipe />
          ) : (
            <p className="text-sm text-gray-500 py-10 text-center">Cette page est réservée à Jonas.</p>
          ))}
        {p === "bets" && (
          <DossiersBets
            email={email}
            onOpenLead={(id) => ouvrirClient(id)}
          />
        )}
        {(p === "planning" || p === "loan") &&
          (NEWS_VIEWERS.includes(email.toLowerCase()) ? (
            <Chantiers
              email={email}
              ongletDepart={p === "loan" ? "tournees" : undefined}
              onOpenLead={(id) => ouvrirClient(id)}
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
      {!DEMO && <Nouveautes email={email} />}
      <AdminShell
        email={email}
        userName={userName}
        page={page}
        activeItem={activeItem}
        onNavigate={navigate}
        onSignOut={signOut}
        renderPage={renderPage}
      />
      <ClientHote email={email} />
      <SuiviWhatsApp email={email} />
      </>
    );
  }

  // Démarrage : écran de chargement animé (pas de petite carte avec un rond qui tourne).
  if (status === "loading") return <BrandLoader full />;

  // Écran de connexion / accès refusé
  return <AccueilCRM refuse={status === "denied"} erreur={error} onConnexion={signIn} onDemo={signInDemo} onSortir={signOut} />;
}
