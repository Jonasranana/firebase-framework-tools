import type { Lead } from "@/lib/crm";
import { reponsesFacebook } from "@/lib/noteLead";

// L'essentiel de la maison d'un client, en mots courts : utilisé par sa fiche et par l'écran des nouveaux leads.
const maj = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : "");
const court = (t: string) => (/fioul/i.test(t) ? "Fioul" : /gaz/i.test(t) ? "Gaz" : /[ée]lectri/i.test(t) ? "Électrique" : /pompe|\bpac\b/i.test(t) ? "PAC" : /bois|granul|pellet/i.test(t) ? "Bois" : maj(t.replace(/_/g, " ").split(/[,(]/)[0].trim()));

export const chauffageDe = (l: Lead) => court(l.fields.chauffageSite || String(reponsesFacebook(l)["Chauffage"] ?? "") || l.fields.r_chauffage || "");
export const surfaceDe = (l: Lead) => {
  const s = (l.fields.surface || l.details["Surface"] || "").replace(/\s*m[²2]?$/i, "");
  return s && `${s} m²`;
};
/** « Maison, propriétaire ». */
export const logementDe = (l: Lead) => {
  const d = reponsesFacebook(l);
  const t = `${d["Logement"] ?? ""} ${d["Propriétaire"] ?? ""}`.toLowerCase();
  return maj([/appart/.test(t) ? "appartement" : /maison/.test(t) ? "maison" : "", /locat/.test(t) ? "locataire" : /propri/.test(t) ? "propriétaire" : ""].filter(Boolean).join(", "));
};
/** « Sens · Fioul, 120 m² ». */
export const enBref = (l: Lead) => [l.city || l.postalCode, [chauffageDe(l), surfaceDe(l)].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
