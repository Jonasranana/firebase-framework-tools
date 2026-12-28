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

/** « dans la journée » tant qu'il reste du temps pour appeler (lundi à samedi avant 17 h, heure de Paris), sinon « très vite ». */
const quandAppelle = (now = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", hourCycle: "h23", weekday: "short", hour: "numeric" }).formatToParts(now).map((x) => [x.type, x.value]));
  return p.weekday !== "Sun" && Number(p.hour) < 17 ? "dans la journée" : "très vite";
};

/** Réponse libre du client (« plutôt le matin », « mardi ») : en mots simples, ou vide (« dès que possible »). */
const momentSouhaite = (t) => {
  const s = String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[_-]/g, " ").toLowerCase();
  const jour = s.match(/\b(lundi|mardi|mercredi|jeudi|vendredi|samedi)\b/g);
  const m = ["apres midi", "matin", "midi", "soir"].filter((x) => new RegExp(`\\b${x}`).test(x === "midi" ? s.replace(/apres midi/g, "") : s));
  // Plusieurs réponses à la fois (« matin ou soir ») : rien de précis à promettre.
  if (m.length > 1 || (jour && jour.length > 1)) return "";
  const j = jour?.[0] ?? "";
  if (!m.length) return j;
  return j ? `${j} ${m[0].replace("apres", "après").replace(" ", "-")}` : { "apres midi": "l'après-midi", matin: "le matin", midi: "le midi", soir: "en fin de journée" }[m[0]];
};

/** Quand Carole appelle : l'heure choisie, sinon le moment souhaité, sinon « dans la journée ». */
const quandCarole = ({ creneau, souhait, now }) => {
  if (creneau?.ymd && creneau?.heure) {
    const entre = String(creneau.texte ?? "").match(/entre .+$/);
    return `*${jourFr(creneau.ymd)} ${entre ? entre[0] : `à ${heureFr(creneau.heure)}`}*, comme convenu,`;
  }
  const m = momentSouhaite(souhait);
  return m ? `*${m}*, comme demandé,` : `*${quandAppelle(now)}*`;
};

function texteBienvenue({ nom = "", creneau = null, souhait = "", now } = {}) {
  const prenom = prenomDe(nom);
  const rdv = creneau?.ymd && creneau?.heure;
  return [
    `Bonjour${prenom ? ` ${prenom}` : ""} 👋`,
    "C'est *IP5 Énergie*. Merci pour votre demande !",
    "MaPrimeRénov' ne finance plus les pompes à chaleur seules. Mais bonne nouvelle : *la prime CEE est toujours là* ✅",
    "Votre pompe à chaleur peut être financée *jusqu'à 100 %*, selon vos revenus et votre maison. On s'occupe de tout, et *toute la démarche est gratuite*.",
    `Voici un exemple de pompe à chaleur qu'on installe 👇\n${BROCHURE}`,
    `📞 Carole, votre conseillère, vous appelle ${quandCarole({ creneau, souhait, now })} pour vérifier vos aides avec vous. 5 minutes suffisent.`,
    `Voici son numéro, pour la reconnaître :\n*06 95 92 04 09*`,
    rdv ? "À bientôt 😊" : "Un moment vous arrange mieux ? Répondez simplement à ce message 😊",
  ].join("\n\n");
}

/** Lien WhatsApp avec le message, ou vide si le numéro n'est pas un portable. */
const lienBienvenue = ({ nom, tel, creneau, souhait, now }) => {
  const n = numeroWhatsApp(tel);
  return n && `https://wa.me/${n}?text=${encodeURIComponent(texteBienvenue({ nom, creneau, souhait, now }))}`;
};
module.exports = { momentSouhaite, texteBienvenue, lienBienvenue, numeroWhatsApp, BROCHURE };
