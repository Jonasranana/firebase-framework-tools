import { useRef, useState } from "react";
import "@/assistant.css";
import { Dessin } from "@/components/appli/Dessins";
import { Check, Keyboard, Mic } from "lucide-react";
import { ASSISTANT, demander, questionsDe } from "@/lib/assistant";
import type { Lead } from "@/lib/crm";
import { memberName } from "@/lib/crmTeam";
import { useDictee } from "@/lib/dictee";

// « Demander à l'assistant », dans la fiche d'un client : la même chose sur téléphone (feuille du bas) et sur ordinateur.
// On écrit, ou on touche « Parler » : le texte s'affiche pendant qu'on parle, un seul bouton arrête et enregistre.
const quand = (iso: string) => new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const IDEES = ["Que faire maintenant avec ce client ?", "Écris-moi un message pour le relancer", "Que lui répondre s'il hésite ?"];

export default function Assistant({ lead, onEnregistre }: { lead: Lead; onEnregistre?: () => void }) {
  const [texte, setTexte] = useState("");
  const [etat, setEtat] = useState<"" | "envoi" | "fait" | "rate" | "vide">("");
  const zone = useRef<HTMLTextAreaElement>(null);
  const { possible, ecoute, parler, arreter } = useDictee(setTexte);
  const questions = questionsDe(lead);

  const enregistrer = async () => {
    if (etat === "envoi") return;
    const q = (ecoute ? await arreter() : texte).trim();
    setTexte(q);
    if (q.length < 3) return setEtat("vide");
    setEtat("envoi");
    try {
      await demander(lead.id, q);
      setTexte("");
      setEtat("fait");
      onEnregistre?.();
    } catch {
      setEtat("rate");
    }
  };
  return (
    <div className="assist" data-assistant="">
      <textarea ref={zone} value={texte} readOnly={ecoute} onChange={(e) => (setTexte(e.target.value), setEtat(""))} rows={ecoute || texte ? 4 : 2} maxLength={3000} placeholder={ecoute ? "Je t'écoute…" : "Ta question sur ce client…"} aria-label={`Question pour ${ASSISTANT}`} />
      {!texte && !ecoute && etat !== "fait" && (
        <div className="idees">
          {IDEES.map((t) => (
            <button key={t} type="button" onClick={() => (setTexte(t), setEtat(""))}>
              {t}
            </button>
          ))}
        </div>
      )}
      {etat === "fait" && (
        <p className="bien" role="status">
          <Check size={18} strokeWidth={2.8} /> C'est enregistré. Une notification part quand {ASSISTANT} a répondu.
        </p>
      )}
      {etat === "rate" && <p className="mal" role="alert">Pas enregistré. Vérifie internet et réessaie : ton texte est toujours là.</p>}
      {etat === "vide" && <p className="mal" role="alert">Je n'ai rien entendu. Réessaie, ou écris ta question.</p>}
      <div className="boutons">
        {!ecoute && (
          <button type="button" data-parler="" onClick={() => (setEtat(""), possible ? parler(texte) : zone.current?.focus())}>
            {possible ? <Mic size={21} strokeWidth={2.2} /> : <Keyboard size={21} strokeWidth={2.2} />} {possible ? "Parler" : "Clavier"}
          </button>
        )}
        <button type="button" data-enregistrer="" className={ecoute ? "plein ecoute" : "plein"} disabled={etat === "envoi" || (!ecoute && texte.trim().length < 3)} onClick={() => void enregistrer()}>
          {ecoute && <i aria-hidden />} {etat === "envoi" ? "J'enregistre…" : ecoute ? "Terminer et enregistrer" : "Enregistrer"}
        </button>
      </div>
      {!possible && <p className="aide">Pour parler : touche le micro de ton clavier.</p>}
      {questions.length > 0 && (
        <ol>
          {questions.map((n) => (
            <li key={n.id} data-reponse={n.reponse ? "oui" : "attente"}>
              <small>
                {memberName(n.by)} · {quand(n.at)}
              </small>
              <b>{n.text}</b>
              {n.reponse ? (
                <p>
                  <em>
                    <Dessin d="claudio" size={22} /> {ASSISTANT}
                  </em>
                  {n.reponse}
                </p>
              ) : (
                <span>Réponse en attente</span>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
