import React, { useEffect, useLayoutEffect, useState } from "react";
import { ArrowRight, ClipboardCheck, FileText, HandCoins, Home, Phone, ShieldCheck, Wrench } from "lucide-react";
import IsometricHouseIllustration from "@/components/IsometricHouseIllustration";
import { PageLayout, VideoCard, VIDEOS } from "./ip5-sections";
import { BarreContact, IdentiteIP5, QuickStart } from "./CampagnePAC";
import "@/accueil-moderne.css";

// Accueil sur téléphone (24/12, maquette validée par Jonas), au style de /pac : le titre, la maison et
// le bouton orange d'abord ; la simulation s'ouvre en plein écran quand on le touche.
const ETAPES = [
  { icon: ClipboardCheck, titre: "Étude de votre projet", texte: "Quelques questions, puis un conseiller vous rappelle." },
  { icon: Home, titre: "Visite technique", texte: "On choisit la pompe à chaleur adaptée à votre maison." },
  { icon: FileText, titre: "Dossier d'aides", texte: "On monte votre prime CEE, déduite du devis." },
  { icon: Wrench, titre: "Installation", texte: "Pose par un artisan RGE QualiPAC." },
];

const PAGES = [
  { href: "/pompe-a-chaleur", titre: "Nos pompes à chaleur", texte: "Les 7 marques que nous installons.", image: "/images/marques/produits/atlantic.jpg" },
  { href: "/aides", titre: "Les aides", texte: "La prime CEE, selon vos revenus.", image: "/images/site/aides-signature.jpg" },
  { href: "/realisations", titre: "Nos chantiers", texte: "Des avant / après en photos.", image: "/images/realisations/unite-exterieure.jpg" },
];

// Les autres pages du site envoient vers « /#simulateur » : la simulation s'ouvre tout de suite.
const demandeSimulation = () => window.location.hash === "#simulateur";

const AccueilTel = () => {
  const [ouvert, setOuvert] = useState(demandeSimulation);
  const ouvrir = () => {
    window.scrollTo(0, 0);
    setOuvert(true);
  };

  useLayoutEffect(() => {
    const classes = document.documentElement.classList;
    classes.add("ip5-mod", "ip5-acc");
    return () => classes.remove("ip5-mod", "ip5-acc");
  }, []);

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

  return (
    <PageLayout title="IP5 Énergie — Pompes à chaleur, prime déduite du devis" hideFloatingWhileVisible="simulateur">
      <section className="acc-hero">
        {!ouvert && (
          <div className="acc-titre">
            <h1>Votre pompe à chaleur, <b>prime déduite du devis</b></h1>
            <p>On s'occupe de tout, du dossier à la pose par un artisan RGE QualiPAC.</p>
          </div>
        )}
        <div id="simulateur">
          {ouvert ? (
            <QuickStart source="simulateur-landing" onQuitter={() => setOuvert(false)} />
          ) : (
            <div className="acc-maison"><IsometricHouseIllustration surface={130} compact energie={null} /></div>
          )}
        </div>
        {!ouvert && (
          <div className="acc-action">
            <button type="button" className="acc-orange" onClick={ouvrir}>Estimer mes aides <ArrowRight /></button>
            <p>1 minute · gratuit · sans engagement</p>
            <BarreContact />
          </div>
        )}
      </section>

      <section className="acc-bloc">
        <ul className="acc-gages">
          <li><ShieldCheck /> Pose par un artisan RGE</li>
          <li><HandCoins /> Prime déduite du devis</li>
          <li><FileText /> On monte le dossier</li>
        </ul>
      </section>

      <section className="acc-bloc">
        <h2>Pourquoi une pompe à chaleur&nbsp;?</h2>
        <div className="acc-chiffres">
          <div className="est-orange"><strong>−70&nbsp;%</strong><p><b>sur la facture de chauffage</b>Comparé à une vieille chaudière fioul, selon votre logement.</p></div>
          <div className="est-bleu"><strong>×4</strong><p><b>de chaleur</b>1&nbsp;kWh d'électricité donne jusqu'à 4&nbsp;kWh de chaleur.</p></div>
          <div className="est-vert"><strong>DPE</strong><p><b>mieux classé</b>Une maison qui prend de la valeur.</p></div>
        </div>
      </section>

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

      <section className="acc-bloc">
        <h2>Tout savoir sur votre projet</h2>
        <div className="acc-pages">
          {PAGES.map((c) => (
            <a key={c.href} href={c.href}>
              <img src={c.image} alt="" loading="lazy" />
              <div><b>{c.titre}</b><p>{c.texte}</p></div>
              <ArrowRight />
            </a>
          ))}
        </div>
      </section>

      <section className="acc-bloc">
        <h2>Comprendre en 3&nbsp;vidéos</h2>
        <div className="acc-videos">{VIDEOS.map((v) => <VideoCard key={v.id} {...v} />)}</div>
      </section>

      <section className="acc-bloc">
        <IdentiteIP5 />
        <div className="acc-fin">
          <h2>Vos aides en 1&nbsp;minute</h2>
          <p>Gratuit et sans engagement.</p>
          <button type="button" className="acc-orange" onClick={ouvrir}>Estimer mes aides <ArrowRight /></button>
          <a href="tel:+33695920409"><Phone /> 06 95 92 04 09</a>
        </div>
      </section>
    </PageLayout>
  );
};

export default AccueilTel;
