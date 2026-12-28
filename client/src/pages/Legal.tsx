import React, { useEffect, useState } from "react";
import { accordPub, choisirAccord, EVT_ACCORD } from "@/lib/accordPub";
import { StyleTel } from "./style-tel";
import {
  SiteHeader,
  SiteFooter,
  WhatsAppButton,
  AIChatWidget,
  useFrenchPageMeta,
} from "./site-chrome";

// Pages légales : mentions légales (obligatoires, LCEN art. 6-III) et
// politique de confidentialité (RGPD). Société confirmée par le
// propriétaire du site : IP5 CONSEILS, SIREN 890 293 277.

const LegalLayout = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <div dir="ltr" className="font-sans text-gray-900 dark:text-slate-100 bg-gray-50 dark:bg-slate-950 min-h-screen">
    <StyleTel />
    <SiteHeader />
    <main className="site-legal pt-24 lg:pt-32 pb-20">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 dark:text-white mb-10">
          {title}
        </h1>
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm p-8 md:p-10 space-y-8">
          {children}
        </div>
      </div>
    </main>
    <SiteFooter />
    <AIChatWidget />
    <WhatsAppButton />
  </div>
);

const Section = ({
  title,
  children,
  id,
}: {
  title: string;
  children: React.ReactNode;
  id?: string;
}) => (
  <section id={id} className="scroll-mt-28">
    <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-3">{title}</h2>
    <div className="text-gray-700 dark:text-slate-300 leading-relaxed space-y-3 text-[15px]">
      {children}
    </div>
  </section>
);

export const MentionsLegales = () => {
  useFrenchPageMeta("Mentions légales — IP5 Énergie");
  return (
    <LegalLayout title="Mentions légales">
      <Section title="Éditeur du site">
        <p>
          Le site <b>ip5energie.fr</b> (« IP5 Énergie ») est édité par :
        </p>
        <p>
          <b>IP5 CONSEILS</b>, société par actions simplifiée (SAS) au capital
          de 10 000 €<br />
          Siège social : 45 rue de Maubeuge, 75009 Paris, France
          <br />
          SIREN : 890 293 277 — RCS Paris
          <br />
          TVA intracommunautaire : FR72 890 293 277
        </p>
        <p>
          Directrice de la publication : Carole Sitbon
          <br />
          Contact :{" "}
          <a href="mailto:contact@ip5energie.com" className="text-[#2b5a8f] dark:text-blue-400 underline">
            contact@ip5energie.com
          </a>{" "}
          — 06 95 92 04 09
        </p>
      </Section>

      <Section title="Hébergement">
        <p>
          Le site est hébergé par le service Firebase Hosting de Google :
          <br />
          Google Ireland Limited, Gordon House, Barrow Street, Dublin 4,
          Irlande —{" "}
          <a
            href="https://firebase.google.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#2b5a8f] dark:text-blue-400 underline"
          >
            firebase.google.com
          </a>
        </p>
      </Section>

      <Section title="Activité">
        <p>
          IP5 Énergie propose l'étude, la fourniture et l'installation de
          pompes à chaleur, ainsi que l'accompagnement dans les démarches
          d'aides à la rénovation énergétique (MaPrimeRénov', certificats
          d'économies d'énergie), selon l'éligibilité de chaque projet.
        </p>
      </Section>

      <Section title="Propriété intellectuelle">
        <p>
          L'ensemble des contenus de ce site (textes, logo, photographies de
          chantiers, éléments graphiques) est la propriété d'IP5 CONSEILS ou
          fait l'objet d'une autorisation d'utilisation. Toute reproduction,
          représentation ou diffusion, totale ou partielle, sans autorisation
          écrite préalable est interdite.
        </p>
      </Section>

      <Section title="Responsabilité">
        <p>
          Les informations et estimations fournies sur ce site (notamment par
          le simulateur d'économies) sont indicatives et non contractuelles.
          Elles ne remplacent pas une étude technique personnalisée. Les
          montants d'aides dépendent de l'éligibilité de chaque foyer et des
          barèmes en vigueur au moment de la demande.
        </p>
      </Section>

      <Section title="Médiation de la consommation et litiges">
        <p>
          Pour toute réclamation, contactez-nous d'abord à{" "}
          <a href="mailto:contact@ip5energie.com" className="text-[#2b5a8f] dark:text-blue-400 underline">
            contact@ip5energie.com
          </a>
          .
        </p>
        <p className="mt-4">
          Conformément aux dispositions du Code de la consommation concernant
          « le processus de médiation des litiges de la consommation »,
          après nous avoir sollicités et à défaut de réponse vous
          satisfaisant, vous avez la possibilité de recourir gratuitement à
          une procédure de médiation de la consommation auprès de :
        </p>
        <p className="mt-2">
          <strong>CM2C</strong>
          <br />
          49 rue de Ponthieu
          <br />
          75008 Paris
          <br />
          Tél : 01 89 47 00 14
          <br />
          Site internet :{" "}
          <a
            href="https://www.cm2c.net/declarer-un-litige.php"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#2b5a8f] dark:text-blue-400 underline"
          >
            cm2c.net/declarer-un-litige.php
          </a>
          <br />
          Mail :{" "}
          <a href="mailto:litiges@cm2c.net" className="text-[#2b5a8f] dark:text-blue-400 underline">
            litiges@cm2c.net
          </a>
        </p>
        <p className="mt-4">
          Vous pouvez également utiliser la plateforme européenne de
          règlement en ligne des litiges :{" "}
          <a
            href="https://ec.europa.eu/consumers/odr"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#2b5a8f] dark:text-blue-400 underline"
          >
            ec.europa.eu/consumers/odr
          </a>
          .
        </p>
      </Section>
    </LegalLayout>
  );
};

