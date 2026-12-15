// ─────────────────────────────────────────────────────────────────────────
// Formulaires de suivi après la pose (rubrique « Terrain ») : entretien,
// intervention SAV et rapport photo. Écran et PDF communs : lib/formTerrain.ts
// et components/FormulaireTerrain.tsx. Aucun ne modifie les colonnes de la
// fiche : une note s'ajoute dans l'historique, le PDF va dans les Documents.
// ─────────────────────────────────────────────────────────────────────────
import { memberName } from "@/lib/crmTeam";
import { MARQUES_PAC } from "@/lib/pvPose";
import { SECTION_CLIENT, prefillClient, type FormDef } from "@/lib/formTerrain";

const photosTxt = (n: number) => `PDF et ${n} photo${n > 1 ? "s" : ""} dans les Documents.`;

const SECTION_MATERIEL = {
  titre: "Le matériel",
  champs: [
    { key: "marque", label: "Marque de la pompe à chaleur", type: "choix" as const, options: MARQUES_PAC, obligatoire: true },
    { key: "modele", label: "Modèle", type: "texte" as const, demi: true },
    { key: "serieExt", label: "N° de série de l'unité extérieure", type: "texte" as const, majuscules: true, demi: true },
    { key: "anneePose", label: "Année de la pose", type: "nombre" as const, demi: true },
    { key: "fluide", label: "Fluide frigorigène", type: "choix" as const, options: ["R32", "R410A", "R290", "Autre", "Ne sait pas"] },
  ],
};

const CONTROLES_ENTRETIEN: [string, string][] = [
  ["nettoyageExt", "Unité extérieure nettoyée (batterie, grille, ventilateur)"],
  ["evacuation", "Évacuation des condensats dégagée"],
  ["etancheite", "Étanchéité du circuit frigorifique contrôlée"],
  ["pression", "Pression du circuit d'eau vérifiée (complétée si besoin)"],
  ["filtres", "Filtres et pot à boues nettoyés"],
  ["electrique", "Serrage et état des raccordements électriques"],
  ["regulation", "Régulation et programmation vérifiées"],
  ["essai", "Essai de fonctionnement concluant"],
];

export const ENTRETIEN: FormDef = {
  id: "entretien",
  nom: "Entretien",
  titrePdf: "RAPPORT D'ENTRETIEN",
  sousTitrePdf: "Entretien d'une pompe à chaleur",
  categoriePdf: "Entretien et SAV",
  sections: [
    SECTION_CLIENT,
    {
      titre: "La visite",
      champs: [
        { key: "date", label: "Date de l'entretien", type: "date", obligatoire: true, demi: true },
        { key: "technicien", label: "Technicien", type: "texte", obligatoire: true, demi: true },
      ],
    },
    SECTION_MATERIEL,
    {
      titre: "Contrôles",
      toutOui: true,
      champs: CONTROLES_ENTRETIEN.map(([key, label]) => ({ key, label, type: "ouinon" as const, obligatoire: true })),
    },
    {
      titre: "Résultat",
      champs: [
        { key: "etat", label: "État général", type: "choix", options: ["Bon", "À surveiller", "Réparation à prévoir"], obligatoire: true },
        { key: "pieces", label: "Pièces changées ou ajoutées", type: "long" },
        { key: "conseils", label: "Conseils au client", type: "long", placeholder: "Dégager l'unité extérieure, régler la température…" },
        { key: "prochain", label: "Prochain entretien conseillé", type: "date", demi: true },
        { key: "observations", label: "Observations", type: "long" },
      ],
    },
  ],
  photos: [
    { key: "ext", label: "Unité extérieure", court: "Unité extérieure", obligatoire: true },
    { key: "plaque", label: "Plaque signalétique", court: "Plaque signalétique", obligatoire: false },
    { key: "int", label: "Module intérieur", court: "Module intérieur", obligatoire: false },
    { key: "autres", label: "Autres photos", court: "Photo", obligatoire: false },
  ],
  signatureClient: "facultative",
  prefill: (lead, email) => ({ ...prefillClient(lead), technicien: memberName(email, "") }),
  texteFinal: () => ["Rapport des contrôles faits lors de l'entretien, à conserver par le client."],
  note: (v, n) =>
    `🔧 Entretien fait par ${v.technicien} : ${[v.marque, v.modele].filter(Boolean).join(" ")}, état « ${v.etat} »` +
    (v.prochain ? `, prochain entretien conseillé le ${String(v.prochain).split("-").reverse().join("/")}` : "") +
    `. ${photosTxt(n)}`,
};

