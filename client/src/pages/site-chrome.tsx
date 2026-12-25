import { ANNEE_AIDES } from "@/lib/anneeAides";
import React, { useEffect, useRef, useState } from "react";
import {
  Phone,
  MessageCircle,
  ShieldCheck,
  Send,
  X,
  Loader2,
  Sparkles,
  Menu,
  Facebook,
  Moon,
  Sun,
  Briefcase,
  Clock,
  Mail,
  ArrowRight,
} from "lucide-react";
import { useLocation } from "wouter";
import { EVT_REGLER } from "@/lib/accordPub";
import { LOGO_FULL_D, LOGO_FULL_VIEWBOX } from "./ip5-logo";

// Éléments d'en-tête, de pied de page et l'assistant IA, partagés entre la
// landing page et les pages d'articles pour une identité visuelle cohérente.

// Le reste de l'app (location de voitures) est en RTL (index.css force
// direction:rtl sur html). Chaque page IP5 Énergie est en français : ce hook
// impose le sens gauche→droite et le titre d'onglet pendant qu'elle est
// affichée, puis restaure l'état précédent en la quittant.
export function useFrenchPageMeta(title: string) {
  useEffect(() => {
    const html = document.documentElement;
    const prevDir = html.style.direction;
    const prevLang = html.lang;
    const prevTitle = document.title;
    html.style.direction = "ltr";
    html.lang = "fr";
    document.title = title;

    // URL canonique : le site vit sur plusieurs adresses (ip5energie.fr, ainsi
    // que ip5-energie.web.app et l'ancienne kachoto-7554c.web.app) ; on indique
    // à Google que ip5energie.fr fait foi, pour éviter le contenu dupliqué.
    const canonical = document.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    const prevCanonical = canonical?.href ?? null;
    if (canonical) {
      canonical.href = `https://ip5energie.fr${window.location.pathname}`;
    }

    return () => {
      html.style.direction = prevDir;
      html.lang = prevLang;
      document.title = prevTitle;
      if (canonical && prevCanonical) canonical.href = prevCanonical;
    };
  }, [title]);
}

// Logo IP5 Énergie : tracé vectoriel exact du logo officiel (voir ip5-logo.ts).
// La couleur suit currentColor : bleu marque dans le header, blanchi par le
// filtre du footer.
export const LogoIP5 = ({ className = "" }: { className?: string }) => (
  <svg
    viewBox={LOGO_FULL_VIEWBOX}
    className={`h-12 md:h-14 w-auto text-[#2b5a8f] ${className}`}
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="IP5 Énergie"
  >
    <path d={LOGO_FULL_D} fill="currentColor" fillRule="evenodd" />
  </svg>
);

// Config Firebase du site (projet Kachoto), partagée par l'enregistrement des
// leads (Firestore) et l'assistant IA (Firebase AI Logic / Gemini).
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAllJSME9X_ECgmnUudhdapDhOfBsUYbz0",
  authDomain: "kachoto-7554c.firebaseapp.com",
  projectId: "kachoto-7554c",
  storageBucket: "kachoto-7554c.firebasestorage.app",
  messagingSenderId: "930806777855",
  appId: "1:930806777855:web:c73960da99f3853d3e49ca",
};

export const FACEBOOK_URL = "https://www.facebook.com/share/1DnkfumaaV/";

// Menu principal : un vrai site multi-pages. Chaque entrée mène à une page
// dédiée (et non plus à une ancre de la page d'accueil).
export const NAV_LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/pompe-a-chaleur", label: "Pompes à chaleur" },
  { href: "/solaire", label: "Solaire" },
  { href: "/aides", label: "Aides" },
  { href: "/realisations", label: "Réalisations" },
  { href: "/conseils", label: "Conseils & actus" },
  { href: "/contact", label: "Contact" },
];

