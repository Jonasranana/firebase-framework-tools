import { isSigne } from "@/lib/chantiers";
import { aParis, statusInfo, whatsappHref, type Lead } from "@/lib/crm";
import { REQUIRED_LEAD_DOCS } from "@/lib/crmDocs";
import { memberName } from "@/lib/crmTeam";
import { prenomAuto } from "@/lib/crmColumns";
import { estFrais, quandAppeler } from "@/lib/fileAppel";
import { ymdOf } from "@/lib/rappel";
import { datePoseOf, dateVtOf } from "@/lib/suiviPraimy";

// ─────────────────────────────────────────────────────────────────────────
// Les petits mots WhatsApp déjà écrits (demande de Jonas du 27/12) : on touche, WhatsApp s'ouvre sur le client avec
// le texte prêt, il ne reste qu'à l'envoyer. Le plus utile pour ce client vient en premier (son étiquette, ses
// rendez-vous, les papiers qui manquent). Avis Google : le même lien pour tous, sans rien promettre en échange
// (règle de Google). La trace « avis Google » dans la fiche empêche aussi le mail automatique d'après la pose
// (functions/avisApresPose.js).
// ─────────────────────────────────────────────────────────────────────────
export const LIEN_AVIS = "https://g.page/r/CQreEU8HGP2XEBM/review";
/** La brochure en 2 pages (client/public/brochure) : sa photo s'affiche dans la conversation WhatsApp. */
export const BROCHURE = "https://ip5energie.fr/brochure";
export type CleMot = "bienvenue" | "avis" | "injoignable" | "documents" | "proposition" | "pose" | "visite" | "appel";
export type Mot = { k: CleMot; titre: string; aide: string; texte: string; trace: string };

const sans = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const etiquette = (l: Lead) => sans(String(statusInfo(l.status).label ?? ""));

/** Chantier posé. « Installation prévue » n'en est pas un. */
export const estInstalle = (l: Lead) => l.fields.pipeline === "Installé" || /^install[ée](?!r)/i.test(String(statusInfo(l.status).label ?? "").trim());
/** WhatsApp ne marche qu'avec un portable (06, 07, ou un numéro étranger). */
export const aWhatsApp = (tel: string) => /^(?!33[1-589])\d{8,15}$/.test(whatsappHref(tel).replace("https://wa.me/", ""));
const dejaClient = (l: Lead) => isSigne(l) || estInstalle(l) || /^(led_anciens|test)$/.test(l.group);
/** Grand bouton « Demander un avis Google » de la fiche : client signé, posé, ancien client LED, ou client de test.
 *  Le menu WhatsApp, lui, le propose pour tous (demande de Jonas du 28/12). */