const LIEN = "text-[#2b5a8f] dark:text-blue-400 underline";

// Choix du visiteur pour les cookies de Meta, modifiable ici à tout moment.
const ChoixCookies = () => {
  const [choix, setChoix] = useState(accordPub);
  useEffect(() => {
    const maj = () => setChoix(accordPub());
    window.addEventListener(EVT_ACCORD, maj);
    return () => window.removeEventListener(EVT_ACCORD, maj);
  }, []);
  const bouton = (v: "oui" | "non", texte: string) => (
    <button
      type="button"
      aria-pressed={choix === v}
      onClick={() => choisirAccord(v)}
      className={`h-11 px-5 rounded-xl border-2 font-bold text-sm ${choix === v ? "bg-[#173a5e] border-[#173a5e] text-white dark:bg-slate-200 dark:border-slate-200 dark:text-slate-900" : "border-slate-300 dark:border-slate-600 text-gray-800 dark:text-slate-100"}`}
    >
      {texte}
    </button>
  );
  return (
    <div className="rounded-2xl bg-slate-100 dark:bg-slate-800 p-4">
      <p className="mb-3">
        <b>Votre choix actuel :</b>{" "}
        {choix === "oui" ? "vous avez accepté." : choix === "non" ? "vous avez refusé." : "pas encore de réponse, donc aucun suivi."}
      </p>
      <div className="flex flex-wrap gap-2">
        {bouton("non", "Refuser")}
        {bouton("oui", "Accepter")}
      </div>
    </div>
  );
};