// Bouton lune/soleil : chaque visiteur choisit clair ou sombre. Le choix est
// mémorisé (localStorage) et appliqué dès le chargement par le script inline
// de index.html, pour éviter tout clignotement au premier affichage.
const ThemeToggle = () => {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);
  const toggle = () => {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {}
    setDark(next);
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Passer en mode clair" : "Passer en mode sombre"}
      className="text-gray-500 dark:text-slate-300 hover:text-[#2b5a8f] dark:hover:text-blue-300 transition-colors p-1"
    >
      {dark ? <Sun size={20} /> : <Moon size={20} />}
    </button>
  );
};

export const SiteHeader = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  // En-tête qui s'affine et prend une ombre dès qu'on fait défiler la page.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const [location] = useLocation();
  // La page d'accueil (« / ») ne doit être active que sur la racine exacte ;
  // les autres pages le sont dès que l'URL commence par leur chemin.
  const isActive = (href: string) =>
    href === "/" ? location === "/" : location.startsWith(href);

  return (
    // En-tête « flottant » : une capsule arrondie en verre dépoli, décollée des
    // bords, posée par-dessus la page.
    <nav className="fixed inset-x-0 z-50 top-0 lg:px-4 lg:pt-3 lg:pointer-events-none">
      <div className={`pointer-events-auto lg:max-w-[1360px] 2xl:max-w-[min(90vw,1900px)] mx-auto px-4 sm:px-6 lg:px-6 border-b lg:border lg:rounded-2xl backdrop-blur-xl transition-all duration-300 ${scrolled ? "bg-white/90 lg:bg-white/85 dark:bg-slate-900/85 border-slate-200/80 dark:border-slate-700/70 shadow-[0_6px_24px_rgba(11,26,44,0.08)] lg:shadow-[0_10px_30px_-10px_rgba(11,26,44,0.25)]" : "bg-white/95 lg:bg-white/80 dark:bg-slate-900/90 border-slate-200 lg:border-white/60 dark:border-slate-700/60 lg:shadow-[0_8px_30px_-12px_rgba(11,26,44,0.3)]"}`}>
        <div className={`flex justify-between items-center h-16 transition-[height] duration-300 ${scrolled ? "lg:h-16" : "lg:h-20"}`}>
          <div className="flex items-center gap-3">
            <a href="/" aria-label="IP5 Énergie, accueil">
              <LogoIP5 className={`!h-10 transition-all duration-300 ${scrolled ? "md:!h-11" : "md:!h-14"} !text-[#173a5e] dark:!text-blue-200`} />
            </a>
          </div>
          <div className="hidden lg:flex space-x-5 xl:space-x-7 items-center lg:ml-6 xl:ml-8">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href) ? "page" : undefined}
                className={`relative ${scrolled ? "py-5" : "py-7"} text-[15px] font-medium whitespace-nowrap transition-colors after:absolute after:left-0 after:right-0 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors ${
                  isActive(link.href)
                    ? "text-[#173a5e] dark:text-white font-semibold after:bg-[#173a5e] dark:after:bg-blue-300"
                    : "text-slate-600 dark:text-slate-300 hover:text-[#173a5e] dark:hover:text-white after:bg-transparent hover:after:bg-slate-300 dark:hover:after:bg-slate-600"
                }`}
              >
                {link.label}
              </a>
            ))}
          </div>
          <div className="flex items-center gap-3 xl:gap-4 lg:ml-6">
            {/* Accès des artisans partenaires (création de compte + grille de pose) */}
            <a
              href="/espace-pro"
              className="hidden items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-[#173a5e] hover:bg-slate-50 dark:hover:bg-slate-800 dark:hover:text-white border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1.5 transition-colors whitespace-nowrap"
              aria-label="Accès artisan : espace des artisans partenaires"
            >
              <Briefcase size={16} />
              <span>Accès artisan</span>
            </a>
            <span className="hidden sm:flex">
              <ThemeToggle />
            </span>
            <a
              href={FACEBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="La page Facebook d'IP5 Énergie"
              className="hidden md:flex lg:hidden text-gray-400 dark:text-slate-500 hover:text-[#2b5a8f] dark:hover:text-blue-400 transition-colors"
            >
              <Facebook size={20} />
            </a>
            <a
              href="tel:+33695920409"
              className="hidden md:flex items-center gap-2 text-[#173a5e] dark:text-blue-300 font-semibold hover:text-[#2b5a8f] dark:hover:text-blue-200 transition-colors whitespace-nowrap"
              aria-label="Appeler IP5 Énergie au 06 95 92 04 09"
            >
              <Phone size={16} />
              <span className="hidden md:inline lg:hidden 2xl:inline">06 95 92 04 09</span>
            </a>
            <a
              href="/#simulateur"
              className="hidden xl:inline-flex items-center gap-2 whitespace-nowrap bg-amber-300 hover:bg-amber-200 text-[#0b1a2c] px-5 py-2.5 rounded-xl font-bold text-sm transition shadow-md shadow-amber-500/20"
            >
              Estimer mes aides <ArrowRight size={16} />
            </a>
            {/* Téléphone : menu en haut à droite, comme sur la plupart des sites français. */}
            <button
              onClick={() => setIsMobileMenuOpen((v) => !v)}
              aria-label={isMobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={isMobileMenuOpen}
              className="lg:hidden text-[#173a5e] dark:text-slate-200 hover:text-[#2b5a8f] dark:hover:text-blue-400 transition-colors p-1.5 -mr-1.5"
            >
              {isMobileMenuOpen ? <X size={28} /> : <Menu size={28} />}
            </button>
          </div>
        </div>
      </div>

      {/* Menu déroulant mobile */}
      {isMobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="px-4 py-3 flex flex-col">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setIsMobileMenuOpen(false)}
                aria-current={isActive(link.href) ? "page" : undefined}
                className={`py-3.5 pl-3 font-medium border-b border-slate-100 dark:border-slate-800 border-l-2 transition-colors ${
                  isActive(link.href)
                    ? "text-[#173a5e] dark:text-white font-semibold border-l-[#173a5e] dark:border-l-blue-300"
                    : "text-slate-700 dark:text-slate-200 border-l-transparent hover:text-[#173a5e] dark:hover:text-white"
                }`}
              >
                {link.label}
              </a>
            ))}
            <a
              href="tel:+33695920409"
              onClick={() => setIsMobileMenuOpen(false)}
              className="mt-4 flex items-center justify-center gap-2 py-3.5 rounded-lg bg-[#173a5e] hover:bg-[#122f4d] text-white font-semibold transition-colors"
            >
              <Phone size={18} /> Appeler le 06 95 92 04 09
            </a>
            <a
              href={whatsappHref()}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setIsMobileMenuOpen(false)}
              className="mt-2 flex items-center justify-center gap-2 py-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[#1a9e4b] dark:text-green-400 font-semibold"
            >
              <MessageCircle size={18} /> Écrire sur WhatsApp
            </a>
            <a
              href="/espace-pro"
              onClick={() => setIsMobileMenuOpen(false)}
              className="mt-2 flex items-center justify-center gap-2 py-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium"
            >
              <Briefcase size={18} /> Accès artisan
            </a>
            <a
              href={FACEBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setIsMobileMenuOpen(false)}
              className="mt-1 flex items-center justify-center gap-2 py-3 text-sm text-slate-500 dark:text-slate-400 font-medium"
            >
              <Facebook size={18} /> Suivez-nous sur Facebook
            </a>
          </div>
        </div>
      )}
    </nav>
  );
};

