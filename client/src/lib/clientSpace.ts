// ─────────────────────────────────────────────────────────────────────────
// Espace client : ce que le client verra de son dossier. Seules des informations
// sûres sont exposées (jamais les notes internes, ni les autres clients).
// La même logique existe côté serveur (functions/clientSpace.js) : si tu modifies
// les étapes ici, modifie aussi l'autre fichier.
// ─────────────────────────────────────────────────────────────────────────
export type ClientStageState = "done" | "current" | "todo";
export type ClientStage = { key: string; label: string; text: string; state: ClientStageState; date?: string };
export type ClientView = {
  prenom: string;
  stages: ClientStage[];
  currentIndex: number;
  nextStep: string;
  pieces: { label: string; ok: boolean }[];
  conseiller: string;
};

const STAGES = [
  { key: "etude", label: "Étude de votre projet", text: "Nous étudions votre situation et vérifions votre éligibilité aux aides." },
  { key: "dossier", label: "Constitution du dossier", text: "Nous rassemblons vos pièces et préparons vos demandes MaPrimeRénov' et CEE." },
  { key: "visite", label: "Visite technique", text: "Un professionnel vient étudier votre logement et valide la pompe à chaleur adaptée." },
  { key: "pose", label: "Installation", text: "Votre pompe à chaleur est posée par un artisan certifié RGE." },
  { key: "termine", label: "Mise en service", text: "Votre installation est terminée. Nous restons à votre disposition." },
];

const NEXT = [
  "Un conseiller vous contacte pour confirmer votre éligibilité.",
  "Merci de nous transmettre les pièces manquantes pour avancer.",
  "Nous fixons ensemble la date de la visite technique.",
  "Votre installation est planifiée : nous vous confirmons le déroulé.",
  "Votre dossier est terminé. Merci de votre confiance !",
];

const REQUIRED = ["Avis d'imposition", "Pièce d'identité", "Facture énergie"];

type LeadLike = { name: string; status?: string; fields: Record<string, string>; docCats?: string[] };

export function buildClientView(lead: LeadLike): ClientView {
  const f = lead.fields ?? {};
  const pipe = String(f.pipeline ?? "");
  const st = String(lead.status ?? "");
  const cats = lead.docCats ?? [];
  const auj = new Date().toISOString().slice(0, 10);
  const dateVt = String(f.dateVt ?? "").slice(0, 10);
  const datePose = String(f.datePose ?? "").slice(0, 10);
  // Étape atteinte : la plus avancée d'après les pièces, le pipeline, le statut Pac Pac et les dates.
  let idx = 0;
  const au = (n: number) => (idx = Math.max(idx, n));
  if (cats.length || /^(attente_docs|docs_recu|manque_revenu|attente_revenus|manque_info)$/.test(st) || pipe === "Docs demandés" || pipe === "Docs reçus") au(1);
  if (dateVt || st === "vt_praimy" || pipe === "Attente conf. VT" || pipe === "VT programmée") au(2);
  if ((dateVt && dateVt < auj) || datePose || /^(vt_faite_bets|en_cours_bets|instal_prevu|installer_bets)$/.test(st) || /^(Devis en signature|Mandat MPR à signer|Audit \/ Validé|Pose programmée)$/.test(pipe)) au(3);
  if (pipe === "Installé" || (datePose && datePose < auj)) au(4);
  const pieces = REQUIRED.map((label) => ({ label, ok: cats.includes(label) }));
  const stages: ClientStage[] = STAGES.map((s, i) => ({
    ...s,
    state: i < idx ? "done" : i === idx ? "current" : "todo",
    date: i === 2 ? dateVt || undefined : i === 3 ? datePose || undefined : undefined,
  }));
  const prenom = String(lead.name ?? "").trim().split(/\s+/)[0] ?? "";
  return {
    prenom,
    stages,
    currentIndex: idx,
    nextStep: idx === 1 && pieces.every((x) => x.ok) ? "Nous avons vos pièces : nous préparons vos demandes d'aides." : NEXT[idx],
    pieces,
    // Jamais de prénom de l'équipe côté client (Mebarek ne fait que les premiers appels) : « votre conseiller IP5 Énergie ».
    conseiller: "",
  };
}
