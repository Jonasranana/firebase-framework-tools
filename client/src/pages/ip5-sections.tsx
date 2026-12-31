import { ANNEE_AIDES } from "@/lib/anneeAides";
import { IDF_DEPTS, seuils } from "@/lib/plafonds";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { pubOrigine } from "@/lib/pubOrigine";
import { accordPub, signalerMeta } from "@/lib/accordPub";
import {
  KeyRound,
  CalendarClock,
  Leaf,
  PiggyBank,
  ShieldCheck,
  CheckCircle2,
  Home,
  Building,
  Zap,
  Flame,
  Droplets,
  ArrowRight,
  ArrowLeft,
  MapPin,
  Users,
  Star,
  Clock,
  Search,
  PartyPopper,
  Quote,
  Award,
  FileCheck2,
  HandCoins,
  BadgeCheck,
  Sparkles,
  Play,
  Film,
  Lock,
  Check,
  HelpCircle,
  UserRound,
  Gift,
  MessageCircle,
  Phone,
} from "lucide-react";
import {
  FIREBASE_CONFIG,
  SiteHeader,
  SiteFooter,
  WhatsAppButton,
  AIChatWidget,
  useFrenchPageMeta,
} from "./site-chrome";
import {
  StepIllustration,
  IllustrationStyles,
} from "./simulator-illustrations";
import { IsometricOwnerIllustration, type Statut, IsometricLocationIllustration, IsometricHouseholdIllustration, IsometricIncomeIllustration, IsometricSurfaceIllustration, IsometricTimelineIllustration, type Delai, IsometricContactIllustration, COULEURS_PROFIL, type ProfilAides } from "@/components/IsometricStepScenes";
import SurfacePicker from "@/components/SurfacePicker";
import IsometricHousingTypeIllustration, { type TypeLogement } from "@/components/IsometricHousingTypeIllustration";

// Bibliothèque partagée des sections du site IP5 Énergie. Chaque page
// (accueil, pompe à chaleur, aides, réalisations, contact) compose ces blocs,
// pour garder une identité visuelle homogène et un seul endroit à maintenir.

// --- COMPONENTS DE BASE ---

type ButtonVariant = "primary" | "secondary" | "outline" | "success";

