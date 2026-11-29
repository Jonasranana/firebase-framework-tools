// Espace client : même logique que client/src/lib/clientSpace.ts (si tu modifies les étapes ici,
// modifie aussi l'autre fichier). Seules des informations sûres partent vers le client.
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

function buildClientView(lead) {
  const f = lead.fields ?? {};
  const pipe = String(f.pipeline ?? "");
  const st = String(lead.status ?? "");
  const cats = Array.isArray(lead.docCats) ? lead.docCats : [];
  const auj = new Date().toISOString().slice(0, 10);
  const dateVt = String(f.dateVt ?? "").slice(0, 10);
  const datePose = String(f.datePose ?? "").slice(0, 10);
  // Étape atteinte : la plus avancée d'après les pièces, le pipeline, le statut Pac Pac et les dates.
  let idx = 0;
  const au = (n) => (idx = Math.max(idx, n));
  if (cats.length || /^(attente_docs|docs_recu|manque_revenu|attente_revenus|manque_info)$/.test(st) || pipe === "Docs demandés" || pipe === "Docs reçus") au(1);
  if (dateVt || st === "vt_praimy" || pipe === "Attente conf. VT" || pipe === "VT programmée") au(2);
  if ((dateVt && dateVt < auj) || datePose || /^(vt_faite_bets|en_cours_bets|instal_prevu|installer_bets)$/.test(st) || /^(Devis en signature|Mandat MPR à signer|Audit \/ Validé|Pose programmée)$/.test(pipe)) au(3);
  if (pipe === "Installé" || (datePose && datePose < auj)) au(4);
  const pieces = REQUIRED.map((label) => ({ label, ok: cats.includes(label) }));
  return {
    prenom: String(lead.name ?? "").trim().split(/\s+/)[0] ?? "",
    stages: STAGES.map((s, i) => ({
      ...s,
      state: i < idx ? "done" : i === idx ? "current" : "todo",
      ...(i === 2 && dateVt ? { date: dateVt } : {}),
      ...(i === 3 && datePose ? { date: datePose } : {}),
    })),
    currentIndex: idx,
    nextStep: idx === 1 && pieces.every((x) => x.ok) ? "Nous avons vos pièces : nous préparons vos demandes d'aides." : NEXT[idx],
    pieces,
    // Jamais de prénom de l'équipe côté client (Mebarek ne fait que les premiers appels) : « votre conseiller IP5 Énergie ».
    conseiller: "",
  };
}

module.exports = { buildClientView };
