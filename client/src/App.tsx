import { lazy, Suspense, type ComponentType } from "react";
import BrandLoader from "@/components/BrandLoader";
import AccordPub from "@/components/AccordPub";
import ErrorBoundary from "@/components/ErrorBoundary";
import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import IP5Energie from "@/pages/IP5Energie";


// Page chargée à la demande, mais qu'on peut télécharger à l'avance (preload) :
// une fois téléchargée, elle s'affiche directement, sans écran de chargement.
/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyPage = ComponentType<any>;
function lazyPage(factory: () => Promise<{ default: unknown }>) {
  let Loaded: AnyPage | null = null;
  const preload = (): Promise<unknown> =>
    factory().then((m) => { Loaded = m.default as AnyPage; return m; });
  const Lazy = lazy(preload as () => Promise<{ default: AnyPage }>);
  const Page = (props: any) => (Loaded ? <Loaded {...props} /> : <Lazy {...props} />);
  Page.preload = preload;
  return Page;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// Chargées à la demande : la page d'accueil (IP5 Énergie) reste légère, le
// reste du code (articles, pages légales, app voitures historique) n'est
// téléchargé que si le visiteur s'y rend.
const ArticlesList = lazyPage(() =>
  import("@/pages/Articles").then((m) => ({ default: m.ArticlesList })),
);
const ArticleDetail = lazyPage(() =>
  import("@/pages/Articles").then((m) => ({ default: m.ArticleDetail })),
);
const MentionsLegales = lazy(() =>
  import("@/pages/Legal").then((m) => ({ default: m.MentionsLegales })),
);
const Confidentialite = lazy(() =>
  import("@/pages/Legal").then((m) => ({ default: m.Confidentialite })),
);
// Pages du site IP5 Énergie (multi-pages). L'accueil (IP5Energie) est chargé
// d'emblée ; les pages intérieures sont chargées à la demande.
const PompeAChaleur = lazyPage(() => import("@/pages/PompeAChaleur"));
const PacVille = lazyPage(() => import("@/pages/PacVille"));
const ClientSpace = lazy(() => import("@/pages/ClientSpace"));
// « Où en est mon dossier ? » : lien personnel du client, sans mot de passe (voir functions/suiviClient.js).
const SuiviClient = lazy(() => import("@/pages/SuiviClient"));
// Lien du SMS après 2 NRP : le client choisit l'heure de l'appel (voir functions/smsNrp.js).
const EspacePoseur = lazy(() => import("@/pages/EspacePoseur"));
const CreneauLien = lazy(() => import("@/pages/CreneauLien"));
// Espace client (/mon-espace) : la page existe ; le serveur reste fermé (« arrive très bientôt »)
// tant que crm_settings/client_space n'est pas activé. Jamais référencée par Google (noindex + robots.txt).
const CLIENT_SPACE_PUBLIC = true;
// Landing pages dédiées aux campagnes publicitaires Meta (Facebook / Instagram).
const CampagnePAC = lazyPage(() => import("@/pages/CampagnePAC"));
const Desinscription = lazy(() => import("@/pages/Desinscription"));
const Avis = lazy(() => import("@/pages/Avis"));
const CampagneSolaire = lazyPage(() => import("@/pages/CampagneSolaire"));
// Landing B2B : stations de gonflage des pneumatiques (CEE TRA-SE-104),
// vendue aux entreprises/collectivités, pas aux particuliers.
const CampagneGonflage = lazy(() => import("@/pages/CampagneGonflage"));
const Aides = lazyPage(() => import("@/pages/Aides"));
const Realisations = lazyPage(() => import("@/pages/Realisations"));
const Contact = lazyPage(() => import("@/pages/Contact"));
// Outil interne privé (accès Google restreint) — non lié depuis le site public.
const OutilDevis = lazy(() => import("@/pages/OutilDevis"));
const EspaceArtisan = lazy(() => import("@/pages/EspaceArtisan"));
// Signature publique d'un pré-devis/contrat CEE Station de gonflage : pas
// de connexion, protégée par un jeton unique et imprévisible dans l'URL
// (voir GonflageCRM.tsx). Ne lie que la collection Firestore
// gonflage_signatures, jamais le dossier complet.
const GonflageSignature = lazy(() => import("@/pages/GonflageSignature"));

// Pages de l'outil interne (CRM, espace pro) : chargement orange.
// Partout ailleurs (site des clients) : chargement bleu, aux couleurs du site.
const isInternalPath = () =>
  /^\/(admin|outil-devis|espace-pro|marges-|gonflage-signature)/.test(window.location.pathname);
const PageSpinner = () => <BrandLoader full tone={isInternalPath() ? "crm" : "site"} />;

// Vitesse : une fois la page affichée, on télécharge discrètement les autres
// pages du site client. Un clic sur un bouton ou le menu s'ouvre alors tout de
// suite, sans écran de chargement. (Pas pour l'outil interne, ni en économie
// de données.)
if (typeof window !== "undefined" && !isInternalPath()) {
  const prefetch = () => {
    const c = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
    if (c?.saveData) return;
    [PompeAChaleur, CampagnePAC, Aides, Contact, Realisations, CampagneSolaire, ArticlesList, ArticleDetail, PacVille]
      .map((page) => page.preload)
      .reduce((p: Promise<unknown>, load) => p.then(() => load().catch(() => undefined)), Promise.resolve());
  };
  const later = () => {
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
    if (ric) ric(prefetch, { timeout: 3000 });
    else setTimeout(prefetch, 1200);
  };
  if (document.readyState === "complete") later();
  else window.addEventListener("load", later, { once: true });
}

function Router() {
  // Plus d'attente de la session avant d'afficher une page : seule l'ancienne app voitures s'en sert
  // (ses pages la vérifient elles-mêmes). Le site des clients s'affiche donc tout de suite.
  return (
    <Suspense fallback={<PageSpinner />}>
      <Switch>
        {/* La landing IP5 Énergie est la page d'accueil ; /ip5-energie reste
            en alias pour les liens déjà partagés. */}
        <Route path="/" component={IP5Energie} />
        <Route path="/ip5-energie" component={IP5Energie} />
        <Route path="/pompe-a-chaleur" component={PompeAChaleur} />
        <Route path="/pompe-a-chaleur/:ville" component={PacVille} />
        {CLIENT_SPACE_PUBLIC && <Route path="/mon-espace" component={ClientSpace} />}
        <Route path="/suivi/:jeton" component={SuiviClient} />
        <Route path="/creneau/:jeton" component={CreneauLien} />
        <Route path="/poseur" component={EspacePoseur} />
        {/* Landing pubs Meta : /pac (URL courte pour les annonces) + alias */}
        <Route path="/pac" component={CampagnePAC} />
        {/* Une page par département éligible (/pac/essonne, /pac/91…) : voir lib/departements.ts */}
        <Route path="/pac/:dep" component={CampagnePAC} />
        <Route path="/simulateur-pac" component={CampagnePAC} />
        {/* Lien des campagnes de réactivation (mail/SMS) : même page, leads
            marqués à part dans Monday et exclus du pixel Meta. */}
        <Route path="/aides-pac">
          {() => <CampagnePAC source="reactivation-pac" />}
        </Route>
        {/* Lien envoyé aux clients qui nous contactent sur WhatsApp : même page, fiche marquée
            « whatsapp-pac » dans le CRM, hors pixel Meta et hors « Rentabilité Meta ». */}
        <Route path="/pac-whatsapp">
          {() => <CampagnePAC source="whatsapp-pac" />}
        </Route>
        {/* Même lien, adresse plus douce à envoyer sur WhatsApp. */}
        <Route path="/mon-projet">
          {() => <CampagnePAC source="whatsapp-pac" />}
        </Route>
        <Route path="/desinscription" component={Desinscription} />
        <Route path="/avis" component={Avis} />
        <Route path="/solaire" component={CampagneSolaire} />
        <Route path="/chauffe-eau-solaire" component={CampagneSolaire} />
        {/* Landing pub Meta B2B : /gonflage (URL courte pour les annonces) + alias */}
        <Route path="/gonflage" component={CampagneGonflage} />
        <Route path="/gonflage-pneumatiques" component={CampagneGonflage} />
        <Route path="/aides" component={Aides} />
        <Route path="/realisations" component={Realisations} />
        <Route path="/contact" component={Contact} />
        {/* Rubrique « Conseils & actus » ; les anciennes adresses /articles redirigent ici. */}
        <Route path="/conseils" component={ArticlesList} />
        <Route path="/conseils/:slug" component={ArticleDetail} />
        <Route path="/articles">
          <Redirect to="/conseils" replace />
        </Route>
        <Route path="/articles/:slug">{(p: { slug: string }) => <Redirect to={`/conseils/${p.slug}`} replace />}</Route>
        <Route path="/mentions-legales" component={MentionsLegales} />
        <Route path="/confidentialite" component={Confidentialite} />
        {/* Espace Pro — accès restreint par connexion Google (2 comptes) */}
        {/* /espace-pro = espace des artisans partenaires ; l'outil interne IP5 est sur /admin */}
        <Route path="/espace-pro" component={EspaceArtisan} />
        <Route path="/admin" component={OutilDevis} />
        <Route path="/outil-devis" component={OutilDevis} />
        {/* Ancien lien sans connexion du simulateur de marge Prémi (coûts
            d'IP5 visibles par quiconque avait le lien) : fermé le 5/12. Le
            simulateur reste dans le CRM, menu « Marges PRAIMY ». */}
        <Route path="/marges-premi-1e3e9eef05"><Redirect to="/admin" replace /></Route>
        <Route path="/gonflage-signature/:token" component={GonflageSignature} />
        {/* Anciennes pages d'un modèle de location de voitures, retirées le 5/12 :
            les vieux liens renvoient vers l'accueil. */}
        <Route path="/autos"><Redirect to="/" replace /></Route>
        <Route path="/cars/:id"><Redirect to="/" replace /></Route>
        <Route path="/list-car"><Redirect to="/" replace /></Route>
        <Route path="/my-bookings"><Redirect to="/" replace /></Route>
        <Route path="/my-cars"><Redirect to="/" replace /></Route>
        <Route path="/profile"><Redirect to="/" replace /></Route>
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Router />
          <AccordPub />
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
