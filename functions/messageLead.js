// ── Message WhatsApp de bienvenue d'un nouveau lead (demande de Jonas du 28/12) ──
// Bouton du mail « Nouveau lead » : WhatsApp s'ouvre sur le client, le message est écrit, il reste à l'envoyer.
// Même texte que le mot « bienvenue » de l'appli (client/src/lib/motsWhatsApp.ts) : changer les deux ensemble.
// La brochure est un lien : WhatsApp ne permet pas de joindre un fichier depuis un bouton. Sa photo s'affiche dans la conversation.
const { prenomDe } = require("./bienvenue");
const BROCHURE = "https://ip5energie.fr/brochure";

/** Numéro pour wa.me, ou vide si ce n'est pas un portable. */
const numeroWhatsApp = (tel) => {
  const n = String(tel ?? "").replace(/[^\d+]/g, "").replace(/^(\+|00)/, "").replace(/^0(?=\d{9}$)/, "33").replace(/^330(?=\d{9}$)/, "33");
  return /^33[67]\d{8}$/.test(n) || /^(?!33|0)\d{8,15}$/.test(n) ? n : "";
};
const heureFr = (h) => h.replace(/^0?(\d+):(\d+)$/, (_, a, b) => `${a} h${b === "00" ? "" : ` ${b}`}`);
const jourFr = (ymd) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });

function texteBienvenue({ nom = "", creneau = null } = {}) {
  const prenom = prenomDe(nom);
  const rdv = creneau?.ymd && creneau?.heure;
  return [
    `Bonjour${prenom ? ` ${prenom}` : ""} 👋`,
    "C'est l'équipe *IP5 Énergie*. Nous avons bien reçu votre demande pour votre projet de pompe à chaleur, merci !",
    "*Voici comment on avance ensemble :*\n1️⃣ Un appel de 5 minutes pour parler de votre maison\n2️⃣ Une pré-visite gratuite chez vous\n3️⃣ On s'occupe du reste : les aides, les papiers et la pose, par un artisan RGE QualiPAC",
    `📄 Un exemple de pompe à chaleur, en 2 pages :\n${BROCHURE}`,
    rdv ? `📞 Carole, votre conseillère, vous appelle comme convenu *${jourFr(creneau.ymd)} à ${heureFr(creneau.heure)}*.` : "📞 Carole, votre conseillère, va vous appeler. *Quel est le meilleur moment pour vous ?*",
    "À très bientôt,\nL'équipe IP5 Énergie\nCarole : 06 95 92 04 09",
  ].join("\n\n");
}

/** Lien WhatsApp avec le message, ou vide si le numéro n'est pas un portable. */
const lienBienvenue = ({ nom, tel, creneau }) => {
  const n = numeroWhatsApp(tel);
  return n && `https://wa.me/${n}?text=${encodeURIComponent(texteBienvenue({ nom, creneau }))}`;
};
module.exports = { texteBienvenue, lienBienvenue, numeroWhatsApp, BROCHURE };
