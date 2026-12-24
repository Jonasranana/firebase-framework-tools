import React, { useEffect, useLayoutEffect, useState } from "react";
import { ArrowRight, ClipboardCheck, FileText, HandCoins, Home, ShieldCheck, Wrench } from "lucide-react";
import { BarreContact } from "./barre-contact";
import "@/accueil-moderne.css";
import "@/site-moderne.css";

// Style du site sur téléphone (24/12/2026), commun à l'accueil et aux autres pages. L'ordinateur ne change pas.
const TELEPHONE = "(max-width: 1023px)";
export const useTelephone = () => {
  const [tel, setTel] = useState(() => window.matchMedia(TELEPHONE).matches);
  useEffect(() => {
    const m = window.matchMedia(TELEPHONE);
    const suivre = () => setTel(m.matches);
    m.addEventListener("change", suivre);
    return () => m.removeEventListener("change", suivre);
  }, []);
  return tel;
};

// À poser dans chaque page : active le style sur téléphone. `barre` : capsule WhatsApp / Appeler en bas.
export const StyleTel = ({ barre = false }: { barre?: boolean }) => {
  const tel = useTelephone();
  useLayoutEffect(() => {
    if (!tel) return;
    const classes = ["ip5-mod", "ip5-acc", "ip5-site"];
    document.documentElement.classList.add(...classes);
    return () => document.documentElement.classList.remove(...classes);
  }, [tel]);
  return tel && barre ? <BarreContact /> : null;
};

// Les liens « #simulateur » ouvrent la simulation tout de suite.
const demandeSimulation = () => window.location.hash === "#simulateur";

// Haut de page sur téléphone : titre, dessin et bouton orange ; la simulation s'ouvre en plein écran
// quand on touche le bouton, « Retour » ramène ici.
export const useSimulationTel = () => {
  const [ouvert, setOuvert] = useState(demandeSimulation);
  const ouvrir = () => {
    window.scrollTo(0, 0);
    setOuvert(true);
  };

  useEffect(() => {
    const suivre = () => demandeSimulation() && ouvrir();
    window.addEventListener("hashchange", suivre);
    return () => window.removeEventListener("hashchange", suivre);
  }, []);

  // Simulation fermée : on retire « #simulateur » de l'adresse et la garde posée par le simulateur
  // (useRetourTelephone), pour que le retour du téléphone quitte la page du premier coup.
  useEffect(() => {
    if (ouvert) return;
    const sansAncre = () => {
      if (demandeSimulation()) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    };
    if (window.history.state?.ip5Garde) {
      window.addEventListener("popstate", sansAncre, { once: true });
      window.history.back();
    } else sansAncre();
  }, [ouvert]);

  return { ouvert, ouvrir, fermer: () => setOuvert(false) };
};

export const HeroSimuTel = ({ simu, titre, texte, visuel, simulation }: {
  simu: ReturnType<typeof useSimulationTel>;
  titre: React.ReactNode;
  texte: React.ReactNode;
  visuel: React.ReactNode;
  simulation: React.ReactNode;
}) => (
  <section className="acc-hero">
    {!simu.ouvert && (
      <div className="acc-titre">
        <h1>{titre}</h1>
        <p>{texte}</p>
      </div>
    )}
    <div id="simulateur">{simu.ouvert ? simulation : <div className="acc-maison">{visuel}</div>}</div>
    {!simu.ouvert && (
      <div className="acc-action">
        <button type="button" className="acc-orange" onClick={simu.ouvrir}>Estimer mes aides <ArrowRight /></button>
        <p>1 minute · gratuit · sans engagement</p>
        <BarreContact />
      </div>
    )}
  </section>
);

export const GagesTel = () => (
  <section className="acc-bloc">
    <ul className="acc-gages">
      <li><ShieldCheck /> Pose par un artisan RGE</li>
      <li><HandCoins /> Prime déduite du devis</li>
      <li><FileText /> On monte le dossier</li>
    </ul>
  </section>
);

export const ChiffresTel = () => (
  <section className="acc-bloc">
    <h2>Pourquoi une pompe à chaleur&nbsp;?</h2>
    <div className="acc-chiffres">
      <div className="est-orange"><strong>−70&nbsp;%</strong><p><b>sur la facture de chauffage</b>Comparé à une vieille chaudière fioul, selon votre logement.</p></div>
      <div className="est-bleu"><strong>×4</strong><p><b>de chaleur</b>1&nbsp;kWh d'électricité donne jusqu'à 4&nbsp;kWh de chaleur.</p></div>
      <div className="est-vert"><strong>DPE</strong><p><b>mieux classé</b>Une maison qui prend de la valeur.</p></div>
    </div>
  </section>
);

const ETAPES = [
  { icon: ClipboardCheck, titre: "Étude de votre projet", texte: "Quelques questions, puis un conseiller vous rappelle." },
  { icon: Home, titre: "Visite technique", texte: "On choisit la pompe à chaleur adaptée à votre maison." },
  { icon: FileText, titre: "Dossier d'aides", texte: "On monte votre prime CEE, déduite du devis." },
  { icon: Wrench, titre: "Installation", texte: "Pose par un artisan RGE QualiPAC." },
];
export const EtapesTel = () => (
  <section className="acc-bloc">
    <h2>On s'occupe de tout</h2>
    <ol className="acc-etapes">
      {ETAPES.map(({ icon: Icone, titre, texte }, i) => (
        <li key={titre}>
          <span><Icone /></span>
          <div><b>{i + 1}. {titre}</b><p>{texte}</p></div>
        </li>
      ))}
    </ol>
  </section>
);
