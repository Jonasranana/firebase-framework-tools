import { isSigne } from "@/lib/chantiers";
import { statusInfo, whatsappHref, type Lead } from "@/lib/crm";
import { REQUIRED_LEAD_DOCS } from "@/lib/crmDocs";
import { memberName } from "@/lib/crmTeam";
import { prenomAuto } from "@/lib/crmColumns";
import { quandAppeler } from "@/lib/fileAppel";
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
export type CleMot = "avis" | "injoignable" | "documents" | "proposition" | "pose" | "visite" | "appel";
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
/** Client à qui un avis Google peut être demandé : signé, posé, ou ancien client LED. */
export const peutDonnerAvis = (l: Lead) => aWhatsApp(l.phone) && (isSigne(l) || estInstalle(l) || l.group === "led_anciens");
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
  if (!/\s/.test(nom) || SOCIETE.test(sans(nom)) || !/^[a-zà-ÿ-]{3,}$/i.test(p)) return "Bonjour";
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

/** Les messages prêts pour ce client, le plus utile en premier. */
export function motsPour(l: Lead, email: string): Mot[] {
  const t = etiquette(l);
  const b = bonjour(l);
  const moi = moiDe(email);
  const ici = moi ? `C'est ${moi}, d'IP5 Énergie.` : "C'est l'équipe IP5 Énergie.";
  const led = l.group === "led_anciens";
  const auj = ymdOf(new Date());
  const manque = REQUIRED_LEAD_DOCS.filter((c) => !(l.docCats ?? []).includes(c)).map((c) => PIECES[c] ?? c);
  const vt = dateVtOf(l);
  const pose = datePoseOf(l);
  const { quand, ymd: rappel, heure: h } = quandAppeler(l);

  const avis: Mot = {
    k: "avis",
    titre: "Demander un avis Google",
    aide: avisDemande(l) ? `Déjà demandé le ${new Date(avisDemande(l)).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : "Votre avis compte beaucoup",
    texte: `${b},\n\nMerci d'avoir fait confiance à IP5 Énergie ! 🙏\n\nVotre avis compte beaucoup pour nous. Auriez-vous une minute pour le partager sur Google ?\n\n⭐ ${LIEN_AVIS}\n\nMerci beaucoup et à bientôt,\n${moi ? `${moi}, ` : "L'équipe "}IP5 Énergie`,
    trace: "⭐ Demande d'avis Google envoyée par WhatsApp",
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
  const reste = led ? [avis, injoignable] : isSigne(l) || estInstalle(l) ? [avis, documents, injoignable] : [injoignable, documents, proposition, avis];
  return [...dates, ...(premier ? [premier] : []), ...reste].filter((m, i, tous) => tous.findIndex((x) => x.k === m.k) === i);
}

export const lienMot = (l: Lead, m?: Mot) => `${whatsappHref(l.phone)}${m ? `?text=${encodeURIComponent(m.texte)}` : ""}`;
