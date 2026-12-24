import { createPortal } from "react-dom";
import React, { useEffect, useLayoutEffect, useState } from "react";
import "@/pac-moderne.css";
import { IsometricSurfaceIllustration } from "@/components/IsometricStepScenes";
import IsometricHouseIllustration, { type Energie } from "@/components/IsometricHouseIllustration";
import {
  ShieldCheck,
  CheckCircle2,
  Clock,
  Phone,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  BadgeCheck,
  Droplet,
  Flame,
  HelpCircle,
  ArrowLeft,
  Calculator,
  HandCoins,
  Lock,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import {
  PageLayout,
  Simulator,
  AvantagesSection,
  AidesSection,
  AvisSection,
  FinalCTA,
  SectionHead,
  FRENCH_PHONE_REGEX,
  submitCallbackRequest,
  trackStep,
  horsPub,
  compterEtape,
  choisirTitrePac,
  CreneauAppel,
  EnteteSimuMobile,
  simulationCommencee,
  oublierSimulation,
  questionsRestantes,
  reprendreEnHaut,
  type CallbackRequest,
} from "./ip5-sections";
import { DEPARTEMENTS, trouverDepartement, type Departement } from "@/lib/departements";

// ─────────────────────────────────────────────────────────────────────────
// LANDING PAGE DÉDIÉE — Campagne publicitaire Meta (Facebook / Instagram).
// Route : /pac (alias /simulateur-pac).
//
// Objectif unique : convertir le clic d'une publicité en LEAD qualifié.
// Le message du hero est calé (« message match ») sur l'angle des annonces :
// l'ÉLIGIBILITÉ AUX AIDES (prime CEE). On réutilise le simulateur
// de captation de l'accueil : les leads partent dans la même collection
// Firestore « ip5_leads » (puis sync Monday), avec source « landing-pac-meta »
// enregistrée par le simulateur, et l'événement Meta Pixel « Lead » est
// déclenché à la soumission (voir submitLead dans ip5-sections.tsx).
//
// Différences avec l'accueil : une seule intention (pas de cartes de
// navigation qui font sortir du tunnel), une preuve sociale renforcée et une
// FAQ qui lève les objections classiques (prix, locataire, copropriété…).
// ─────────────────────────────────────────────────────────────────────────

const scrollToSimulateur = (e: React.MouseEvent) => {
  e.preventDefault();
  document
    .getElementById("simulateur")
    ?.scrollIntoView({ behavior: "smooth", block: "center" });
};

// Questions/réponses : chaque item lève une objection qui bloque la
// conversion. Réponses courtes, rassurantes, sans promesse ferme de montant.
const FAQ_ITEMS = [
  {
    q: "Combien coûte une pompe à chaleur, aides déduites ?",
    a: "Tout dépend de votre logement et de vos revenus. La prime CEE, plus élevée depuis décembre 2026, est déduite directement de votre devis. Le simulateur vous dit gratuitement si vous y avez droit, puis un conseiller calcule votre reste à charge exact avec vous.",
  },
  {
    q: "Le simulateur m'engage-t-il à quelque chose ?",
    a: "Non. Il est 100 % gratuit et sans engagement. Vous obtenez une estimation de vos aides, et nous vous rappelons simplement pour affiner votre projet. Vous restez libre à chaque étape.",
  },
  {
    q: "Qui s'occupe des démarches administratives ?",
    a: "Nous. Le montage du dossier de prime CEE est géré de A à Z par nos équipes. Les aides sont déduites directement de votre devis : vous ne faites pas l'avance de trésorerie.",
  },
  {
    q: "Suis-je éligible si je suis locataire ou en copropriété ?",
    a: "Les aides s'adressent en priorité aux propriétaires occupants et bailleurs. En copropriété, des dispositifs existent aussi. Le plus simple : renseignez votre situation dans le simulateur, on vous dit en 1 minute ce à quoi vous avez droit.",
  },
  {
    q: "Intervenez-vous dans mon département ?",
    a: "Nous intervenons dans la plupart des départements de France métropolitaine, hors pourtour méditerranéen et Corse. Indiquez votre code postal dans le simulateur : nous vous confirmons tout de suite si votre commune est couverte.",
  },
  {
    q: "Combien puis-je vraiment économiser ?",
    a: "Une pompe à chaleur restitue jusqu'à 4 kWh de chaleur pour 1 kWh d'électricité consommé. En remplacement d'une vieille chaudière fioul ou gaz, la facture de chauffage peut être divisée par deux à trois. L'économie exacte dépend de votre logement.",
  },
];

const FaqItem = ({ q, a }: { q: string; a: string }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-slate-200/80 dark:border-slate-700 rounded-2xl bg-white dark:bg-slate-900 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-4 text-left px-6 py-5 font-semibold text-[#0f2a47] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
      >
        <span>{q.replace(/ ([?!])/g, "\u00a0$1")}</span>
        <ChevronDown
          size={20}
          className={`flex-shrink-0 text-[#2b5a8f] dark:text-blue-400 transition-transform duration-300 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {open && (
        <p className="px-6 pb-6 -mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">
          {a}
        </p>
      )}
    </div>
  );
};

// Une couleur par énergie, au style des tuiles du simulateur (ordinateur).
// Téléphone : `doux` = pastille claire et icône de couleur, bien distinctes entre elles.
const HEATING_OPTIONS = [
  { value: "Fioul", label: "Fioul", icon: Droplet, tint: "from-amber-300 to-amber-500", doux: "from-amber-400 to-orange-500", vif: "#f97316", energie: "fioul" as Energie, anim: "ip5-ico-reflet" },
  { value: "Gaz", label: "Gaz", icon: Flame, tint: "from-[#4a7fc1] to-[#1d4e89]", doux: "from-sky-400 to-sky-600", vif: "#0ea5e9", energie: "gaz" as Energie, anim: "ip5-ico-flamme" },
  { value: "Electrique", label: "Électrique", icon: Zap, tint: "from-yellow-300 to-yellow-500", doux: "from-violet-400 to-violet-600", vif: "#8b5cf6", energie: "electrique" as Energie, anim: "ip5-ico-eclair" },
  { value: "Autre", label: "Autre", icon: HelpCircle, tint: "from-slate-400 to-slate-600", doux: "from-slate-400 to-slate-600", vif: "#64748b", energie: "autre" as Energie, anim: "" },
];

const INITIAL_CALLBACK: CallbackRequest = {
  firstName: "",
  lastName: "",
  phone: "",
  postalCode: "",
  currentHeating: "",
  company: "",
};

const inputClass =
  "w-full px-4 py-3.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[16px] text-gray-900 dark:text-white placeholder:text-slate-400 focus:border-[#2b5a8f] focus:ring-4 focus:ring-[#2b5a8f]/10 outline-none transition-colors";

// Carte au même format que le simulateur (en-tête bleu nuit « Simulateur
// d'aides 2026 ») : le passage de la question rapide au simulateur complet
// se fait sans changement visuel.
// Qui nous sommes : la vraie société, joignable, avec son adresse (confiance).
export const IdentiteIP5 = ({ className = "" }: { className?: string }) => (
  <div className={`ip5-simu rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-[13px] text-slate-600 shadow-sm lg:border-white/15 lg:bg-white/5 lg:text-white/75 ${className}`}>
    <p className="font-bold text-[#0f2a47] lg:text-white">Qui sommes-nous ?</p>
    <p className="mt-1 leading-relaxed">
      <b className="text-slate-800 lg:text-white">IP5 Énergie</b> (société IP5 Conseils) est une entreprise familiale française, installée au
      45 rue de Maubeuge, 75009 Paris (SIREN 890 293 277). Un conseiller vous rappelle lui-même, vous explique vos aides et monte
      vos dossiers. Une question ?{" "}
      <a href="tel:+33695920409" className="font-bold text-[#1f4b7f] underline underline-offset-2 lg:text-amber-200">06 95 92 04 09</a>
    </p>
  </div>
);

// /pac sur téléphone (24/12) : pendant les questions, le simulateur occupe exactement l'écran.
// Rien ne défile, le dessin, le titre et les réponses gardent leur place (styles : pac-moderne.css).
export const useEcranFixe = (actif: boolean) => {
  useLayoutEffect(() => {
    if (!actif) return;
    const html = document.documentElement;
    html.classList.add("ip5-question");
    // Dès qu'on touche une case à remplir, le dessin se replie pour que les cases et le bouton restent
    // au-dessus du clavier. Il ne revient pas à la fermeture du clavier : le bouton bougerait sous le doigt.
    const saisie = (e: FocusEvent) => {
      if ((e.target as Element | null)?.matches?.('#simulateur input:not([type="range"])')) html.classList.add("ip5-saisie");
    };
    document.addEventListener("focusin", saisie);
    return () => {
      document.removeEventListener("focusin", saisie);
      html.classList.remove("ip5-question", "ip5-saisie");
    };
  }, [actif]);
};

const QuickShell = ({
  children,
  onBack,
  badge,
  progress = 6,
}: {
  children: React.ReactNode;
  onBack?: () => void;
  badge: string;
  progress?: number;
}) => (
  <div className="rounded-[1.75rem] max-lg:rounded-none max-w-md max-lg:max-w-none max-lg:min-h-[calc(100svh-4rem)] xl:max-w-lg 2xl:max-w-xl min-[2200px]:max-w-2xl w-full mx-auto overflow-hidden text-left ip5-carte ip5-simu bg-white border border-slate-200/80 max-lg:border-0 shadow-[0_24px_60px_-28px_rgba(11,26,44,0.45)] max-lg:shadow-none">
    <EnteteSimuMobile onBack={onBack} progress={progress} />
    <div className="hidden lg:block relative bg-gradient-to-br from-[#173a5e] via-[#1d4e89] to-[#2b5a8f] px-5 pt-3 pb-3 sm:pt-4 sm:pb-4 text-white">
      <div className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-amber-300/80 to-transparent" aria-hidden="true"></div>
      <div className="flex items-center justify-between gap-3">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 text-[13px] font-semibold text-white/80 hover:text-white transition-colors -ml-1 px-1 py-0.5 rounded-lg"
          >
            <ArrowLeft size={16} /> Retour
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-bold whitespace-nowrap">
            <Sparkles size={15} className="text-amber-300" /> Simulateur d'aides 2026
          </span>
        )}
        <span className="text-[12px] font-semibold text-white/85 bg-white/10 border border-white/15 rounded-full px-2.5 py-0.5 whitespace-nowrap">
          {badge}
        </span>
      </div>
      <p className="mt-2 sm:mt-3 flex items-center gap-3 text-[11.5px] text-white/80">
        <span className="flex items-center gap-1"><Clock size={12} /> 1 minute</span>
        <span className="flex items-center gap-1"><CheckCircle2 size={12} /> Gratuit</span>
        <span className="flex items-center gap-1"><ShieldCheck size={12} /> Sans engagement</span>
      </p>
    </div>
    <div className="ip5-etape ip5-corps px-4 pt-4 pb-6 sm:p-7">{children}</div>
  </div>
);

// Point d'entrée de la landing : une question (chauffage), puis le choix le
// plus simple possible — simulation, être rappelé ou appeler. Beaucoup de
// visiteurs mobiles abandonnent devant un formulaire en plusieurs étapes ;
// ici, un clic suffit pour entrer en contact.
// Test de deux titres (A : actuel, B : nouveau) : chaque visiteur voit toujours le même, tiré au hasard.
const TitrePac = () => {
  const [t] = useState(choisirTitrePac);
  const fort = "text-transparent bg-clip-text bg-gradient-to-r from-[#e8590c] to-[#f59f00] lg:from-amber-300 lg:to-yellow-200";
  return t === "B" ? (
    <>
      Remplacez votre chaudière fioul ou gaz,{" "}
      <span className={fort}>sans avancer d'argent</span>
    </>
  ) : (
    <>
      Votre pompe à chaleur, <span className={fort}>prime déduite du devis</span>
    </>
  );
};

// Message déjà écrit : l'équipe voit tout de suite que la personne vient du site.
const whatsappSite = `https://wa.me/33749525267?text=${encodeURIComponent("Bonjour, je viens de votre site ip5energie.fr et j'aimerais avoir des informations sur la pompe à chaleur et les aides.")}`;
const LogoWhatsApp = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.4-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.53.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.91-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.42.25-.69.25-1.29.18-1.41-.07-.13-.27-.2-.57-.35M12.04 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.9-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.89 9.88M20.45 3.49A11.8 11.8 0 0 0 12.04 0C5.5 0 .16 5.33.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.9 11.9 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.9a11.8 11.8 0 0 0-3.49-8.41" />
  </svg>
);

// Barre du bas sur téléphone (/pac et accueil), dessinée hors de la page : elle reste là même si on descend.
export const BarreContact = ({ onWhatsApp, onAppel }: { onWhatsApp?: () => void; onAppel?: () => void }) =>
  createPortal(
    <nav className="ip5-bandeau lg:hidden" aria-label="Nous contacter">
      <a href={whatsappSite} target="_blank" rel="noopener noreferrer" onClick={onWhatsApp} className="est-whatsapp">
        <LogoWhatsApp /> WhatsApp
      </a>
      <a href="tel:+33695920409" onClick={onAppel} aria-label="Appeler le 06 95 92 04 09">
        <Phone strokeWidth={2.4} /> Appeler
      </a>
    </nav>,
    document.body,
  );

// `onQuitter` : ouvert depuis l'accueil (téléphone), en plein écran dès la 1re question ; « Retour » ramène à l'accueil.
export const QuickStart = ({ source, onQuitter }: { source: string; onQuitter?: () => void }) => {
  const [heating, setHeating] = useState("");
  // Choix touché sur téléphone : 180 ms de pression et de couleur avant la suite.
  const [choixEnCours, setChoixEnCours] = useState<string | null>(null);
  const [mode, setMode] = useState<"" | "rappel" | "simulation">("");
  const [form, setForm] = useState<CallbackRequest>(INITIAL_CALLBACK);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  // Maison ou appartement : la pompe à chaleur air/eau ne concerne que les maisons.
  const [housing, setHousing] = useState<"" | "Maison" | "Appartement">("");
  // Électrique ou autre : une pompe à chaleur air/eau a besoin de radiateurs à eau ou d'un plancher chauffant.
  // Sans circuit d'eau, on l'explique et on s'arrête là (pas de fiche, pas de « prospect » compté par Meta).
  const [sansRadiateurs, setSansRadiateurs] = useState(false);
  const [radiateurs, setRadiateurs] = useState<"" | "oui" | "nsp">("");
  // Simulation commencée lors d'une visite précédente (réponses gardées sur l'appareil du visiteur).
  const [commencee, setCommencee] = useState(simulationCommencee);
  const [reprendre, setReprendre] = useState(false);
  // Compteur anonyme des visites de /pac (aucune donnée personnelle) : arrivée sur la page, chauffage choisi,
  // choix rappel ou simulation, demande de rappel envoyée, appel. Lu dans le CRM (page Pub Meta).
  useEffect(() => compterEtape(source, "page"), [source]);
  useEffect(() => {
    if (heating) compterEtape(source, "chauffage");
  }, [heating, source]);
  useEffect(() => {
    if (mode) compterEtape(source, mode === "rappel" ? "choix_rappel" : "choix_simulation");
  }, [mode, source]);
  useEffect(() => {
    if (done) compterEtape(source, "rappel_envoye");
  }, [done, source]);

  // Dès la première réponse (ou « Être rappelé »), et jusqu'au retour au premier écran.
  useEcranFixe(!!onQuitter || mode !== "" || heating !== "");
  useLayoutEffect(reprendreEnHaut, [mode, heating, sansRadiateurs, done]);
  if (mode === "simulation") {
    return <Simulator fixe source={source} tone="pro" initialHeating={heating} radiateurs={radiateurs} reprise={reprendre ? commencee : null} onExit={() => { setMode(""); setHeating(""); setRadiateurs(""); setCommencee(null); setReprendre(false); }} />;
  }

  const trackCall = () => {
    compterEtape(source, "appel");
    trackContact();
  };
  const trackContact = () => {
    try {
      if (!horsPub(source))
        (window as any).fbq?.("track", "Contact", { content_category: source });
    } catch {
      /* sans effet sur l'appel */
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!housing) next.housing = "Indiquez votre type de logement.";
    if (!form.firstName.trim()) next.firstName = "Indiquez votre prénom.";
    if (!form.lastName.trim()) next.lastName = "Indiquez votre nom.";
    if (!FRENCH_PHONE_REGEX.test(form.phone.trim()))
      next.phone = "Numéro de téléphone invalide.";
    if (!/^\d{5}$/.test(form.postalCode.trim()))
      next.postalCode = "Code postal à 5 chiffres.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSubmitting(true);
    try {
      await submitCallbackRequest({ ...form, currentHeating: heating }, `${source}-rappel`);
      setDone(true);
    } catch {
      setErrors({ submit: "Une erreur est survenue. Appelez-nous au 06 95 92 04 09." });
    } finally {
      setSubmitting(false);
    }
  };

  const title = "text-[22px] sm:text-2xl font-extrabold tracking-tight text-[#0f2a47] dark:text-white text-center leading-tight";
  const goldBtn =
    "w-full inline-flex items-center justify-center gap-2.5 rounded-2xl py-4 text-[17px] font-bold text-[#0b1a2c] bg-gradient-to-r from-amber-200 via-amber-300 to-amber-200 shadow-lg shadow-amber-500/25 hover:brightness-105 active:scale-[0.99] transition disabled:opacity-60";

  if (done) {
    return (
      <QuickShell badge="Demande envoyée">
        <div className="text-center py-2">
          <span className="mx-auto mb-4 w-16 h-16 rounded-full bg-amber-50 dark:bg-amber-950/30 flex items-center justify-center">
            <CheckCircle2 className="text-amber-500" size={36} />
          </span>
          <h3 className={title}>Merci {form.firstName.trim()} !</h3>
          <p className="text-slate-600 dark:text-slate-300 mt-2">
            Votre demande est bien reçue. Un conseiller IP5 Énergie vous rappelle très rapidement.
          </p>
          <div className="mt-4 text-left">
            <CreneauAppel />
          </div>
        </div>
      </QuickShell>
    );
  }

  if (mode === "rappel" && housing === "Appartement") {
    return (
      <QuickShell badge="Rappel gratuit" onBack={() => setHousing("")}>
        <div className="text-center py-2">
          <h3 className={title}>Nos installations sont réservées aux maisons</h3>
          <p className="text-slate-600 dark:text-slate-300 mt-2 text-sm">
            Une pompe à chaleur demande de la place à l'extérieur et l'accord de la copropriété : nous ne
            l'installons donc pas en appartement. Merci de votre intérêt !
          </p>
          <button type="button" onClick={() => setHousing("Maison")} className={`${goldBtn} mt-5`}>
            Je me suis trompé, c'est une maison
          </button>
        </div>
      </QuickShell>
    );
  }

  if (mode === "rappel") {
    return (
      <QuickShell badge="Rappel gratuit" onBack={() => { setMode(""); setHeating(""); }}>
        <form onSubmit={submit} noValidate>
          <h3 className={title}>On vous rappelle</h3>
          <p className="text-center text-sm text-slate-500 dark:text-slate-400 mt-1.5 mb-5">
            Un conseiller vous appelle pour estimer vos aides.
          </p>
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
            className="hidden"
            aria-hidden="true"
          />
          <div className="space-y-3">
            <div>
              <div className="grid grid-cols-2 gap-3">
                {(["Maison", "Appartement"] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => { setHousing(h); setErrors((e) => ({ ...e, housing: "" })); }}
                    className={`rounded-xl border-2 py-3 font-bold text-[15px] transition ${housing === h ? "border-amber-300 bg-amber-50 text-[#0f2a47]" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}
                  >
                    {h}
                  </button>
                ))}
              </div>
              {errors.housing && <p className="text-red-600 text-xs mt-1">{errors.housing}</p>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <input
                  className={inputClass}
                  placeholder="Prénom"
                  autoComplete="given-name"
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                />
                {errors.firstName && <p className="text-red-600 text-xs mt-1">{errors.firstName}</p>}
              </div>
              <div>
                <input
                  className={inputClass}
                  placeholder="Nom"
                  autoComplete="family-name"
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                />
                {errors.lastName && <p className="text-red-600 text-xs mt-1">{errors.lastName}</p>}
              </div>
            </div>
            <div>
              <input
                className={inputClass}
                type="tel"
                inputMode="tel"
                placeholder="Téléphone"
                autoComplete="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              {errors.phone && <p className="text-red-600 text-xs mt-1">{errors.phone}</p>}
            </div>
            <div>
              <input
                className={inputClass}
                inputMode="numeric"
                maxLength={5}
                placeholder="Code postal"
                autoComplete="postal-code"
                value={form.postalCode}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value.replace(/\D/g, "") })}
              />
              {errors.postalCode && <p className="text-red-600 text-xs mt-1">{errors.postalCode}</p>}
            </div>
            {errors.submit && <p className="text-red-600 text-sm">{errors.submit}</p>}
            <button type="submit" disabled={submitting} className={goldBtn}>
              {submitting ? "Envoi…" : "Être rappelé(e)"} {!submitting && <ArrowRight size={18} />}
            </button>
            <p className="text-[11.5px] text-slate-400 dark:text-slate-500 leading-relaxed text-center">
              En cliquant sur « Être rappelé(e) », j'accepte d'être recontacté(e) par IP5 Énergie au sujet de ma
              demande. Mes données ne sont jamais revendues et je peux exercer mes droits (accès, rectification,
              suppression) à tout moment.
            </p>
          </div>
        </form>
      </QuickShell>
    );
  }

  if (!heating) {
    return (
      <QuickShell badge="C'est parti !" onBack={onQuitter} progress={choixEnCours ? 12 : 6}>
        {/* Téléphone : la maison en grand, puis le chauffage (le <h1> reste pour Google). */}
        <div className="lg:hidden ip5-scene ip5-scene-accueil">
          <IsometricHouseIllustration surface={100} compact energie={HEATING_OPTIONS.find((o) => o.value === choixEnCours)?.energie ?? null} />
        </div>
        {commencee ? (
          <div className="text-center" data-reprise>
            <h3 className={title}>Bon retour&nbsp;👋</h3>
            <p className="mt-1 text-[14.5px] text-slate-500">Votre simulation est déjà commencée.</p>
            <ul className="mt-3 space-y-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left text-[15px] text-[#0f2a47]">
              {[
                `Chauffage : ${HEATING_OPTIONS.find((o) => o.value === commencee.currentHeating)?.label ?? commencee.currentHeating}`,
                `${commencee.housingType}, ${commencee.ownerStatus.toLowerCase()}`,
                ...(commencee.step > 3 ? [[commencee.surface > 0 ? `${commencee.surface} m²` : "", commencee.department.split(" - ").slice(1).join(" - ")].filter(Boolean).join(" · ")].filter(Boolean) : []),
              ].map((l) => (
                <li key={l} className="flex items-center gap-2.5 font-semibold">
                  <CheckCircle2 size={18} className="shrink-0 text-emerald-600" /> {l}
                </li>
              ))}
            </ul>
            <button
              type="button"
              className={`${goldBtn} mt-3 !text-[16px]`}
              onClick={() => {
                setHeating(commencee.currentHeating);
                setRadiateurs(commencee.radiateurs);
                setReprendre(true);
                setMode("simulation");
              }}
            >
              Reprendre : plus que {questionsRestantes(commencee.step)} questions <ArrowRight size={18} />
            </button>
            <button type="button" onClick={() => { oublierSimulation(); setCommencee(null); }} className="mt-2 px-3 py-1.5 text-[14px] font-semibold text-[#1f4b7f] underline underline-offset-4">
              Recommencer du début
            </button>
          </div>
        ) : (
        <>
        <h3 className={title}><span className="lg:hidden">Votre chauffage actuel&nbsp;?</span><span className="max-lg:hidden">Comment chauffez-vous votre logement&nbsp;?</span></h3>
        <p className="ip5-sous lg:hidden"><b>1 minute</b> · Pose par un artisan RGE QualiPAC</p>
        <p className="hidden lg:block text-center text-sm text-slate-500 dark:text-slate-400 mt-1">
          Un clic pour estimer vos aides.
        </p>
        {/* Téléphone : fioul et gaz en grand (les plus aidés), électrique et autre juste dessous, toujours visibles. */}
        <div className="lg:hidden grid grid-cols-2 gap-2.5">
          {HEATING_OPTIONS.map(({ value, label, icon: Icon, doux, vif, anim }, i) => {
            const touche = choixEnCours === value;
            const grand = value === "Fioul" || value === "Gaz";
            return (
              <button
                key={value}
                type="button"
                onClick={() => {
                  if (choixEnCours) return;
                  if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(10);
                  setChoixEnCours(value);
                  window.setTimeout(() => {
                    setChoixEnCours(null);
                    setHeating(value);
                    trackStep(source, 1, { currentHeating: value });
                    if (value === "Fioul" || value === "Gaz") setMode("simulation");
                  }, 180);
                }}
                className={`ip5-tuile-chauffage ip5-flotte flex items-center bg-white ${grand ? "flex-col justify-center gap-2 rounded-2xl border-2 py-3.5" : "gap-2.5 rounded-xl border border-slate-200 px-2.5 py-2 text-left"} shadow-[0_1px_2px_rgba(15,42,71,0.06)] transition-[transform,box-shadow,border-color] duration-150 animate-in fade-in slide-in-from-bottom-2 fill-mode-both`}
                style={{
                  animationDelay: `${i * 50}ms`,
                  animationDuration: "300ms",
                  transform: touche ? "scale(0.96)" : undefined,
                  borderColor: touche || grand ? vif : undefined,
                  boxShadow: touche ? `0 0 0 2px ${vif}55, 0 6px 18px -6px ${vif}` : undefined,
                }}
                data-choix-chauffage
              >
                <span className={`relative shrink-0 ${grand ? "w-14 h-14 rounded-2xl" : "w-9 h-9 rounded-lg"} bg-gradient-to-br ${doux} text-white flex items-center justify-center shadow-sm overflow-hidden`}>
                  {anim === "ip5-ico-reflet" && <span className="ip5-ico-reflet absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/50 to-transparent" aria-hidden="true"></span>}
                  <Icon size={grand ? 30 : 20} strokeWidth={2.2} className={anim === "ip5-ico-reflet" ? "" : anim} />
                </span>
                <span className={`font-bold text-[#0f2a47] ${grand ? "text-[18px]" : "text-[15px] leading-tight"}`}>
                  {label}
                  {!grand && <span className="block text-[11.5px] font-medium text-slate-500">{value === "Electrique" ? "radiateurs à eau" : "bois, propane…"}</span>}
                </span>
              </button>
            );
          })}
        </div>
        <div className="hidden lg:grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 mt-4 sm:mt-5">
          {HEATING_OPTIONS.map(({ value, label, icon: Icon, tint }) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setHeating(value);
                trackStep(source, 1, { currentHeating: value });
                // Fioul ou gaz : directement les questions, sans écran intermédiaire.
                if (value === "Fioul" || value === "Gaz") setMode("simulation");
              }}
              className="group flex flex-row sm:flex-col items-center gap-2.5 px-3 py-3 sm:px-0 sm:py-6 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all"
            >
              <span className={`w-11 h-11 sm:w-16 sm:h-16 shrink-0 rounded-xl sm:rounded-2xl bg-gradient-to-br ${tint} text-white flex items-center justify-center shadow-md`}>
                <Icon className="w-[22px] h-[22px] sm:w-7 sm:h-7" />
              </span>
              <span className="font-bold text-[17px] text-[#0f2a47] dark:text-white">{label}</span>
            </button>
          ))}
        </div>
        </>
        )}
        {!onQuitter && <BarreContact onWhatsApp={trackContact} onAppel={trackCall} />}
        <div className="max-lg:hidden mt-1.5 lg:mt-4 flex items-center justify-center gap-2 text-[13.5px] font-semibold">
          <button type="button" onClick={() => setMode("rappel")} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[#1f4b7f] hover:bg-slate-100 transition-colors">
            <Clock size={15} /> Être rappelé(e)
          </button>
          <span className="text-slate-300">·</span>
          <a href="tel:+33695920409" onClick={trackCall} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[#1f4b7f] hover:bg-slate-100 transition-colors">
            <Phone size={15} /> 06 95 92 04 09
          </a>
        </div>
        <p className="hidden lg:flex mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 items-center justify-center gap-4 text-[12px] font-semibold text-slate-400">
          <span className="flex items-center gap-1"><Lock size={13} /> Données protégées</span>
          <span className="flex items-center gap-1"><BadgeCheck size={13} /> Entreprise française</span>
        </p>
      </QuickShell>
    );
  }

  // Électrique ou autre : une seule question en plus, les radiateurs.
  const choix =
    "ip5-flotte bg-white w-full flex items-center gap-3.5 px-4 py-3.5 text-left rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-[#2b5a8f]/50 hover:bg-slate-50 active:bg-slate-100 transition-colors";
  const repondre = (r: "oui" | "nsp" | "non") => {
    compterEtape(source, `radiateurs_${r}`);
    if (r === "non") return setSansRadiateurs(true);
    setRadiateurs(r);
    setMode("simulation");
  };
  if (sansRadiateurs) {
    return (
      <QuickShell badge={`Chauffage : ${heating === "Electrique" ? "Électrique" : heating}`} onBack={() => setSansRadiateurs(false)}>
        <div className="lg:hidden ip5-scene"><IsometricSurfaceIllustration surface={100} /></div>
        <div className="text-center lg:py-1">
          <h3 className={title}>La pompe à chaleur air/eau n'est pas adaptée à votre maison</h3>
          <p className="text-slate-600 dark:text-slate-300 mt-3 text-[15px] leading-relaxed">
            Elle remplace une chaudière : elle chauffe l'eau qui circule dans des radiateurs ou un plancher
            chauffant. Sans ce circuit d'eau, il faudrait d'abord en installer un, ce qui coûte cher.
          </p>
          <p className="text-slate-600 dark:text-slate-300 mt-3 text-[15px]">Une question ? Un conseiller vous répond.</p>
          <a href="tel:+33695920409" onClick={trackCall} className={`${goldBtn} mt-5`}>
            <Phone size={19} /> 06 95 92 04 09
          </a>
          <button type="button" onClick={() => setSansRadiateurs(false)} className="mt-3 text-[14px] font-semibold text-[#1f4b7f] underline underline-offset-4">
            Je me suis trompé, j'ai des radiateurs à eau
          </button>
          {/* L'accueil s'adresse aussi aux projets solaires : ils ne s'arrêtent pas ici. */}
          {onQuitter && (
            <a href="/solaire" className="mt-2 block py-1.5 text-[14px] font-semibold text-[#1f4b7f] underline underline-offset-4">
              Voir le chauffe-eau solaire
            </a>
          )}
        </div>
      </QuickShell>
    );
  }
  return (
    <QuickShell badge={`Chauffage : ${heating === "Electrique" ? "Électrique" : heating}`} onBack={() => setHeating("")}>
      <div className="lg:hidden ip5-scene"><IsometricSurfaceIllustration surface={100} /></div>
      <h3 className={title}><span className="lg:hidden">Des radiateurs à eau&nbsp;?</span><span className="max-lg:hidden">Avez-vous des radiateurs à eau ou un plancher chauffant&nbsp;?</span></h3>
      <p className="text-center text-sm text-slate-500 dark:text-slate-400 mt-1.5 mb-5">
        <span className="lg:hidden">Ou un plancher chauffant à eau.</span><span className="max-lg:hidden">La pompe à chaleur air/eau chauffe l'eau de vos radiateurs ou de votre plancher.</span>
      </p>
      <div className="space-y-2.5">
        <button type="button" onClick={() => repondre("oui")} className={choix}>
          <CheckCircle2 size={20} className="text-emerald-600 flex-shrink-0" />
          <span className="flex-1 font-bold text-[#0f2a47] dark:text-white">Oui</span>
          <ArrowRight size={18} className="text-slate-300" />
        </button>
        <button type="button" onClick={() => repondre("non")} className={choix}>
          <span className="w-5 h-5 rounded-full border-2 border-slate-300 flex-shrink-0" aria-hidden="true"></span>
          <span className="flex-1">
            <span className="block font-bold text-[#0f2a47] dark:text-white">Non</span>
            <span className="block text-[13px] text-slate-500 dark:text-slate-400">Radiateurs électriques, poêle, climatisation…</span>
          </span>
          <ArrowRight size={18} className="text-slate-300" />
        </button>
        <button type="button" onClick={() => repondre("nsp")} className={choix}>
          <HelpCircle size={20} className="text-slate-400 flex-shrink-0" />
          <span className="flex-1 font-bold text-[#0f2a47] dark:text-white">Je ne sais pas</span>
          <ArrowRight size={18} className="text-slate-300" />
        </button>
      </div>
    </QuickShell>
  );
};

