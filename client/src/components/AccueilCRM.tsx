import React, { useState } from "react";
import { LOGO_FULL_D, LOGO_FULL_VIEWBOX, LOGO_SYMBOL_D, LOGO_SYMBOL_VIEWBOX } from "@/pages/ip5-logo";
import "@/accueil-crm.css";

// Écran d'accueil du CRM (appli iPhone, téléphone et ordinateur) : connexion Google ou accès refusé.
export default function AccueilCRM({ refuse, erreur, onConnexion, onDemo, onSortir }: { refuse: boolean; erreur: string; onConnexion: () => Promise<void>; onDemo: (mail: string, motDePasse: string) => Promise<void>; onSortir: () => void }) {
  const [attente, setAttente] = useState(false);
  const [demo, setDemo] = useState(false);
  const entrer = async () => {
    setAttente(true);
    await onConnexion().finally(() => setAttente(false));
  };
  const entrerDemo = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    setAttente(true);
    await onDemo(String(d.get("mail") ?? ""), String(d.get("mdp") ?? "")).finally(() => setAttente(false));
  };
  return (
    <main dir="ltr" className="accueil-crm">
      <svg className="accueil-crm-arcs" viewBox={LOGO_SYMBOL_VIEWBOX} aria-hidden="true">
        <defs>
          <linearGradient id="accueil-crm-feu" x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0" stopColor="#ffb547" />
            <stop offset="1" stopColor="#f97316" />
          </linearGradient>
        </defs>
        <path d={LOGO_SYMBOL_D} fill="url(#accueil-crm-feu)" fillRule="evenodd" />
      </svg>
      <div className="accueil-crm-bas">
        <svg className="accueil-crm-logo" viewBox={LOGO_FULL_VIEWBOX} role="img" aria-label="IP5 Énergie">
          <path d={LOGO_FULL_D} fill="#fff" fillRule="evenodd" />
        </svg>
        <h1>{refuse ? "Ce compte n'a pas accès" : "Bienvenue dans votre CRM"}</h1>
        <p>{refuse ? "Connectez-vous avec le compte Google donné par IP5 Énergie." : "Vos clients, vos rappels et vos chantiers, toujours avec vous."}</p>
        {demo && !refuse ? (
          <form onSubmit={entrerDemo} data-demo="">
            <input name="mail" type="email" placeholder="E-mail" aria-label="E-mail" autoComplete="username" autoCapitalize="none" required />
            <input name="mdp" type="password" placeholder="Mot de passe" aria-label="Mot de passe" autoComplete="current-password" required />
            <button type="submit" disabled={attente}>{attente ? "Connexion…" : "Ouvrir la démonstration"}</button>
          </form>
        ) : (
        <button type="button" onClick={refuse ? onSortir : entrer} disabled={attente}>
          {!refuse && (
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
              <path fill="#4285F4" d="M47 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.8 7.2l7.7 6C44.3 38 47 31.8 47 24.6z" />
              <path fill="#FBBC05" d="M10.5 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-7.9-6.2C1 16.5 0 20.1 0 24s1 7.5 2.6 10.8l7.9-6.2z" />
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.4-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z" />
            </svg>
          )}
          {refuse ? "Changer de compte" : attente ? "Connexion…" : "Continuer avec Google"}
        </button>
        )}
        <div className="accueil-crm-note" role={erreur ? "alert" : undefined} data-erreur={erreur ? "" : undefined}>
          {erreur || "Réservé à l'équipe IP5 Énergie"}
        </div>
        <nav className="accueil-crm-liens">
          {!refuse && (
            <button type="button" onClick={() => setDemo((d) => !d)}>
              {demo ? "Connexion de l'équipe" : "Accès démo"}
            </button>
          )}
          <a href="/confidentialite#appli">Confidentialité</a>
        </nav>
      </div>
    </main>
  );
}
