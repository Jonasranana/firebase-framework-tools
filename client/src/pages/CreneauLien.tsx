import { useEffect, useState } from "react";
import { CreneauAppel, PageLayout } from "./ip5-sections";

// ─────────────────────────────────────────────────────────────────────────
// ip5energie.fr/creneau/<jeton> : lien personnel envoyé par SMS après 2 appels sans
// réponse (functions/smsNrp.js). Le client choisit l'heure de l'appel ; le rappel se
// programme dans Pac Pac. Jamais référencée par Google (noindex + robots.txt).
// ─────────────────────────────────────────────────────────────────────────
export default function CreneauLien({ params }: { params?: { jeton?: string } }) {
  const jeton = params?.jeton ?? "";
  // Même lien pour le SMS après 2 NRP et pour le mail de bienvenue (origine « bienvenue »).
  const [origine, setOrigine] = useState("");
  const accueil = origine === "bienvenue" || origine === "espace";
  useEffect(() => {
    const m = document.createElement("meta");
    m.name = "robots";
    m.content = "noindex, nofollow";
    document.head.appendChild(m);
    return () => m.remove();
  }, []);
  return (
    <PageLayout title="Choisissez l'heure de votre appel — IP5 Énergie">
      <div className="pt-28 lg:pt-36 pb-24 px-4 bg-slate-50 min-h-screen">
        <div className="max-w-md mx-auto">
          <h1 className="text-center text-xl font-extrabold text-[#0f2a47]">{accueil ? "Quand Carole peut-elle vous appeler ?" : "Nous n'avons pas pu vous joindre"}</h1>
          <p className="mt-2 mb-5 text-center text-sm text-slate-600">
            {accueil
              ? "Choisissez le jour et l'heure qui vous arrangent : Carole, votre conseillère IP5 Énergie, vous appelle à ce moment-là. 5 minutes suffisent pour préparer votre pré-visite gratuite."
              : "Choisissez le moment qui vous arrange : votre conseiller IP5 Énergie vous appelle à cette heure-là pour votre projet de pompe à chaleur."}
          </p>
          {/^[A-Za-z0-9]{24}$/.test(jeton) ? (
            <CreneauAppel jeton={jeton} onOrigine={setOrigine} />
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-center">
              <p className="font-bold text-[#0f2a47]">Ce lien n'est pas valable.</p>
              <a href="tel:+33749525267" className="mt-3 inline-block rounded-xl bg-[#173a5e] px-5 py-3 font-bold text-white">Nous appeler : 07 49 52 52 67</a>
            </div>
          )}
        </div>
      </div>
    </PageLayout>
  );
}
