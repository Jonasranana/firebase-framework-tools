import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { RefreshCw } from "lucide-react";
import { LOGO_FULL_D, LOGO_FULL_VIEWBOX } from "@/pages/ip5-logo";
import { DEMO } from "@/lib/demo";
import { useRetour } from "@/lib/telephone";
import "@/bouton-maj.css";

// « Mettre à jour », au milieu de l'écran, pour toute l'équipe (Jonas, 31/12) : seulement quand il le demande.
// Pour le faire apparaître : changer le numéro de client/public/maj.json dans la mise en ligne. L'appli déjà ouverte compare ce
// numéro à celui avec lequel elle a été fabriquée ; ceux qui ont déjà la nouvelle version ne voient rien.
// Pas de « Plus tard » : on met à jour, point (Jonas). Il attend seulement que la personne ait fini d'écrire. Jamais dans l'accès démo. Pour le regarder : /admin?maj=voir.
declare const __MAJ__: string;
const ICI = typeof __MAJ__ === "string" ? __MAJ__ : "";
const VOIR = typeof location !== "undefined" && new URLSearchParams(location.search).get("maj") === "voir";
const FAIT = "crm-maj-faite";

const enLigne = async () => {
  try {
    const r = await fetch(`/maj.json?t=${Date.now()}`, { cache: "no-store" });
    return r.ok ? String((await r.json()).id ?? "") : "";
  } catch {
    return "";
  }
};
/** Quelqu'un écrit, ou a une fenêtre ou un formulaire de chantier ouvert : recharger lui ferait perdre son travail. */
const occupe = () => {
  const e = document.activeElement as HTMLElement | null;
  if (e && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || e.isContentEditable)) return true;
  const la = (x: Element) => x.getClientRects().length > 0;
  return (
    Array.from(document.querySelectorAll('[role="dialog"], [data-formulaire-dans-la-page]')).some(la) ||
    Array.from(document.querySelectorAll("textarea")).some((t) => !!t.value.trim() && la(t))
  );
};
/** Rechargée il y a un instant pour ce même numéro : ne pas redemander en boucle. */
const dejaFait = (id: string) => {
  try {
    const [n, t] = (localStorage.getItem(FAIT) ?? "").split("|");
    return n === id && Date.now() - Number(t) < 180_000;
  } catch {
    return false;
  }
};

export default function BoutonMaj() {
  const [id, setId] = useState(VOIR ? "voir" : "");
  const [encours, setEncours] = useState(false);
  const [rate, setRate] = useState(false);
  useEffect(() => {
    if (VOIR || DEMO || !ICI) return;
    let regarde = false;
    let bientot: ReturnType<typeof setTimeout> | undefined;
    const regarder = async () => {
      if (regarde || document.hidden || !navigator.onLine) return;
      regarde = true;
      const n = await enLigne();
      regarde = false;
      if (!n || n === ICI || dejaFait(n)) return;
      clearTimeout(bientot);
      if (occupe()) bientot = setTimeout(regarder, 15_000);
      else setId(n);
    };
    const depart = setTimeout(regarder, 2500);
    const t = setInterval(regarder, 5 * 60_000);
    document.addEventListener("visibilitychange", regarder);
    return () => {
      clearTimeout(depart);
      clearTimeout(bientot);
      clearInterval(t);
      document.removeEventListener("visibilitychange", regarder);
    };
  }, []);
  // Le bouton retour du téléphone ne le ferme pas : on reprend aussitôt sa place dans l'historique.
  const [tient, setTient] = useState(true);
  useRetour(!!id && tient, () => {
    setTient(false);
    setTimeout(() => setTient(true), 30);
  });
  const mettreAJour = async () => {
    setEncours(true);
    setRate(false);
    // Sans réseau, recharger afficherait une page vide.
    if (!VOIR && !(await enLigne())) {
      setEncours(false);
      return setRate(true);
    }
    try {
      localStorage.setItem(FAIT, `${id}|${Date.now()}`);
      // Le petit programme des notifications se met à jour aussi ; 2 s au plus, puis on recharge.
      const regs = (await navigator.serviceWorker?.getRegistrations()) ?? [];
      await Promise.race([Promise.allSettled(regs.map((r) => r.update())), new Promise((ok) => setTimeout(ok, 2000))]);
    } catch {
      /* non essentiel */
    }
    if (VOIR) return void setTimeout(() => (setEncours(false), setId("")), 900);
    window.location.reload();
  };
  if (!id) return null;
  return createPortal(
    <div className="maj" role="dialog" aria-modal="true" aria-labelledby="maj-titre" dir="ltr">
      <div className="maj-carte">
        <span className="maj-logo" data-garder-couleurs="">
          <svg viewBox={LOGO_FULL_VIEWBOX} role="img" aria-label="IP5 Énergie">
            <path d={LOGO_FULL_D} fill="currentColor" fillRule="evenodd" />
          </svg>
        </span>
        <h2 id="maj-titre">Nouvelle version</h2>
        <p>{rate ? "Pas de connexion internet. Réessayez dans un instant." : "Votre CRM est prêt à se mettre à jour. Ça prend 2 secondes."}</p>
        <button type="button" className="maj-ok" data-garder-couleurs="" disabled={encours} onClick={mettreAJour}>
          <RefreshCw size={20} strokeWidth={2.4} className={encours ? "tourne" : ""} />
          {encours ? "Mise à jour…" : "Mettre à jour"}
        </button>
      </div>
    </div>,
    document.body,
  );
}