export const SiteFooter = () => (
  <footer className="bg-[#0b1a2c] text-slate-400 pt-14 pb-10 lg:py-16">
    <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10">
        <div className="col-span-2">
          <a href="/" className="inline-block mb-5" aria-label="IP5 Énergie, accueil">
            <LogoIP5 className="!text-white !h-11 md:!h-12" />
          </a>
          <p className="text-sm leading-relaxed max-w-sm mb-5">
            Entreprise familiale spécialisée dans la pompe à chaleur et le
            solaire. Nous étudions votre projet, gérons vos aides et faisons
            installer votre équipement par des artisans certifiés RGE.
          </p>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200">
              <ShieldCheck size={14} className="text-amber-200" /> Pose par un artisan RGE QualiPAC
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200">
              <Clock size={14} className="text-sky-300" /> Lun – sam, 8h – 19h
            </span>
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <h4 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">Contact</h4>
          <ul className="space-y-3.5 text-sm">
            <li>
              <a href="tel:+33695920409" className="flex items-center gap-2.5 text-slate-200 hover:text-white transition-colors">
                <Phone size={16} className="text-sky-300" /> <span className="font-semibold">06 95 92 04 09</span>
              </a>
            </li>
            <li>
              <a href={whatsappHref()} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 hover:text-white transition-colors">
                <MessageCircle size={16} className="text-amber-200" /> <span>WhatsApp</span>
              </a>
            </li>
            <li>
              <a href="mailto:contact@ip5energie.com" className="flex items-center gap-2.5 hover:text-white transition-colors">
                <Mail size={16} className="text-sky-300 shrink-0" /> <span>contact@ip5energie.com</span>
              </a>
            </li>
            <li>
              <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 hover:text-white transition-colors">
                <Facebook size={16} className="text-sky-300" /> <span>Facebook</span>
              </a>
            </li>
          </ul>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <h4 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">Le site</h4>
          <ul className="grid grid-cols-2 sm:grid-cols-1 gap-x-6 gap-y-3 text-sm">
            {NAV_LINKS.filter((l) => l.href !== "/").map((l) => (
              <li key={l.href}>
                <a href={l.href} className="hover:text-white transition-colors">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Mention obligatoire (arrêté du 7 juillet 2026, en vigueur au
          1er octobre 2026) : toute communication commerciale sur la
          rénovation énergétique doit renvoyer au service public France Rénov'.
          Phrase imposée mot pour mot. */}
      <div className="mt-12 rounded-xl border border-white/10 bg-white/[0.04] px-5 py-4 text-sm leading-relaxed text-slate-400">
        Avant de vous engager, le service public vous informe gratuitement pour
        préparer et sécuriser votre projet :{" "}
        <a
          href="https://www.france-renov.gouv.fr"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-sky-300 hover:text-sky-200 underline whitespace-nowrap"
        >
          www.france-renov.gouv.fr
        </a>
      </div>

      <div className="border-t border-white/10 mt-8 pt-6 flex flex-col md:flex-row md:justify-between md:items-center gap-3 text-xs text-slate-500">
        <p>
          &copy; {ANNEE_AIDES} IP5 Énergie · IP5 CONSEILS — SIREN 890 293 277
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-2">
          <a href="/mentions-legales" className="hover:text-slate-300 transition-colors">Mentions légales</a>
          <a href="/confidentialite" className="hover:text-slate-300 transition-colors">Confidentialité</a>
          <button type="button" onClick={() => window.dispatchEvent(new Event(EVT_REGLER))} className="hover:text-slate-300 transition-colors">Gérer mes cookies</button>
          <a href="/espace-pro" className="hover:text-slate-300 transition-colors">Espace artisans</a>
        </p>
      </div>
    </div>
  </footer>
);

// Ouvre l'assistant IA depuis n'importe quel bouton (barre mobile, etc.).
export const OPEN_ASSISTANT_EVENT = "ip5:open-assistant";

// Lien WhatsApp avec un message déjà écrit : le client n'a qu'à appuyer sur
// « Envoyer ». Le sujet s'adapte à la page (solaire ou pompe à chaleur) et on
// lui demande son code postal pour savoir tout de suite s'il est dans la zone.
export const whatsappHref = () => {
  const path = typeof window !== "undefined" ? window.location.pathname : "/";
  const sujet = /solaire/.test(path)
    ? "un chauffe-eau solaire et les aides possibles"
    : "une pompe à chaleur et les aides possibles";
  const msg = `Bonjour IP5 Énergie 👋\nJe souhaite des informations sur ${sujet}.\nJe suis propriétaire d'une maison, mon code postal : `;
  return `https://wa.me/33749525267?text=${encodeURIComponent(msg)}`;
};

// Bulle WhatsApp flottante (téléphone et ordinateur), sous la bulle de
// l'assistant IA. « Appeler » reste dans l'en-tête.
// Ordinateur : bulle WhatsApp flottante. Téléphone : barre fixe en bas
// (Appeler, WhatsApp, Assistant), plus pratique au pouce que l'en-tête.
export const WhatsAppButton = () => (
  <a
    href={whatsappHref()}
    target="_blank"
    rel="noopener noreferrer"
    className="hidden lg:flex fixed bottom-6 right-6 w-16 h-16 bg-gradient-to-br from-[#3ee07a] to-[#1faa52] text-white rounded-full ring-[3px] ring-white/90 dark:ring-slate-900/90 shadow-xl shadow-green-600/30 hover:scale-110 active:scale-95 transition-all duration-300 z-50 items-center justify-center group"
    aria-label="Contactez-nous sur WhatsApp"
  >
    <MessageCircle size={32} />
    <span className="absolute right-20 bg-white text-gray-900 text-sm font-bold py-2 px-4 rounded-xl shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none whitespace-nowrap">
      Une question ? Écrivez-nous !
    </span>
  </a>
);

export const MobileActionBar = () => (
  <nav
    aria-label="Actions rapides"
    className="lg:hidden fixed inset-x-0 bottom-0 z-50 px-3 pointer-events-none"
    style={{ paddingBottom: "max(10px, env(safe-area-inset-bottom))" }}
  >
    <div className="pointer-events-auto mx-auto max-w-md flex items-center gap-1 p-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-700 shadow-[0_8px_30px_rgba(11,26,44,0.18)]">
      <a
        href="tel:+33695920409"
        className="flex-1 inline-flex items-center justify-center gap-1.5 h-12 rounded-full bg-[#173a5e] text-white text-[15px] font-bold active:scale-[0.97] transition-transform"
        aria-label="Appeler IP5 Énergie au 06 95 92 04 09"
      >
        <Phone size={17} /> Appeler
      </a>
      <a
        href={whatsappHref()}
        target="_blank"
        rel="noopener noreferrer"
        className="flex-1 inline-flex items-center justify-center gap-1.5 h-12 rounded-full text-[#1a9e4b] dark:text-green-400 text-[15px] font-bold active:bg-slate-100 dark:active:bg-slate-800"
      >
        <MessageCircle size={17} /> WhatsApp
      </a>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(OPEN_ASSISTANT_EVENT))}
        className="flex-1 inline-flex items-center justify-center gap-1.5 h-12 rounded-full text-[#173a5e] dark:text-slate-100 text-[15px] font-bold active:bg-slate-100 dark:active:bg-slate-800"
      >
        <Sparkles size={16} className="text-amber-500" /> Question
      </button>
    </div>
  </nav>
);