export const Confidentialite = () => {
  useFrenchPageMeta("Politique de confidentialité — IP5 Énergie");
  // « En savoir plus » de la demande d'accord : page chargée à la demande, on descend nous-mêmes.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id === "cookies" || id === "appli") document.getElementById(id)?.scrollIntoView();
  }, []);
  return (
    <LegalLayout title="Politique de confidentialité">
      <Section title="Qui est responsable de vos données ?">
        <p>
          Le responsable du traitement est <b>IP5 CONSEILS</b> (SIREN
          890 293 277), 45 rue de Maubeuge, 75009 Paris. Contact :{" "}
          <a href="mailto:contact@ip5energie.com" className="text-[#2b5a8f] dark:text-blue-400 underline">
            contact@ip5energie.com
          </a>
          .
        </p>
      </Section>

      <Section title="Quelles données collectons-nous, et pourquoi ?">
        <p>
          Lorsque vous utilisez notre <b>simulateur</b> ou que vous demandez à
          être rappelé(e), nous collectons : votre prénom (et votre nom si
          vous l'indiquez), votre numéro de téléphone, votre adresse e-mail
          (facultative) et vos réponses (type de logement, statut
          d'occupation, surface, chauffage actuel, département, taille du
          foyer, tranche de revenus, échéance du projet). Certaines questions
          peuvent être passées.
        </p>
        <p>
          Ces données servent à <b>vous recontacter au sujet de votre
          demande</b> (appel, e-mail ou SMS) et à préparer une étude
          personnalisée. Base légale : votre consentement, donné en envoyant
          votre demande. Elles ne sont <b>jamais revendues</b>.
        </p>
        <p>
          Avec votre demande, nous notons aussi la page du site utilisée et,
          si vous venez d'une publicité, le nom de cette publicité.
        </p>
        <p>
          Si vous ouvrez votre <b>espace client</b>, nous conservons les
          documents que vous y déposez, comme votre avis d'imposition, pour
          calculer vos aides et monter votre dossier.
        </p>
        <p>
          Si vous utilisez l'<b>assistant de discussion</b> (propulsé par
          Google Gemini), vos messages sont traités par Google pour générer
          les réponses. N'y saisissez pas de données sensibles.
        </p>
      </Section>

      <Section title="Qui a accès à vos données ?">
        <p>
          Vos données sont accessibles à l'équipe d'IP5 Énergie et, selon
          l'avancement de votre projet, aux prestataires suivants :
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <b>Google</b> (hébergement du site, stockage sécurisé des demandes
            et messagerie) ;
          </li>
          <li>
            <b>Twilio</b> (envoi des SMS) ;
          </li>
          <li>
            <b>Praimy</b> et l'<b>artisan RGE</b> chargé de la pose, si vous
            poursuivez votre projet (dossier de prime et installation) ;
          </li>
          <li>
            <b>Meta</b> (Facebook, Instagram), pour nos publicités :{" "}
            <a href="#cookies" className={LIEN}>voir plus bas</a>.
          </li>
        </ul>
        <p>
          Certains de ces prestataires peuvent traiter des données hors de
          l'Union européenne, notamment aux États-Unis, dans le cadre des
          garanties prévues par le RGPD.
        </p>
      </Section>

      <Section title="Combien de temps les conservons-nous ?">
        <p>
          Vos données de prospect sont conservées au maximum <b>3 ans</b>{" "}
          après notre dernier contact, conformément aux recommandations de la
          CNIL, puis supprimées. Si vous devenez client, les données liées au
          contrat sont conservées selon les durées légales applicables.
        </p>
      </Section>

      <Section id="cookies" title="Cookies et publicité">
        <p>
          <b>Cookies publicitaires de Meta : seulement si vous acceptez.</b>{" "}
          Nous faisons de la publicité sur Facebook et Instagram. Avec votre
          accord, le Pixel Meta indique à Meta les pages que vous visitez sur
          notre site et si vous envoyez une demande. Cela nous sert à mesurer
          nos publicités et à les montrer à des personnes intéressées. Meta
          dépose pour cela des cookies (notamment <b>_fbp</b> et <b>_fbc</b>,
          conservés environ 3 mois).
        </p>
        <p>
          Si vous acceptez et que vous envoyez une demande, nous pouvons aussi
          indiquer à Meta que votre projet avance, avec vos coordonnées
          transformées en code illisible (hachage), pour que Meta fasse le
          lien avec la publicité.
        </p>
        <p>
          <b>Si vous refusez ou ne répondez pas</b>, le Pixel n'est pas chargé
          et rien n'est transmis à Meta depuis ce site. Vous pouvez tout de
          même utiliser le simulateur et nous contacter. Votre choix est gardé
          6 mois et vous pouvez en changer ici, ou avec « Gérer mes cookies »
          en bas de chaque page.
        </p>
        <ChoixCookies />
        <p>
          Meta utilise aussi ces informations pour son propre compte :{" "}
          <a href="https://www.facebook.com/privacy/policy/" target="_blank" rel="noopener noreferrer" className={LIEN}>
            politique de confidentialité de Meta
          </a>
          . Si vous remplissez un formulaire directement sur Facebook ou
          Instagram, vos réponses passent d'abord par Meta, qui nous les
          transmet.
        </p>
        <p>
          <b>Sans accord nécessaire :</b> votre appareil garde quelques
          réglages utiles (thème clair ou sombre, votre choix sur les cookies,
          vos premières réponses au simulateur pendant 14 jours pour pouvoir
          reprendre, la version du titre affichée). Nous comptons aussi, sans
          savoir qui vous êtes, combien de visiteurs voient chaque étape du
          simulateur.
        </p>
        <p>
          Les polices de caractères et les images des vidéos viennent de
          Google, qui reçoit alors votre adresse IP. Une vidéo YouTube n'est
          chargée que si vous la lancez.
        </p>
      </Section>

      <Section title="Application « CRM IP5 » (équipe d'IP5 Énergie)" id="appli">
        <p>
          L'application CRM IP5 est l'outil de travail de l'équipe d'IP5
          Énergie. Elle est réservée aux personnes à qui l'entreprise a donné
          un accès. On ne peut pas y créer de compte. Voici les données
          qu'elle utilise :
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Compte de la personne connectée :</strong> nom, adresse e-mail, identifiant du compte Google et, si elle les ajoute, photo, fonction et téléphone.</li>
          <li><strong>Dossiers des clients d'IP5 Énergie :</strong> nom, téléphone, e-mail, adresse, informations sur le logement, revenu fiscal et composition du foyer (pour les aides), rendez-vous, notes, échanges de mails et de SMS avec le client.</li>
          <li><strong>Fichiers ajoutés par l'équipe :</strong> photos et vidéos de chantier, documents, formulaires et signatures.</li>
          <li><strong>Notifications, si elles sont activées :</strong> l'identifiant de notification de l'appareil.</li>
          <li><strong>Utilisation :</strong> pages ouvertes, temps passé, type d'appareil et rapidité d'affichage, liés au compte.</li>
        </ul>
        <p>
          Ces données servent à suivre les dossiers, à organiser le travail
          de l'équipe et à faire fonctionner l'application. L'application n'a
          pas de publicité, ne vend aucune donnée, ne suit personne sur
          d'autres applications et ne lit ni la position ni les contacts de
          l'appareil. L'appareil photo n'est utilisé que lorsque la personne
          prend une photo ou une vidéo.
        </p>
        <p>
          Elles sont hébergées par Google (Firebase). Les notifications
          passent par Google et Apple, les SMS par Twilio, les dossiers de
          prime par Praimy. Quand on cherche une adresse sur la carte, seule
          l'adresse est envoyée à l'IGN. Si l'assistant de l'application est
          activé, le texte à analyser est traité par Claude (Anthropic).
        </p>
        <p>
          L'accès est retiré quand la personne quitte l'équipe. Pour faire
          supprimer les données de son compte, il suffit d'écrire à{" "}
          <a href="mailto:contact@ip5energie.com" className={LIEN}>contact@ip5energie.com</a>.
          Le compte de démonstration n'affiche que des clients inventés,
          gardés dans la mémoire de l'appareil.
        </p>
      </Section>

      <Section title="Quels sont vos droits ?">
        <p>
          Conformément au RGPD et à la loi Informatique et Libertés, vous
          disposez des droits d'accès, de rectification, d'effacement,
          d'opposition, de limitation et de portabilité de vos données. Vous
          pouvez retirer votre consentement à tout moment.
        </p>
        <p>
          Pour les exercer, écrivez-nous à{" "}
          <a href="mailto:contact@ip5energie.com" className="text-[#2b5a8f] dark:text-blue-400 underline">
            contact@ip5energie.com
          </a>{" "}
          en précisant votre demande. Vous pouvez aussi introduire une
          réclamation auprès de la CNIL (
          <a
            href="https://www.cnil.fr"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#2b5a8f] dark:text-blue-400 underline"
          >
            cnil.fr
          </a>
          ).
        </p>
      </Section>
    </LegalLayout>
  );
};
