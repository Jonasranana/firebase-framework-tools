import React from "react";
import { ArrowRight, Phone } from "lucide-react";
import IsometricHouseIllustration from "@/components/IsometricHouseIllustration";
import { PageLayout, VideoCard, VIDEOS } from "./ip5-sections";
import { IdentiteIP5, QuickStart } from "./CampagnePAC";
import { EtapesTel, GagesTel, HeroSimuTel, StyleTel, useSimulationTel } from "./style-tel";

// Accueil sur téléphone (24/12, maquette validée par Jonas), au style de /pac : le titre, la maison et
// le bouton orange d'abord ; la simulation s'ouvre en plein écran quand on le touche.
const PAGES = [
  { href: "/pompe-a-chaleur", titre: "Nos pompes à chaleur", texte: "Les 7 marques que nous installons.", image: "/images/marques/produits/atlantic.jpg" },
  { href: "/aides", titre: "Les aides", texte: "La prime CEE, selon vos revenus.", image: "/images/site/aides-signature.jpg" },
  { href: "/realisations", titre: "Nos chantiers", texte: "Des avant / après en photos.", image: "/images/realisations/unite-exterieure.jpg" },
];

const AccueilTel = () => {
  const simu = useSimulationTel();
  return (
    <PageLayout title="IP5 Énergie — Pompes à chaleur, prime déduite du devis" hideFloatingWhileVisible="simulateur">
      <StyleTel />
      <HeroSimuTel
        simu={simu}
        titre={<>Votre pompe à chaleur, <b>prime déduite du devis</b></>}
        texte="On s'occupe de tout, du dossier à la pose par un artisan RGE QualiPAC."
        visuel={<IsometricHouseIllustration surface={130} compact energie={null} />}
        simulation={<QuickStart source="simulateur-landing" onQuitter={simu.fermer} />}
      />
      <GagesTel />

      <section className="acc-bloc">
        <h2>Pourquoi une pompe à chaleur&nbsp;?</h2>
        <div className="acc-chiffres">
          <div className="est-orange"><strong>−70&nbsp;%</strong><p><b>sur la facture de chauffage</b>Comparé à une vieille chaudière fioul, selon votre logement.</p></div>
          <div className="est-bleu"><strong>×4</strong><p><b>de chaleur</b>1&nbsp;kWh d'électricité donne jusqu'à 4&nbsp;kWh de chaleur.</p></div>
          <div className="est-vert"><strong>DPE</strong><p><b>mieux classé</b>Une maison qui prend de la valeur.</p></div>
        </div>
      </section>

      <EtapesTel />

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
          <button type="button" className="acc-orange" onClick={simu.ouvrir}>Estimer mes aides <ArrowRight /></button>
          <a href="tel:+33695920409"><Phone /> 06 95 92 04 09</a>
        </div>
      </section>
    </PageLayout>
  );
};

export default AccueilTel;