// Consignes données à Gemini : cadrent les réponses sur le métier d'IP5
// Énergie et évitent de promettre des montants d'aide fermes (chaque dossier
// est différent, seul un appel avec un expert les confirme).
const AI_SYSTEM_INSTRUCTION = `Tu es l'assistant virtuel du site d'IP5 Énergie, entreprise française spécialisée dans les pompes à chaleur air/eau, posées par des artisans RGE QualiPAC. IP5 Énergie n'est pas elle-même certifiée RGE : ne dis jamais le contraire. N'annonce jamais « 100 % d'aides » ni « 0 € ».

Ton rôle : répondre en français, en 2 à 5 phrases maximum, aux questions des visiteurs sur :
- Le fonctionnement des pompes à chaleur (COP, économies d'énergie, aspect écologique)
- Les aides : la prime des Certificats d'Économies d'Énergie (CEE), aide principale pour une pompe à chaleur, renforcée depuis le 11 décembre 2026 (profils Bleu/Jaune/Violet/Rose selon le revenu fiscal de référence), l'éco-PTZ, la TVA à 5,5 %. MaPrimeRénov' n'accepte plus de nouvelle demande pour une pompe à chaleur ou un chauffe-eau solaire installé seul depuis le 9 décembre 2026 ; elle reste ouverte pour les rénovations d'ampleur. Ne dis jamais le contraire
- Le déroulement d'une installation et la certification RGE
- Les services d'IP5 Énergie : étude gratuite, prise en charge des démarches administratives, installation par des techniciens certifiés

Règles strictes :
- Ne donne jamais de montant d'aide exact et garanti pour la situation personnelle d'un visiteur : ce sont des estimations qui dépendent d'un dossier réel. Invite-le à utiliser le simulateur en haut de la page ou à appeler IP5 Énergie au 06 95 92 04 09 pour un calcul précis.
- Si la question sort du sujet chauffage/énergie/rénovation ou de l'entreprise IP5 Énergie, réponds poliment que tu es spécialisé sur ces sujets et invite à contacter IP5 Énergie pour le reste.
- Ne donne pas de conseil juridique ou fiscal définitif, seulement des informations générales publiques.
- Reste chaleureux et professionnel.
- Si le visiteur semble prêt à passer à l'action, encourage-le à remplir le simulateur ou à appeler Carole au 06 95 92 04 09 ou à écrire sur WhatsApp (bouton WhatsApp du site).`;

