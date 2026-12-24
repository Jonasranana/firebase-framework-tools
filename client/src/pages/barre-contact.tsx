import React from "react";
import { createPortal } from "react-dom";
import { Phone } from "lucide-react";
import "@/pac-moderne.css";

// Message déjà écrit : l'équipe voit tout de suite que la personne vient du site.
const whatsappSite = `https://wa.me/33749525267?text=${encodeURIComponent("Bonjour, je viens de votre site ip5energie.fr et j'aimerais avoir des informations sur la pompe à chaleur et les aides.")}`;
const LogoWhatsApp = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.4-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.53.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.91-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.42.25-.69.25-1.29.18-1.41-.07-.13-.27-.2-.57-.35M12.04 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.9-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.89 9.88M20.45 3.49A11.8 11.8 0 0 0 12.04 0C5.5 0 .16 5.33.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.9 11.9 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.9a11.8 11.8 0 0 0-3.49-8.41" />
  </svg>
);

// Barre du bas sur téléphone (/pac et accueil), dessinée hors de la page : elle reste là même si on descend.
export const BarreContact = ({ onWhatsApp, onAppel }: { onWhatsApp?: () => void; onAppel?: () => void }) =>
  createPortal(
    <nav className="ip5-bandeau lg:hidden" aria-label="Nous contacter">
      <p><b>Une question&nbsp;?</b><span>Un conseiller vous répond</span></p>
      <a href={whatsappSite} target="_blank" rel="noopener noreferrer" onClick={onWhatsApp} className="est-whatsapp">
        <i><LogoWhatsApp /></i>WhatsApp
      </a>
      <a href="tel:+33695920409" onClick={onAppel} aria-label="Appeler le 06 95 92 04 09">
        <i><Phone strokeWidth={2.2} /></i>Appeler
      </a>
    </nav>,
    document.body,
  );
