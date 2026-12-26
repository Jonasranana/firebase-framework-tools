// Clients inventés de la démonstration. Aucune personne réelle : noms au hasard, adresses mail en « exemple.fr »
// et numéros de la tranche 06 39 98, réservée en France aux œuvres de fiction (Arcep).
import { BASE_LEAD_COLUMNS } from "@/lib/crmColumns";
import { COMPTE_DEMO } from "@/lib/demo";

const MIN = 60_000;
const J = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");
const jour = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
// Jamais un dimanche : pré-visites et poses se font en semaine.
const ouvre = (n: number) => {
  let k = n;
  while ([0, 6].includes(new Date(Date.now() + k * J).getDay())) k++;
  return jour(k);
};
// Les échanges ont lieu en journée, jamais dans le futur.
const heureDeBureau = (ms: number, i: number) => {
  if (Date.now() - ms < J / 4) return ms;
  const d = new Date(ms);
  d.setHours(9 + (i % 8), (i * 17) % 60);
  return Math.min(+d, Date.now() - 30 * MIN);
};
const PROFILS = ["Bleu", "Jaune", "Violet", "Rose"];
const DELAIS = ["Dès que possible", "Dans les 6 mois", "Je me renseigne"];
const ETAPES = [
  { key: "e_docs", label: "Papiers demandés", hex: "#fdab3d" },
  { key: "e_previsite", label: "Pré-visite", hex: "#ff642e" },
  { key: "e_propal", label: "Devis envoyé", hex: "#9d50dd" },
  { key: "e_pose", label: "Pose programmée", hex: "#037f4c" },
  { key: "e_fini", label: "Installé", hex: "#00c875" },
];
const ETIQUETTES = [
  { key: "nouveau_lead", label: "Nouveau", hex: "#ff6d3b" },
  { key: "a_appeler", label: "À appeler", hex: "#225091" },
  { key: "rappel_demande", label: "Rappel demandé", hex: "#9d50dd" },
  { key: "me_rappelle", label: "Nous rappelle", hex: "#c2410c" },
  { key: "interesse", label: "Intéressé", hex: "#037f4c" },
  { key: "attente_docs", label: "Papiers attendus", hex: "#2f6fc4" },
  { key: "docs_recu", label: "Papiers reçus", hex: "#0e7490" },
  { key: "proposition_envoyee", label: "Devis envoyé", hex: "#7c5cc4" },
  { key: "o_yt99h", label: "Signé", hex: "#15883e" },
  { key: "instal_prevu", label: "Installation prévue", hex: "#4d7c0f" },
  { key: "nrp", label: "Pas de réponse", hex: "#8a7a1f" },
  { key: "nrp2", label: "2 appels sans réponse", hex: "#a35c4a" },
  { key: "pas_eligible_pac", label: "Pas éligible", hex: "#64748b" },
];
const etapeDe: Record<string, string> = { "Docs demandés": "e_docs", "Docs reçus": "e_docs", "VT programmée": "e_previsite", "Devis en signature": "e_propal", "Pose programmée": "e_pose", "Installé": "e_fini" };
const CAMILLE = "camille@exemple.fr";
const THOMAS = "thomas@exemple.fr";

export const EQUIPE = [
  { email: COMPTE_DEMO, name: "Compte Démo", root: false, addedBy: "", title: "Équipe IP5", phone: "" },
  { email: CAMILLE, name: "Camille Durand", root: false, addedBy: "", title: "Conseillère", phone: "" },
  { email: THOMAS, name: "Thomas Leroy", root: false, addedBy: "", title: "Technicien", phone: "" },
];

