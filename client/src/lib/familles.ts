import { groupOf, LEADS_BOARD_ID, type Lead, type LeadGroup } from "@/lib/crm";
import { estInstalle } from "@/lib/motsWhatsApp";
import { estPerdu } from "@/lib/fileAppel";
import { nomCourt } from "@/lib/etiquetteTel";

// ─────────────────────────────────────────────────────────────────────────
// Les 6 groupes de Clients (Jonas, 30/12 : « il faudrait moins de groupes »). Seule règle, pour le téléphone et
// l'ordinateur. Rien n'est déplacé : chaque fiche garde son groupe d'origine (lu par les automatisations, le brief et les
// appels à la suite), il est seulement rangé sous l'un des 6. « Installés » se calcule tout seul : pose faite chez PRAIMY,
// BETS ou nous, quel que soit le groupe d'origine. Tous les pas bons (« Pas intéressé », « Déjà appelé »…) sont dans
// « Pas éligibles », même ceux d'une autre liste. Un groupe ajouté plus tard par l'équipe s'affiche sous son propre nom.
// ─────────────────────────────────────────────────────────────────────────
export const INSTALLES = "f_installes";
export const FAMILLES: (LeadGroup & { de: string[] })[] = [
  { id: "nouveaux", title: "Nouveaux leads", color: "#579bfc", de: ["nouveaux"] },
  { id: "f_dossiers", title: "Dossiers en cours", color: "#fdab3d", de: ["interesses", "docs_demandes", "docs_recus", "previsite", "installation"] },
  { id: INSTALLES, title: "Installés", color: "#00a86b", de: [INSTALLES] },
  { id: "f_appeler", title: "À appeler", color: "#9d50dd", de: ["led_anciens", "rdv_mebarek", "mebarek", "contacts", "contacts_anciens"] },
  { id: "f_nrp", title: "NRP", color: "#cab641", de: ["nrp", "nrp_anciens"] },
  { id: "f_pas", title: "Pas éligibles", color: "#7f8794", de: ["pas_eligible"] },
];
const PAR_GROUPE = new Map(FAMILLES.flatMap((f) => f.de.map((g) => [g, f.id] as const)));

/** L'un des 6 groupes pour un groupe d'origine ; un groupe inconnu reste lui-même. */
export const familleDuGroupe = (id: string) => PAR_GROUPE.get(id) ?? id;
/** Le groupe d'origine ; « Installés » si la pose est faite, « Pas éligibles » si l'étiquette dit que c'est perdu. */
export const casierDe = (l: Lead, groupes: LeadGroup[]) => {
  const g = groupOf(l, groupes)?.id ?? "";
  return g === "test" ? g : estInstalle(l) ? INSTALLES : PAR_GROUPE.has(g) && estPerdu(l) ? "pas_eligible" : g;
};
export const familleDe = (l: Lead, groupes: LeadGroup[]) => familleDuGroupe(casierDe(l, groupes));

/** Les 6 groupes, puis ceux que l'équipe a ajoutés (et « Test », toujours en dernier). */
export function famillesDe(groupes: LeadGroup[]): LeadGroup[] {
  const autres = groupes.filter((g) => !PAR_GROUPE.has(g.id));
  const test = (g: LeadGroup) => g.id === "test";
  return [...FAMILLES.map(({ de: _de, ...f }) => f), ...autres.filter((g) => !test(g)), ...autres.filter(test)];
}
/** Les groupes d'origine rangés sous l'un des 6, dans leur ordre. */
export const casiersDe = (famille: string, groupes: LeadGroup[]) => groupes.filter((g) => familleDuGroupe(g.id) === famille && famille !== INSTALLES);

/** Le nom à écrire dans une fiche : « Dossiers en cours · Docs demandés ». */
export function nomFamille(l: Lead, groupes: LeadGroup[], detail = false) {
  const k = casierDe(l, groupes);
  const f = famillesDe(groupes).find((x) => x.id === familleDuGroupe(k));
  const g = groupes.find((x) => x.id === k);
  const nom = nomCourt(f?.title ?? g?.title ?? "");
  const petit = g ? nomCourt(g.title) : "";
  return { nom: detail && petit && petit !== nom && casiersDe(f?.id ?? "", groupes).length > 1 ? `${nom} · ${petit}` : nom, couleur: f?.color ?? g?.color ?? "#94a3b8" };
}

// Où ranger une fiche quand on choisit l'un des 6 : le groupe d'origine le plus proche de ce qu'elle est.
const BUT: Record<string, (l: Lead) => string> = {
  f_dossiers: (l) => (/propos|propal|devis|sign/.test(l.status) ? "previsite" : /doc/.test(l.status) ? "docs_demandes" : "interesses"),
  f_appeler: (l) => (l.source === "ancien-client-led" ? "led_anciens" : l.fields.attribue === "Mebarek" ? "mebarek" : "contacts"),
  f_nrp: () => "nrp",
  f_pas: () => "pas_eligible",
};
const ETIQUETTE: Record<string, string> = { f_dossiers: "interesse", f_nrp: "nrp" };
/** Le groupe d'origine et les cases à écrire pour ranger ce client. `null` : il y est déjà. */
export function rangerDans(l: Lead, famille: string, groupes: LeadGroup[]): { group: string; fields: Record<string, string>; status?: string } | null {
  if (familleDe(l, groupes) === famille) return null;
  const suivi = String(l.fields.suiviPraimy ?? "").split(",").filter(Boolean);
  if (famille === INSTALLES) return { group: l.group, fields: { pipeline: "Installé", suiviPraimy: Array.from(new Set([...suivi, "installe"])).join(",") } };
  const membres = casiersDe(famille, groupes);
  const vise = BUT[famille]?.(l) ?? famille;
  // Sorti d'« Installés » : la pose n'est plus notée faite, il retrouve son groupe s'il est dans celui choisi.
  const garde = membres.find((g) => g.id === l.group);
  const group = garde?.id ?? membres.find((g) => g.id === vise)?.id ?? membres[0]?.id ?? famille;
  const fields = casierDe(l, groupes) === INSTALLES ? { pipeline: l.fields.pipeline === "Installé" ? "" : String(l.fields.pipeline ?? ""), suiviPraimy: suivi.filter((x) => x !== "installe").join(",") } : {};
  // Un pas bon qu'on reprend : son étiquette le renverrait dans « Pas éligibles », elle change avec lui.
  const status = famille !== "f_pas" && famille !== "test" && PAR_GROUPE.has(group) && estPerdu(l) ? (ETIQUETTE[famille] ?? "a_appeler") : undefined;
  return { group, fields: fields as Record<string, string>, ...(status ? { status } : {}) };
}
export const aFamilles = (board: string) => (board || LEADS_BOARD_ID) === LEADS_BOARD_ID;
/** Client ajouté à la main sous l'un des 6 (« Installés » : il arrive d'abord dans « Dossiers en cours »). */
export const groupePourAjout = (famille: string, groupes: LeadGroup[]) => {
  const vise = { f_dossiers: "interesses", [INSTALLES]: "interesses", f_appeler: "contacts", f_nrp: "nrp", f_pas: "pas_eligible" }[famille] ?? famille;
  return groupes.some((g) => g.id === vise) ? vise : (casiersDe(famille, groupes)[0]?.id ?? "nouveaux");
};