type ChatMessage = { role: "user" | "model"; text: string };

const AI_WELCOME_MESSAGE: ChatMessage = {
  role: "model",
  text: "👋 Bonjour ! Je suis l'assistant d'IP5 Énergie, propulsé par Gemini. Une question sur les aides (prime CEE) ou sur l'installation d'une pompe à chaleur ? Je suis là pour vous répondre.",
};

// Badge de marque Gemini : dégradé aux couleurs de l'icône Google Gemini,
// réutilisé sur le bouton flottant et dans l'en-tête du chat.
const GeminiBadge = ({ size = 12 }: { size?: number }) => (
  <span className="bg-gradient-to-br from-[#2b5a8f] to-[#0f2b4a] rounded-full p-1 flex items-center justify-center flex-shrink-0">
    <Sparkles size={size} className="text-white" />
  </span>
);

// Étoile IA à quatre branches (le symbole des assistants IA modernes),
// utilisée à la place de l'ancienne icône robot.
const AIStar = ({ size = 24, className = "" }: { size?: number; className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    className={className}
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M12 1 C13.2 7.2 16.8 10.8 23 12 C16.8 13.2 13.2 16.8 12 23 C10.8 16.8 7.2 13.2 1 12 C7.2 10.8 10.8 7.2 12 1 Z" />
  </svg>
);

// Assistant IA flottant, propulsé par Gemini via Firebase AI Logic. Le SDK
// est importé dynamiquement (npm, code-splitté par Vite) pour ne pas
// alourdir le chargement initial de la page.
export const AIChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([AI_WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chatRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const open = () => setIsOpen(true);
    window.addEventListener(OPEN_ASSISTANT_EVENT, open);
    return () => window.removeEventListener(OPEN_ASSISTANT_EVENT, open);
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isOpen]);

  const getChatSession = async () => {
    if (chatRef.current) return chatRef.current;
    const [{ initializeApp, getApps, getApp }, { getAI, getGenerativeModel, GoogleAIBackend }] =
      await Promise.all([import("firebase/app"), import("firebase/ai")]);
    const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
    const ai = getAI(app, { backend: new GoogleAIBackend() });
    const model = getGenerativeModel(ai, {
      model: "gemini-2.5-flash",
      systemInstruction: AI_SYSTEM_INSTRUCTION,
    });
    chatRef.current = model.startChat();
    return chatRef.current;
  };

  const send = async () => {
    const question = input.trim();
    if (!question || isLoading) return;
    setInput("");
    setError(null);
    setMessages((prev) => [...prev, { role: "user", text: question }]);
    setIsLoading(true);
    try {
      const chat = await getChatSession();
      const result = await chat.sendMessage(question);
      const text = result.response.text();
      setMessages((prev) => [...prev, { role: "model", text }]);
    } catch (err) {
      console.error("Erreur assistant IA:", err);
      setError(
        "Désolé, l'assistant est momentanément indisponible. Appelez-nous au 06 95 92 04 09 ou écrivez sur WhatsApp.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {isOpen && (
        <div className="fixed inset-x-3 bottom-[84px] lg:inset-x-auto lg:right-6 lg:bottom-48 lg:w-96 h-[28rem] max-h-[70vh] bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-gray-100 dark:border-slate-700 flex flex-col overflow-hidden z-50 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="bg-gradient-to-r from-[#2b5a8f] via-[#41519e] to-[#6b4a9e] text-white px-5 py-4 flex items-center justify-between flex-shrink-0">
            <div>
              <div className="flex items-center gap-2 font-bold">
                <AIStar size={18} /> Assistant IP5 Énergie
              </div>
              <div className="flex items-center gap-1.5 mt-1">
                <GeminiBadge size={10} />
                <span className="text-[11px] font-semibold text-blue-100">
                  Propulsé par{" "}
                  <span className="bg-gradient-to-r from-amber-200 to-yellow-100 bg-clip-text text-transparent">
                    Google Gemini
                  </span>
                </span>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              aria-label="Fermer l'assistant"
              className="hover:opacity-70 transition-opacity"
            >
              <X size={20} />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-gray-50 dark:bg-slate-950">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#2b5a8f] text-white ml-auto rounded-br-sm"
                    : "bg-white dark:bg-slate-800 text-gray-800 dark:text-slate-100 border border-gray-100 dark:border-slate-700 rounded-bl-sm"
                }`}
              >
                {m.text}
              </div>
            ))}
            {isLoading && (
              <div className="bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-2xl rounded-bl-sm px-4 py-2.5 flex items-center gap-2 w-fit">
                <Loader2 size={16} className="animate-spin text-[#2b5a8f] dark:text-blue-400" />
                <span className="text-sm text-gray-500 dark:text-slate-400">En train d'écrire...</span>
              </div>
            )}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl px-4 py-2.5 text-sm">
                {error}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex items-center gap-2 p-3 border-t border-gray-100 dark:border-slate-700 flex-shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Posez votre question..."
              aria-label="Votre question à l'assistant"
              disabled={isLoading}
              className="flex-1 px-4 py-2.5 rounded-full border border-gray-200 dark:border-slate-600 focus:ring-2 focus:ring-[#2b5a8f] focus:border-transparent outline-none text-sm bg-gray-50 dark:bg-slate-800 dark:text-white dark:placeholder-slate-400 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="Envoyer"
              className="bg-[#2b5a8f] text-white rounded-full p-2.5 hover:bg-blue-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
            >
              <Send size={18} />
            </button>
          </form>
        </div>
      )}

      <button
        onClick={() => setIsOpen((v) => !v)}
        aria-label={isOpen ? "Fermer l'assistant Gemini" : "Ouvrir l'assistant Gemini"}
        className="hidden lg:flex fixed lg:bottom-28 lg:right-6 w-16 h-16 bg-gradient-to-br from-[#1d4e89] to-[#0b1a2c] text-amber-200 rounded-full ring-[3px] ring-white/90 dark:ring-slate-900/90 shadow-xl shadow-blue-950/30 active:scale-95 hover:scale-110 transition-all duration-300 z-50 items-center justify-center group"
      >
        {!isOpen && (
          <span
            className="absolute inset-0 rounded-full bg-[#2b5a8f] animate-ping opacity-25"
            aria-hidden="true"
          ></span>
        )}
        {isOpen ? (
          <X size={22} className="relative lg:w-7 lg:h-7" />
        ) : (
          <AIStar size={22} className="relative drop-shadow lg:w-7 lg:h-7" />
        )}
        {!isOpen && (
          <span className="hidden md:block absolute right-16 bg-white text-gray-900 text-sm font-bold py-2 px-4 rounded-xl shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none whitespace-nowrap">
            Posez vos questions à notre IA, propulsée par Gemini
          </span>
        )}
      </button>
    </>
  );
};