type L = { nom: string; ville: string; cp: string; statut: string; groupe: string; age: number; statutAge?: number; qui?: string; notes?: string[]; rappel?: [number, string]; f?: Record<string, string>; source?: string };
const LISTE: L[] = [
  { nom: "Hélène Marchand", ville: "Dijon", cp: "21000", statut: "nouveau_lead", groupe: "nouveaux", age: 0.02, source: "simulateur", f: { surface: "120", chauffageSite: "Fioul" }, notes: [] },
  { nom: "Bruno Lefranc", ville: "Limoges", cp: "87000", statut: "rappel_demande", groupe: "nouveaux", age: 0.1, qui: "Camille", rappel: [0, "18:30"], f: { surface: "95", chauffageSite: "Gaz" }, notes: ["Demande à être rappelé ce soir après le travail."] },
  { nom: "Sylvie Aubert", ville: "Nantes", cp: "44000", statut: "interesse", groupe: "nouveaux", age: 1, qui: "Camille", rappel: [1, "10:00"], f: { surface: "140", chauffageSite: "Fioul" }, notes: ["Chaudière fioul de 1998, tombe souvent en panne.", "Envoyer la liste des papiers à préparer."] },
  { nom: "Karim Benali", ville: "Lyon", cp: "69003", statut: "a_appeler", groupe: "nouveaux", age: 1.4, qui: "Camille", f: { surface: "110", chauffageSite: "Gaz" } },
  { nom: "Monique Perrin", ville: "Reims", cp: "51100", statut: "interesse", groupe: "nouveaux", age: 2.2, statutAge: 1, qui: "Nadia", rappel: [1, "14:30"], f: { surface: "88", chauffageSite: "Gaz" }, notes: ["Très intéressée, maison bien isolée en 2019."] },
  { nom: "Didier Rousseau", ville: "Angers", cp: "49000", statut: "nrp", groupe: "nouveaux", age: 3, qui: "Nadia", f: { surface: "130", chauffageSite: "Fioul" }, notes: ["Pas de réponse, message laissé."] },
  { nom: "Claire Fontaine", ville: "Tours", cp: "37000", statut: "me_rappelle", groupe: "contacts", age: 9, statutAge: 7, qui: "Nadia", rappel: [3, "09:30"], f: { surface: "105", chauffageSite: "Gaz" }, notes: ["En parle avec son mari et nous rappelle."] },
  { nom: "Yves Garnier", ville: "Poitiers", cp: "86000", statut: "a_appeler", groupe: "contacts", age: 11, f: { surface: "150", chauffageSite: "Fioul" } },
  { nom: "Isabelle Moreau", ville: "Le Mans", cp: "72000", statut: "rappel_demande", groupe: "contacts", age: 8, statutAge: 6.5, qui: "Camille", rappel: [2, "11:00"], f: { surface: "92", chauffageSite: "Gaz" } },
  { nom: "Patrick Lemoine", ville: "Orléans", cp: "45000", statut: "a_appeler", groupe: "contacts", age: 14, f: { surface: "160", chauffageSite: "Fioul" } },
  { nom: "Nathalie Carpentier", ville: "Amiens", cp: "80000", statut: "attente_docs", groupe: "docs_demandes", age: 12, statutAge: 3, qui: "Camille", rappel: [0, "16:00"], f: { surface: "115", chauffage: "FIOUL", pipeline: "Docs demandés" }, notes: ["Avis d'imposition demandé.", "Elle l'envoie ce week-end."] },
  { nom: "Alain Dubreuil", ville: "Caen", cp: "14000", statut: "attente_docs", groupe: "docs_demandes", age: 20, statutAge: 8, qui: "Nadia", f: { surface: "98", chauffage: "GAZ", pipeline: "Docs demandés" }, notes: ["Manque la taxe foncière."] },
  { nom: "Fatima Haddad", ville: "Rouen", cp: "76000", statut: "attente_docs", groupe: "docs_demandes", age: 24, statutAge: 16, qui: "Nadia", rappel: [-1, "15:00"], f: { surface: "125", chauffage: "GAZ", pipeline: "Docs demandés" } },
  { nom: "Gérard Vasseur", ville: "Lille", cp: "59000", statut: "o_yt99h", groupe: "docs_recus", age: 25, statutAge: 2, qui: "Camille", f: { surface: "135", chauffage: "FIOUL", pipeline: "Docs reçus" }, notes: ["Dossier complet, pré-visite à caler."] },
  { nom: "Martine Collet", ville: "Metz", cp: "57000", statut: "docs_recu", groupe: "docs_recus", age: 28, statutAge: 4, qui: "Camille", f: { surface: "102", chauffage: "GAZ", pipeline: "Docs reçus" } },
  { nom: "Olivier Renaud", ville: "Besançon", cp: "25000", statut: "o_yt99h", groupe: "previsite", age: 31, statutAge: 2, qui: "Camille", f: { surface: "145", chauffage: "FIOUL", poseur: "Thomas", pipeline: "VT programmée", dateVt: ouvre(1), heureVt: "09:30" }, notes: ["Pré-visite calée avec le client.", "Portail étroit : prévoir le petit camion."] },
  { nom: "Sandrine Picard", ville: "Clermont-Ferrand", cp: "63000", statut: "o_yt99h", groupe: "previsite", age: 33, statutAge: 3, qui: "Nadia", f: { surface: "118", chauffage: "GAZ", poseur: "Thomas", pipeline: "VT programmée", dateVt: ouvre(3), heureVt: "14:00" } },
  { nom: "Michel Texier", ville: "La Rochelle", cp: "17000", statut: "proposition_envoyee", groupe: "previsite", age: 38, statutAge: 9, qui: "Camille", rappel: [2, "17:30"], f: { surface: "126", chauffage: "FIOUL", pipeline: "Devis en signature", dateVt: ouvre(-9) }, notes: ["Devis envoyé, relancer en fin de semaine."] },
  { nom: "Laurence Giraud", ville: "Grenoble", cp: "38000", statut: "proposition_envoyee", groupe: "previsite", age: 44, statutAge: 5, qui: "Nadia", f: { surface: "108", chauffage: "GAZ", pipeline: "Devis en signature", dateVt: ouvre(-6) } },
  { nom: "Philippe Morel", ville: "Saint-Étienne", cp: "42000", statut: "instal_prevu", groupe: "installation", age: 52, statutAge: 4, qui: "Camille", f: { surface: "132", chauffage: "FIOUL", pipeline: "Pose programmée", dateVt: ouvre(-15), poseur: "Thomas", datePose: ouvre(5), heurePose: "08:00" }, notes: ["Matériel reçu au dépôt.", "Le client sera présent toute la journée."] },
  { nom: "Christine Barbier", ville: "Troyes", cp: "10000", statut: "instal_prevu", groupe: "installation", age: 57, statutAge: 6, qui: "Camille", f: { surface: "112", chauffage: "GAZ", pipeline: "Pose programmée", dateVt: ouvre(-20), poseur: "Thomas", datePose: ouvre(9), heurePose: "08:30" } },
  { nom: "Jean-Marc Lacroix", ville: "Nancy", cp: "54000", statut: "instal_prevu", groupe: "installation", age: 63, statutAge: 12, qui: "Nadia", f: { surface: "155", chauffage: "FIOUL", pipeline: "Pose programmée", dateVt: ouvre(-22), poseur: "Thomas", datePose: ouvre(14), heurePose: "08:00" } },
  { nom: "Brigitte Hamel", ville: "Chartres", cp: "28000", statut: "instal_prevu", groupe: "installation", age: 80, statutAge: 10, qui: "Camille", f: { surface: "99", chauffage: "GAZ", pipeline: "Installé", dateVt: ouvre(-40), poseur: "Thomas", datePose: ouvre(-10) }, notes: ["Pose terminée, cliente ravie."] },
  { nom: "Robert Delmas", ville: "Agen", cp: "47000", statut: "nrp2", groupe: "nrp", age: 18, qui: "Nadia", f: { surface: "90", chauffageSite: "Fioul" }, notes: ["Deuxième appel sans réponse."] },
  { nom: "Valérie Joubert", ville: "Bourges", cp: "18000", statut: "nrp", groupe: "nrp", age: 16, qui: "Nadia", f: { surface: "104", chauffageSite: "Gaz" } },
  { nom: "Serge Pelletier", ville: "Vannes", cp: "56000", statut: "pas_eligible_pac", groupe: "pas_eligible", age: 35, f: { surface: "60", chauffageSite: "Électrique" }, notes: ["Pas de radiateurs à eau."] },
];

