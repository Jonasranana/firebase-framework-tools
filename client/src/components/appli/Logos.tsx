// Les logos en couleur des gestes de la fiche (Jonas, 28/12) : on reconnaît WhatsApp, Gmail, le rappel… sans lire.
// « data-garder-couleurs » : en mode sombre, ils gardent leurs vraies couleurs.
type P = { taille?: number };

export const LogoWhatsApp = ({ taille = 31 }: P) => (
  <svg data-garder-couleurs="" width={taille} height={taille} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#25D366" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Z" />
    <path fill="#fff" d="M8.6 7.3c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3 2.4.9 2.9.7 3.4.7.5 0 1.6-.7 1.9-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3l-1.9-.9c-.3-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.8-.8-1.4-1.7-1.5-2-.2-.3 0-.4.1-.6l.4-.5c.1-.1.2-.3.3-.5.1-.2 0-.3 0-.5l-.7-2.2Z" />
  </svg>
);
export const LogoGmail = ({ taille = 31 }: P) => (
  <svg data-garder-couleurs="" width={taille} height={taille} viewBox="52 31 88 88" aria-hidden="true">
    <path fill="#4285f4" d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6" />
    <path fill="#34a853" d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15" />
    <path fill="#fbbc04" d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2" />
    <path fill="#ea4335" d="M72 74V48l24 18 24-18v26L96 92" />
    <path fill="#c5221f" d="M52 51v8l20 15V48l-5.6-4.2c-5.94-4.45-14.4-.22-14.4 7.2" />
  </svg>
);
export const LogoRappel = ({ taille = 31 }: P) => (
  <svg data-garder-couleurs="" width={taille} height={taille} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M5 2.8 2 5.6M19 2.8l3 2.8" stroke="#f59e0b" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="12" cy="13" r="9" fill="#f59e0b" />
    <circle cx="12" cy="13" r="6.3" fill="#fff" />
    <path d="M12 9.3V13l2.5 1.6" stroke="#b45309" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const LogoDocuments = ({ taille = 30 }: P) => (
  <svg data-garder-couleurs="" width={taille} height={taille} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#3b82f6" d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z" />
    <path fill="#bfdbfe" d="m14 2 6 6h-6Z" />
    <path d="M8 13h8M8 17h5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);
export const LogoCommentaires = ({ taille = 21 }: P) => (
  <svg data-garder-couleurs="" width={taille} height={taille} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#7c3aed" d="M5 3h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 4v-4H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z" />
    <path d="M7 8.3h10M7 12h6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

/** Claudio : un petit soleil orange dessiné par nous (Jonas, 30/12), pas le logo officiel de Claude. Prend la couleur du texte. */
const RAYON = "M12 1.6c.95 0 1.5.75 1.42 1.7l-.5 5.1a.92.92 0 0 1-1.84 0l-.5-5.1c-.08-.95.47-1.7 1.42-1.7Z";
export const LogoClaudio = ({ size = 22, className }: { size?: number | string; strokeWidth?: number | string; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
      <path key={a} d={RAYON} transform={`rotate(${a} 12 12)`} />
    ))}
    <circle cx="12" cy="12" r="3.3" />
  </svg>
);