// Avant / après sous le hero (21/12, demande de Jonas) : photos d'illustration libres de droits
// (Pexels, licence gratuite usage commercial), présentées comme telles, pas comme un chantier IP5.
const ILLU = "/images/illustration/";
const CHANTIER_DETAILS = [
  { src: "pac-murale.jpg", alt: "Unité extérieure de pompe à chaleur fixée au mur d'une maison", caption: "Fixée au mur" },
  { src: "pac-sur-dalle.jpg", alt: "Pompe à chaleur posée sur une dalle dans un jardin", caption: "Posée au jardin" },
  { src: "module-interieur.jpg", alt: "Module intérieur de pompe à chaleur", caption: "Module intérieur" },
  { src: "local-technique.jpg", alt: "Local technique avec ballon d'eau chaude", caption: "Eau chaude" },
];

const ChantierPreuve = () => (
  <section className="py-14 md:py-24 bg-white dark:bg-slate-950">
    <div className="max-w-5xl xl:max-w-6xl 2xl:max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
      <SectionHead
        kicker="Ce qui change chez vous"
        title="Avant, après : adieu le vieux chauffage"
        subtitle="La pompe à chaleur remplace votre chaudière fioul ou gaz : plus de chaleur, une facture bien plus légère."
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-6">
        {[
          { src: "avant-vieux-radiateur.jpg", alt: "Vieux radiateur rouillé, chauffage d'autrefois", label: "Avant", badge: "bg-[#0b1a2c]/85 text-white", legende: "Vieux chauffage, grosse facture" },
          { src: "apres-pac-jardin.jpg", alt: "Pompe à chaleur moderne installée devant une maison", label: "Après", badge: "bg-amber-300 text-[#0b1a2c]", legende: "Une pompe à chaleur discrète et économe" },
        ].map((photo) => (
          <figure key={photo.src} className="relative rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800">
            <img src={ILLU + photo.src} alt={photo.alt} className="w-full h-56 sm:h-80 object-cover" loading="lazy" />
            <span className={`absolute top-3 left-3 ${photo.badge} text-[11px] sm:text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full shadow`}>
              {photo.label}
            </span>
            <figcaption className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/70 to-transparent text-white text-[12px] sm:text-sm font-medium px-3 sm:px-5 pt-8 pb-3 leading-snug">
              {photo.legende}
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-2 sm:gap-4 mt-3 sm:mt-6">
        {CHANTIER_DETAILS.map((photo) => (
          <figure key={photo.src} className="rounded-xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
            <img src={ILLU + photo.src} alt={photo.alt} className="w-full h-20 sm:h-36 object-cover" loading="lazy" />
            <figcaption className="text-[10px] sm:text-xs font-medium text-slate-500 dark:text-slate-300 px-1.5 py-1.5 text-center leading-tight">
              {photo.caption}
            </figcaption>
          </figure>
        ))}
      </div>
      <p className="mt-3 text-center text-[11px] text-slate-400">Photos d'illustration.</p>
    </div>
  </section>
);

// Méthode en 4 étapes (frise), comme sur l'accueil.
const METHODE = [
  { title: "Simulation", text: "Vos aides estimées en 1 minute." },
  { title: "Visite technique", text: "Un conseiller valide votre projet." },
  { title: "Dossiers d'aides", text: "On monte votre prime CEE." },
  { title: "Installation", text: "Pose par un artisan RGE QualiPAC." },
];

// Pages par département (/pac/<département>) : même page que /pac, avec le titre et un paragraphe
// propres au département. Source du lead : « landing-pac-meta-dep-<n°> » si le visiteur vient d'une
// pub Meta (lien avec fbclid ou utm_source facebook/instagram), sinon « landing-pac-dep-<n°> » (Google…).
const vientDUnePubMeta = () => {
  try {
    const q = new URLSearchParams(window.location.search);
    return !!q.get("fbclid") || /^(facebook|fb|instagram|ig|meta)$/i.test(q.get("utm_source") ?? "");
  } catch {
    return false;
  }
};

const ZONE_DEP: Record<"H1" | "H2", string> = {
  H1: "zone climatique H1, aux hivers les plus froids de France métropolitaine : une pompe à chaleur air/eau bien dimensionnée y remplace avantageusement une chaudière fioul ou gaz, et les économies de chauffage y sont les plus fortes.",
  H2: "zone climatique H2, aux hivers modérés : les pompes à chaleur air/eau y fonctionnent avec un excellent rendement toute l'année.",
};

const SectionDepartement = ({ d }: { d: Departement }) => {
  const voisins = DEPARTEMENTS.filter((x) => x.region === d.region && x.code !== d.code);
  const lien = "font-semibold text-[#1f4b7f] dark:text-blue-300 hover:underline";
  return (
    <section className="py-14 md:py-20 bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800">
      <div className="max-w-4xl mx-auto px-5 sm:px-6 lg:px-8 text-slate-600 dark:text-slate-300 leading-relaxed">
        <h2 className="text-2xl md:text-3xl font-bold text-[#0f2a47] dark:text-white mb-5">
          Pompe à chaleur {d.dans} ({d.code})
        </h2>
        <p className="mb-4">
          {d.dans[0].toUpperCase()}
          {d.dans.slice(1)} ({d.code}), vous êtes en {ZONE_DEP[d.zone]}
        </p>
        <p className="mb-4">
          IP5 Énergie accompagne les propriétaires de maison {d.dans}, à {d.chef} comme dans toutes les communes du département : étude gratuite,
          calcul de votre <b className="font-semibold text-slate-800 dark:text-slate-100">prime CEE</b>, montage du dossier, puis installation par un artisan certifié
          RGE QualiPAC. Les aides sont déduites directement de votre devis.
        </p>
        {voisins.length > 0 && (
          <p className="mb-4">
            Nous intervenons aussi dans toute la région {d.region} :{" "}
            {voisins.map((x, i) => (
              <React.Fragment key={x.code}>
                {i > 0 && ", "}
                <a href={`/pac/${x.slug}`} className={lien}>
                  {x.nom} ({x.code})
                </a>
              </React.Fragment>
            ))}
            .
          </p>
        )}
        <details className="mt-6 text-sm">
          <summary className="cursor-pointer font-semibold text-[#1f4b7f] dark:text-blue-300">Tous les départements où nous intervenons</summary>
          <p className="mt-3 leading-7">
            {DEPARTEMENTS.map((x, i) => (
              <React.Fragment key={x.code}>
                {i > 0 && " · "}
                <a href={`/pac/${x.slug}`} className="hover:underline">
                  {x.nom} ({x.code})
                </a>
              </React.Fragment>
            ))}
          </p>
        </details>
      </div>
    </section>
  );
};

const TitreDepartement = ({ d }: { d: Departement }) => (
  <>
    Pompe à chaleur {d.dans},{" "}
    <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#e8590c] to-[#f59f00] lg:from-amber-300 lg:to-yellow-200">prime déduite du devis</span>
  </>
);

const CampagnePAC = ({ source: sourceParDefaut = "landing-pac-meta", params }: { source?: string; params?: { dep?: string } } = {}) => {
  const dep = params?.dep ? trouverDepartement(params.dep) : undefined;
  const [source] = React.useState(() => (dep ? `landing-pac${vientDUnePubMeta() ? "-meta" : ""}-dep-${dep.code}` : sourceParDefaut));
  // Département : description et adresse de référence propres à la page (Google).
  React.useEffect(() => {
    if (!dep) return;
    const desc = `Pompe à chaleur ${dep.dans} (${dep.code}) : prime CEE déduite du devis. Étude gratuite, dossier de prime CEE géré par IP5 Énergie, pose par un artisan RGE.`;
    let m = document.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    if (!m) {
      m = document.createElement("meta");
      m.name = "description";
      document.head.appendChild(m);
    }
    m.content = desc;
    let c = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!c) {
      c = document.createElement("link");
      c.rel = "canonical";
      document.head.appendChild(c);
    }
    c.href = `https://ip5energie.fr/pac/${dep.slug}`;
  }, [dep]);
  // Style de la page sur téléphone (pac-moderne.css), retiré en quittant la page.
  useLayoutEffect(() => {
    document.documentElement.classList.add("ip5-mod");
    return () => document.documentElement.classList.remove("ip5-mod");
  }, []);
  const titre = dep ? <TitreDepartement d={dep} /> : <TitrePac />;
  return (
    <PageLayout
      title={dep ? `Pompe à chaleur ${dep.dans} (${dep.code}) : vos aides 2026 — IP5 Énergie` : "Pompe à chaleur : vérifiez vos aides 2026 — IP5 Énergie"}
      hideFloatingWhileVisible="simulateur"
    >
      {/* ── HERO calé sur l'annonce : angle AIDES. Téléphone : photo + titre,
          puis tout de suite la question rapide. Ordinateur : photo en fond,
          texte à gauche, question à droite (comme l'accueil). ── */}
      <section className="relative pt-16 pb-10 lg:pt-36 lg:pb-24 overflow-hidden bg-white dark:bg-slate-950 lg:bg-[#0b1a2c]">
        <div className="hidden lg:block absolute inset-0" aria-hidden="true">
          <img src="/images/hero-pac.jpg" alt="" className="absolute inset-0 w-full h-full object-cover" fetchPriority="high" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0b1a2c] via-[#0b1a2c]/85 to-[#0b1a2c]/40"></div>
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0b1a2c]/80 to-transparent"></div>
        </div>

        {/* Téléphone : seulement le simulateur, en plein écran (le titre reste pour Google). */}
        <h1 className="sr-only lg:hidden">{titre}</h1>

        <div className="max-w-7xl 2xl:max-w-[min(90vw,1900px)] mx-auto max-lg:px-0 px-4 sm:px-6 lg:px-8 2xl:px-12 relative z-10">
          <div className="lg:grid lg:grid-cols-12 gap-14 2xl:gap-20 items-center">
            <div className="hidden lg:block lg:col-span-6 text-left">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md text-white font-semibold text-sm mb-6 border border-white/20">
                <ShieldCheck size={16} className="text-amber-200" /> {dep ? `${dep.nom} (${dep.code}) · Aides 2026 : prime CEE` : "Aides 2026 : prime CEE"}
              </div>
              <h1 className="text-[3.4rem] xl:text-[3.9rem] 2xl:text-[4.6rem] min-[2200px]:text-[5.4rem] font-extrabold tracking-tight leading-[1.05] mb-6 text-white">
                {titre}
              </h1><p className="text-xl 2xl:text-2xl text-white/80 mb-9 max-w-xl 2xl:max-w-2xl leading-relaxed">
                Remplacez votre ancienne chaudière et divisez votre facture de chauffage. Avec la{" "}
                <b className="font-semibold text-white">prime CEE</b>, découvrez en 1 minute vos aides.
              </p>
              <div className="flex flex-row gap-3">
                <a
                  href="#simulateur"
                  onClick={scrollToSimulateur}
                  className="inline-flex items-center justify-center gap-2.5 bg-amber-300 hover:bg-amber-200 text-[#0b1a2c] px-7 py-4 rounded-xl font-bold text-base shadow-xl transition-colors"
                >
                  Vérifier mes aides gratuitement <ArrowRight size={18} />
                </a>
                <a
                  href="tel:+33695920409"
                  className="inline-flex items-center justify-center gap-2.5 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white px-7 py-4 rounded-xl font-semibold text-base border border-white/30 transition-colors"
                >
                  <Phone size={18} /> 06 95 92 04 09
                </a>
              </div>
              <p className="mt-6 flex items-center gap-x-6 gap-y-1.5 flex-wrap text-sm text-white/80">
                <span className="flex items-center gap-1.5"><CheckCircle2 className="text-amber-200" size={16} /> Étude gratuite</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="text-amber-200" size={16} /> Sans engagement</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="text-amber-200" size={16} /> Entreprise française</span>
              </p>
            </div>

            <div id="simulateur" className="lg:col-span-6 relative scroll-mt-24">
              <QuickStart source={source} />
            </div>
          </div>

          {/* Téléphone : 3 gages sous le formulaire, puis qui nous sommes. */}
          <ul className="ip5-apres lg:hidden mt-5 px-4 grid grid-cols-3 gap-2 text-center">
            {[
              { icon: HandCoins, label: "Aides déduites du devis" },
              { icon: ShieldCheck, label: "On monte tous les dossiers" },
              { icon: Users, label: "Entreprise familiale" },
            ].map((g) => (
              <li key={g.label} className="ip5-simu flex flex-col items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-1.5 py-2.5 shadow-sm">
                <g.icon size={18} className="text-[#1f4b7f]" />
                <span className="text-[11.5px] font-semibold leading-tight text-slate-700">{g.label}</span>
              </li>
            ))}
          </ul>
          <IdentiteIP5 className="ip5-apres mt-4 max-lg:mx-4 lg:mt-10 lg:max-w-3xl lg:mx-auto" />
        </div>
      </section>

      {/* Preuve par l'image : le vrai chantier, tout de suite */}
      <ChantierPreuve />

      {/* Pourquoi la pompe à chaleur : bandeau chiffres */}
      <AvantagesSection />

      {/* Méthode : frise en 4 étapes */}
      <section className="py-14 md:py-24 bg-white dark:bg-slate-950">
        <div className="max-w-6xl 2xl:max-w-[1500px] mx-auto px-5 sm:px-6 lg:px-8">
          <SectionHead
            kicker="Notre méthode"
            title="Un projet suivi de A à Z"
            subtitle="Un seul interlocuteur, de la simulation à la mise en service."
          />
          <ol className="relative grid gap-7 md:grid-cols-4 md:gap-6">
            <span className="hidden md:block absolute top-6 left-[12.5%] right-[12.5%] h-px bg-slate-200 dark:bg-slate-800" aria-hidden="true"></span>
            <span className="md:hidden absolute top-2 bottom-2 left-6 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true"></span>
            {METHODE.map((m, i) => (
              <li key={m.title} className="relative flex md:flex-col md:items-center md:text-center gap-4">
                <span className="relative z-10 w-12 h-12 flex-shrink-0 rounded-full bg-[#0b1a2c] text-amber-200 font-extrabold text-lg flex items-center justify-center ring-8 ring-white dark:ring-slate-950">
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-bold text-[#0f2a47] dark:text-white text-lg">{m.title}</h3>
                  <p className="text-slate-500 dark:text-slate-400 mt-1">{m.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Le cœur de l'annonce : les aides détaillées */}
      <AidesSection />

      {/* Avis clients */}
      <AvisSection />

      {/* ── FAQ : lève les objections avant l'appel ── */}
      <section className="py-14 md:py-24 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-3xl 2xl:max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHead
            kicker="Vos questions"
            title="Tout ce que vous vous demandez"
            subtitle="Les réponses aux questions les plus fréquentes avant de se lancer."
          />
          <div className="space-y-3">
            {FAQ_ITEMS.map((item) => (
              <FaqItem key={item.q} q={item.q} a={item.a} />
            ))}
          </div>
        </div>
      </section>

      {dep && <SectionDepartement d={dep} />}

      {/* ── CTA final : renvoie au formulaire en haut ── */}
      <FinalCTA href="#simulateur" />
    </PageLayout>
  );
};

export default CampagnePAC;