export function DEPART(date: (ms: number) => unknown): Record<string, Record<string, any>> {
  const t = Date.now();
  const r: Record<string, Record<string, any>> = {};
  LISTE.forEach((l, i) => {
    const cree = heureDeBureau(t - l.age * J - i * MIN, i);
    const statut = heureDeBureau(t - (l.statutAge ?? l.age) * J, i + 1);
    const id = `demo${i + 1}`;
    r[`crm_leads/${id}`] = {
      name: l.nom,
      phone: `06399800${pad(i + 10)}`,
      email: `client${i + 1}@exemple.fr`,
      city: l.ville,
      postalCode: l.cp,
      type: "PAC",
      projet: "Pompe à chaleur",
      source: l.source ?? (i % 3 ? "simulateur" : "telephone"),
      status: l.statut,
      group: l.groupe,
      board: "leads",
      createdAt: date(cree),
      updatedAt: date(statut),
      statusChangedAt: date(statut),
      updatedBy: CAMILLE,
      ...(l.rappel ? { rappelLe: jour(l.rappel[0]) } : {}),
      details: { "Propriétaire": "Propriétaire", Logement: l.statut === "pas_eligible_pac" ? "Appartement" : "Maison", Chauffage: l.f?.chauffageSite ?? l.f?.chauffage ?? "", Revenus: PROFILS[(i * 3 + 1) % 4], "Échéance": DELAIS[(i * 2 + 1) % 3] },
      fields: { ...l.f, zoneProfil: ["H1 bleu", "H1 jaune", "H2 classique"][i % 3], ...(l.f?.pipeline ? { c_sxgefs: etapeDe[l.f.pipeline] } : {}), ...(l.qui ? { attribue: l.qui, commercial: l.qui } : {}), ...(l.rappel ? { rappelHeure: l.rappel[1] } : {}) },
      notes: (l.notes ?? []).map((text, n, tous) => ({ id: `${id}n${n}`, text, by: n % 2 ? COMPTE_DEMO : CAMILLE, kind: "note", at: new Date(Math.min(t - (tous.length - n) * 20 * MIN, statut + n * 35 * MIN)).toISOString() })),
      ...(id === "demo16" ? { docCount: 1, docCats: ["Dossier CEE / MaPrimeRénov'"] } : {}),
    };
  });
  r["crm_documents/demo1"] = { ownerType: "lead", ownerId: "demo16", ownerName: "Olivier Renaud", name: "Pré-visite (exemple).pdf", category: "Dossier CEE / MaPrimeRénov'", size: 24_000, contentType: "application/pdf", path: "", url: "/demo/document.pdf", source: "upload", uploadedBy: THOMAS, createdAt: date(t - 2 * J) };
  // Tableau (iPad, ordinateur) : les colonnes utiles à la démonstration.
  const montrees = ["name", "status", "rappelRdv", "attribue", "phone", "cp", "surface", "noteLead", "c_sxgefs", "docs", "dateVt", "datePose", "email", "creation"];
  r["crm_boards/leads_columns"] = { config: { options: { status: ETIQUETTES }, custom: [{ key: "c_sxgefs", title: "🧭 Étape", type: "status", width: 160, custom: true, options: ETAPES }], order: montrees, deleted: BASE_LEAD_COLUMNS.map((c) => c.key).filter((k) => !montrees.includes(k)), titles: { name: "Client", status: "Étiquette", dateVt: "Date pré-visite" } } };
  r["crm_boards/leads"] = {
    groups: [
      { id: "nouveaux", title: "Nouveaux clients", color: "#579bfc" },
      { id: "contacts", title: "Contacts", color: "#9d50dd" },
      { id: "docs_demandes", title: "Papiers demandés", color: "#fdab3d" },
      { id: "docs_recus", title: "Papiers reçus", color: "#66ccff" },
      { id: "previsite", title: "Pré-visite et devis", color: "#ff642e" },
      { id: "installation", title: "Installation", color: "#037f4c" },
      { id: "nrp", title: "Pas de réponse", color: "#cab641" },
      { id: "pas_eligible", title: "Pas éligibles", color: "#7f8794" },
    ],
  };
  return r;
}

export const NOTIFS = () => {
  const n = (id: string, min: number, kind: string, title: string, body: string, leadId: string, read: boolean) => ({ id, kind, title, body, leadId, read, url: `/admin?lead=${leadId}`, by: "", at: new Date(Date.now() - min * MIN).toISOString() });
  return [
    n("n1", 25, "leads", "Nouveau client", "Hélène Marchand · Dijon · 120 m² · Fioul", "demo1", false),
    n("n2", 70, "rappels", "Rappel ce soir à 18 h 30", "Bruno Lefranc", "demo2", false),
    n("n3", 60 * 5, "messages", "Camille Durand", "Olivier Renaud : portail étroit, prévoir le petit camion.", "demo16", true),
    n("n4", 60 * 26, "planning", "Demain : 1 pré-visite", "Olivier Renaud à Besançon, 9 h 30", "demo16", true),
  ];
};