export const peutDonnerAvis = (l: Lead) => aWhatsApp(l.phone) && dejaClient(l);
/** Dernière demande d'avis (WhatsApp, SMS ou mail), ou vide. */
export const avisDemande = (l: Lead) =>
  (l.notes ?? [])
    .filter((n) => /demande d'avis google/i.test(n.text ?? ""))
    .map((n) => n.at)
    .sort()
    .pop() ?? "";

const SOCIETE = /\b(sarl|sas|sasu|eurl|sci|scp|snc|ets|societe|garage|hotel|restaurant|pharmacie|boulangerie|mairie|association|entrepot|transports?)\b/;
// « Bonjour Martine » quand le prénom est sûr ; sinon « Bonjour » (nom seul, société).
const bonjour = (l: Lead) => {
  const nom = l.name.trim();
  const civilite = nom.match(/^(mme|madame|m\.?|mr\.?|monsieur)\s+(\S.*)$/i);
  if (civilite) return `Bonjour ${/^m(me|adame)/i.test(civilite[1]) ? "Madame" : "Monsieur"}`;
  const p = prenomAuto(nom);
  // Depuis le 24/12, le simulateur du site ne demande que le prénom.
  const prenomSeul = /^(simulateur|landing)/.test(l.source ?? "") && String(l.createdAt ?? "") >= "2026-12-24";
  if ((!/\s/.test(nom) && !prenomSeul) || SOCIETE.test(sans(nom)) || !/^[a-zà-ÿ-]{3,}$/i.test(p)) return "Bonjour";
  return `Bonjour ${p.toLowerCase().replace(/(^|-)([a-zà-ÿ])/g, (_, a, b) => a + b.toUpperCase())}`;
};
const moiDe = (email: string) => {
  const p = memberName(email, "").trim().split(/[\s@]+/)[0];
  return p && !/ip5|contact/i.test(p) ? p[0].toUpperCase() + p.slice(1) : "";
};
const heure = (h: string) => (h ? ` à ${h.replace(/^0/, "").replace(/:00$/, " h").replace(":", " h ")}` : "");
const jour = (ymd: string) => new Date(`${ymd}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

const PIECES: Record<string, string> = {
  "Avis d'imposition": "votre dernier avis d'imposition (toutes les pages)",
  "Pièce d'identité": "votre pièce d'identité",
  "Facture énergie": "une facture récente d'électricité, de gaz ou de fioul",
};

/** Le message de bienvenue est déjà parti par WhatsApp. */
export const bienvenueEnvoyee = (l: Lead) => (l.notes ?? []).some((n) => n.kind === "message" && n.text.includes("Message de bienvenue"));
/** Nouveau lead joignable par WhatsApp, à qui personne n'a encore envoyé le message de bienvenue. */
export const aAccueillir = (l: Lead) => aWhatsApp(l.phone) && estAccueil(l) && !bienvenueEnvoyee(l);
const estAccueil = (l: Lead) => l.board !== "appels_robot" && estFrais(l, Date.now()) && !isSigne(l) && !estInstalle(l) && /nouveau|a appeler|rappel|nrp|^$/.test(etiquette(l));

/** Réponse libre du client sur le moment de l'appel, en mots simples. Même règle que functions/messageLead.js. */
const momentSouhaite = (t: string) => {
  const s = sans(t).replace(/[_-]/g, " ");
  const jours = s.match(/\b(lundi|mardi|mercredi|jeudi|vendredi|samedi)\b/g);
  const m = ["apres midi", "matin", "midi", "soir"].filter((x) => new RegExp(`\\b${x}`).test(x === "midi" ? s.replace(/apres midi/g, "") : s));
  if (m.length > 1 || (jours && jours.length > 1)) return "";
  const j = jours?.[0] ?? "";
  if (!m.length) return j;
  return j ? `${j} ${m[0].replace("apres", "après").replace(" ", "-")}` : ({ "apres midi": "l'après-midi", matin: "le matin", midi: "le midi", soir: "en fin de journée" } as Record<string, string>)[m[0]];
};
/** Ce que le client a répondu à « quand souhaitez-vous être rappelé ? » (formulaire Facebook). */
const souhaitDe = (l: Lead) => String(Object.entries(l.details ?? {}).find(([k]) => /rappel/.test(sans(k)))?.[1] ?? "");

/** Les messages prêts pour ce client, le plus utile en premier. */
export function motsPour(l: Lead, email: string): Mot[] {
  const t = etiquette(l);
  const b = bonjour(l);
  const moi = moiDe(email);
  const ici = moi ? `C'est ${moi}, d'IP5 Énergie.` : "C'est l'équipe IP5 Énergie.";
  const led = l.group === "led_anciens";
  const paris = aParis();
  const auj = ymdOf(paris);
  const manque = REQUIRED_LEAD_DOCS.filter((c) => !(l.docCats ?? []).includes(c)).map((c) => PIECES[c] ?? c);
  const vt = dateVtOf(l);
  const pose = datePoseOf(l);
  const { quand, ymd: rappel, heure: h } = quandAppeler(l);

  const avis: Mot = {
    k: "avis",
    titre: "Demander un avis Google",
    aide: avisDemande(l) ? `Déjà demandé le ${new Date(avisDemande(l)).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : "Déjà écrit, avec le lien Google",
    texte: `${b},\n\n${dejaClient(l) ? "Merci d'avoir fait confiance à IP5 Énergie" : "Merci pour votre confiance et pour nos échanges"} ! 🙏\n\nVotre avis compte beaucoup pour nous. Auriez-vous une minute pour le partager sur Google ?\n\n⭐ ${LIEN_AVIS}\n\nMerci beaucoup et à bientôt,\n${moi ? `${moi}, ` : "L'équipe "}IP5 Énergie`,
    trace: "⭐ Demande d'avis Google envoyée par WhatsApp",
  };
  // Même texte que le bouton du mail « Nouveau lead » (functions/messageLead.js) : changer les deux ensemble.
  const carole = /^carole$/i.test(moi);
  // Le moment demandé par le client passe avant tout : l'heure ou le jour du rappel, sinon sa réponse au formulaire.
  const plage = String(l.fields.creneauAppel ?? "").match(/\((\d+ h) – (\d+ h)\)/);
  const souhait = momentSouhaite(souhaitDe(l));
  const convenu =
    (quand === "auj" || quand === "plus") && h
      ? `*${jour(rappel)}${plage ? ` entre ${plage[1]} et ${plage[2]}` : heure(h)}*, comme convenu,`
      : quand === "plus"
        ? `*${jour(rappel)}*, comme convenu,`
        : souhait
          ? `*${souhait}*, comme demandé,`
          : "";
  const bienvenue: Mot = {
    k: "bienvenue",
    titre: "Message de bienvenue",
    aide: bienvenueEnvoyee(l) ? "Déjà envoyé" : "Déjà écrit, avec la brochure",
    texte: [
      `${b} 👋`,
      `${moi ? `C'est ${moi}, d'*IP5 Énergie*` : "C'est *IP5 Énergie*"}. Merci pour votre demande !`,
      "MaPrimeRénov' ne finance plus les pompes à chaleur seules. Mais bonne nouvelle : *la prime CEE est toujours là* ✅",
      "Votre pompe à chaleur peut être financée *jusqu'à 100 %*, selon vos revenus et votre maison. On s'occupe de tout, et *toute la démarche est gratuite*.",
      `Voici un exemple de pompe à chaleur qu'on installe 👇\n${BROCHURE}`,
      `📞 ${carole ? "Je vous appelle" : "Carole, votre conseillère, vous appelle"} ${convenu || `*${paris.getDay() && paris.getHours() < 17 ? "dans la journée" : "très vite"}*`} pour vérifier vos aides avec vous. 5 minutes suffisent.`,
      `Voici ${carole ? "mon" : "son"} numéro, pour ${carole ? "me" : "la"} reconnaître :\n*06 95 92 04 09*`,
      convenu ? "À bientôt 😊" : "Un moment vous arrange mieux ? Répondez simplement à ce message 😊",
    ].join("\n\n"),
    trace: "💬 WhatsApp : « Message de bienvenue »",
  };
  const mot = (k: CleMot, titre: string, aide: string, corps: string): Mot => ({ k, titre, aide, texte: `${b},\n\n${ici} ${corps}`, trace: `💬 WhatsApp : « ${titre} »` });
  const injoignable = mot("injoignable", "Pas réussi à vous joindre", "Quand puis-je vous rappeler ?", `J'ai essayé de vous joindre${led ? "" : " au sujet de votre projet de pompe à chaleur"}.\n\nQuand puis-je vous rappeler ?`);
  const documents = mot(
    "documents",
    "Demander les documents",
    manque.length ? `Il manque : ${REQUIRED_LEAD_DOCS.filter((c) => !(l.docCats ?? []).includes(c)).join(", ").toLowerCase()}` : "Les papiers du dossier",
    `Pour avancer sur votre dossier de pompe à chaleur, il me manque :\n${(manque.length ? manque : Object.values(PIECES)).map((x) => `• ${x}`).join("\n")}\n\nUne photo en réponse à ce message suffit. Merci beaucoup !`,
  );
  const proposition = mot("proposition", "Relancer la proposition", "Avez-vous pu la regarder ?", "Avez-vous pu regarder notre proposition pour votre pompe à chaleur ?\n\nJe suis disponible si vous avez la moindre question.");

  // Un rendez-vous daté à venir : le confirmer est toujours le plus utile.
  const dates: Mot[] = [];
  if (pose >= auj && pose) dates.push(mot("pose", "Confirmer la pose", `${jour(pose)}${heure(l.fields.heurePose ?? "")}`, `Je vous confirme la pose de votre pompe à chaleur ${jour(pose)}${heure(l.fields.heurePose ?? "")}.\n\nÀ bientôt !`));
  if (vt >= auj && vt) dates.push(mot("visite", "Confirmer la pré-visite", `${jour(vt)}${heure(l.fields.heureVt ?? "")}`, `Je vous confirme notre visite chez vous ${jour(vt)}${heure(l.fields.heureVt ?? "")}.\n\nÀ bientôt !`));
  if ((quand === "auj" || quand === "plus") && h) dates.push(mot("appel", "Confirmer l'appel", `${jour(rappel)}${heure(h)}`, `Je vous appelle comme convenu ${jour(rappel)}${heure(h)}.\n\nÀ bientôt !`));

  const premier = estInstalle(l) || led ? avis : /nrp|pas de reponse|sans reponse/.test(t) ? injoignable : /propal|proposition|devis/.test(t) ? proposition : /attente|docs?\b|papiers|manque/.test(t) ? documents : null;
  const reste = led ? [avis, injoignable] : isSigne(l) || estInstalle(l) ? [avis, documents, injoignable] : estAccueil(l) ? [injoignable, documents, avis] : [injoignable, documents, proposition, avis];
  const accueil = estAccueil(l) ? [bienvenue] : [];
  if (accueil.length && !bienvenueEnvoyee(l)) dates.unshift(bienvenue);
  return [...dates, ...(premier ? [premier] : []), ...reste, ...accueil].filter((m, i, tous) => tous.findIndex((x) => x.k === m.k) === i);
}

export const lienMot = (l: Lead, m?: Mot) => `${whatsappHref(l.phone)}${m ? `?text=${encodeURIComponent(m.texte)}` : ""}`;
