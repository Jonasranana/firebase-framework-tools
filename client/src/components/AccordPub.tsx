import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { accordPub, choisirAccord, EVT_ACCORD, EVT_REGLER, pageSuivie } from "@/lib/accordPub";
import "@/accord-pub.css";

// Demande d'accord pour le suivi publicitaire de Meta. « Refuser » et « Accepter » ont la même
// taille et la même couleur (règle de la CNIL). Cachée pendant les questions du simulateur.
export default function AccordPub() {
  const [chemin] = useLocation();
  const [ouvert, setOuvert] = useState(() => !accordPub());
  const visible = ouvert && pageSuivie(chemin);

  useEffect(() => {
    const ouvrir = () => setOuvert(true);
    const fermer = () => setOuvert(false);
    window.addEventListener(EVT_REGLER, ouvrir);
    window.addEventListener(EVT_ACCORD, fermer);
    return () => {
      window.removeEventListener(EVT_REGLER, ouvrir);
      window.removeEventListener(EVT_ACCORD, fermer);
    };
  }, []);

  // Sur téléphone, la capsule WhatsApp / Appeler laisse sa place le temps de la réponse.
  useEffect(() => {
    document.documentElement.classList.toggle("ip5-accord", visible);
    return () => document.documentElement.classList.remove("ip5-accord");
  }, [visible]);

  if (!visible) return null;
  return (
    <aside className="ip5-accord-carte" dir="ltr" aria-label="Cookies publicitaires">
      <p>
        <b>Cookies de pub</b> Meta nous aide à mesurer et cibler nos publicités. Modifiable à tout moment.{" "}
        <a href="/confidentialite#cookies">En savoir plus</a>
      </p>
      <div>
        <button type="button" onClick={() => choisirAccord("non")}>Refuser</button>
        <button type="button" onClick={() => choisirAccord("oui")}>Accepter</button>
      </div>
    </aside>
  );
}
