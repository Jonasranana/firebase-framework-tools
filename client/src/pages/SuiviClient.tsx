import { useEffect, useState } from "react";
import { Loader2, Phone } from "lucide-react";
import { PageLayout } from "./ip5-sections";
import ClientSpaceDashboard from "./ClientSpaceDashboard";
import type { ClientView } from "@/lib/clientSpace";

// ─────────────────────────────────────────────────────────────────────────
// « Où en est mon dossier ? » : page du client, ouverte par son lien personnel
// ip5energie.fr/suivi/<jeton> (envoyé par son conseiller depuis Pac Pac).
// Sans mot de passe ; jamais référencée par Google (noindex + robots.txt).
// ─────────────────────────────────────────────────────────────────────────
const URL_SUIVI = "https://europe-west9-kachoto-7554c.cloudfunctions.net/voirSuivi";

export default function SuiviClient({ params }: { params?: { jeton?: string } }) {
  const jeton = params?.jeton ?? "";
  const [view, setView] = useState<ClientView | null>(null);
  const [etat, setEtat] = useState<"charge" | "ok" | "introuvable" | "erreur">("charge");

  useEffect(() => {
    const m = document.createElement("meta");
    m.name = "robots";
    m.content = "noindex, nofollow";
    document.head.appendChild(m);
    return () => m.remove();
  }, []);

  useEffect(() => {
    if (!/^[A-Za-z0-9]{24}$/.test(jeton)) return setEtat("introuvable");
    fetch(URL_SUIVI, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ jeton }) })
      .then(async (r) => {
        if (r.status === 404) return setEtat("introuvable");
        const d = await r.json();
        if (!d?.view) return setEtat("erreur");
        setView(d.view);
        setEtat("ok");
      })
      .catch(() => setEtat("erreur"));
  }, [jeton]);

  return (
    <PageLayout title="Le suivi de votre dossier — IP5 Énergie">
      <div className="pt-28 lg:pt-36 pb-24 px-4 bg-slate-50 min-h-screen">
        {etat === "charge" && <Loader2 className="animate-spin text-slate-400 mx-auto mt-10" />}
        {(etat === "introuvable" || etat === "erreur") && (
          <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-xl p-6 text-center space-y-3">
            <p className="font-semibold text-[#0f2a47]">
              {etat === "introuvable" ? "Ce lien de suivi n'est pas valable." : "Le suivi n'a pas pu s'afficher. Réessayez dans un instant."}
            </p>
            <p className="text-sm text-slate-600">Votre conseiller peut vous renvoyer le bon lien.</p>
            <a href="tel:+33749525267" className="inline-flex items-center gap-2 bg-[#173a5e] text-white font-semibold rounded-lg px-5 py-3">
              <Phone size={18} /> 07 49 52 52 67
            </a>
          </div>
        )}
        {etat === "ok" && view && (
          <>
            <ClientSpaceDashboard view={view} />
            <div className="max-w-2xl mx-auto mt-5">
              <a href="tel:+33749525267" className="flex items-center justify-center gap-2 w-full bg-[#173a5e] hover:bg-[#122f4d] text-white font-bold rounded-xl py-4 text-lg shadow-md">
                <Phone size={20} /> {view.conseiller ? `Appeler ${view.conseiller}` : "Appeler mon conseiller"}
              </a>
              <p className="text-center text-xs text-slate-400 mt-4">Cette page se met à jour toute seule à chaque étape de votre dossier. Gardez ce lien.</p>
            </div>
          </>
        )}
      </div>
    </PageLayout>
  );
}