export const SAV: FormDef = {
  id: "sav",
  nom: "Intervention SAV",
  titrePdf: "BON D'INTERVENTION",
  sousTitrePdf: "Dépannage · service après-vente",
  categoriePdf: "Entretien et SAV",
  sections: [
    SECTION_CLIENT,
    {
      titre: "L'intervention",
      champs: [
        { key: "date", label: "Date de l'intervention", type: "date", obligatoire: true, demi: true },
        { key: "technicien", label: "Technicien", type: "texte", obligatoire: true, demi: true },
        { key: "arrivee", label: "Heure d'arrivée", type: "texte", placeholder: "ex. 9 h 30", demi: true },
        { key: "depart", label: "Heure de départ", type: "texte", placeholder: "ex. 11 h", demi: true },
      ],
    },
    SECTION_MATERIEL,
    {
      titre: "La panne",
      champs: [
        { key: "probleme", label: "Problème signalé par le client", type: "long", obligatoire: true },
        { key: "codeErreur", label: "Code erreur affiché", type: "texte", majuscules: true, demi: true },
        { key: "chauffeOk", label: "Chauffage en marche à l'arrivée", type: "ouinon", demi: true },
        { key: "constat", label: "Ce qui a été constaté", type: "long", obligatoire: true },
      ],
    },
    {
      titre: "Ce qui a été fait",
      champs: [
        { key: "travaux", label: "Travaux réalisés", type: "long", obligatoire: true },
        { key: "pieces", label: "Pièces changées", type: "long" },
        { key: "resultat", label: "Résultat", type: "choix", options: ["Réparé", "Réparé provisoirement", "Pas réparé"], obligatoire: true },
        { key: "suite", label: "Ce qu'il reste à faire", type: "long", obligatoire: true, si: (v) => v.resultat !== "Réparé" && !!v.resultat },
        { key: "garantie", label: "Intervention", type: "choix", options: ["Sous garantie", "Payante", "À voir"] },
        { key: "observations", label: "Observations", type: "long" },
      ],
    },
  ],
  photos: [
    { key: "panne", label: "La panne (écran, code erreur, pièce abîmée)", court: "Panne", obligatoire: true },
    { key: "plaque", label: "Plaque signalétique", court: "Plaque signalétique", obligatoire: false },
    { key: "apres", label: "Après l'intervention", court: "Après", obligatoire: false },
    { key: "autres", label: "Autres photos", court: "Photo", obligatoire: false },
  ],
  signatureClient: "facultative",
  prefill: (lead, email) => ({ ...prefillClient(lead), technicien: memberName(email, "") }),
  texteFinal: (v) => [`Le client, ${v.signataire || "présent"}, atteste du passage du technicien et des travaux décrits ci-dessus.`],
  note: (v, n) =>
    `🛠️ SAV par ${v.technicien} : ${String(v.probleme ?? "").trim().slice(0, 120)}${v.codeErreur ? ` (code ${v.codeErreur})` : ""} → ${v.resultat}` +
    (v.resultat !== "Réparé" && v.suite ? `. Reste à faire : ${String(v.suite).trim().slice(0, 120)}` : "") +
    `. ${photosTxt(n)}`,
};

export const RAPPORT_PHOTO: FormDef = {
  id: "rapport_photo",
  nom: "Rapport photo",
  titrePdf: "RAPPORT PHOTO",
  sousTitrePdf: "Photos de chantier",
  categoriePdf: "Photos du chantier",
  sections: [
    SECTION_CLIENT,
    {
      titre: "Le passage",
      champs: [
        { key: "date", label: "Date", type: "date", obligatoire: true, demi: true },
        { key: "technicien", label: "Fait par", type: "texte", obligatoire: true, demi: true },
        { key: "motif", label: "Pourquoi ces photos", type: "choix", options: ["Avant les travaux", "Pendant les travaux", "Après les travaux", "Problème à signaler", "Autre"], obligatoire: true },
        { key: "commentaire", label: "Commentaire", type: "long" },
      ],
    },
  ],
  photos: [{ key: "photos", label: "Photos", court: "Photo", obligatoire: true }],
  signatureClient: "facultative",
  prefill: (lead, email) => ({ ...prefillClient(lead), technicien: memberName(email, "") }),
  note: (v, n) => `📷 Rapport photo (${String(v.motif ?? "").toLowerCase()}) par ${v.technicien}. ${photosTxt(n)}`,
};