export const Button = ({
  children,
  onClick,
  variant = "primary",
  className = "",
  type = "button",
  disabled = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: ButtonVariant;
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
}) => {
  const baseStyle =
    "px-6 py-3 rounded-full font-semibold transition-all duration-300 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2b5a8f]";
  const variants: Record<ButtonVariant, string> = {
    primary:
      "bg-[#2b5a8f] text-white hover:bg-blue-800 shadow-lg hover:shadow-blue-500/30",
    secondary:
      "bg-white text-[#2b5a8f] border-2 border-[#2b5a8f] hover:bg-blue-50",
    outline:
      "bg-transparent text-gray-700 border border-gray-300 hover:border-[#2b5a8f] hover:text-[#2b5a8f]",
    success:
      "bg-green-500 text-white hover:bg-green-600 shadow-lg hover:shadow-green-500/30",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${baseStyle} ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
};

// Petite étiquette au-dessus des titres : un trait et un mot, sobre et identique partout.
export const Kicker = ({
  children,
  onDark = false,
}: {
  icon?: React.ElementType;
  children: React.ReactNode;
  onDark?: boolean;
}) => (
  <span
    className={`site-kicker inline-flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.18em] mb-4 ${
      onDark ? "text-amber-200" : "text-[#2b5a8f] dark:text-blue-300"
    }`}
  >
    <span className="w-6 h-px bg-current opacity-70" aria-hidden="true"></span>
    {children}
  </span>
);

// En-tête de section commun à tout le site : étiquette, titre, sous-titre.
export const SectionHead = ({
  kicker,
  title,
  subtitle,
  onDark = false,
  align = "center",
}: {
  kicker: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  onDark?: boolean;
  align?: "center" | "left";
}) => (
  <div className={`${align === "center" ? "text-center mx-auto" : ""} max-w-3xl mb-10 md:mb-14 site-tete`}>
    <Kicker onDark={onDark}>{kicker}</Kicker>
    <h2 className={`text-[28px] md:text-[2.5rem] leading-[1.15] font-extrabold tracking-tight ${onDark ? "text-white" : "text-[#0f2a47] dark:text-white"}`}>
      {title}
    </h2>
    {subtitle && (
      <p className={`mt-3 text-base md:text-lg leading-relaxed ${align === "center" ? "mx-auto" : ""} max-w-2xl ${onDark ? "text-blue-100/80" : "text-slate-500 dark:text-slate-400"}`}>
        {subtitle}
      </p>
    )}
  </div>
);

// Révèle son contenu en fondu + léger glissement vers le haut lorsqu'il entre
// dans l'écran. Donne au site un rythme moderne « au défilement », sans
// bibliothèque. Respecte le réglage système « animations réduites » (dans ce
// cas le contenu s'affiche immédiatement, sans animation).
// L'apparition au défilement est maintenant gérée pour toute la page par
// useScrollReveal (PageLayout) : Reveal ne fait plus qu'envelopper.
export const Reveal = ({ children, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) => (
  <div className={className}>{children}</div>
);

const DEPARTMENTS = [
  "01 - Ain", "02 - Aisne", "03 - Allier", "04 - Alpes-de-Haute-Provence", "05 - Hautes-Alpes",
  "06 - Alpes-Maritimes", "07 - Ardèche", "08 - Ardennes", "09 - Ariège", "10 - Aube",
  "11 - Aude", "12 - Aveyron", "13 - Bouches-du-Rhône", "14 - Calvados", "15 - Cantal",
  "16 - Charente", "17 - Charente-Maritime", "18 - Cher", "19 - Corrèze", "2A - Corse-du-Sud",
  "2B - Haute-Corse", "21 - Côte-d'Or", "22 - Côtes-d'Armor", "23 - Creuse", "24 - Dordogne",
  "25 - Doubs", "26 - Drôme", "27 - Eure", "28 - Eure-et-Loir", "29 - Finistère",
  "30 - Gard", "31 - Haute-Garonne", "32 - Gers", "33 - Gironde", "34 - Hérault",
  "35 - Ille-et-Vilaine", "36 - Indre", "37 - Indre-et-Loire", "38 - Isère", "39 - Jura",
  "40 - Landes", "41 - Loir-et-Cher", "42 - Loire", "43 - Haute-Loire", "44 - Loire-Atlantique",
  "45 - Loiret", "46 - Lot", "47 - Lot-et-Garonne", "48 - Lozère", "49 - Maine-et-Loire",
  "50 - Manche", "51 - Marne", "52 - Haute-Marne", "53 - Mayenne", "54 - Meurthe-et-Moselle",
  "55 - Meuse", "56 - Morbihan", "57 - Moselle", "58 - Nièvre", "59 - Nord",
  "60 - Oise", "61 - Orne", "62 - Pas-de-Calais", "63 - Puy-de-Dôme", "64 - Pyrénées-Atlantiques",
  "65 - Hautes-Pyrénées", "66 - Pyrénées-Orientales", "67 - Bas-Rhin", "68 - Haut-Rhin", "69 - Rhône",
  "70 - Haute-Saône", "71 - Saône-et-Loire", "72 - Sarthe", "73 - Savoie", "74 - Haute-Savoie",
  "75 - Paris", "76 - Seine-Maritime", "77 - Seine-et-Marne", "78 - Yvelines", "79 - Deux-Sèvres",
  "80 - Somme", "81 - Tarn", "82 - Tarn-et-Garonne", "83 - Var", "84 - Vaucluse",
  "85 - Vendée", "86 - Vienne", "87 - Haute-Vienne", "88 - Vosges", "89 - Yonne",
  "90 - Territoire de Belfort", "91 - Essonne", "92 - Hauts-de-Seine", "93 - Seine-Saint-Denis", "94 - Val-de-Marne",
  "95 - Val-d'Oise",
];


// Les 6 modèles de pompes à chaleur air/eau installés par IP5 Énergie.
// Caractéristiques reprises des fiches techniques constructeur ; le modèle
// exact est choisi avec le client selon son logement et son projet.
export const PAC_MODELS: {
  brand: string;
  logo: string;
  photo: string;
  model: string;
  desc: string;
  specs: string[];
  featured?: boolean;
}[] = [
  // Marques mises en avant (partenaires principaux) : affichées en grand.
  {
    brand: "Chappée",
    logo: "chappee.png",
    photo: "chappee.jpg",
    model: "Eria-N Duo",
    desc: "Pompe à chaleur air/eau split réversible : chauffage l'hiver, rafraîchissement l'été. Une marque française historique du chauffage.",
    specs: ["Air/eau réversible", "Split Inverter", "Marque française"],
    featured: true,
  },
  {
    brand: "Atlantic",
    logo: "atlantic.png",
    photo: "atlantic.jpg",
    model: "Alféa Excellia S",
    desc: "Pompe à chaleur air/eau idéale en rénovation, silencieuse et fiable, pilotable depuis votre téléphone.",
    specs: ["Air/eau", "Fabrication française", "Connectée"],
    featured: true,
  },
  {
    brand: "Daikin",
    logo: "daikin.png",
    photo: "daikin.jpg",
    model: "Altherma 3 R",
    desc: "Pompe à chaleur air/eau haute performance, eau chaude jusqu'à 60 °C.",
    specs: ["Air/eau", "11 · 14 · 16 kW", "Fluide R-32"],
  },
  {
    brand: "De Dietrich",
    logo: "dedietrich.png",
    photo: "dedietrich.jpg",
    model: "Alezio S",
    desc: "PAC air/eau réversible « Split Inverter » : chauffage et rafraîchissement.",
    specs: ["Air/eau réversible", "4,6 à 14,6 kW", "Inverter"],
  },
  {
    brand: "TCL",
    logo: "tcl.png",
    photo: "tcl.jpg",
    model: "Bibloc R32",
    desc: "Bibloc air/eau : chauffage, rafraîchissement et eau chaude sanitaire.",
    specs: ["Air/eau", "4 à 16 kW", "Classe A+++"],
  },
  {
    brand: "Blaupunkt",
    logo: "blaupunkt.png",
    photo: "blaupunkt.jpg",
    model: "Monobloc",
    desc: "Solution complète chauffage, rafraîchissement et eau chaude sanitaire.",
    specs: ["Air/eau", "Monobloc", "Chaud + froid + ECS"],
  },
  {
    brand: "AUX",
    logo: "aux.png",
    photo: "aux.jpg",
    model: "Titan R290",
    desc: "Pompe à chaleur monobloc au fluide écologique R-290.",
    specs: ["Air/eau", "Fluide R-290", "Garantie 10 ans"],
  },
];

// Ordre : logement, statut, surface, chauffage (déjà donné sur /pac), département, foyer, revenus, délai, puis prénom
// et téléphone. Surface, foyer, revenus et délai sont facultatifs : « Passer cette question » (24/12, demande de Jonas).
const parcours = (chauffageDonne: boolean) => (chauffageDonne ? [1, 2, 3, 5, 6, 7, 8] : [1, 2, 3, 4, 5, 6, 7, 8]);
const COORDONNEES = 9;
const RESULTAT = 10;

type SimulatorData = {
  housingType: string;
  ownerStatus: string;
  surface: number;
  currentHeating: string;
  department: string;
  // Adresse (facultative) choisie dans la recherche, et diagnostic énergétique
  // (DPE, base publique de l'ADEME) retrouvé pour cette maison.
  address: string;
  postalCode: string;
  city: string;
  dpe: string;
  householdSize: string;
  incomeBracket: string;
  projectTiming: string;
  // Produit qui intéresse le prospect : « Panneaux solaires » sur /solaire,
  // « Pompe à chaleur » partout ailleurs (Jonas, 25/12).
  projectType: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  consent: boolean;
  company: string; // honeypot anti-spam : doit rester vide
};

const INITIAL_DATA: SimulatorData = {
  housingType: "",
  ownerStatus: "",
  surface: 100,
  currentHeating: "",
  department: "",
  address: "",
  postalCode: "",
  city: "",
  dpe: "",
  householdSize: "",
  incomeBracket: "",
  projectTiming: "",
  projectType: "",
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  consent: false,
  company: "",
};

// Petit message de "récompense" affiché en haut de l'étape suivante après
// chaque réponse : entretient la motivation sans rien promettre de ferme
// (les montants exacts dépendent toujours de l'éligibilité).
function rewardFor(key: keyof SimulatorData, value: string): string | null {
  switch (key) {
    case "housingType":
      return value === "Maison"
        ? "Parfait ! Les maisons sont idéales pour ce type d'installation."
        : "C'est noté ! Des solutions existent aussi en appartement.";
    case "ownerStatus":
      if (value === "Propriétaire")
        return "Top ! Les propriétaires peuvent cumuler l'ensemble des aides.";
      if (value === "Bientôt propriétaire")
        return "Bien vu d'anticiper : les aides se préparent dès l'achat.";
      return "C'est noté — nous vous expliquerons les options possibles avec votre propriétaire.";
    case "currentHeating":
      if (value === "Fioul")
        return "Bonne nouvelle : quand on chauffe au fioul, les travaux sont souvent parmi les mieux subventionnés !";
      if (value === "Gaz")
        return "Bonne nouvelle : quand on chauffe au gaz, on peut ouvrir droit à de belles aides, selon éligibilité.";
      if (value === "Electrique")
        return "C'est noté ! De belles économies sont souvent possibles grâce aux aides, selon éligibilité.";
      return "C'est noté, nos experts sauront s'adapter à votre installation.";
    case "department":
      return "C'est noté ! Nous appliquons le barème d'aides de votre département.";
    case "householdSize":
      return "Merci ! Plus que 2 petites questions.";
    case "incomeBracket":
      return value.includes("rose")
        ? "C'est noté : les primes CEE restent accessibles à tous les profils."
        : "Bonne nouvelle : votre profil ouvre droit à une prime CEE plus élevée, selon éligibilité.";
    default:
      return null;
  }
}

// Compteur animé (0 -> value) pour révéler l'estimation d'économies.
const AnimatedEuros = ({ value }: { value: number }) => {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const duration = 1200;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      // easeOutCubic : démarre vite, ralentit à la fin
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{shown.toLocaleString("fr-FR")} € / an</>;
};

// Plafonds de revenus des profils bleu, jaune et violet : lib/plafonds.ts (ils changent seuls au 1er janvier).
// Pour « 5+ », la ligne 5 personnes (prudent : le barème officiel ajoute un montant par personne en plus).

// Zones climatiques officielles (H1 par défaut) : servent au barème du
// résultat de simulation ci-dessous.
const ZONE_H3 = ["06", "11", "13", "2A", "2B", "30", "34", "66", "83"];
const ZONE_H2 = [
  "04", "07", "09", "12", "16", "17", "18", "22", "24", "26", "28", "29", "31",
  "32", "33", "35", "36", "37", "40", "41", "44", "46", "47", "48", "49", "50",
  "53", "56", "61", "64", "65", "72", "79", "81", "82", "84", "85", "86",
];
const climateZone = (department: string) => {
  const code = department.slice(0, 2).toUpperCase();
  return ZONE_H3.includes(code) ? "H3" : ZONE_H2.includes(code) ? "H2" : "H1";
};

// Aucun montant de reste à charge n'est affiché (décision de Jonas, 24/12) :
// depuis l'arrêté du 8/12/2026, il dépend du prix de vente et du prix du MWh
// cumac payé par le délégataire. Le conseiller le calcule avec le client.
export type SimulationResult =
  | { kind: "aides"; profile: string; zone: string }
  | { kind: "rose"; zone: string }
  | { kind: "a_calculer"; zone: string } // revenus non donnés (question passée)
  | { kind: "h3" }
  | { kind: "locataire" }
  | { kind: "etude" };

export function computeSimulationResult(d: {
  department: string;
  incomeBracket: string;
  ownerStatus: string;
  housingType: string;
  currentHeating: string;
}): SimulationResult {
  const zone = climateZone(d.department);
  if (zone === "H3") return { kind: "h3" };
  if (d.ownerStatus === "Locataire") return { kind: "locataire" };
  if (d.housingType === "Appartement" || !["Fioul", "Gaz"].includes(d.currentHeating))
    return { kind: "etude" };
  if (!d.incomeBracket) return { kind: "a_calculer", zone };
  const bracket = d.incomeBracket.toLowerCase();
  const profile = ["Bleu", "Jaune", "Violet"].find((p) => bracket.includes(p.toLowerCase()));
  if (!profile) return { kind: "rose", zone };
  return { kind: "aides", profile, zone };
}

// Résumé enregistré avec le lead : le conseiller sait ce que le client a vu.
export function describeSimulationResult(r: SimulationResult): string {
  switch (r.kind) {
    case "aides":
      return `${r.profile} ${r.zone} — droit aux aides annoncé, reste à charge à calculer avec le conseiller`;
    case "a_calculer":
      return `Zone ${r.zone} — prime possible, revenus non donnés : à demander au téléphone`;
    case "rose":
      return `Rose ${r.zone} — CEE seule, reste à charge à prévoir`;
    case "h3":
      return "Zone H3 — « nous n'intervenons pas encore dans votre zone »";
    case "locataire":
      return "Locataire — orienté vers son propriétaire";
    case "etude":
      return "Cas à étudier (appartement ou chauffage hors fioul/gaz)";
  }
}

// ─── Recherche d'adresse + diagnostic énergétique (DPE) ────────────────────
// Adresses : Base Adresse Nationale (data.geopf.fr). DPE : base publique de
// l'ADEME (logements existants, depuis juillet 2021). Tout est gratuit, sans
// clé, et n'envoie rien tant que la personne n'a pas choisi une adresse.
type DpeInfo = {
  etiquette_dpe?: string;
  annee_construction?: number;
  periode_construction?: string;
  surface_habitable_logement?: number;
  type_energie_principale_chauffage?: string;
  date_etablissement_dpe?: string;
};
const DPE_COLORS: Record<string, string> = {
  A: "#009c6d", B: "#52b153", C: "#78bd76", D: "#f4e70f", E: "#f0b50f", F: "#eb8235", G: "#d7221f",
};
type AddressHit = { id: string; label: string; postcode: string; city: string; depcode: string };

function AddressDpe({ onPick }: { onPick: (a: AddressHit, dpe: DpeInfo | null) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<AddressHit[]>([]);
  const [picked, setPicked] = useState<AddressHit | null>(null);
  const [dpe, setDpe] = useState<DpeInfo | null | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (picked || q.trim().length < 4) {
      setHits([]);
      return;
    }
    const ctrl = new AbortController();
    const t = window.setTimeout(async () => {
      try {
        const r = await fetch(
          `https://data.geopf.fr/geocodage/search?autocomplete=1&limit=5&type=housenumber&q=${encodeURIComponent(q)}`,
          { signal: ctrl.signal },
        );
        const j = await r.json();
        setHits(
          (j.features ?? []).map((f: any) => ({
            id: f.properties.id,
            label: f.properties.label,
            postcode: f.properties.postcode,
            city: f.properties.city,
            depcode: f.properties.depcode ?? String(f.properties.postcode ?? "").slice(0, 2),
          })),
        );
      } catch {
        /* recherche annulée ou hors ligne : on garde la liste des départements */
      }
    }, 250);
    return () => {
      ctrl.abort();
      window.clearTimeout(t);
    };
  }, [q, picked]);

  const pick = async (a: AddressHit) => {
    setPicked(a);
    setQ(a.label);
    setHits([]);
    setLoading(true);
    let info: DpeInfo | null = null;
    try {
      const params = new URLSearchParams({
        size: "1",
        sort: "-date_etablissement_dpe",
        select:
          "etiquette_dpe,annee_construction,periode_construction,surface_habitable_logement,type_energie_principale_chauffage,date_etablissement_dpe",
        qs: `identifiant_ban:"${a.id}" AND type_batiment:maison`,
      });
      const r = await fetch(`https://data.ademe.fr/data-fair/api/v1/datasets/dpe03existant/lines?${params}`);
      const j = await r.json();
      info = j.results?.[0] ?? null;
    } catch {
      info = null;
    }
    setDpe(info);
    setLoading(false);
    onPick(a, info);
  };

  const label = dpe?.etiquette_dpe?.toUpperCase();
  const built = dpe?.annee_construction ? `construite en ${dpe.annee_construction}` : dpe?.periode_construction ? `construite ${dpe.periode_construction.startsWith("avant") ? dpe.periode_construction : `entre ${dpe.periode_construction.replace("-", " et ")}`}` : "";
  return (
    <div className="text-left">
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-white flex items-center justify-center shadow-sm pointer-events-none">
          <Home size={18} />
        </span>
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            if (picked) {
              setPicked(null);
              setDpe(undefined);
            }
          }}
          placeholder="Ex. : 12 rue des Lilas, Tours"
          autoComplete="street-address"
          aria-label="Adresse de votre maison"
          className="w-full pl-16 pr-4 py-4 rounded-2xl border-2 border-slate-200 bg-white font-semibold text-gray-800 outline-none focus:border-[#2b5a8f] focus:ring-4 focus:ring-blue-100"
        />
        {hits.length > 0 && (
          <ul className="absolute z-20 left-0 right-0 mt-1 rounded-2xl border border-[#e2e8f0] bg-[#ffffff] shadow-xl overflow-hidden">
            {hits.map((h) => (
              <li key={h.id}>
                <button
                  type="button"
                  onClick={() => pick(h)}
                  className="w-full text-left px-4 py-3 text-[15px] text-[#1e293b] hover:bg-[#f1f5f9] border-b border-[#f1f5f9] last:border-0"
                >
                  {h.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {loading && <p className="mt-3 text-sm text-slate-500">Recherche du diagnostic énergétique de votre maison…</p>}
      {picked && !loading && dpe && label && (
        <div className="mt-3 rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 flex items-center gap-4 animate-in fade-in zoom-in-95 duration-300">
          <span
            className="w-14 h-14 shrink-0 rounded-xl flex items-center justify-center text-3xl font-black text-white shadow"
            style={{ background: DPE_COLORS[label] ?? "#64748b", textShadow: "0 1px 2px rgba(0,0,0,.35)" }}
          >
            {label}
          </span>
          <div className="text-sm text-slate-600 leading-snug">
            <p className="font-bold text-slate-800 text-[15px]">Diagnostic énergétique de votre maison trouvé&nbsp;!</p>
            <p>
              Étiquette {label}
              {built && ` · ${built}`}
              {dpe.surface_habitable_logement ? ` · ${Math.round(dpe.surface_habitable_logement)} m²` : ""}
              {dpe.type_energie_principale_chauffage ? ` · chauffage ${dpe.type_energie_principale_chauffage.toLowerCase()}` : ""}
            </p>
            {"EFG".includes(label) && <p className="mt-1 font-semibold text-slate-700">Une pompe à chaleur peut nettement améliorer cette étiquette.</p>}
          </div>
        </div>
      )}
      {picked && !loading && dpe === null && (
        <p className="mt-3 text-sm text-slate-500">
          Pas encore de diagnostic énergétique enregistré pour cette adresse : pas de souci, votre conseiller l'estime avec vous.
        </p>
      )}
    </div>
  );
}

const euros = (n: number) => `${n.toLocaleString("fr-FR")} €`;

// Les 4 profils MaPrimeRénov', avec les tranches adaptées au département
// (Île-de-France ou province) et à la taille du foyer déjà renseignés.
function getIncomeBrackets(department: string, householdSize: string) {
  const foyer = Math.min(parseInt(householdSize, 10) || 1, 5);
  const [t1, t2, t3] = seuils(IDF_DEPTS.includes(department.slice(0, 2)) ? "idf" : "hors", foyer);
  return [
    { value: "Très modeste (bleu)", profile: "Bleu", dot: "bg-blue-600", range: `Moins de ${euros(t1)}` },
    { value: "Modeste (jaune)", profile: "Jaune", dot: "bg-yellow-400", range: `De ${euros(t1)} à ${euros(t2)}` },
    { value: "Intermédiaire (violet)", profile: "Violet", dot: "bg-violet-500", range: `De ${euros(t2)} à ${euros(t3)}` },
    { value: "Supérieur (rose)", profile: "Rose", dot: "bg-pink-500", range: `Plus de ${euros(t3)}` },
  ];
}

// Numéros FR : 0X XX XX XX XX ou +33 X XX XX XX XX, séparateurs tolérés.
// Exporté : réutilisé par les formulaires pro (ex. landing Station de
// gonflage) qui ne passent pas par le composant Simulator.
export const FRENCH_PHONE_REGEX = /^(?:\+33|0)\s*[1-9](?:[\s.\-]*\d{2}){4}$/;

// Enregistre le lead dans Firestore (projet Firebase du site, collection
// "ip5_leads"). Le SDK est chargé à la volée depuis le CDN pour ne pas
// alourdir le bundle. Le honeypot est vérifié avant l'appel.
// Les règles Firestore doivent autoriser la création sur ip5_leads :
//   match /ip5_leads/{doc} { allow create: if true; allow read: if false; }
async function submitLead(
  data: SimulatorData,
  source = "simulateur-landing",
  extra: Record<string, string> = {},
): Promise<void> {
  if (data.company) return; // bot détecté, on ignore silencieusement
  const [appMod, fsMod]: any[] = await Promise.all([
    // Imports CDN à l'exécution (hors bundle), pas de types disponibles.
    // @ts-ignore
    import(/* @vite-ignore */ "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js"),
    // @ts-ignore
    import(/* @vite-ignore */ "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js"),
  ]);
  const app = appMod.getApps().length
    ? appMod.getApp()
    : appMod.initializeApp(FIREBASE_CONFIG);
  const db = fsMod.getFirestore(app);
  const { company, firstName, lastName, surface, ...lead } = data;
  dernierLeadId = "";
  const nouveau = await fsMod.addDoc(fsMod.collection(db, "ip5_leads"), {
    // Pub d'origine (paramètres utm du lien Meta), pour savoir quelle annonce amène des clients.
    ...(pubOrigine() ? { pub: pubOrigine() } : {}),
    ...lead,
    ...(surface > 0 ? { surface } : {}), // question passée : rien d'inventé dans la fiche
    // Recombiné en un seul champ « Prénom Nom » : c'est le format attendu par
    // tout le reste du pipeline (extraction du prénom pour les e-mails et la
    // colonne Monday "🙋 Prénom (Auto)"), et un formulaire à 2 champs garantit
    // un format propre plutôt qu'un nom complet tapé n'importe comment.
    name: `${firstName.trim()} ${lastName.trim()}`.trim(),
    // « source » identifie l'origine du lead : « simulateur-landing » pour
    // l'accueil, « landing-pac-meta » pour la campagne publicitaire Meta.
    // Utile pour mesurer le retour sur investissement des pubs.
    source,
    accordPub: accordPub() || "non", // cookies de pub acceptés ? Sinon le serveur n'envoie rien à Meta
    ...extra,
    createdAt: fsMod.serverTimestamp(),
    // Passe à true quand le robot de synchronisation a copié le lead dans
    // Monday (voir scripts/sync-leads-to-monday.mjs).
    mondaySynced: false,
  });
  dernierLeadId = nouveau?.id ?? "";
  compterEtape(source, "lead");

  // Conversion Meta Pixel : signale à Facebook/Instagram qu'un lead a été
  // capté, pour l'optimisation et la mesure des campagnes. Ne fait rien si le
  // Pixel n'est pas chargé (ID non renseigné dans index.html).
  try {
    // Les leads des campagnes de réactivation (mail/SMS) ne viennent pas
    // d'une pub : les compter fausserait l'optimisation des campagnes Meta.
    // Locataire : la demande reste dans le CRM (on peut convaincre son
    // propriétaire), mais Meta ne la compte pas comme un prospect, pour
    // qu'il apprenne à viser les propriétaires.
    // Appartement (« continuer quand même ») : même règle, Meta ne le compte pas.
    if (!horsPub(source) && data.ownerStatus !== "Locataire" && data.housingType !== "Appartement")
      signalerMeta("Lead", source);
  } catch {
    /* le tracking ne doit jamais casser l'enregistrement du lead */
  }
}

// Leads qui ne viennent pas d'une pub Meta (campagnes de réactivation, clients envoyés depuis WhatsApp
// vers /pac-whatsapp) : jamais signalés au pixel, pour ne pas fausser l'optimisation des campagnes.
export const horsPub = (source: string) => /^(reactivation|whatsapp)/.test(source);

// Demande de rappel express (landing PAC) : même collection et même circuit
// que le simulateur (Monday, notification interne, pixel Meta), avec
// seulement les champs utiles pour rappeler.
export type CallbackRequest = {
  firstName: string;
  lastName: string;
  phone: string;
  postalCode: string;
  currentHeating: string;
  company: string; // honeypot anti-spam : doit rester vide
};

export async function submitCallbackRequest(
  data: CallbackRequest,
  source: string,
): Promise<void> {
  if (data.company) return;
  const [appMod, fsMod]: any[] = await Promise.all([
    // @ts-ignore
    import(/* @vite-ignore */ "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js"),
    // @ts-ignore
    import(/* @vite-ignore */ "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js"),
  ]);
  const app = appMod.getApps().length
    ? appMod.getApp()
    : appMod.initializeApp(FIREBASE_CONFIG);
  const db = fsMod.getFirestore(app);
  dernierLeadId = "";
  const nouveau = await fsMod.addDoc(fsMod.collection(db, "ip5_leads"), {
    // Pub d'origine (paramètres utm du lien Meta), pour savoir quelle annonce amène des clients.
    ...(pubOrigine() ? { pub: pubOrigine() } : {}),
    name: `${data.firstName.trim()} ${data.lastName.trim()}`.trim(),
    phone: data.phone.trim(),
    email: "",
    postalCode: data.postalCode.trim(),
    // Les formules Région/Zone du tableau Monday lisent les 2 premiers
    // caractères : le code postal complet convient aussi comme département.
    department: data.postalCode.trim(),
    currentHeating: data.currentHeating,
    requestType: "Demande de rappel",
    projectType: "Pompe à chaleur",
    consent: true,
    source,
    accordPub: accordPub() || "non",
    createdAt: fsMod.serverTimestamp(),
    mondaySynced: false,
  });
  dernierLeadId = nouveau?.id ?? "";
  compterEtape(source, "lead");
  try {
    if (!horsPub(source))
      signalerMeta("Lead", source);
  } catch {
    /* le tracking ne doit jamais casser l'enregistrement du lead */
  }
}

// Suivi des visites qui n'aboutissent pas : une fois les coordonnées données (avec l'accord d'être
// recontacté), chaque réponse est signalée au serveur, qui tient à jour une fiche dans les
// nouveaux leads de Pac Pac (message « Demande incomplète » dans la bulle). Sans coordonnées, rien n'est enregistré. Ne casse jamais le parcours.
const TRACK_URL = "https://europe-west9-kachoto-7554c.cloudfunctions.net/trackSimulatorStep";
export function getVisitId(): string {
  try {
    let id = sessionStorage.getItem("ip5-visit");
    if (!id) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(12)))
        .map((b) => b.toString(36).padStart(2, "0"))
        .join("")
        .slice(0, 24);
      sessionStorage.setItem("ip5-visit", id);
    }
    return id;
  } catch {
    return "";
  }
}
// Compteur anonyme du parcours : combien de visiteurs VOIENT chaque étape (aucune donnée personnelle,
// une seule fois par étape et par visite). Sert à savoir où les gens quittent le formulaire.
const COMPTEUR_URL = "https://europe-west9-kachoto-7554c.cloudfunctions.net/compterEtape";
// Test de deux titres sur /pac : chaque visiteur voit toujours le même titre (A ou B), tiré au hasard.
// Les visites et les demandes envoyées sont comptées par titre (page Pub Meta du CRM).
let titreMemo: "A" | "B" | "" = "";
export function titrePac(): "A" | "B" | "" {
  if (titreMemo) return titreMemo;
  try {
    const t = localStorage.getItem("ip5-titre");
    if (t === "A" || t === "B") titreMemo = t;
  } catch {
    /* stockage bloqué */
  }
  return titreMemo;
}
export function choisirTitrePac(): "A" | "B" {
  const t = titrePac();
  if (t) return t;
  titreMemo = Math.random() < 0.5 ? "A" : "B";
  try {
    localStorage.setItem("ip5-titre", titreMemo);
  } catch {
    /* stockage bloqué : le titre reste le même pendant la visite */
  }
  return titreMemo;
}
export function compterEtape(source: string, etape: string) {
  try {
    if (source.startsWith("reactivation")) return;
    const k = `ip5-vu-${etape}`;
    if (sessionStorage.getItem(k)) return;
    sessionStorage.setItem(k, "1");
    const t = titrePac();
    // Page ouverte dans l'appli Facebook ou Instagram : comptée aussi à part (functions/compteurEtapes.js).
    const fb = /FBAN|FBAV|FB_IAB|Instagram/.test(navigator.userAgent) ? { fb: 1 } : {};
    const body = JSON.stringify({ src: source.slice(0, 40), etape, ...(t ? { t } : {}), ...fb });
    if (navigator.sendBeacon) navigator.sendBeacon(COMPTEUR_URL, new Blob([body], { type: "text/plain" }));
    else fetch(COMPTEUR_URL, { method: "POST", body, headers: { "Content-Type": "text/plain" }, keepalive: true, mode: "no-cors" }).catch(() => {});
  } catch {
    /* jamais bloquant */
  }
}
export function trackStep(source: string, step: number, answers: Record<string, unknown>) {
  try {
    if (source.startsWith("reactivation")) return;
    const sid = getVisitId();
    if (!sid) return;
    const body = JSON.stringify({ sid, source, step, answers });
    if (navigator.sendBeacon) navigator.sendBeacon(TRACK_URL, new Blob([body], { type: "text/plain" }));
    else fetch(TRACK_URL, { method: "POST", body, headers: { "Content-Type": "text/plain" }, keepalive: true, mode: "no-cors" }).catch(() => {});
  } catch {
    /* le suivi ne doit jamais gêner le visiteur */
  }
}

// ─── Créneau d'appel (écran « Merci ») ───────────────────────────────────
// Facultatif, après l'envoi : la demande est déjà enregistrée. Le client choisit quand
// il préfère être appelé ; le créneau arrive dans Pac Pac (colonne Rappel) et dans le
// mail « Nouveau lead » (réponse dans la même conversation Gmail).
let dernierLeadId = "";
const CRENEAU_URL = "https://europe-west9-kachoto-7554c.cloudfunctions.net/choisirCreneau";
// Libellés selon l'heure (le serveur fait le même calcul : pas d'appel le dimanche).
function creneaux(): [string, string, string][] {
  const n = new Date();
  const h = n.getHours() + n.getMinutes() / 60;
  const dim = n.getDay() === 0;
  const lendemain = n.getDay() === 6 || dim ? (dim ? "Demain" : "Lundi") : "Demain";
  return [
    ["asap", "Dès que possible", ""],
    ["midi", !dim && h < 12.5 ? "Ce midi" : `${lendemain} midi`, "12 h – 14 h"],
    ["soir", !dim && h < 17.5 ? "Ce soir" : `${lendemain} soir`, "17 h – 19 h"],
    ["demain", `${lendemain} matin`, "9 h – 12 h"],
  ];
}
type JourDispo = { ymd: string; jour: string; heures: string[] };
const heureTxt = (hm: string) => hm.replace(":00", " h").replace(":30", " h 30").replace(/^0/, "");
const jourCourt = (j: JourDispo, i: number) => {
  const d = new Date(`${j.ymd}T12:00:00Z`);
  const auj = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  if (j.ymd === auj) return "Aujourd'hui";
  if (i === 0 || i === 1) {
    const demain = new Date(Date.now() + 86400000).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
    if (j.ymd === demain) return "Demain";
  }
  const t = d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", timeZone: "Europe/Paris" });
  return t[0].toUpperCase() + t.slice(1);
};
// Créneaux précis (5/12) : le client choisit un jour puis une heure (demi-heures libres,
// calculées par le serveur d'après les rappels déjà programmés). Si la liste ne charge pas,
// on garde les 4 choix d'avant (midi, soir…).
export function CreneauAppel({ jeton, onOrigine, onChoisi }: { jeton?: string; onOrigine?: (o: string) => void; onChoisi?: (libelle: string) => void } = {}) {
  const id = jeton || dernierLeadId;
  const [choisi, setChoisi] = useState("");
  const [expire, setExpire] = useState(false);
  const [libelle, setLibelle] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [jours, setJours] = useState<JourDispo[] | null>(null);
  const [jourIdx, setJourIdx] = useState(0);
  useEffect(() => {
    if (!id) return;
    let fini = false;
    if (jeton)
      fetch(CRENEAU_URL, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ jeton, action: "verifier" }) })
        .then((r) => r.json())
        .then((j) => {
          if (fini) return;
          if (j?.expire) setExpire(true);
          else if (j?.origine) onOrigine?.(j.origine);
        })
        .catch(() => {});
    fetch(CRENEAU_URL, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ action: "dispos" }) })
      .then((r) => r.json())
      .then((j) => !fini && setJours(Array.isArray(j?.jours) && j.jours.length ? j.jours : []))
      .catch(() => !fini && setJours([]));
    return () => {
      fini = true;
    };
  }, []);
  if (!id) return null;
  if (expire)
    return (
      <div className="mb-4 rounded-2xl border border-slate-200 bg-white px-4 py-4 text-center">
        <p className="font-bold text-[#0f2a47]">Ce lien n'est plus valable (créneau déjà choisi ou lien de plus de 7 jours).</p>
        <a href="tel:+33695920409" className="mt-3 inline-block rounded-xl bg-[#173a5e] px-5 py-3 font-bold text-white">Nous appeler : 06 95 92 04 09</a>
      </div>
    );
  const choisir = async (k: string, label: string) => {
    setEnvoi(true);
    setChoisi(k);
    try {
      const r = await fetch(CRENEAU_URL, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(jeton ? { jeton, creneau: k } : { leadId: dernierLeadId, creneau: k }) });
      const j = await r.json().catch(() => ({}));
      if (j?.expire) {
        setChoisi("");
        setExpire(true);
        return;
      }
      setLibelle(j?.libelle || label);
      onChoisi?.(j?.libelle || label);
    } catch {
      setLibelle(label);
    } finally {
      setEnvoi(false);
    }
  };
  if (choisi && !envoi)
    return (
      <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center">
        <p className="font-bold text-emerald-800">📅 C'est noté : votre conseiller vous appelle {libelle.charAt(0).toLowerCase() + libelle.slice(1)}.</p>
        <p className="mt-0.5 text-xs text-emerald-700">Pensez à décrocher : l'appel peut venir d'un numéro inconnu.</p>
      </div>
    );
  const bouton = "rounded-xl border-2 border-slate-300 bg-slate-100 px-2 py-2.5 text-sm font-bold text-[#173a5e] hover:border-amber-300 active:scale-[0.98] transition disabled:opacity-60";
  const precis = jours && jours.length > 0;
  const jour = precis ? jours[Math.min(jourIdx, jours.length - 1)] : null;
  return (
    <div className="mb-4 rounded-2xl border border-slate-200 bg-white px-4 py-3">
      <p className="text-center font-bold text-[#0f2a47]">Quand préférez-vous être appelé ?</p>
      {jours === null ? (
        <p className="mt-2 text-center text-xs text-slate-400">Chargement des créneaux…</p>
      ) : precis && jour ? (
        <>
          <button type="button" disabled={envoi} onClick={() => choisir("asap", "Dès que possible")} className={`${bouton} mt-2.5 w-full`}>
            Dès que possible
          </button>
          <div className="mt-2.5 flex gap-1.5 overflow-x-auto no-scrollbar">
            {jours.map((j, i) => (
              <button
                key={j.ymd}
                type="button"
                onClick={() => setJourIdx(i)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold border ${i === jourIdx ? "bg-[#173a5e] text-white border-[#173a5e]" : "bg-white text-[#173a5e] border-slate-300"}`}
              >
                {jourCourt(j, i)}
              </button>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {jour.heures.map((h) => (
              <button
                key={h}
                type="button"
                disabled={envoi}
                onClick={() => choisir(`${jour.ymd}T${h}`, `${jour.jour} à ${heureTxt(h)}`)}
                className="rounded-lg border border-slate-300 bg-slate-50 py-2 text-[13px] font-bold text-[#173a5e] hover:border-amber-300 active:scale-[0.97] transition disabled:opacity-60"
              >
                {heureTxt(h)}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {creneaux().map(([k, label, heures]) => (
            <button key={k} type="button" disabled={envoi} onClick={() => choisir(k, heures ? `${label} (${heures})` : label)} className={bouton}>
              {label}
              {heures && <span className="block text-[11px] font-semibold text-slate-500">{heures}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Mail facultatif, demandé une fois la demande déjà envoyée (27/12) : personne ne part à cause de lui.
function MailFacultatif() {
  const [mail, setMail] = useState("");
  const [etat, setEtat] = useState<"" | "envoi" | "ok" | "incomplet" | "echec">("");
  if (!dernierLeadId) return null;
  if (etat === "ok")
    return (
      <div role="status" className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm font-bold text-emerald-800">
        C'est noté, merci !
      </div>
    );
  const envoyer = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    const m = mail.trim();
    if (!/^[^\s@<>",;]+@[^\s@<>",;]+\.[a-z]{2,}$/i.test(m)) return setEtat("incomplet");
    setEtat("envoi");
    try {
      const r = await fetch(CRENEAU_URL, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ action: "mail", leadId: dernierLeadId, email: m }) });
      setEtat((await r.json().catch(() => ({})))?.ok ? "ok" : "echec");
    } catch {
      setEtat("echec");
    }
  };
  return (
    // Une « div » blanche avec bordure : c'est elle que pac-moderne.css et le mode sombre savent habiller.
    <div data-mail-facultatif="" className="mb-4 rounded-2xl border border-slate-200 bg-white px-4 py-3">
      <label htmlFor="mail-facultatif" className="block text-center font-bold text-[#0f2a47]">
        Votre mail <span className="font-normal text-slate-500">(facultatif)</span>
      </label>
      <p className="mt-0.5 text-center text-xs text-slate-500">Pour recevoir les prochaines étapes de votre projet.</p>
      <form onSubmit={envoyer} noValidate className="mt-2.5 flex gap-2">
        <input
          id="mail-facultatif"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          placeholder="nom@exemple.fr"
          value={mail}
          aria-invalid={etat === "incomplet"}
          onChange={(e) => {
            setMail(e.target.value);
            setEtat("");
          }}
          className="min-w-0 flex-1 rounded-xl border-2 border-slate-300 bg-slate-50 px-3 py-2.5 text-base text-gray-900 outline-none focus:border-[#2b5a8f]"
        />
        <button type="button" onClick={envoyer} disabled={etat === "envoi"} className="shrink-0 rounded-xl bg-[#173a5e] px-4 font-bold text-white disabled:opacity-60">
          {etat === "envoi" ? "…" : "Envoyer"}
        </button>
      </form>
      {(etat === "incomplet" || etat === "echec") && (
        <div role="alert" className="mt-1.5 text-xs text-red-600">
          {etat === "incomplet" ? "Cette adresse semble incomplète." : "L'adresse n'a pas pu être enregistrée. Votre demande, elle, est bien envoyée."}
        </div>
      )}
    </div>
  );
}

// En-tête du simulateur sur téléphone : sobre, comme un logiciel (fond blanc,
// retour à gauche, fine barre de progression). L'ordinateur garde son en-tête bleu.
// Le bouton « retour » du téléphone (geste ou flèche du navigateur) fait la même
// chose que « Retour » : une entrée d'historique « garde » est posée tant qu'on
// peut revenir à la question d'avant ; l'appui la consomme et on revient d'une
// question au lieu de quitter la page.
// /pac sur téléphone : remet l'écran calé en haut et rouvre le dessin replié pendant la saisie.
export const reprendreEnHaut = () => {
  document.documentElement.classList.remove("ip5-saisie");
  const corps = document.querySelector("#simulateur .ip5-corps");
  if (corps) corps.scrollTop = 0;
};

const useRetourTelephone = (onBack?: () => void) => {
  const actuel = useRef(onBack);
  actuel.current = onBack;
  const avait = useRef(false);
  useEffect(() => {
    const estGarde = () => !!(window.history.state && window.history.state.ip5Garde);
    if (onBack && !estGarde()) window.history.pushState({ ...(window.history.state || {}), ip5Garde: true }, "");
    // Plus de question d'avant : on retire la garde pour que le retour quitte la page.
    if (!onBack && avait.current && estGarde()) window.history.back();
    avait.current = !!onBack;
  });
  useEffect(() => {
    const auRetour = () => {
      const h = actuel.current;
      if (h) h();
    };
    window.addEventListener("popstate", auRetour);
    return () => window.removeEventListener("popstate", auRetour);
  }, []);
};

export const EnteteSimuMobile = ({ onBack, onPasser, progress, reste = 0, titre = "Simulation des aides" }: { titre?: string; onBack?: () => void; onPasser?: () => void; progress: number; reste?: number }) => {
  useRetourTelephone(onBack);
  return (
  <div className="ip5-simu ip5-entete-mobile lg:hidden px-4 pt-3 pb-3 border-b border-slate-200 bg-white">
    <div className="flex items-center justify-between h-8">
      {onBack ? (
        <button type="button" onClick={onBack} className="-ml-1.5 inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[15px] font-semibold text-[#1f4b7f] active:bg-slate-100">
          <ArrowLeft size={18} /> Retour
        </button>
      ) : (
        <span className="text-[15px] font-bold text-[#0f2a47]">{titre}</span>
      )}
      {/* Question facultative : le lien est toujours visible, au même endroit. */}
      {onPasser ? (
        <button type="button" onClick={onPasser} className="-mr-1.5 rounded-lg px-1.5 py-1 text-[14px] font-semibold text-[#1f4b7f] underline underline-offset-2 active:bg-slate-100">
          Passer cette question
        </button>
      ) : (
        <span className="text-[12.5px] font-medium text-slate-400">Gratuit · sans engagement</span>
      )}
    </div>
    <div className="mt-2.5 h-1.5 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
      <div className="relative h-full rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 overflow-hidden transition-[width] duration-500 ease-out" style={{ width: `${Math.max(4, Math.min(100, progress))}%` }}>
        <span className="ip5-anim absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/80 to-transparent" style={{ animation: "ip5-barre 2.2s ease-in-out infinite" }}></span>
      </div>
    </div>
    {reste > 0 && (
      <p key={reste} role="status" className="mt-2.5 flex h-9 items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 text-[14px] text-[#0f2a47] animate-in fade-in zoom-in-95 duration-300" data-reste={reste}>
        <span aria-hidden="true">🎯</span>
        <span><b>{reste > 1 ? `Plus que ${reste} questions` : "Dernière question"}</b> avant votre estimation</span>
      </p>
    )}
  </div>
  );
};

// --- Habillage du simulateur ---
// Chaque réponse a sa couleur : le parcours est plus vivant et plus lisible,
// comme un vrai tunnel de vente d'agence.
type Tint = "gold" | "blue" | "violet" | "amber" | "orange" | "yellow" | "slate" | "emerald" | "sky" | "pink";
// Palette du site : bleu nuit et doré seulement (pas d'arc-en-ciel).
// Les anciens noms de teinte restent pour ne pas toucher aux questions.
const TINTS: Record<Tint, { icon: string; ring: string; soft: string; dot: string }> = {
  gold: { icon: "from-amber-300 to-amber-500", ring: "ring-amber-400 border-amber-400", soft: "bg-amber-50", dot: "bg-amber-400" },
  amber: { icon: "from-amber-300 to-amber-500", ring: "ring-amber-400 border-amber-400", soft: "bg-amber-50", dot: "bg-amber-400" },
  yellow: { icon: "from-amber-300 to-amber-500", ring: "ring-amber-400 border-amber-400", soft: "bg-amber-50", dot: "bg-amber-400" },
  orange: { icon: "from-amber-300 to-amber-500", ring: "ring-amber-400 border-amber-400", soft: "bg-amber-50", dot: "bg-amber-400" },
  pink: { icon: "from-amber-300 to-amber-500", ring: "ring-amber-400 border-amber-400", soft: "bg-amber-50", dot: "bg-amber-400" },
  blue: { icon: "from-[#4a7fc1] to-[#1d4e89]", ring: "ring-[#2b5a8f] border-[#2b5a8f]", soft: "bg-blue-50", dot: "bg-[#2b5a8f]" },
  violet: { icon: "from-[#4a7fc1] to-[#1d4e89]", ring: "ring-[#2b5a8f] border-[#2b5a8f]", soft: "bg-blue-50", dot: "bg-[#2b5a8f]" },
  sky: { icon: "from-[#4a7fc1] to-[#1d4e89]", ring: "ring-[#2b5a8f] border-[#2b5a8f]", soft: "bg-blue-50", dot: "bg-[#2b5a8f]" },
  emerald: { icon: "from-[#4a7fc1] to-[#1d4e89]", ring: "ring-[#2b5a8f] border-[#2b5a8f]", soft: "bg-blue-50", dot: "bg-[#2b5a8f]" },
  slate: { icon: "from-slate-400 to-slate-600", ring: "ring-slate-500 border-slate-500", soft: "bg-slate-50", dot: "bg-slate-500" },
};

// Bouton de réponse : grande tuile (2 par ligne) ou ligne (liste). Quand on
// le touche, il s'allume (contour coloré + coche) une fraction de seconde
// avant de passer à la question suivante.
export const Choice = ({
  onClick,
  picked,
  dimmed,
  tint,
  icon: Icon,
  title,
  hint,
  layout = "row",
  delay = 0,
  accent,
  dense = false,
  children,
}: {
  onClick: () => void;
  picked: boolean;
  dimmed: boolean;
  tint: Tint;
  icon?: React.ElementType;
  title: React.ReactNode;
  hint?: React.ReactNode;
  layout?: "tile" | "row" | "number";
  delay?: number;
  // Couleur propre de la réponse (profil MaPrimeRénov', délai) : barre de gauche, contour au survol et au clic.
  accent?: string;
  dense?: boolean;
  children?: React.ReactNode;
}) => {
  const t = TINTS[tint];
  const base =
    "group relative w-full bg-white ip5-flotte border-2 max-lg:border touch-manipulation select-none transition-[transform,box-shadow,border-color,background-color,opacity] duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2b5a8f] animate-in fade-in slide-in-from-bottom-1 fill-mode-both active:scale-[0.98]";
  const state = accent
    ? picked
      ? "shadow-lg scale-[1.02] max-lg:scale-100 max-lg:shadow-none"
      : `border-slate-200 max-lg:border-slate-300 lg:hover:[border-color:var(--acc)] lg:hover:shadow-md lg:hover:-translate-y-0.5 ${dimmed ? "opacity-50" : ""}`
    : picked
      ? `${t.ring} ring-2 ring-offset-0 ${t.soft} shadow-lg scale-[1.02] max-lg:!border-amber-400 max-lg:!ring-amber-400 max-lg:!bg-amber-50 max-lg:scale-100 max-lg:shadow-none`
      : `border-slate-200 max-lg:border-slate-300 lg:hover:border-slate-300 lg:hover:shadow-md lg:hover:-translate-y-0.5 ${dimmed ? "opacity-50" : ""}`;
  const check = picked && (
    <span
      className={`max-lg:hidden absolute top-2 right-2 w-6 h-6 rounded-full bg-gradient-to-br ${t.icon} text-white flex items-center justify-center shadow`}
      style={{ animation: "ip5-pop .2s ease-out both" }}
    >
      <Check size={14} strokeWidth={3} />
    </span>
  );
  const style: React.CSSProperties = {
    animationDelay: `${Math.round(delay / 3)}ms`,
    animationDuration: "220ms",
    ...(accent
      ? {
          ["--acc" as string]: accent,
          ...(picked ? { borderColor: accent, boxShadow: `0 0 0 2px ${accent}`, backgroundColor: `${accent}12` } : {}),
        }
      : {}),
  };
  if (layout === "number")
    return (
      <button type="button" onClick={onClick} style={style} className={`${base} ${state} rounded-2xl max-lg:rounded-xl py-5 max-lg:py-4 flex flex-col items-center justify-center`}>
        <span className={`text-2xl font-extrabold ${picked ? "text-gray-900" : "text-gray-700"}`}>{title}</span>
        {hint && <span className="text-[10px] font-semibold text-gray-400 mt-0.5">{hint}</span>}
        {picked && <span className={`absolute inset-x-3 bottom-1.5 h-1 rounded-full bg-gradient-to-r ${t.icon}`}></span>}
      </button>
    );
  if (layout === "tile")
    return (
      <button type="button" onClick={onClick} style={style} className={`${base} ${state} rounded-2xl max-lg:rounded-xl p-5 pt-6 max-lg:p-4 flex flex-col items-center text-center`}>
        {check}
        {Icon && (
          <span className={`w-16 h-16 max-lg:w-12 max-lg:h-12 rounded-2xl max-lg:rounded-xl bg-gradient-to-br ${t.icon} text-white flex items-center justify-center shadow-md max-lg:shadow-sm mb-3 transition-transform duration-300 lg:group-hover:scale-110 lg:group-hover:-rotate-3`}>
            <Icon size={30} strokeWidth={1.9} />
          </span>
        )}
        {children}
        <span className="font-bold text-[17px] text-gray-800">{title}</span>
        {hint && <span className="text-xs text-gray-500 mt-0.5">{hint}</span>}
      </button>
    );
  return (
    <button type="button" onClick={onClick} style={style} className={`${base} ${state} rounded-2xl max-lg:rounded-xl p-4 ${dense ? "max-lg:py-2" : "max-lg:py-3.5"} flex items-center gap-3.5 text-left`}>
      {check}
      {Icon ? (
        <span className={`w-12 h-12 max-lg:w-10 max-lg:h-10 rounded-xl max-lg:rounded-lg bg-gradient-to-br ${t.icon} text-white flex items-center justify-center shadow-sm flex-shrink-0 transition-transform duration-300 lg:group-hover:scale-110`}>
          <Icon size={22} strokeWidth={1.9} />
        </span>
      ) : (
        <span className={`w-2 self-stretch rounded-full ${accent ? "" : t.dot} flex-shrink-0`} style={accent ? { backgroundColor: accent } : undefined} aria-hidden="true"></span>
      )}
      <span className="flex-1 pr-6">
        <span className="block font-bold text-gray-800 leading-snug">{title}</span>
        {hint && <span className="block text-xs text-gray-500 mt-0.5">{hint}</span>}
      </span>
    </button>
  );
};

// Petits confettis (CSS seul) pour fêter un bon résultat.
const Confetti = () => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
    <style>{`@keyframes ip5-confetti { 0% { transform: translate3d(0,-20px,0) rotate(0); opacity: 0 } 10% { opacity: 1 } 100% { transform: translate3d(var(--x),260px,0) rotate(540deg); opacity: 0 } }`}</style>
    {Array.from({ length: 22 }, (_, i) => (
      <span
        key={i}
        className="ip5-anim absolute top-0 w-2 h-3 rounded-[2px]"
        style={{
          left: `${(i * 37) % 100}%`,
          background: ["#fcd34d", "#f59e0b", "#173a5e", "#2b5a8f", "#fde68a", "#93c5fd"][i % 6],
          ["--x" as any]: `${((i * 53) % 80) - 40}px`,
          animation: `ip5-confetti ${1.6 + (i % 5) * 0.25}s ease-out ${(i % 7) * 0.08}s both`,
        }}
      ></span>
    ))}
  </div>
);

// Habillage « verre dépoli » du simulateur : on éclaircit les textes et on
// rend les fonds translucides, sans toucher au contenu des étapes.
export const GLASS_CSS = String.raw`
.ip5-glass .bg-white{background-color:rgba(255,255,255,.07)!important}
.ip5-glass .bg-slate-50,.ip5-glass .bg-gray-50{background-color:rgba(255,255,255,.06)!important}
.ip5-glass .bg-blue-50,.ip5-glass .bg-amber-50,.ip5-glass .bg-slate-100{background-color:rgba(255,255,255,.14)!important}
.ip5-glass [class*="border-slate-"],.ip5-glass [class*="border-gray-"],.ip5-glass .border-amber-200{border-color:rgba(255,255,255,.18)!important}
.ip5-glass .text-gray-900,.ip5-glass .text-gray-800,.ip5-glass .text-gray-700,.ip5-glass .text-slate-700,.ip5-glass .text-slate-800,.ip5-glass .text-\[\#0f2a47\],.ip5-glass .text-\[\#173a5e\]{color:#fff!important}
.ip5-glass .text-gray-600,.ip5-glass .text-gray-500,.ip5-glass .text-slate-600,.ip5-glass .text-slate-500{color:rgba(255,255,255,.72)!important}
.ip5-glass .text-gray-400,.ip5-glass .text-slate-400{color:rgba(255,255,255,.55)!important}
.ip5-glass input,.ip5-glass select,.ip5-glass textarea{background-color:rgba(255,255,255,.08)!important;color:#fff!important;border-color:rgba(255,255,255,.22)!important}
.ip5-glass input::placeholder{color:rgba(255,255,255,.55)!important}
.ip5-glass option{color:#0b1a2c}
.ip5-glass .bg-clip-text{background-image:linear-gradient(90deg,#fcd34d,#fef3c7)!important}
.ip5-glass .text-red-600,.ip5-glass .text-red-700{color:#fca5a5!important}
.ip5-glass .bg-red-50{background-color:rgba(248,113,113,.12)!important}
.ip5-glass [class*="border-red-"]{border-color:rgba(248,113,113,.35)!important}
.ip5-glass button:disabled{background:rgba(255,255,255,.12)!important;color:rgba(255,255,255,.5)!important;box-shadow:none!important;opacity:1!important}
.ip5-glass [data-apercu-resultat]{background-color:rgba(255,255,255,.1)!important;border-color:rgba(255,255,255,.2)!important}
.ip5-glass [data-apercu-resultat].bg-emerald-50{background-color:rgba(16,185,129,.18)!important;border-color:rgba(110,231,183,.4)!important}
.ip5-glass [data-apercu-resultat] .text-emerald-800{color:#6ee7b7!important}
.ip5-glass .ip5-stage{background:rgba(255,255,255,.06)!important;border-color:rgba(255,255,255,.12)!important}
@media (max-width:1023px){
/* Téléphone : pas de voile derrière l'en-tête ni le dessin (il s'arrêtait net sous la maison).
   Le simulateur va d'un bord à l'autre de l'écran, sur le fond de la page. */
.ip5-glass{background:transparent!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;width:100vw!important;margin-left:calc(50% - 50vw)!important;margin-right:calc(50% - 50vw)!important}
.ip5-glass .ip5-entete-mobile.ip5-entete-mobile{background:#0b1a2c!important}
.ip5-glass .ip5-entete-mobile button{color:#93c5fd!important}
.ip5-glass .ip5-lien{color:#93c5fd!important}
.ip5-glass .ip5-scene > .ip5-stage{background:transparent!important}
.ip5-glass .ip5-scene ~ * input,.ip5-glass .ip5-flotte:not([class*="!bg-"]){background-color:rgba(30,46,68,.92)!important}
}
`;

// Écran final : coche dessinée d'un trait avec un petit rebond, et double vibration de réussite.
const CocheSucces = () => {
  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate([12, 40, 20]);
  }, []);
  return (
    <div className="mx-auto mb-2 w-14 h-14 rounded-full bg-gradient-to-br from-amber-300 to-amber-500 flex items-center justify-center shadow-lg shadow-amber-500/30" style={{ animation: "ip5-ressort .6s cubic-bezier(0.34,1.56,0.64,1) both" }}>
      <svg viewBox="0 0 24 24" className="w-7 h-7" aria-hidden="true">
        <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="22" style={{ animation: "ip5-trace .45s ease-out .25s both" }} />
      </svg>
    </div>
  );
};

// Code postal du projet : 5 chiffres, et le département est trouvé tout seul. Deux chiffres (« 95 ») ou un nom
// (« Val ») marchent aussi : la liste des départements se filtre en dessous.
const sansAccent = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[-'’]/g, " ").toLowerCase();
// « 33000 » → « 33 - Gironde ». Corse : 20000 à 20199 en Corse-du-Sud, le reste en Haute-Corse (même règle que le serveur).
const departementsDuCode = (chiffres: string) => {
  const deux = chiffres.slice(0, 2);
  if (deux !== "20") return DEPARTMENTS.filter((d) => d.startsWith(deux));
  const corse = chiffres.length < 3 ? ["2A", "2B"] : [chiffres[2] < "2" ? "2A" : "2B"];
  return DEPARTMENTS.filter((d) => corse.includes(d.slice(0, 2)));
};
const CodePostal = ({ value, codePostal, onChange }: { value: string; codePostal: string; onChange: (dep: string, cp: string) => void }) => {
  const [saisie, setSaisie] = useState("");
  const [ouvert, setOuvert] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // Position de la page avant que la case remonte pour le clavier : on y revient après le choix.
  const avantClavier = useRef<number | null>(null);
  // Département reconnu mais code pas fini : si la personne ferme le clavier après « 33 », on garde la Gironde.
  const enAttente = useRef("");
  const q = sansAccent(saisie.trim());
  const chiffres = /^\d+$/.test(q);
  const liste = !q
    ? []
    : chiffres
      ? departementsDuCode(q)
      : DEPARTMENTS.filter((d) => {
          const [num, ...nom] = d.split(" - ");
          const n = sansAccent(nom.join(" - "));
          return num.toLowerCase().startsWith(q) || n.startsWith(q) || n.split(/\s+/).some((m) => m.startsWith(q)) || n.includes(q);
        });
  const choisir = (d: string, cp = "") => {
    enAttente.current = "";
    onChange(d, cp);
    setSaisie("");
    setOuvert(false);
    inputRef.current?.blur();
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(8);
    // Téléphone : le clavier se ferme, on redescend là où on était (dessin + bouton Continuer).
    const y = avantClavier.current;
    avantClavier.current = null;
    if (y !== null) window.setTimeout(() => window.scrollTo({ top: y, behavior: "smooth" }), 120);
  };
  const saisir = (texte: string) => {
    const net = texte.replace(/\s/g, "");
    const t = /^\d+$/.test(net) ? net.slice(0, 5) : texte;
    setSaisie(t);
    setOuvert(true);
    const trouves = /^\d{2,5}$/.test(t) ? departementsDuCode(t) : [];
    enAttente.current = trouves.length === 1 ? trouves[0] : "";
    // Code postal complet : le département est trouvé, rien d'autre à toucher.
    if (t.length === 5 && trouves.length === 1) choisir(trouves[0], t);
  };
  return (
    <div className="relative mb-4 text-left">
      <span className="absolute left-3 top-[26px] -translate-y-1/2 w-9 h-9 rounded-xl bg-gradient-to-br from-[#2b5a8f] to-[#0f2b4a] text-white flex items-center justify-center shadow-sm pointer-events-none">
        <MapPin size={18} />
      </span>
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={ouvert && !!q}
        aria-controls="liste-departements"
        aria-label="Code postal du projet"
        inputMode="numeric"
        autoComplete="postal-code"
        placeholder="Votre code postal"
        value={ouvert ? saisie : codePostal ? `${codePostal} · ${value.split(" - ").slice(1).join(" - ")}` : value}
        onFocus={() => {
          setSaisie("");
          enAttente.current = "";
          setOuvert(true);
          // Téléphone : le clavier cache le bas de l'écran. On remonte la case juste sous le menu,
          // pour que la liste des départements reste visible au-dessus du clavier.
          if (window.matchMedia?.("(max-width: 1023px)").matches) {
            if (avantClavier.current === null) avantClavier.current = window.scrollY;
            const remonter = () => {
              // Code rempli d'un coup par le téléphone : la case est déjà validée, on ne remonte plus.
              if (document.activeElement !== inputRef.current) return;
              const r = inputRef.current?.getBoundingClientRect();
              if (r && Math.abs(r.top - 76) > 8) window.scrollBy({ top: r.top - 76, behavior: "smooth" });
            };
            window.setTimeout(remonter, 60);
            window.setTimeout(remonter, 350);
          }
        }}
        onBlur={() => {
          if (enAttente.current) choisir(enAttente.current);
          else window.setTimeout(() => setOuvert(false), 150);
        }}
        onChange={(e) => saisir(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && liste.length > 0) {
            e.preventDefault();
            choisir(liste[0]);
          }
        }}
        className={`w-full h-[52px] pl-16 pr-4 rounded-2xl border-2 outline-none bg-white font-semibold text-gray-800 placeholder:text-slate-400 placeholder:font-medium transition-all focus:border-[#2b5a8f] focus:ring-4 focus:ring-blue-100 ${value ? "border-[#2b5a8f]" : "border-slate-200"}`}
      />
      {ouvert && q && (
        <ul id="liste-departements" role="listbox" className="absolute z-30 left-0 right-0 mt-1.5 max-h-[220px] max-lg:max-h-[176px] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white shadow-xl py-1">
          {liste.length === 0 ? (
            <li className="px-4 py-3 text-sm text-slate-400">{chiffres ? "Code postal introuvable : vérifiez les chiffres" : "Aucun département trouvé"}</li>
          ) : (
            liste.map((d) => {
              const [num, ...nom] = d.split(" - ");
              return (
                <li key={d} role="option" aria-selected={d === value}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choisir(d)}
                    className={`w-full h-11 flex items-center gap-3 px-4 text-left text-[15px] hover:bg-slate-50 ${d === value ? "bg-amber-50" : ""}`}
                  >
                    <span className="w-9 text-center rounded-md bg-slate-100 py-0.5 text-[13px] font-bold text-[#1E3A5F]">{num}</span>
                    <span className="font-semibold text-gray-800">{nom.join(" - ")}</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
};

// Téléphone : le département se choisit du doigt, sans clavier (Jonas, 24/12). Les Français connaissent
// leur numéro (« 33 ») : deux gros chiffres à toucher. La liste par région reste en secours.
const REGIONS: [string, string][] = [
  ["Île-de-France", "75 77 78 91 92 93 94 95"],
  ["Hauts-de-France", "02 59 60 62 80"],
  ["Normandie", "14 27 50 61 76"],
  ["Grand Est", "08 10 51 52 54 55 57 67 68 88"],
  ["Bretagne", "22 29 35 56"],
  ["Pays de la Loire", "44 49 53 72 85"],
  ["Centre-Val de Loire", "18 28 36 37 41 45"],
  ["Bourgogne Franche-Comté", "21 25 39 58 70 71 89 90"],
  ["Nouvelle-Aquitaine", "16 17 19 23 24 33 40 47 64 79 86 87"],
  ["Auvergne Rhône-Alpes", "01 03 07 15 26 38 42 43 63 69 73 74"],
  ["Occitanie", "09 11 12 30 31 32 34 46 48 65 66 81 82"],
  ["Provence, Côte d'Azur, Corse", "04 05 06 13 83 84 2A 2B"],
];
const ChoixDepartement = ({ region, setRegion, value, touche, onChoisir }: {
  region: string;
  setRegion: (r: string) => void;
  value: string;
  touche: string | null; // réponse en cours de validation
  onChoisir: (dep: string) => void;
}) => {
  const codes = REGIONS.find(([nom]) => nom === region)?.[1].split(" ");
  const deps = codes ? codes.map((c) => DEPARTMENTS.find((d) => d.startsWith(`${c} - `))).filter((d): d is string => !!d) : [];
  const tuile =
    "ip5-flotte bg-white border rounded-xl min-h-[46px] px-1.5 py-1 text-[13px] leading-[1.15] font-bold text-[#0f2a47] flex items-center justify-center text-center touch-manipulation select-none active:scale-[0.97] transition-[transform,border-color,opacity] duration-150 animate-in fade-in duration-200";
  return (
    <div key={region} className="ip5-rep grid grid-cols-3 gap-1.5" role="group" aria-label={region ? `Départements : ${region}` : "Régions"}>
      {region
        ? deps.map((d) => {
            const [num, ...nom] = d.split(" - ");
            const choisi = d === value;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={choisi}
                onClick={() => onChoisir(d)}
                className={`${tuile} [overflow-wrap:anywhere] ${choisi ? "!border-amber-400 ring-2 ring-amber-400 !bg-amber-50" : "border-slate-300"} ${touche && !choisi ? "opacity-50" : ""}`}
              >
                <span><span className="ip5-lien text-[#2b5a8f]">{num}</span> <span className="font-semibold">{nom.join(" - ")}</span></span>
              </button>
            );
          })
        : REGIONS.map(([nom]) => (
            <button
              key={nom}
              type="button"
              onClick={() => {
                if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(8);
                setRegion(nom);
              }}
              className={`${tuile} border-slate-300`}
            >
              {nom}
            </button>
          ))}
    </div>
  );
};

const NumeroDepartement = ({ value, touche, onSaisie, onChoisir, onContinuer, children }: { children: React.ReactNode; value: string; touche: string | null; onSaisie: (t: string) => void; onChoisir: (dep: string) => void; onContinuer: () => void }) => {
  const [saisie, setSaisie] = useState("");
  const minuteur = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(minuteur.current), []);
  const trouves = saisie.length === 2 ? departementsDuCode(saisie) : [];
  const dep = trouves.length === 1 ? trouves[0] : saisie ? "" : value;
  const chiffres = saisie || value.slice(0, 2);
  // Le panneau à côté de la maison suit ce qui est tapé, tout de suite : « 3 », puis « 32 - Gers ».
  useEffect(() => onSaisie(saisie ? dep || saisie : ""), [saisie, dep]);
  useEffect(() => () => onSaisie(""), []);
  // On laisse un instant pour lire le nom. Si la personne continue (elle tape tout son code postal), on attend qu'elle ait fini :
  // ses derniers appuis ne doivent pas répondre à la question suivante.
  const valider = (d: string) => {
    window.clearTimeout(minuteur.current);
    minuteur.current = window.setTimeout(() => onChoisir(d), 500);
  };
  const taper = (c: string) => {
    if (touche) return;
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(8);
    if (saisie.length === 2) {
      if (trouves.length === 1) valider(trouves[0]);
      return;
    }
    const t = saisie + c;
    setSaisie(t);
    const l = t.length === 2 ? departementsDuCode(t) : [];
    if (l.length === 1) valider(l[0]);
  };
  const effacer = () => {
    if (touche) return;
    window.clearTimeout(minuteur.current);
    setSaisie("");
  };
  const possible = (c: string) => saisie.length !== 1 || departementsDuCode(saisie + c).length > 0;
  const caseChiffre = (i: number) => (
    <span
      className={`${chiffres[i] ? "ip5-chiffre-choisi" : `ip5-vide ${i === saisie.length ? "ip5-vide-ici" : ""}`} w-14 h-[54px] rounded-2xl border-2 flex items-center justify-center text-[32px] font-extrabold tabular-nums`}
    >
      {chiffres[i] ?? ""}
    </span>
  );
  return (
    <div className="ip5-col">
      <div className="relative flex items-center justify-center gap-2.5 mb-3.5 min-h-[54px]">
        {caseChiffre(0)}
        {caseChiffre(1)}
        {trouves.length > 1 ? (
          trouves.map((d) => (
            <button key={d} type="button" onClick={() => onChoisir(d)} className="ip5-flotte bg-white border border-slate-300 rounded-xl h-[50px] px-2.5 text-[13px] leading-tight font-bold text-[#0f2a47]">
              {d.split(" - ")[1]}
            </button>
          ))
        ) : dep ? (
          <span role="status" className="sr-only">{dep.split(" - ").slice(1).join(" - ")}</span>
        ) : null}
        {!saisie && value && !touche ? (
          <button type="button" onClick={onContinuer} className="absolute left-[calc(50%+72px)] right-0 h-11 rounded-xl bg-amber-300 px-1 text-[13.5px] font-bold !text-[#0b1a2c] whitespace-nowrap">Continuer →</button>
        ) : null}
      </div>
      <div className="ip5-rep grid grid-cols-5 gap-2" role="group" aria-label="Numéro du département">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((c) => (
          <button
            key={c}
            type="button"
            aria-disabled={!possible(c)}
            onClick={() => possible(c) && taper(c)}
            className={`ip5-flotte bg-white border border-slate-300 rounded-2xl h-[54px] text-[23px] font-extrabold text-[#0f2a47] tabular-nums touch-manipulation select-none active:scale-[0.94] active:!border-amber-400 transition-[transform,opacity] duration-100 ${possible(c) ? "" : "opacity-30"}`}
          >
            {c}
          </button>
        ))}
      </div>
      {/* Pendant la saisie, « Effacer » prend la place du lien vers les régions : les deux cases restent seules, au milieu. */}
      <div className="ip5-lien mt-1.5 flex justify-center text-[13px] font-semibold text-[#2b5a8f]">
        {saisie ? <button type="button" onClick={effacer} className="px-6 py-2 underline underline-offset-2">Effacer</button> : children}
      </div>
    </div>
  );
};

// Simulation commencée puis quittée : les réponses restent sur l'appareil du visiteur (14 jours), pour lui proposer
// de reprendre. Jamais les coordonnées, le foyer ni les revenus : on reprend au plus tard à la question du foyer.
export type SimulationCommencee = {
  le: number;
  step: number;
  currentHeating: string;
  radiateurs: "" | "oui" | "nsp";
  housingType: string;
  ownerStatus: string;
  surface: number; // 0 : question passée
  department: string;
  postalCode: string;
};
const CLE_REPRISE = "ip5-simu-reprise";
export function simulationCommencee(): SimulationCommencee | null {
  try {
    const r = JSON.parse(localStorage.getItem(CLE_REPRISE) || "null") as SimulationCommencee | null;
    if (!r || !(Date.now() - r.le < 14 * 86400000) || ![3, 5, 6].includes(r.step)) return null;
    if (!r.currentHeating || !r.housingType || !r.ownerStatus || (r.step > 5 && !r.department)) return null;
    return r;
  } catch {
    return null;
  }
}
export function oublierSimulation() {
  try {
    localStorage.removeItem(CLE_REPRISE);
  } catch {
    /* stockage bloqué : rien à effacer */
  }
}
// Questions qui restent, celle affichée comprise.
export const questionsRestantes = (step: number, chauffageDonne = true) => parcours(chauffageDonne).filter((e) => e >= step).length;

export const Simulator = ({
  source = "simulateur-landing",
  tone = "default",
  initialHeating = "",
  glass = false,
  onExit,
  radiateurs = "",
  reprise = null,
  fixe = false,
}: {
  // Téléphone : simulateur calé sur l'écran, sans aucun mouvement entre les questions (/pac).
  fixe?: boolean;
  source?: string;
  // Réponse à « Avez-vous des radiateurs à eau ? » (chauffage électrique ou autre, /pac).
  radiateurs?: "" | "oui" | "nsp";
  // Simulation commencée lors d'une visite précédente : on repart de la question où elle s'est arrêtée.
  reprise?: SimulationCommencee | null;
  // Retour depuis la 1re question (ex. revenir au choix du chauffage sur /pac).
  onExit?: () => void;
  // « glass » : bulle transparente (verre dépoli) pour les bandeaux bleu nuit.
  glass?: boolean;
  // Chauffage déjà choisi avant le simulateur (question rapide de /pac) : la question n'est pas reposée.
  initialHeating?: string;
  // « pro » : présentation plus sobre (page d'accueil) ; défaut : présentation d'origine des pages de campagne.
  tone?: "default" | "pro";
} = {}) => {
  const pro = tone === "pro";
  const [step, setStep] = useState(reprise?.step ?? 1);
  const [formData, setFormData] = useState<SimulatorData>({
    ...INITIAL_DATA,
    currentHeating: initialHeating,
    ...(reprise && {
      housingType: reprise.housingType,
      ownerStatus: reprise.ownerStatus,
      ...(reprise.surface > 0 && { surface: reprise.surface }),
      department: reprise.department,
      postalCode: reprise.postalCode,
    }),
  });
  const heatingPreset = !!initialHeating;
  // Surface passée : les dessins gardent une maison de taille moyenne, la fiche reste vide.
  const [surfacePassee, setSurfacePassee] = useState(!!reprise && reprise.step > 3 && !(reprise.surface > 0));
  const [reward, setReward] = useState<string | null>(null);
  const [errors, setErrors] = useState<{
    firstName?: string;
    lastName?: string;
    phone?: string;
    email?: string;
    consent?: string;
    submit?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Appartement : la pompe à chaleur air/eau (et le chauffe-eau solaire)
  // concernent les maisons. On l'explique et on s'arrête là : pas de lead
  // enregistré, pas de « prospect » compté par Meta.
  const [apartStop, setApartStop] = useState(false);
  // Après l'écran « appartement » : « maison » (corrigé) ou « continue » (reste en appartement).
  // Écrit dans « Résultat affiché » de la demande, pour que le conseiller le sache.
  const [apartChoix, setApartChoix] = useState<"" | "maison" | "continue">("");
  // Bâtiment mis en avant dans le dessin de la question logement (survol à la souris).
  const [survolLogement, setSurvolLogement] = useState<TypeLogement | null>(null);
  // Réponse survolée à la souris (foyer, revenus, délai) : le dessin réagit avant le clic.
  const [survol, setSurvol] = useState<string | null>(null);
  useEffect(() => setSurvol(null), [step]);
  // Locataire : on lui propose de continuer (pour connaître le prix) ou
  // d'envoyer le lien du site à son propriétaire (message prêt à copier).
  const [tenantChoice, setTenantChoice] = useState(false);
  const [tenantShare, setTenantShare] = useState(false);
  const [copied, setCopied] = useState(false);
  // Réponse qui vient d'être touchée (s'allume avant de passer à la suite)
  // et sens de défilement des questions (avant / arrière).
  const [picked, setPicked] = useState<string | null>(null);
  const [goingBack, setGoingBack] = useState(false);
  // Question du département, sur téléphone : numéro à toucher, ou liste par région.
  const [region, setRegion] = useState("");
  const [parRegion, setParRegion] = useState(false);
  const pickTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(pickTimer.current), []);

  // Source réelle du lead : un paramètre d'URL « ?src= » (ex. lien SMS)
  // prime sur la source de la page, pour mesurer les campagnes de réactivation.
  const effectiveSource = (() => {
    try {
      const p = new URLSearchParams(window.location.search).get("src");
      return p && p.trim() ? p.trim().slice(0, 40) : source;
    } catch {
      return source;
    }
  })();

  // Compteur anonyme : arrivée sur le simulateur, chaque question vue, l'étape coordonnées, le résultat.
  useEffect(() => {
    compterEtape(effectiveSource, "arrivee");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // À chaque nouvelle question : si le haut du simulateur est passé sous le menu (on a fait défiler pour
  // répondre), on le remonte en douceur, pour que la question et son titre se voient (surtout sur téléphone).
  const carteRef = useRef<HTMLDivElement>(null);
  const premiereEtape = useRef(true);
  // Écran calé : chaque question s'ouvre en haut, dessin compris, même si la précédente avait défilé.
  useLayoutEffect(() => {
    if (fixe) reprendreEnHaut();
  }, [step, fixe]);
  useEffect(() => {
    if (premiereEtape.current) {
      premiereEtape.current = false;
      return;
    }
    const haut = carteRef.current?.getBoundingClientRect().top;
    if (!(fixe && window.innerWidth < 1024) && haut !== undefined && haut < 72) window.scrollBy({ top: haut - 80, behavior: "smooth" });
  }, [step]);
  useEffect(() => {
    compterEtape(effectiveSource, step >= COORDONNEES ? "resultat" : `q${step}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // /pac seulement (chauffage déjà choisi) : garde les premières réponses pour pouvoir reprendre plus tard.
  useEffect(() => {
    if (step === RESULTAT) return oublierSimulation(); // demande envoyée
    if (!heatingPreset || step < 3 || formData.housingType !== "Maison" || formData.ownerStatus === "Locataire") return;
    try {
      const { housingType, ownerStatus, department, postalCode } = formData;
      const r: SimulationCommencee = { le: Date.now(), step: Math.min(step, 6), currentHeating: initialHeating, radiateurs, housingType, ownerStatus, surface: surfacePassee ? 0 : formData.surface, department, postalCode };
      localStorage.setItem(CLE_REPRISE, JSON.stringify(r));
    } catch {
      /* stockage bloqué : pas de reprise possible */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // La pub ne parle que de la pompe à chaleur : on ne demande plus le projet. Solaire seulement sur /solaire.
  useEffect(() => {
    const def = effectiveSource.toLowerCase().includes("solaire") ? "Panneaux solaires" : "Pompe à chaleur";
    setFormData((d) => (d.projectType ? d : { ...d, projectType: def }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Avance d'une étape en affichant le message d'encouragement lié à la
  // réponse qui vient d'être donnée.
  const advance = (rewardMsg: string | null, data: SimulatorData = formData) => {
    setGoingBack(false);
    if (step === 1 && data.housingType === "Appartement") {
      setReward(null);
      setApartStop(true);
      return;
    }
    if (step === 2 && data.ownerStatus === "Locataire" && !tenantChoice) {
      setReward(null);
      setTenantShare(false);
      setTenantChoice(true);
      return;
    }
    setReward(rewardMsg);
    setStep(nextStep(step));
  };

  const nextStep = (from: number) => parcours(heatingPreset).find((e) => e > from) ?? COORDONNEES;

  // Question facultative : on avance sans réponse. Sans la taille du foyer, les tranches de revenus n'ont pas de sens : on passe les deux.
  const passer = () => {
    if (picked) return;
    if (step === 3) setSurfacePassee(true);
    else setFormData((d) => ({ ...d, ...(step === 6 && { householdSize: "" }), ...(step <= 7 && { incomeBracket: "" }), ...(step === 8 && { projectTiming: "" }) }));
    setGoingBack(false);
    setReward(null);
    setStep(step === 6 ? 8 : nextStep(step));
  };
  const facultative = [3, 6, 7, 8].includes(step);

  const prevStep = () => {
    window.clearTimeout(pickTimer.current);
    setPicked(null);
    setGoingBack(true);
    if (tenantChoice) {
      setTenantChoice(false);
      setFormData((d) => ({ ...d, ownerStatus: "" }));
      return;
    }
    if (apartStop) {
      setApartStop(false);
      setApartChoix("");
      setFormData((d) => ({ ...d, housingType: "" }));
      return;
    }
    // Liste par région (téléphone) : on revient d'abord d'un cran dans la liste.
    if (step === 5 && parRegion && window.matchMedia?.("(max-width: 1023px)").matches) {
      if (region) setRegion("");
      else setParRegion(false);
      return;
    }
    if (step > 1) {
      setReward(null);
      // Foyer passé : la question des revenus n'a pas été posée.
      setStep(step === 8 && !formData.householdSize ? 6 : parcours(heatingPreset).filter((e) => e < step).pop() ?? 1);
    }
  };

  // Temps laissé pour voir l'animation du dessin avant la question suivante
  // (la clé qui va à la porte, la famille qui apparaît, l'aiguille des aides…).
  const [saisieDep, setSaisieDep] = useState("");
  const DELAI_ANIMATION: Partial<Record<keyof SimulatorData, number>> = {
    housingType: 750, // le temps que la maison glisse au milieu
    ownerStatus: 400, // la clé est déjà dans la serrure
    department: 500, // le temps de lire le panneau du département
    householdSize: 850,
    incomeBracket: 550,
    projectTiming: 550,
  };
  const choose = (key: keyof SimulatorData, value: string) => {
    if (picked) return; // une réponse est déjà en cours de validation
    const next = { ...formData, [key]: value };
    if (key === "housingType") setApartChoix("");
    if (key === "department") next.postalCode = "";
    setFormData(next);
    setPicked(`${key}:${value}`);
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(10);
    pickTimer.current = window.setTimeout(() => {
      setPicked(null);
      advance(rewardFor(key, value), next);
    }, DELAI_ANIMATION[key] ?? 400);
  };
  const isPicked = (key: keyof SimulatorData, value: string) => picked === `${key}:${value}`;
  const pickProps = (key: keyof SimulatorData, value: string) => ({
    onClick: () => choose(key, value),
    picked: isPicked(key, value),
    dimmed: !!picked && !isPicked(key, value),
  });

  const validateContact = () => {
    const newErrors: typeof errors = {};
    if (formData.firstName.trim().length < 2) {
      newErrors.firstName = "Merci d'indiquer votre prénom.";
    }
    if (!FRENCH_PHONE_REGEX.test(formData.phone.trim())) {
      newErrors.phone = "Merci d'indiquer un numéro de téléphone français valide (ex : 06 12 34 56 78).";
    }
    // E-mail facultatif (seul le téléphone sert à rappeler) : vérifié seulement s'il est rempli.
    const email = formData.email.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      newErrors.email = "Cette adresse e-mail semble incomplète (ou laissez la case vide).";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const resultatAffiche = (data: SimulatorData) => {
    const calcul = describeSimulationResult(computeSimulationResult(data));
    // Le conseiller sait tout de suite si la maison a des radiateurs à eau.
    const base = radiateurs && data.currentHeating === initialHeating && !apartChoix ? `${calcul} · Radiateurs à eau : ${radiateurs === "oui" ? "oui" : "ne sait pas"}` : calcul;
    if (apartChoix === "continue") return `${base} · Appartement : a continué la simulation quand même`;
    if (apartChoix === "maison") return `${base} · Avait d'abord choisi Appartement, puis « c'est pour une maison »`;
    return base;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.company || !validateContact()) return;

    setIsSubmitting(true);
    try {
      const data = { ...formData, surface: surfacePassee ? 0 : formData.surface, consent: true }; // accord donné en cliquant sur le bouton
      await submitLead(data, effectiveSource, {
        simulationResult: resultatAffiche(data),
        sessionId: getVisitId(),
      });
      setStep(RESULTAT);
    } catch (err) {
      console.error("Échec de l'enregistrement du lead:", err);
      setErrors({
        submit:
          "Une erreur est survenue lors de l'envoi. Réessayez, ou appelez-nous directement au 06 95 92 04 09.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const restart = () => {
    setStep(1);
    setErrors({});
    setFormData(INITIAL_DATA);
    setSurfacePassee(false);
    setApartChoix("");
  };

  const contactFields = (avecEmail = true) => (
    <>
              {/* Prénom et téléphone seulement (24/12) : le nom se demande au téléphone. */}
              <div className="grid grid-cols-[2fr_3fr] gap-2.5 items-start">
                <div>
                  <label htmlFor="lead-firstname" className="sr-only">
                    Prénom
                  </label>
                  <div className="relative">
                    <UserRound size={17} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="lead-firstname"
                      type="text"
                      required
                      autoComplete="given-name"
                      placeholder="Prénom"
                      value={formData.firstName}
                      aria-invalid={!!errors.firstName}
                      className={`w-full pl-10 pr-3 py-3.5 max-lg:py-3 rounded-xl border-2 focus:ring-4 focus:ring-blue-100 focus:border-[#2b5a8f] outline-none bg-slate-50 focus:bg-white text-gray-900 placeholder-gray-400 transition-all ${errors.firstName ? "border-red-400" : "border-slate-200"}`}
                      onChange={(e) =>
                        setFormData({ ...formData, firstName: e.target.value })
                      }
                    />
                  </div>
                  {errors.firstName && (
                    <p className="text-red-600 text-xs mt-1">{errors.firstName}</p>
                  )}
                </div>
              <div>
                <label htmlFor="lead-phone" className="sr-only">
                  Numéro de téléphone
                </label>
                <div className="relative">
                  <Phone size={17} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="lead-phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    inputMode="tel"
                    placeholder="Téléphone"
                    value={formData.phone}
                    aria-invalid={!!errors.phone}
                    className={`w-full pl-10 pr-3 py-3.5 max-lg:py-3 rounded-xl border-2 focus:ring-4 focus:ring-blue-100 focus:border-[#2b5a8f] outline-none bg-slate-50 focus:bg-white text-gray-900 placeholder-gray-400 transition-all ${errors.phone ? "border-red-400" : "border-slate-200"}`}
                    onChange={(e) => {
                      if (/\d/.test(e.target.value)) compterEtape(effectiveSource, "tel_commence");
                      setFormData({ ...formData, phone: e.target.value });
                    }}
                  />
                </div>
                {errors.phone && (
                  <p className="text-red-600 text-xs mt-1">{errors.phone}</p>
                )}
              </div>
              </div>
              {avecEmail && (
              <div>
                <label htmlFor="lead-email" className="sr-only">
                  Adresse e-mail
                </label>
                <input
                  id="lead-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="Votre e-mail (facultatif)"
                  value={formData.email}
                  aria-invalid={!!errors.email}
                  className={`w-full px-4 py-3.5 rounded-xl border-2 focus:ring-4 focus:ring-blue-100 focus:border-[#2b5a8f] outline-none bg-slate-50 focus:bg-white text-gray-900 placeholder-gray-400 transition-all ${errors.email ? "border-red-400" : "border-slate-200"}`}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                />
                {errors.email && (
                  <p className="text-red-600 text-xs mt-1">{errors.email}</p>
                )}
              </div>
              )}

              {/* Honeypot anti-spam : caché aux humains, rempli par les bots */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="lead-company">Société</label>
                <input
                  id="lead-company"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={formData.company}
                  onChange={(e) =>
                    setFormData({ ...formData, company: e.target.value })
                  }
                />
              </div>

              {/* Pas de case à cocher : l'accord est donné en cliquant sur le bouton (mention claire juste au-dessus). */}
              <p className="lg:hidden text-[11.5px] text-gray-500 leading-[1.35] text-center">
                En validant, j'accepte d'être recontacté(e) par IP5 Énergie.{" "}
                <a href="/confidentialite" target="_blank" rel="noopener" className="whitespace-nowrap underline underline-offset-2">Mes données</a>
              </p>
              <p className="max-lg:hidden text-[11px] text-gray-500 leading-[1.35] text-left">
                En cliquant ci-dessous, j'accepte d'être recontacté(e) par IP5 Énergie au sujet de ma
                demande de devis. Mes données ne sont jamais revendues et je peux exercer mes droits
                (accès, rectification, suppression) à tout moment.
              </p>
    </>
  );

  // Styles communs des questions.
  const Q = "text-[22px] md:text-[24px] leading-tight font-extrabold text-[#0f2a47] mb-1.5 text-center tracking-tight";
  const SUB = "text-slate-500 text-sm mb-5 text-center";
  const CTA = "!rounded-2xl py-4 !text-[#0b1a2c] font-bold text-[16px] bg-gradient-to-r from-amber-200 via-amber-300 to-amber-200 shadow-lg shadow-amber-500/25 hover:brightness-105 active:scale-[0.99]";

  // Ce que le visiteur voit AVANT de laisser son téléphone (24/12) : le même calcul que l'écran final.
  const apercu = (() => {
    const r = computeSimulationResult(formData);
    const lieu = formData.department.split(" - ").slice(1).join(" - ");
    const maison = [lieu, surfacePassee ? "" : `${formData.surface} m²`].filter(Boolean).join(" · ");
    // Étiquette posée sur le dessin (téléphone) : courte, pour ne jamais toucher le toit de la maison.
    const court = (debut: string) => [debut, surfacePassee ? "" : `${formData.surface} m²`].filter(Boolean).join(" · ");
    const base = { ton: "bleu", haut: maison, court: maison.length > 24 ? lieu : maison, suite: "Un conseiller vous rappelle, gratuitement.", bouton: "Être rappelé(e)", estimation: false, appel: true, basTel: undefined as string | undefined };
    switch (r.kind) {
      case "aides":
        return { ...base, ton: "vert", haut: `Votre profil : ${r.profile} · ${maison}`, court: court(`Profil ${r.profile}`), titre: <>Vous avez droit aux aides*</>, basTel: "Carole les vérifie avec vous, en 5 minutes.", bas: "Votre reste à charge exact, calculé avec un conseiller.", bouton: "Confirmer mes aides", estimation: true };
      case "a_calculer":
        return { ...base, ton: "vert", titre: <>Une prime est possible*</>, basTel: "Carole calcule son montant avec vous.", bas: "Son montant dépend de vos revenus : un conseiller le calcule avec vous.", bouton: "Être rappelé(e) gratuitement", estimation: true };
      case "rose":
        return { ...base, titre: <>Une prime est possible*</>, bas: "Un reste à charge est à prévoir.", suite: "Un conseiller le chiffre avec vous, gratuitement.", bouton: "Connaître mon prix", estimation: true };
      case "h3":
        return { ...base, appel: false, titre: "Votre demande est prête", bas: "Dans votre département, nous vérifions d'abord si nous pouvons intervenir.", bouton: "Envoyer ma demande" };
      case "locataire":
        return { ...base, titre: "Les aides vont au propriétaire", bas: "Un conseiller peut vous expliquer comment lui en parler." };
      default:
        if (radiateurs === "oui" && formData.housingType !== "Appartement")
          return { ...base, ton: "vert", titre: "Pompe à chaleur possible", bas: "Vous avez déjà des radiateurs à eau. Un conseiller calcule vos aides avec vous.", bouton: "Être rappelé(e) gratuitement" };
        return { ...base, titre: "Votre projet est à étudier", bas: "Un conseiller regarde avec vous ce qui est possible et vos aides.", bouton: "Faire étudier mon projet" };
    }
  })();

  const renderStep = () => {
    if (tenantChoice) {
      const msg =
        "Bonjour, je suis votre locataire. J'ai vu qu'il existe des aides pour remplacer la chaudière par une pompe à chaleur. IP5 Énergie s'occupe de tout et l'étude est gratuite : https://www.ip5energie.fr/pac";
      const copy = async () => {
        try {
          await navigator.clipboard.writeText(msg);
        } catch {
          const t = document.createElement("textarea");
          t.value = msg;
          document.body.appendChild(t);
          t.select();
          document.execCommand("copy");
          t.remove();
        }
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
      };
      const opt = "w-full rounded-2xl py-4 px-4 font-bold text-[16px] transition active:scale-[0.99]";
      return (
        <div className="text-center">
          <h3 className={Q}>Vous êtes locataire&nbsp;?</h3>
          <p className={`${SUB} max-w-sm mx-auto`}>
            Les aides sont versées au propriétaire du logement. Deux possibilités&nbsp;:
          </p>
          {!tenantShare ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setTenantShare(true)}
                className={`${opt} text-[#0b1a2c] bg-gradient-to-r from-amber-200 via-amber-300 to-amber-200 shadow-lg shadow-amber-500/25`}
              >
                Envoyer le lien à mon propriétaire
              </button>
              <button
                type="button"
                onClick={() => {
                  setTenantChoice(false);
                  setReward(null);
                  setStep(nextStep(step));
                }}
                className={`${opt} border-2 border-slate-200 bg-white text-[#173a5e]`}
              >
                Continuer pour connaître le prix
              </button>
            </div>
          ) : (
            <div className="text-left">
              <p className="text-sm font-semibold text-slate-600 mb-2">Message à envoyer à votre propriétaire&nbsp;:</p>
              <div className="rounded-xl border-2 border-slate-200 bg-slate-50 p-3.5 text-[14px] leading-relaxed text-slate-700 select-all">
                {msg}
              </div>
              <button
                type="button"
                onClick={copy}
                className={`${opt} mt-3 text-[#0b1a2c] bg-gradient-to-r from-amber-200 via-amber-300 to-amber-200 shadow-lg shadow-amber-500/25`}
              >
                {copied ? "✓ Message copié !" : "Copier le message"}
              </button>
              <div className="grid grid-cols-2 gap-3 mt-3">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(msg)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl py-3 text-center font-bold text-white bg-[#25D366]"
                >
                  WhatsApp
                </a>
                <a href={`sms:?&body=${encodeURIComponent(msg)}`} className="rounded-xl py-3 text-center font-bold text-white bg-[#2b5a8f]">
                  SMS
                </a>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTenantChoice(false);
                  setReward(null);
                  setStep(nextStep(step));
                }}
                className="mt-4 w-full text-center text-sm font-semibold text-slate-500 underline underline-offset-2"
              >
                Continuer quand même la simulation
              </button>
            </div>
          )}
        </div>
      );
    }
    if (apartStop) {
      return (
        <div className="text-center py-1">
          <h3 className={Q}>Nos installations sont réservées aux maisons</h3>
          <p className={`${SUB} max-w-sm mx-auto`}>
            {formData.projectType === "Panneaux solaires" ? "Un chauffe-eau solaire" : "Une pompe à chaleur"} demande de la place à l'extérieur et l'accord de la
            copropriété : nous ne l'installons donc pas en appartement.
          </p>
          <div onPointerEnter={(e) => e.pointerType === "mouse" && setSurvolLogement("maison")} onPointerLeave={() => setSurvolLogement(null)}>
          <Button
            type="button"
            className={`w-full ${CTA}`}
            onClick={() => {
              setApartStop(false);
              setApartChoix("maison");
              setSurvolLogement(null);
              setFormData((d) => ({ ...d, housingType: "Maison" }));
              setReward(rewardFor("housingType", "Maison"));
              setStep(nextStep(1));
            }}
          >
            C'est pour une maison (principale ou secondaire)
          </Button>
          </div>
          <button
            type="button"
            onClick={() => {
              setApartStop(false);
              setApartChoix("continue");
              setReward(null);
              setStep(nextStep(1));
            }}
            className="mt-3 w-full rounded-2xl border border-slate-200 py-3 text-sm font-semibold text-slate-600 hover:border-slate-300 hover:bg-slate-50 transition-colors"
          >
            Continuer la simulation quand même
          </button>
        </div>
      );
    }
    switch (step) {
      case 1:
        return (
          <div>
            <h3 className={Q}><span className="lg:hidden">Maison ou appartement&nbsp;?</span><span className="max-lg:hidden">Quel est votre type de logement&nbsp;?</span></h3>
            <p className={SUB}>Pour adapter les aides à votre logement.</p>
            <div className="ip5-rep grid grid-cols-2 gap-3">
              <div onPointerEnter={(e) => e.pointerType === "mouse" && setSurvolLogement("maison")} onPointerLeave={() => setSurvolLogement(null)}>
                <Choice layout="tile" tint="gold" icon={Home} title="Maison" hint="Individuelle" {...pickProps("housingType", "Maison")} />
              </div>
              <div onPointerEnter={(e) => e.pointerType === "mouse" && setSurvolLogement("appartement")} onPointerLeave={() => setSurvolLogement(null)}>
                <Choice layout="tile" tint="gold" icon={Building} title="Appartement" hint="En copropriété" delay={60} {...pickProps("housingType", "Appartement")} />
              </div>
            </div>
          </div>
        );
      case 2:
        return (
          <div>
            <h3 className={Q}>Vous êtes…&nbsp;?</h3>
            <p className={SUB}>Les aides diffèrent selon votre situation.</p>
            <div className="ip5-rep space-y-2.5">
              {[
                { value: "Propriétaire", hint: "Vous habitez votre logement", tint: "gold" as Tint, icon: KeyRound, accent: "#F59E0B" },
                { value: "Bientôt propriétaire", hint: "Achat en cours ou prévu", tint: "blue" as Tint, icon: Home, accent: "#2563EB" },
                { value: "Locataire", hint: "Votre propriétaire décide des travaux", tint: "slate" as Tint, icon: UserRound, accent: "#64748B" },
              ].map((o, i) => (
                <div key={o.value} onPointerEnter={(e) => e.pointerType === "mouse" && setSurvol(o.value)} onPointerLeave={() => setSurvol(null)}>
                  <Choice tint={o.tint} accent={o.accent} icon={o.icon} title={o.value} hint={o.hint} delay={i * 150} {...pickProps("ownerStatus", o.value)} />
                </div>
              ))}
            </div>
          </div>
        );
      case 3: {
        return (
          <div className="ip5-etale text-center">
            <h3 className={Q}><span className="lg:hidden">Quelle surface à chauffer&nbsp;?</span><span className="max-lg:hidden">Quelle est la surface à chauffer&nbsp;?</span></h3>
            <p className={SUB}>Une estimation suffit.</p>
            <SurfacePicker value={formData.surface} onChange={(v) => setFormData({ ...formData, surface: v })} />
            <Button onClick={() => { setSurfacePassee(false); advance(`${formData.surface} m², c'est noté !`); }} className={`w-full ${CTA}`}>
              Continuer <ArrowRight size={18} />
            </Button>
          </div>
        );
      }
      case 4:
        return (
          <div>
            <h3 className={Q}><span className="lg:hidden">Votre chauffage actuel&nbsp;?</span><span className="max-lg:hidden">Quel est votre chauffage actuel&nbsp;?</span></h3>
            <p className={SUB}>C'est lui qui détermine le montant de vos aides.</p>
            <div className="ip5-rep grid grid-cols-2 gap-3">
              <Choice layout="tile" tint="amber" icon={Droplets} title="Fioul" {...pickProps("currentHeating", "Fioul")} />
              <Choice layout="tile" tint="orange" icon={Flame} title="Gaz" delay={50} {...pickProps("currentHeating", "Gaz")} />
              <Choice layout="tile" tint="yellow" icon={Zap} title="Électrique" delay={100} {...pickProps("currentHeating", "Electrique")} />
              <Choice layout="tile" tint="slate" icon={HelpCircle} title="Autre" delay={150} {...pickProps("currentHeating", "Autre")} />
            </div>
          </div>
        );
      case 5: {
        // Le nom du département, en gros à la place de la ligne d'aide, dès qu'il est trouvé.
        const nomDep = (saisieDep || formData.department).split(" - ").slice(1).join(" - ");
        return (
          <div className="text-center">
            <h3 className={Q}>Où se trouve votre maison&nbsp;?</h3>
            <p className={`${SUB} max-lg:!mb-3`}>
              <span className="max-lg:hidden">Les aides varient selon votre département.</span>
              <span className="lg:hidden">{nomDep ? <b className="ip5-nom-dep">{nomDep}</b> : !parRegion ? "Votre numéro de département (ex. 33, 59, 75)." : region ? "Touchez votre département." : "Touchez votre région."}</span>
            </p>
            <div className="ip5-col lg:hidden">
              {parRegion ? (
                <ChoixDepartement region={region} setRegion={setRegion} value={formData.department} touche={picked} onChoisir={(d) => choose("department", d)} />
              ) : (
                <NumeroDepartement value={formData.department} touche={picked} onSaisie={setSaisieDep} onChoisir={(d) => choose("department", d)} onContinuer={() => advance(null)}>
                  <button type="button" onClick={() => { setRegion(""); setParRegion(true); }} className="py-2 underline underline-offset-2">Chercher par région</button>
                </NumeroDepartement>
              )}
              {parRegion && <div className="ip5-lien mt-1.5 flex justify-center gap-6 text-[13px] font-semibold text-[#2b5a8f]">
                {region && (
                  <button type="button" onClick={() => setRegion("")} className="py-2 underline underline-offset-2">Changer de région</button>
                )}
                <button type="button" onClick={() => { setRegion(""); setParRegion(false); }} className="py-2 underline underline-offset-2">
                  Taper mon numéro
                </button>
              </div>}
            </div>
            <div className="max-lg:hidden">
            <CodePostal
              value={formData.department}
              codePostal={formData.postalCode}
              onChange={(department, postalCode) => setFormData({ ...formData, department, postalCode })}
            />

            <div className="mb-5" />
            <Button
              onClick={() => advance(rewardFor("department", formData.department))}
              className={`w-full ${CTA} transition-shadow duration-500 ${formData.department ? "!shadow-[0_0_0_4px_rgba(251,191,36,.25),0_10px_30px_-6px_rgba(245,158,11,.55)]" : ""}`}
              disabled={!formData.department}
            >
              Continuer <ArrowRight size={18} />
            </Button>
            </div>
          </div>
        );
      }
      case 6:
        return (
          <div className="text-center">
            <h3 className={Q}><span className="lg:hidden">Combien de personnes&nbsp;?</span><span className="max-lg:hidden">Combien de personnes composent votre foyer&nbsp;?</span></h3>
            <p className={SUB}>Pour calculer votre prime au plus juste.</p>
            <div className="ip5-rep ip5-rep-foyer grid grid-cols-5 gap-2 mb-3">
              {["1", "2", "3", "4", "5+"].map((num, i) => (
                <div key={num} onPointerEnter={(e) => e.pointerType === "mouse" && setSurvol(num)} onPointerLeave={() => setSurvol(null)}>
                  <Choice layout="number" tint="gold" title={num} hint="pers." delay={i * 50} {...pickProps("householdSize", num)} />
                </div>
              ))}
            </div>
            <p className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
              <Users size={13} /> Vous compris, enfants inclus
            </p>
          </div>
        );
      case 7: {
        const brackets = getIncomeBrackets(
          formData.department,
          formData.householdSize,
        );
        const tintOf: Record<string, Tint> = { Bleu: "blue", Jaune: "yellow", Violet: "violet", Rose: "pink" };
        const couleurOf = (profil: string) => COULEURS_PROFIL[profil.toLowerCase() as ProfilAides];
        return (
          <div className="text-center">
            <h3 className={Q}><span className="lg:hidden">Vos revenus de l'année&nbsp;?</span><span className="max-lg:hidden">Quel est le revenu fiscal de votre foyer&nbsp;?</span></h3>
            <p className={`${SUB} max-lg:mb-2.5 max-lg:text-[13px]`}>
              <span className="lg:hidden">Revenu fiscal, sur votre <b className="text-slate-700">avis d'imposition</b>.</span>
              <span className="max-lg:hidden">Sur votre <b className="text-slate-700">avis d'imposition</b> (« revenu fiscal de référence »). Il détermine votre profil d'aides.</span>
            </p>
            <div className="ip5-rep space-y-2.5 max-lg:space-y-1.5 mb-2 max-lg:mb-1.5">
              {brackets.map((b, i) => (
                <div key={b.value} onPointerEnter={(e) => e.pointerType === "mouse" && setSurvol(b.value)} onPointerLeave={() => setSurvol(null)}>
                  <Choice
                    tint={tintOf[b.profile]}
                    accent={couleurOf(b.profile)}
                    dense
                    title={b.range}
                    hint={<>Profil {b.profile}</>}
                    delay={i * 60}
                    {...pickProps("incomeBracket", b.value)}
                  />
                </div>
              ))}
            </div>
            <p className={`text-[11px] text-gray-400 ${fixe ? "max-lg:hidden" : ""}`}>
              Barème indicatif pour un foyer de {formData.householdSize}{" "}
              personne(s) dans votre département.
            </p>
          </div>
        );
      }
      case 8:
        return (
          <div>
            <h3 className={Q}>C'est pour quand&nbsp;?</h3>
            <p className={SUB}>Votre estimation est prête juste après.</p>
            <div className="ip5-rep space-y-2.5">
              {[
                { value: "Dès que possible", hint: "Je veux avancer rapidement", icon: Zap, tint: "orange" as Tint, accent: "#F59E0B" },
                { value: "Dans les 6 mois", hint: "Je prépare mon projet", icon: CalendarClock, tint: "blue" as Tint, accent: "#2563EB" },
                { value: "Je me renseigne", hint: "Je compare et je réfléchis", icon: Search, tint: "slate" as Tint, accent: "#64748B" },
              ].map((o, i) => (
                <div key={o.value} onPointerEnter={(e) => e.pointerType === "mouse" && setSurvol(o.value)} onPointerLeave={() => setSurvol(null)}>
                  <Choice tint={o.tint} accent={o.accent} icon={o.icon} title={o.value} hint={o.hint} delay={i * 60} {...pickProps("projectTiming", o.value)} />
                </div>
              ))}
            </div>
          </div>
        );
      case 9:
        // Coordonnées, tout à la fin : toutes les réponses sont données, l'estimation est prête.
        return (
          <div>
            {(() => {
              const vert = apercu.ton === "vert";
              return (
                <div className={`${fixe ? "max-lg:hidden " : ""}mb-3.5 rounded-2xl border px-4 py-3 text-center animate-in fade-in zoom-in-95 duration-300 ${vert ? "bg-emerald-50 border-emerald-200" : "bg-blue-50 border-blue-100"}`} data-apercu-resultat>
                  <p className={`text-[13px] font-semibold ${vert ? "text-emerald-800" : "text-slate-600"}`}>{apercu.haut}</p>
                  <p className="mt-0.5 text-[23px] leading-tight font-extrabold tracking-tight text-[#0f2a47]">{apercu.titre}</p>
                  <p className="mt-1 text-[14px] leading-snug text-slate-600">{apercu.bas}</p>
                </div>
              );
            })()}
            {/* Écran calé : le résultat prend la place du titre. */}
            {fixe && (
              <>
                <h3 className={`${Q} lg:hidden`} data-apercu-court>{apercu.titre}</h3>
                <p className={`${SUB} lg:hidden ip5-bas`}>{apercu.basTel ?? apercu.bas}</p>
              </>
            )}
            <h3 className={`${Q} max-lg:!text-[20px] ${fixe ? "max-lg:hidden" : ""}`}>On vérifie ensemble&nbsp;?</h3>
            <p className={`${SUB} !mb-3 ${fixe ? "max-lg:hidden" : ""}`}>{apercu.suite}</p>
            <form onSubmit={handleSubmit} className="ip5-form space-y-3 max-lg:space-y-2.5" noValidate>
              {contactFields(false)}
              {errors.submit && (
                <p className="text-red-600 text-sm text-center bg-red-50 border border-red-200 rounded-xl px-4 py-3">{errors.submit}</p>
              )}
              <Button type="submit" disabled={isSubmitting} className={`w-full ${CTA}`}>
                {isSubmitting ? "Envoi en cours…" : (
                  <>
                    <span className="max-lg:hidden">{apercu.bouton}</span>
                    <span className="lg:hidden">{apercu.appel ? "Être appelé(e) par Carole" : apercu.bouton}</span> <ArrowRight size={18} />
                  </>
                )}
              </Button>
              {/* Téléphone : seulement ce qui est toujours vrai (page Confidentialité, étude gratuite). */}
              <p className="ip5-gages lg:hidden"><span><Check size={14} strokeWidth={3} aria-hidden /> Numéro jamais revendu</span><span><Check size={14} strokeWidth={3} aria-hidden /> Sans engagement</span></p>
              <p className="max-lg:hidden flex items-center justify-center gap-1.5 text-[12px] text-slate-500">
                <Lock size={12} aria-hidden /> Vos données restent chez IP5 · rappel sous 24&nbsp;h{fixe ? <span className="max-lg:hidden">&nbsp;ouvrées</span> : " ouvrées"}
              </p>
              {apercu.appel && (
                <p className="lg:hidden text-center text-[11px] leading-snug text-slate-500">
                  {apercu.estimation && <>* Estimation indicative, sous réserve d'éligibilité.<br /></>}
                  Photo d'illustration.
                </p>
              )}
              {apercu.estimation && (
                <p className="max-lg:hidden text-center text-[11px] leading-snug text-slate-500">* Estimation indicative selon vos réponses, sous réserve d'éligibilité.</p>
              )}
            </form>
          </div>
        );
      case 10: {
        const result = computeSimulationResult(formData);
        const prenom = formData.firstName.trim();
        const profil =
          result.kind === "aides"
            ? `profil ${result.profile} et votre département`
            : "";
        // Le résultat parle de l'équipement de la page (pompe à chaleur ou solaire).
        const equipement =
          formData.projectType === "Panneaux solaires" ? "votre chauffe-eau solaire" : "votre pompe à chaleur";
        const smallPrint =
          "Estimation indicative selon vos réponses, sous réserve d'éligibilité. Le montant exact dépend de votre avis d'imposition et de votre logement : votre conseiller le confirmera avec vous.";
        const box = (tone: string, title: string, body: React.ReactNode, note?: React.ReactNode) => (
          <div className={`relative rounded-2xl p-6 mb-6 border text-left overflow-hidden ${tone}`}>
            <p className="font-bold text-lg text-gray-900 mb-2">{title}</p>
            <div className="text-gray-700 text-sm leading-relaxed space-y-2">{body}</div>
            {note && <p className="text-[11px] text-gray-500 mt-4 leading-relaxed">{note}</p>}
          </div>
        );
        let content: React.ReactNode;
        switch (result.kind) {
          case "aides":
            content = box(
              "bg-green-50 border-green-200",
              `Bonne nouvelle${prenom ? `, ${prenom}` : ""} : vous avez droit aux aides ! 🎉`,
              <>
                <p>
                  Avec votre {profil}, vous pouvez bénéficier de la prime CEE
                  pour {equipement}.
                </p>
                <p>
                  <b>Votre reste à charge exact, calculé avec un conseiller</b> :
                  il vous rappelle et fait le calcul avec votre avis
                  d'imposition.
                </p>
              </>,
              smallPrint,
            );
            break;
          case "a_calculer":
            content = box(
              "bg-green-50 border-green-200",
              `Merci${prenom ? ` ${prenom}` : ""}, votre demande est bien reçue`,
              <>
                <p>Une prime est possible pour {equipement}. Son montant dépend de vos revenus.</p>
                <p>
                  Votre conseiller vous rappelle pour calculer vos aides et
                  votre reste à charge avec vous.
                </p>
              </>,
              smallPrint,
            );
            break;
          case "rose":
            content = box(
              "bg-blue-50 border-blue-100",
              `Merci${prenom ? ` ${prenom}` : ""}, votre demande est bien reçue`,
              <>
                <p>
                  Avec vos revenus, vous pouvez bénéficier de la prime CEE
                  pour {equipement}.
                  Un reste à charge est à prévoir.
                </p>
                <p>
                  Votre conseiller vous rappelle pour chiffrer votre projet
                  avec vous.
                </p>
              </>,
              smallPrint,
            );
            break;
          case "h3":
            content = box(
              "bg-gray-50 border-gray-200",
              `Merci${prenom ? ` ${prenom}` : ""} pour votre demande`,
              <p>
                Nous n'intervenons pas encore dans votre zone. Nous avons bien
                noté votre demande et reviendrons vers vous si cela évolue.
              </p>,
            );
            break;
          case "locataire":
            content = box(
              "bg-gray-50 border-gray-200",
              `Merci${prenom ? ` ${prenom}` : ""} pour votre demande`,
              <p>
                Les aides pour {equipement} sont réservées au propriétaire du
                logement. Parlez-en à votre propriétaire : nous pouvons
                l'accompagner dans toutes les démarches. Un conseiller peut vous
                rappeler pour vous expliquer comment faire.
              </p>,
            );
            content = (
              <>
                {content}
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    "Bonjour, j'ai vu qu'il existe des aides pour remplacer la chaudière par une pompe à chaleur. IP5 Énergie s'occupe de tout, étude gratuite : https://www.ip5energie.fr/pac",
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 font-bold text-white bg-[#25D366] hover:brightness-105 transition"
                >
                  <MessageCircle size={18} /> Envoyer le lien à mon propriétaire
                </a>
              </>
            );
            break;
          case "etude":
            content = box(
              "bg-blue-50 border-blue-100",
              `Merci${prenom ? ` ${prenom}` : ""}, votre demande est bien reçue`,
              <>
                {radiateurs === "oui" && formData.housingType !== "Appartement" ? (
                  <p>
                    Vous avez déjà des radiateurs à eau : une pompe à chaleur est
                    possible chez vous.
                  </p>
                ) : (
                  <p>
                    Votre projet demande une petite étude : les aides concernent
                    surtout le remplacement d'une chaudière fioul ou gaz dans une
                    maison.
                  </p>
                )}
                <p>
                  Votre conseiller vous rappelle pour vérifier avec vous ce à
                  quoi vous avez droit.
                </p>
              </>,
            );
            break;
        }
        return (
          <div className="relative py-2 animate-in zoom-in-95 fade-in duration-500">
            <CocheSucces />
            <p className="text-center text-sm font-bold text-[#173a5e] mb-4">
              Demande envoyée
            </p>
            {content}
            {result.kind !== "h3" && (
              <p className="-mt-3 mb-5 text-center text-[12.5px] text-slate-500 leading-snug">
                📞 Un conseiller vous rappelle sous 24&nbsp;h ouvrées : gardez votre téléphone à portée de main.
              </p>
            )}
            {result.kind !== "h3" && <CreneauAppel />}
            {result.kind !== "h3" && <MailFacultatif />}
            <Button variant="outline" className="w-full" onClick={restart}>
              Faire une nouvelle simulation
            </Button>
          </div>
        );
      }
      default:
        return null;
    }
  };

  const surCoordonnees = step === COORDONNEES;
  const retourCoordonnees = () => {
    setGoingBack(true);
    setErrors({});
    setStep(8);
  };
  const inQuestions = step < COORDONNEES;
  // « Plus que 3 questions » : à partir du département, quand il en reste peu.
  const reste = inQuestions && step >= 5 ? questionsRestantes(step, heatingPreset) : 0;
  const headerLabel = !inQuestions
    ? step === COORDONNEES
      ? "Votre estimation"
      : "Votre résultat"
    : reste > 1
      ? `Plus que ${reste} questions`
      : reste === 1
        ? "Dernière question"
        : step <= 2
          ? "C'est parti !"
          : "Ça avance bien";
  // La barre démarre déjà un peu remplie ; presque pleine aux coordonnées.
  const etapes = parcours(heatingPreset);
  const progressPct = surCoordonnees ? 94 : step === RESULTAT ? 100 : Math.round(15 + (75 * Math.max(0, etapes.indexOf(step))) / etapes.length);
  const stepAnim = goingBack ? "slide-in-from-left-4" : "slide-in-from-right-4";

  return (
    <div
      ref={carteRef}
      className={`rounded-[1.75rem] max-lg:rounded-none max-w-md max-lg:max-w-none max-lg:min-h-[calc(100svh-4rem)] w-full mx-auto relative overflow-hidden max-lg:!border-0 max-lg:!shadow-none xl:max-w-lg 2xl:max-w-xl min-[2200px]:max-w-2xl ${
        glass
          ? "ip5-glass bg-gradient-to-b from-white/[0.14] to-[#0b1a2c]/40 backdrop-blur-2xl border border-white/20 text-white shadow-[0_30px_90px_-30px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.25)]"
          : `${fixe ? "ip5-carte " : ""}ip5-simu bg-white border border-slate-200/80 shadow-[0_28px_80px_-24px_rgba(11,26,44,0.55),0_10px_40px_-18px_rgba(251,191,36,0.35)]`
      }`}
    >
      {glass && <style>{GLASS_CSS}</style>}
      <style>{`
        .ip5-range { -webkit-appearance: none; appearance: none; height: 10px; border-radius: 999px; outline: none; cursor: pointer; }
        .ip5-range::-webkit-slider-thumb { -webkit-appearance: none; width: 30px; height: 30px; border-radius: 999px; background: #fff; border: 3px solid #2b5a8f; box-shadow: 0 4px 14px rgba(23,58,94,.35); transition: transform .15s; }
        .ip5-range::-webkit-slider-thumb:active { transform: scale(1.15); }
        .ip5-range::-moz-range-thumb { width: 26px; height: 26px; border-radius: 999px; background: #fff; border: 3px solid #2b5a8f; box-shadow: 0 4px 14px rgba(23,58,94,.35); }
        @keyframes ip5-shine { 0% { transform: translateX(-100%) } 100% { transform: translateX(200%) } }
      `}</style>

      {/* Téléphone : en-tête sobre (retour, fine progression). */}
      <EnteteSimuMobile
        progress={progressPct}
        reste={fixe ? 0 : reste}
        onPasser={facultative ? passer : undefined}
        onBack={surCoordonnees ? retourCoordonnees : step > 1 && inQuestions ? prevStep : inQuestions && onExit ? onExit : undefined}
      />
      {/* En-tête du simulateur : titre, étape et barre de progression en segments. */}
      <div className={`hidden lg:block relative overflow-hidden px-5 pt-4 pb-4 text-white ${glass ? "bg-white/[0.06] border-b border-white/10" : "bg-gradient-to-br from-[#173a5e] via-[#1d4e89] to-[#2b5a8f]"}`}>
        <div className="absolute -bottom-12 -left-6 w-28 h-28 rounded-full bg-amber-300/15 blur-2xl" aria-hidden="true"></div>
        <div className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-amber-300/80 to-transparent" aria-hidden="true"></div>
        <div className="relative flex items-center justify-between gap-3">
          {(step > 1 && inQuestions) || surCoordonnees ? (
            <button
              onClick={surCoordonnees ? retourCoordonnees : prevStep}
              className="flex items-center gap-1 text-[13px] font-semibold text-white/80 hover:text-white transition-colors -ml-1 px-1 py-0.5 rounded-lg"
            >
              <ArrowLeft size={16} /> Retour
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[13px] font-bold whitespace-nowrap">
              <Sparkles size={16} className="text-amber-300" /> <span className="text-[14px]">Simulateur d'aides {ANNEE_AIDES}</span>
            </span>
          )}
          {facultative && (
            <button type="button" onClick={passer} className="ml-auto text-[13px] font-semibold text-white underline underline-offset-2 whitespace-nowrap">
              Passer cette question
            </button>
          )}
          <span className="text-[12px] font-semibold text-white/85 bg-white/10 border border-white/15 rounded-full px-2.5 py-0.5 whitespace-nowrap">
            {headerLabel}
          </span>
        </div>
        <div
          className="relative mt-3.5 h-2 rounded-full bg-white/20 overflow-hidden"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPct}
          aria-label="Progression de la simulation"
        >
          <div
            className="relative h-full rounded-full bg-gradient-to-r from-amber-300 via-yellow-200 to-white transition-[width] duration-500 ease-out overflow-hidden shadow-[0_0_12px_rgba(252,211,77,0.75)]"
            style={{ width: `${progressPct}%` }}
          >
            {inQuestions && (
              <span className="ip5-anim absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/90 to-transparent" style={{ animation: "ip5-shine 1.6s ease-in-out infinite" }}></span>
            )}
          </div>
        </div>
        {step === 1 && (
          <p className="relative mt-3 flex items-center gap-3 text-[11.5px] text-white/80">
            <span className="flex items-center gap-1"><Clock size={12} /> 1 minute</span>
            <span className="flex items-center gap-1"><CheckCircle2 size={12} /> Gratuit</span>
            <span className="flex items-center gap-1"><ShieldCheck size={12} /> Sans engagement</span>
          </p>
        )}
      </div>

      <div className="ip5-corps p-5 pt-5 max-lg:px-4 max-lg:pt-4 md:p-7">
        {!pro && inQuestions && !reste && (
          <p className="text-center text-xs font-bold text-slate-400 -mt-1 mb-3">{step <= 2 ? "🚀 C'est parti !" : "💪 Vous êtes à mi-chemin"}</p>
        )}

        {reward && inQuestions && (
          <div
            key={`r-${step}`}
            className="max-lg:hidden min-h-[58px] flex items-center gap-2.5 bg-amber-50 border border-amber-200 text-[#0f2a47] text-[13px] font-semibold rounded-2xl px-3 py-2.5 mb-4 animate-in fade-in slide-in-from-top-1 duration-200"
            role="status"
          >
            <span className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-white flex items-center justify-center flex-shrink-0 shadow-sm" style={{ animation: "ip5-pop .3s ease-out both" }}>
              <Check size={15} strokeWidth={3} />
            </span>
            <span className="leading-snug">{reward}</span>
          </div>
        )}

        <IllustrationStyles />

          <div key={`s-${step}`} className={`ip5-etape ${reste ? "ip5-etape-reste" : ""} animate-in fade-in ${stepAnim} duration-200`}>
              <div className={`ip5-scene lg:[&>div]:!h-[140px] lg:[&>div]:!mb-3 ${step === COORDONNEES ? "ip5-scene-court" : ""}`}>
                {step === COORDONNEES ? (
                  <IsometricContactIllustration
                    appel={apercu.appel}
                    surface={formData.surface}
                    remplis={[0, 1, 3][[formData.firstName.trim(), formData.phone.replace(/\D/g, "").length >= 10].filter(Boolean).length]}
                  />
                ) : step === 1 ? (
                  <IsometricHousingTypeIllustration
                    surface={formData.surface}
                    choisi={apartStop || !!picked?.startsWith("housingType:")}
                    activeType={
                      apartStop
                        ? survolLogement === "maison" ? "maison" : "appartement"
                        : picked === "housingType:Maison" ? "maison" : picked === "housingType:Appartement" ? "appartement" : survolLogement
                    }
                  />
                ) : step === 2 ? (
                  <IsometricOwnerIllustration surface={formData.surface} statut={(() => {
                    const v = picked?.startsWith("ownerStatus:") ? picked.split(":")[1] : survol;
                    const m: Record<string, Statut> = { "Propriétaire": "proprietaire", "Bientôt propriétaire": "bientot", "Locataire": "locataire" };
                    return v ? m[v] ?? null : null;
                  })()} />
                ) : step === 5 ? (
                  <IsometricLocationIllustration surface={formData.surface} departement={saisieDep ? (saisieDep.includes(" - ") ? saisieDep : "") : formData.department} saisie={saisieDep} />
                ) : step === 6 ? (
                  <IsometricHouseholdIllustration surface={formData.surface} count={(() => {
                    const v = picked?.startsWith("householdSize:") ? picked.split(":")[1] : survol ?? (formData.householdSize || null);
                    return v ? parseInt(v, 10) || null : null;
                  })()} />
                ) : step === 7 ? (
                  <IsometricIncomeIllustration surface={formData.surface} activeProfile={(() => {
                    const v = picked?.startsWith("incomeBracket:") ? picked.split(":")[1] : survol;
                    const b = v ? getIncomeBrackets(formData.department, formData.householdSize).find((x) => x.value === v) : undefined;
                    return b ? (b.profile.toLowerCase() as ProfilAides) : null;
                  })()} />
                ) : step === 8 ? (
                  <IsometricTimelineIllustration surface={formData.surface} activeTimeline={(() => {
                    const v = picked?.startsWith("projectTiming:") ? picked.split(":")[1] : survol;
                    const m: Record<string, Delai> = { "Dès que possible": "asap", "Dans les 6 mois": "6months", "Je me renseigne": "research" };
                    return v ? m[v] ?? null : null;
                  })()} />
                ) : (
                  fixe && step === 3 ? <IsometricSurfaceIllustration surface={formData.surface} /> : <StepIllustration step={step} surface={formData.surface} />
                )}
                {fixe && (reste > 0 || surCoordonnees) && (
                  <p className="ip5-pastille lg:hidden" role="status">
                    {surCoordonnees ? apercu.court : reste > 1 ? <>Plus que <b>{reste} questions</b></> : <b>Dernière question</b>}
                  </p>
                )}
              </div>
            {renderStep()}
          </div>

        {inQuestions && (
          <div className="hidden lg:flex mt-5 pt-4 border-t border-slate-100 items-center justify-center gap-4 text-[11px] font-semibold text-slate-400">
            <span className="flex items-center gap-1"><Lock size={12} /> Données protégées</span>
            <span className="flex items-center gap-1"><BadgeCheck size={12} /> Entreprise française</span>
          </div>
        )}
      </div>
    </div>
  );
};

// --- MISE EN PAGE PARTAGÉE ---

// Enveloppe commune à toutes les pages IP5 Énergie : en-tête, pied de page,
// assistant IA et bouton WhatsApp, plus le titre d'onglet. Chaque page se
// contente de fournir son contenu.
// Masque les boutons flottants tant que l'élément `anchorId` est à l'écran :
// sur mobile, ils recouvraient les boutons du bloc de choix de la landing.
function useHiddenWhileVisible(anchorId?: string) {
  const [hidden, setHidden] = useState(Boolean(anchorId));
  useEffect(() => {
    if (!anchorId) return;
    const el = document.getElementById(anchorId);
    if (!el || typeof IntersectionObserver === "undefined") {
      setHidden(false);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setHidden(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, [anchorId]);
  return hidden;
}

// Apparition au défilement : chaque section (sauf le bandeau du haut) et ses
// cartes glissent doucement vers le haut quand elles arrivent à l'écran.
// Ajouté uniquement par le script : sans JavaScript, tout reste visible.
const REVEAL_CSS = `
.ip5-rv{opacity:0;transform:translateY(16px);transition:opacity .4s ease-out,transform .45s cubic-bezier(.2,.7,.2,1)}
.ip5-rv.ip5-in{opacity:1;transform:none}
@media (prefers-reduced-motion: reduce){.ip5-rv{opacity:1;transform:none;transition:none}}
@media (hover:hover) and (min-width:1024px){.ip5-rv.ip5-in[class*="rounded-2xl"]{transition:opacity .4s ease-out,transform .35s ease,box-shadow .35s ease}.ip5-rv.ip5-in[class*="rounded-2xl"]:hover{transform:translateY(-4px);box-shadow:0 18px 40px -18px rgba(11,26,44,.28)}}
`;
function useScrollReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if (!document.getElementById("ip5-rv-css")) {
      const st = document.createElement("style");
      st.id = "ip5-rv-css";
      st.textContent = REVEAL_CSS;
      document.head.appendChild(st);
    }
    const sections = Array.from(root.querySelectorAll<HTMLElement>("section")).filter(
      (sec, i) => i > 0 && !sec.querySelector("#simulateur"),
    );
    const targets: HTMLElement[] = [];
    for (const sec of sections) {
      const r = sec.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.9) continue; // déjà à l'écran : pas d'effet
      // En-tête de section, puis chaque carte d'une grille, légèrement décalées.
      const parts = Array.from(sec.querySelectorAll<HTMLElement>(":scope > div > div:not(.grid), :scope > div > .grid > *, :scope > div > div > .grid > *, :scope > div > ol > li")).slice(0, 14);
      const list = parts.length ? parts : [sec];
      list.forEach((el, i) => {
        el.classList.add("ip5-rv");
        el.style.transitionDelay = `${Math.min(i, 5) * 90}ms`;
        targets.push(el);
      });
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("ip5-in");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.04, rootMargin: "0px 0px 0px 0px" },
    );
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, []);
  return ref;
}

export const PageLayout = ({
  title,
  children,
  hideFloatingWhileVisible,
}: {
  title: string;
  children: React.ReactNode;
  hideFloatingWhileVisible?: string;
}) => {
  useFrenchPageMeta(title);
  const hideFloating = useHiddenWhileVisible(hideFloatingWhileVisible);
  const pageRef = useScrollReveal();
  return (
    <div ref={pageRef} dir="ltr" className="font-sans text-gray-900 dark:text-slate-100 bg-gray-50 dark:bg-slate-950 min-h-screen">
      <SiteHeader />
      {children}
      <SiteFooter />
      <AIChatWidget />
      <div className={hideFloating ? "hidden" : undefined}>
        <WhatsAppButton />
      </div>
    </div>
  );
};

// Téléphone : bouton orange vers la simulation, en haut des pages intérieures.
const BoutonSimuTel = () => (
  <div className="acc-action lg:hidden">
    <a href="/#simulateur" className="acc-orange">Estimer mes aides <ArrowRight /></a>
    <p>1 minute · gratuit · sans engagement</p>
  </div>
);

// En-tête compact des pages intérieures (pompe à chaleur, aides,
// réalisations, contact) : un bandeau bleu avec titre et sous-titre.
export const PageHero = ({
  kicker,
  kickerIcon,
  title,
  highlight,
  subtitle,
  image,
  imageAlt = "",
  imagePosition = "50% 50%",
  court,
  bouton = true,
}: {
  // Téléphone : phrase plus courte sous le titre, et bouton orange sous la photo.
  court?: string;
  bouton?: boolean;
  kicker: string;
  kickerIcon: React.ElementType;
  title: string;
  highlight?: string;
  subtitle: string;
  // Photo affichée à droite sur ordinateur (le téléphone garde le bandeau seul).
  image?: string;
  imageAlt?: string;
  imagePosition?: string;
}) => (
  <section className="site-hero relative pt-28 pb-12 lg:pt-36 lg:pb-20 bg-gradient-to-br from-[#0b1a2c] via-[#0f2b4a] to-[#173a5e] text-white overflow-hidden">
    <div className={`${image ? "max-w-7xl lg:grid lg:grid-cols-12 lg:gap-14 lg:items-center" : "max-w-4xl"} mx-auto px-4 sm:px-6 lg:px-8 relative z-10`}>
      <div className={image ? "lg:col-span-7 text-center lg:text-left" : "text-center"}>
        <Kicker icon={kickerIcon} onDark>
          {kicker}
        </Kicker>
        <h1 className={`text-3xl md:text-5xl ${image ? "lg:text-[3.4rem]" : ""} font-extrabold mb-5 leading-tight tracking-tight`}>
          {title}
          {highlight && (
            <>
              {" "}
              <span className="text-amber-200">{highlight}</span>
            </>
          )}
        </h1>
        <p className={`text-lg md:text-xl text-blue-100 max-w-2xl leading-relaxed ${image ? "mx-auto lg:mx-0" : "mx-auto"}`}>
          {court ? <><span className="lg:hidden">{court}</span><span className="max-lg:hidden">{subtitle}</span></> : subtitle}
        </p>
        {image && (
          <div className="hidden lg:flex mt-8 gap-3">
            <a
              href="/#simulateur"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-300 text-[#0b1a2c] px-6 py-3.5 font-bold shadow-lg hover:bg-amber-200 transition-colors"
            >
              Estimer mes aides gratuitement <ArrowRight size={18} />
            </a>
            <a
              href="tel:+33695920409"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3.5 font-semibold hover:bg-white/20 transition-colors"
            >
              06 95 92 04 09
            </a>
          </div>
        )}
      </div>
      {image && (
        <div className="mt-8 lg:mt-0 lg:col-span-5">
          <div className="relative">
            <img
              src={image}
              alt={imageAlt}
              className="relative w-full h-56 sm:h-72 lg:h-[380px] object-cover rounded-[1.75rem] ring-1 ring-white/20 shadow-2xl"
              style={{ objectPosition: imagePosition }}
            />
            <span className="absolute -bottom-4 left-6 inline-flex items-center gap-2 rounded-2xl bg-white text-[#173a5e] px-4 py-2.5 text-sm font-bold shadow-xl">
              <ShieldCheck size={18} className="text-[#2b5a8f]" /> Pose par un artisan RGE QualiPAC
            </span>
          </div>
          {bouton && <BoutonSimuTel />}
        </div>
      )}
    </div>
  </section>
);

// Bande de confiance (4 gages), utilisée sur l'accueil.
export const TrustBar = () => (
  <div className="bg-white dark:bg-slate-900 border-y border-gray-100 dark:border-slate-800">
    <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-6 md:py-8 grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-5 md:gap-6">
      {[
        { icon: BadgeCheck, title: "Pose par un artisan", sub: "RGE QualiPAC" },
        { icon: FileCheck2, title: "Démarches gérées", sub: "de A à Z" },
        { icon: HandCoins, title: "Aides déduites", sub: "du devis final" },
        { icon: Users, title: "Entreprise familiale", sub: "un seul interlocuteur" },
      ].map((item) => (
        <div key={item.title} className="flex items-center gap-3 justify-start sm:justify-center lg:justify-start">
          <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 text-[#173a5e] dark:text-blue-300 flex items-center justify-center flex-shrink-0">
            <item.icon size={22} />
          </div>
          <div className="leading-tight">
            <p className="font-bold text-gray-900 dark:text-white text-sm">{item.title}</p>
            <p className="text-gray-500 dark:text-slate-400 text-xs">{item.sub}</p>
          </div>
        </div>
      ))}
    </div>
  </div>
);

// Section « avantages » : pourquoi choisir la pompe à chaleur (3 cartes).
export const AvantagesSection = () => (
  <section id="avantages" className="site-nuit py-14 md:py-24 bg-[#0b1a2c] text-white">
    <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8">
      <SectionHead
        onDark
        kicker="Pourquoi la pompe à chaleur"
        title="Le chauffage le plus économique"
        subtitle="Elle puise la chaleur de l'air extérieur, même en hiver, pour chauffer toute la maison."
      />
      <dl className="site-chiffres grid md:grid-cols-3 md:divide-x divide-white/10 border-y border-white/10 md:border-y-0">
        {[
          { stat: "−70 %", title: "sur la facture de chauffage", text: "Comparé à une vieille chaudière fioul, selon votre logement." },
          { stat: "×4", title: "de chaleur pour 1 kWh consommé", text: "1 kWh d'électricité donne jusqu'à 4 kWh de chaleur (COP)." },
          { stat: "DPE", title: "un logement mieux classé", text: "Une meilleure étiquette énergie, une maison qui prend de la valeur." },
        ].map((a, i) => (
          <div
            key={a.stat}
            className={`flex md:flex-col items-center md:items-start gap-5 md:gap-3 py-6 md:py-2 md:px-10 md:first:pl-0 ${i > 0 ? "border-t border-white/10 md:border-t-0" : ""}`}
          >
            <dt className="text-[38px] md:text-6xl font-extrabold tracking-tight text-amber-200 leading-none w-[112px] md:w-auto flex-shrink-0 whitespace-nowrap">
              {a.stat}
            </dt>
            <dd>
              <p className="font-bold text-white text-lg leading-snug">{a.title}</p>
              <p className="text-blue-100/70 text-sm leading-relaxed mt-1">{a.text}</p>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  </section>
);

// Les vidéos pédagogiques de la page d'accueil. Faciles à remplacer : il
// suffit de changer l'identifiant YouTube (`id`) — la partie après « v= »
// dans l'URL de la vidéo.
export const VIDEOS = [
  {
    id: "dZHY7DnotGA",
    title: "Comment fonctionne une pompe à chaleur ?",
    caption:
      "En quelques minutes : comment une pompe à chaleur capte les calories de l'air pour chauffer toute la maison, pour bien moins cher qu'une chaudière.",
  },
  {
    id: "ESQASfDrNDc",
    title: "Les aides pour votre pompe à chaleur",
    caption:
      "Vidéo réalisée avant décembre 2026 : depuis, la prime CEE (financée par les fournisseurs d'énergie) est l'aide principale pour une pompe à chaleur installée seule.",
  },
  {
    // Format court (YouTube Shorts) : vignette 16:9 « maxresdefault ».
    id: "ozeySFh5Bnw",
    thumb: "maxresdefault",
    title: "La PAC air-eau en moins d'une minute",
    caption:
      "Le principe de la pompe à chaleur air-eau, expliqué très simplement en format court.",
  },
];

// Lecteur vidéo « respect de la vie privée » : on n'affiche qu'une vignette
// tant que le visiteur n'a pas cliqué. La vidéo YouTube (sans cookie) ne se
// charge qu'au clic, ce qui évite tout traceur avant consentement (RGPD).
export const VideoCard = ({
  id,
  title,
  caption,
  thumb = "hqdefault",
}: {
  id: string;
  title: string;
  caption: string;
  thumb?: string;
}) => {
  const [play, setPlay] = useState(false);
  return (
    <figure className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:shadow-lg transition-shadow duration-300 overflow-hidden flex flex-col">
      <div className="relative aspect-video bg-gray-900">
        {play ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 w-full h-full"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlay(true)}
            aria-label={`Lire la vidéo : ${title}`}
            className="absolute inset-0 w-full h-full"
          >
            <img
              src={`https://i.ytimg.com/vi/${id}/${thumb}.jpg`}
              alt=""
              className="w-full h-full object-cover"
              loading="lazy"
            />
            <span className="absolute inset-0 bg-black/30 group-hover:bg-black/20 transition-colors" />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="w-16 h-16 rounded-full bg-white/95 text-[#173a5e] flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                <Play size={26} className="ml-1" fill="currentColor" />
              </span>
            </span>
          </button>
        )}
      </div>
      <figcaption className="p-6 flex flex-col flex-1">
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
          {title}
        </h3>
        <p className="text-gray-600 dark:text-slate-300 text-sm leading-relaxed">
          {caption}
        </p>
      </figcaption>
    </figure>
  );
};

// Section « Comprendre en vidéo » : explique la pompe à chaleur et les aides
// aux visiteurs qui découvrent le sujet.
export const VideoSection = () => (
  <section id="videos" className="py-14 md:py-24 bg-white dark:bg-slate-950">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
      <SectionHead
        kicker="Comprendre en vidéo"
        title="Tout devient clair en 3 vidéos"
        subtitle="La pompe à chaleur et les aides de l'État, expliquées simplement."
      />

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-8">
        {VIDEOS.map((v) => (
          <VideoCard key={v.id} {...v} />
        ))}
      </div>
    </div>
  </section>
);

// Section « nos pompes à chaleur » : les 6 modèles installés.
export const MarquesSection = () => {
  const featured = PAC_MODELS.filter((m) => m.featured);
  const others = PAC_MODELS.filter((m) => !m.featured);
  return (
    <section id="marques" className="py-14 md:py-24 bg-white dark:bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHead
          kicker="Nos pompes à chaleur"
          title={`Les ${PAC_MODELS.length} marques que nous installons`}
          subtitle="Les meilleures pompes à chaleur air/eau du marché. Le modèle est choisi avec vous, selon votre logement et votre budget."
        />

        {/* Marques partenaires : grandes cartes */}
        <div className="site-glisse grid md:grid-cols-2 gap-5 md:gap-8">
          {featured.map((m) => (
            <div
              key={m.brand}
              className="relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-xl transition-shadow duration-300 overflow-hidden flex flex-col"
            >
              <div className="relative h-56 md:h-64 bg-slate-50 dark:bg-slate-800 overflow-hidden">
                <img
                  src={`/images/marques/produits/${m.photo}`}
                  alt={`Pompe à chaleur ${m.brand} ${m.model}`}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
                <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 bg-amber-200 text-[#0b1a2c] text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-full shadow">
                  <Star size={12} className="fill-current" /> Marque partenaire
                </span>
              </div>
              <div className="p-6 md:p-8 flex flex-col flex-1">
                <div className="inline-flex items-center self-start h-12 mb-4 dark:bg-white dark:rounded-lg dark:px-3">
                  <img
                    src={`/images/marques/${m.logo}`}
                    alt={`Logo ${m.brand}`}
                    className="max-h-10 max-w-[180px] object-contain"
                    loading="lazy"
                  />
                </div>
                <h3 className="text-xl font-bold text-[#0f2a47] dark:text-white">
                  {m.brand} <span className="text-[#2b5a8f] dark:text-blue-400">{m.model}</span>
                </h3>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed mt-2 mb-5 flex-1">{m.desc}</p>
                <div className="flex flex-wrap gap-2">
                  {m.specs.map((s) => (
                    <span
                      key={s}
                      className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold px-2.5 py-1 rounded-full"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Autres marques : cartes compactes */}
        <p className="mt-12 mb-5 text-center text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
          Et aussi
        </p>
        <div className="site-glisse est-petit grid grid-cols-2 lg:grid-cols-5 gap-3 md:gap-5">
          {others.map((m) => (
            <div
              key={m.brand}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden flex flex-col"
            >
              <div className="h-28 md:h-32 bg-slate-50 dark:bg-slate-800 overflow-hidden">
                <img
                  src={`/images/marques/produits/${m.photo}`}
                  alt={`Pompe à chaleur ${m.brand} ${m.model}`}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              </div>
              <div className="p-4 flex flex-col flex-1">
                <div className="inline-flex items-center self-start h-8 mb-2 dark:bg-white dark:rounded-md dark:px-2">
                  <img
                    src={`/images/marques/${m.logo}`}
                    alt={`Logo ${m.brand}`}
                    className="max-h-6 max-w-[110px] object-contain"
                    loading="lazy"
                  />
                </div>
                <h3 className="text-sm font-bold text-[#0f2a47] dark:text-white">
                  {m.brand} <span className="text-[#2b5a8f] dark:text-blue-400 font-semibold">{m.model}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-1">{m.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <p className="text-center text-sm text-gray-400 dark:text-slate-500 mt-10 max-w-2xl mx-auto">
          Toutes nos pompes à chaleur sont installées par des techniciens
          certifiés RGE QualiPAC et éligibles à la prime CEE,
          selon votre situation.
        </p>
      </div>
    </section>
  );
};

// Section « aides » : prime CEE, projet clé en main.
// `asHero` : quand la section est en tête de la page /aides, on ajoute
// l'espace nécessaire pour passer sous le menu fixe (évite le doublon de
// bandeau bleu qui donnait un effet « coupé en deux »).
export const AidesSection = ({ asHero = false, equipment = "votre pompe à chaleur", image }: { asHero?: boolean; equipment?: string; image?: string }) => {
  const Title = asHero ? "h1" : "h2";
  return (
    <section
      id="subventions"
      className={`${
        asHero ? "site-hero pt-28 pb-14 lg:pt-40 lg:pb-24" : "py-14 md:py-24"
      } site-nuit site-aides relative overflow-hidden bg-gradient-to-br from-[#0b1a2c] via-[#0f2b4a] to-[#173a5e] text-white`}
    >
      {image && (
        <div className="absolute inset-0" aria-hidden="true">
          <img src={image} alt="" className="absolute inset-0 w-full h-full object-cover object-[60%_40%]" fetchPriority="high" />
          <div className="absolute inset-0 bg-gradient-to-b lg:bg-gradient-to-r from-[#0b1a2c]/90 via-[#0b1a2c]/70 to-[#0b1a2c]/35"></div>
        </div>
      )}
      <div className="relative max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
          <div>
            <Kicker onDark>Aides de l'État {ANNEE_AIDES}</Kicker>
            <Title className="text-[30px] md:text-5xl font-extrabold mb-5 leading-[1.1] tracking-tight">
              Votre prime <span className="text-amber-200">déduite du devis</span>
            </Title>
            <p className="text-blue-100/80 text-base md:text-lg mb-7 leading-relaxed">
              Avec la <b className="text-white">prime CEE</b>, une partie du coût de
              l'équipement est prise en charge, selon vos revenus et votre logement. Nous nous occupons de tout.
            </p>
            {asHero && <BoutonSimuTel />}
            <ul className="space-y-3.5 mb-8">
              {[
                "Nous calculons vos droits dès le premier appel.",
                "Nous montons tous les dossiers à votre place.",
                "L'aide est déduite directement de votre devis.",
              ].map((t) => (
                <li key={t} className="flex items-start gap-3 text-base md:text-lg font-medium">
                  <CheckCircle2 className="text-amber-200 mt-0.5 flex-shrink-0" size={22} />
                  {t}
                </li>
              ))}
            </ul>
            <div className="inline-flex items-center gap-5 bg-white rounded-2xl px-5 py-3.5">
              <img src="/images/aides/cee.png" alt="CEE — Certificats d'économies d'énergie" className="h-11 w-auto" loading="lazy" />
            </div>
            <p className="text-blue-100/50 text-xs mt-3">Montants attribués selon l'éligibilité de chaque foyer. Barèmes susceptibles d'évoluer.</p>
          </div>

          <div className="bg-white rounded-3xl p-7 md:p-10 text-gray-900 shadow-2xl">
            <div className="flex items-center justify-between gap-3 mb-7 pb-5 border-b border-slate-100">
              <h3 className="text-xl md:text-2xl font-extrabold tracking-tight text-[#0f2a47]">Votre projet clé en main</h3>
              <span className="rounded-full bg-amber-100 text-amber-900 text-xs font-bold px-3 py-1 whitespace-nowrap">Prime déduite</span>
            </div>
            <ol className="relative space-y-7">
              <span className="absolute left-5 top-6 bottom-6 w-px bg-slate-200" aria-hidden="true"></span>
              {[
                { t: "Simulation en ligne", d: "1 minute pour évaluer votre profil." },
                { t: "Validation des aides", d: "Un conseiller confirme vos droits selon votre département et vos revenus." },
                { t: "Installation RGE", d: `Un artisan certifié pose ${equipment} dans les règles de l'art.` },
              ].map((step, i) => (
                <li key={step.t} className="relative flex gap-5">
                  <span className="relative z-10 w-10 h-10 rounded-full bg-[#173a5e] text-white flex items-center justify-center font-bold flex-shrink-0">
                    {i + 1}
                  </span>
                  <div>
                    <h4 className="font-bold text-lg leading-snug">{step.t}</h4>
                    <p className="text-slate-500 mt-1">{step.d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <a
              href="/#simulateur"
              className="mt-8 flex items-center justify-center gap-2 rounded-xl bg-amber-300 hover:bg-amber-200 text-[#0b1a2c] font-bold py-3.5 shadow-lg shadow-amber-500/20 transition-colors"
            >
              Estimer mes aides gratuitement <ArrowRight size={18} />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

// Section « réalisations » : avant/après et détails de chantier.
export const RealisationsSection = () => (
  <section id="realisations" className="py-14 md:py-24 bg-gray-50 dark:bg-slate-950">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <SectionHead
        kicker="Un chantier récent"
        title="Avant, après : le travail en détail"
        subtitle="Remplacement d'une ancienne chaudière par une pompe à chaleur air/eau, réalisé par notre équipe."
      />

      {/* Avant / Après */}
      <div className="grid md:grid-cols-2 gap-4 md:gap-6 mb-4 md:mb-6">
        <figure className="relative rounded-2xl overflow-hidden group">
          <img
            src="/images/realisations/avant-ancienne-chaudiere.jpg"
            alt="Ancienne chaudière avant remplacement"
            className="w-full h-80 object-cover group-hover:scale-105 transition-transform duration-700"
            loading="lazy"
          />
          <span className="absolute top-4 left-4 bg-gray-900/80 text-white text-xs font-bold uppercase tracking-wide px-3 py-1.5 rounded-full">
            Avant
          </span>
          <figcaption className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/70 to-transparent text-white text-sm font-medium px-5 py-4">
            L'ancienne chaudière, avant intervention
          </figcaption>
        </figure>
        <figure className="relative rounded-2xl overflow-hidden group">
          <img
            src="/images/realisations/interieur-pac-ballon.jpg"
            alt="Pompe à chaleur et ballon d'eau chaude installés"
            className="w-full h-80 object-cover group-hover:scale-105 transition-transform duration-700"
            loading="lazy"
          />
          <span className="absolute top-4 left-4 bg-green-600 text-white text-xs font-bold uppercase tracking-wide px-3 py-1.5 rounded-full">
            Après
          </span>
          <figcaption className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/70 to-transparent text-white text-sm font-medium px-5 py-4">
            Le module intérieur de la pompe à chaleur et le ballon d'eau chaude
          </figcaption>
        </figure>
      </div>

      {/* Détails du chantier */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        {[
          {
            src: "unite-exterieure.jpg",
            alt: "Unité extérieure de la pompe à chaleur installée contre le mur",
            caption: "Unité extérieure, posée sur plot béton",
          },
          {
            src: "detail-module-hydraulique.jpg",
            alt: "Détail du module hydraulique de la pompe à chaleur",
            caption: "Finitions soignées du module intérieur",
          },
          {
            src: "tableau-electrique-etiquete.jpg",
            alt: "Tableau électrique dédié, clairement étiqueté",
            caption: "Tableau électrique dédié, étiqueté pour l'entretien",
          },
          {
            src: "coffret-securite-exterieur.jpg",
            alt: "Coffret de sécurité électrique extérieur aux normes",
            caption: "Coffret de coupure extérieur aux normes",
          },
        ].map((photo) => (
          <figure
            key={photo.src}
            className="group rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <div className="overflow-hidden">
              <img
                src={`/images/realisations/${photo.src}`}
                alt={photo.alt}
                className="w-full h-36 md:h-48 object-cover group-hover:scale-105 transition-transform duration-700"
                loading="lazy"
              />
            </div>
            <figcaption className="text-[13px] md:text-sm text-slate-600 dark:text-slate-300 px-3.5 py-3 leading-snug">
              {photo.caption}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  </section>
);

// Vrais avis Google (15/12) : lus par le serveur dans les mails de Google reçus sur contact@
// (functions/avisGoogle.js). Seuls les avis clients de 4 ou 5 étoiles avec un texte sont
// renvoyés ; tant qu'il n'y en a aucun, la section ne s'affiche pas.
const AVIS_URL = "https://europe-west9-kachoto-7554c.cloudfunctions.net/avisSite";
const GOOGLE_AVIS = "https://www.google.com/search?q=IP5+%C3%89NERGIE+avis";
type AvisGoogleT = { nom: string; note: number; texte: string; le: number };
export const AvisSection = () => {
  const [avis, setAvis] = useState<AvisGoogleT[]>([]);
  useEffect(() => {
    let fini = false;
    fetch(AVIS_URL)
      .then((r) => (r.ok ? r.json() : { avis: [] }))
      .then((d) => !fini && setAvis(Array.isArray(d?.avis) ? d.avis : []))
      .catch(() => {});
    return () => {
      fini = true;
    };
  }, []);
  if (!avis.length) return null;
  return (
    <section id="avis" className="py-14 md:py-24 bg-white dark:bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHead kicker="Avis Google" title="Ce que disent nos clients" subtitle="Avis laissés par nos clients sur Google." />
        <div className="grid md:grid-cols-3 gap-5 md:gap-8">
          {avis.map((a, i) => (
            <figure key={`${a.nom}-${i}`} className="bg-white dark:bg-slate-900 p-6 md:p-8 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex flex-col">
              <div className="flex gap-1 mb-4 text-yellow-400" aria-label={`Note de ${a.note} étoiles sur 5`}>
                {Array.from({ length: 5 }).map((_, k) => (
                  <Star key={k} size={16} fill={k < a.note ? "currentColor" : "none"} />
                ))}
              </div>
              <blockquote className="text-gray-700 dark:text-slate-200 leading-relaxed mb-6 flex-1">« {a.texte} »</blockquote>
              <figcaption className="flex items-center gap-3 pt-4 border-t border-gray-100 dark:border-slate-700">
                <span className="w-10 h-10 rounded-full bg-[#173a5e] text-white font-bold text-sm flex items-center justify-center flex-shrink-0" aria-hidden="true">
                  {a.nom.charAt(0).toUpperCase()}
                </span>
                <span>
                  <p className="font-bold text-gray-900 dark:text-white">{a.nom}</p>
                  <p className="text-sm text-gray-500 dark:text-slate-400">
                    Avis Google{a.le ? ` · ${new Date(a.le).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}` : ""}
                  </p>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-6 text-center text-[12.5px] text-slate-500">
          Sélection d'avis de 4 et 5 étoiles laissés par nos clients sur Google, recopiés sans modification.{" "}
          <a href={GOOGLE_AVIS} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#1f4b7f] underline underline-offset-2">
            Voir tous nos avis sur Google
          </a>
        </p>
      </div>
    </section>
  );
};

// Bandeau d'appel à l'action final, réutilisé en bas de chaque page. Le bouton
// « Simuler » renvoie vers le simulateur de la page d'accueil (/#simulateur),
// il fonctionne donc depuis n'importe quelle page.
export const FinalCTA = ({ href = "/#simulateur" }: { href?: string }) => (
  <section className="py-12 md:py-20 bg-white dark:bg-slate-950">
    <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8">
      <div className="site-fin bg-[#0b1a2c] rounded-3xl px-6 py-10 md:px-14 md:py-14 text-white md:flex md:items-center md:justify-between md:gap-10">
        <div className="text-center md:text-left">
          <h2 className="text-[26px] md:text-4xl font-extrabold tracking-tight leading-tight">
            Prêt à réduire vos factures de chauffage&nbsp;?
          </h2>
          <p className="text-blue-100/75 text-base md:text-lg mt-3 max-w-xl">
            Estimation gratuite en 1 minute, sans engagement. Un conseiller vous
            rappelle pour valider vos aides.
          </p>
        </div>
        <div className="mt-7 md:mt-0 flex flex-col sm:flex-row md:flex-col lg:flex-row gap-3 flex-shrink-0">
          <a
            href={href}
            className="inline-flex items-center justify-center gap-2 bg-amber-300 text-[#0b1a2c] px-6 py-4 rounded-xl font-bold whitespace-nowrap hover:bg-amber-200 transition-colors"
          >
            Estimer mes aides <ArrowRight size={18} />
          </a>
          <a
            href="tel:+33695920409"
            className="inline-flex items-center justify-center gap-2 border border-white/25 text-white px-6 py-4 rounded-xl font-semibold whitespace-nowrap hover:bg-white/10 transition-colors"
          >
            06 95 92 04 09
          </a>
        </div>
      </div>
    </div>
  </section>
);
