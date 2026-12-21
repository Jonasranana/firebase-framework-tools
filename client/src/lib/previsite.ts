// ─────────────────────────────────────────────────────────────────────────
// Pré-visite technique (avant le devis d'une pompe à chaleur), remplie sur
// le téléphone du technicien. Écran et PDF communs : lib/formTerrain.ts et
// components/FormulaireTerrain.tsx.
// ─────────────────────────────────────────────────────────────────────────
import { memberName } from "@/lib/crmTeam";
import { MARQUES_PAC } from "@/lib/pvPose";
import { SECTION_CLIENT, prefillClient, type FormDef } from "@/lib/formTerrain";

const chaudiere = (v: Record<string, string>) => ["Fioul", "Gaz", "Bois"].includes(v.energie);

export const PREVISITE: FormDef = {
  id: "previsite",
  nom: "Pré-visite",
  titrePdf: "FICHE DE PRÉ-VISITE",
  sousTitrePdf: "Pré-visite technique · pompe à chaleur",
  categoriePdf: "Dossier CEE / MaPrimeRénov'",
  sections: [
    SECTION_CLIENT,
    {
      titre: "La visite",
      champs: [
        { key: "date", label: "Date de la visite", type: "date", obligatoire: true, demi: true },
        { key: "technicien", label: "Technicien", type: "texte", obligatoire: true, demi: true },
      ],
    },
    {
      titre: "Le logement",
      champs: [
        { key: "logement", label: "Type de logement", type: "choix", options: ["Maison", "Appartement"], obligatoire: true },
        { key: "annee", label: "Année de construction", type: "choix", options: ["Avant 1975", "1975 à 2000", "Après 2000", "Ne sait pas"] },
        { key: "surface", label: "Surface chauffée", type: "nombre", unite: "m²", obligatoire: true, demi: true },
        { key: "occupants", label: "Personnes au foyer", type: "nombre", demi: true },
        { key: "niveaux", label: "Niveaux chauffés", type: "choix", options: ["1", "2", "3 ou plus"] },
        { key: "combles", label: "Isolation des combles", type: "choix", options: ["Bonne", "Moyenne", "Mauvaise", "Ne sait pas"] },
        { key: "vitrage", label: "Fenêtres", type: "choix", options: ["Simple vitrage", "Double vitrage", "Triple vitrage", "Mélange"] },
      ],
    },
    {
      titre: "Le chauffage actuel",
      champs: [
        { key: "energie", label: "Énergie", type: "choix", options: ["Fioul", "Gaz", "Électrique", "Bois", "Autre"], obligatoire: true },
        { key: "chaudiere", label: "Marque et modèle de la chaudière", type: "texte", si: chaudiere },
        { key: "anneeChaudiere", label: "Année de la chaudière (environ)", type: "nombre", demi: true, si: chaudiere },
        { key: "puissanceChaudiere", label: "Puissance de la chaudière", type: "nombre", unite: "kW", demi: true, si: chaudiere },
        { key: "emetteurs", label: "Émetteurs", type: "choix", options: ["Radiateurs en fonte", "Radiateurs acier / alu", "Plancher chauffant", "Radiateurs + plancher", "Radiateurs électriques"], obligatoire: true },
        { key: "nbRadiateurs", label: "Nombre de radiateurs", type: "nombre" },
        { key: "eauChaude", label: "Eau chaude aujourd'hui", type: "choix", options: ["Par la chaudière", "Ballon électrique", "Chauffe-eau thermodynamique", "Autre"] },
        { key: "cuve", label: "Cuve à fioul à neutraliser ou à retirer", type: "ouinon", si: (v) => v.energie === "Fioul" },
      ],
    },
    {
      titre: "Emplacement de la pompe à chaleur",
      champs: [
        { key: "posExt", label: "Unité extérieure", type: "choix", options: ["Au sol", "Sur support mural", "Toit-terrasse"], obligatoire: true },
        { key: "distance", label: "Distance entre l'unité extérieure et la chaudière", type: "nombre", unite: "m" },
        { key: "voisins", label: "Voisin à moins de 3 m de l'unité extérieure", type: "ouinon" },
        { key: "acces", label: "Accès facile pour la pose", type: "ouinon" },
        { key: "placeInt", label: "Place pour le module intérieur (et le ballon)", type: "ouinon" },
        { key: "condensats", label: "Évacuation des condensats possible", type: "ouinon" },
      ],
    },
    {
      titre: "Électricité",
      champs: [
        { key: "compteur", label: "Compteur", type: "choix", options: ["Monophasé", "Triphasé"], obligatoire: true },
        { key: "abonnement", label: "Puissance de l'abonnement", type: "nombre", unite: "kVA" },
        { key: "tableau", label: "Tableau électrique", type: "choix", options: ["Conforme, place disponible", "À reprendre"] },
      ],
    },
    {
      titre: "Préconisation",
      champs: [
        { key: "puissanceConseillee", label: "Puissance conseillée", type: "nombre", unite: "kW", obligatoire: true, demi: true },
        { key: "marqueConseillee", label: "Marque conseillée", type: "choix", options: MARQUES_PAC },
        { key: "modeleConseille", label: "Modèle conseillé", type: "texte" },
        { key: "ballonConseille", label: "Ballon d'eau chaude à prévoir", type: "ouinon" },
        { key: "litres", label: "Capacité du ballon", type: "nombre", unite: "L", si: (v) => v.ballonConseille === "Oui" },
        { key: "travaux", label: "Travaux en plus à prévoir", type: "long", placeholder: "Électricité, maçonnerie, dépose de cuve…" },
        { key: "faisable", label: "Installation possible", type: "choix", options: ["Oui", "Oui, avec des travaux en plus", "Non"], obligatoire: true },
        { key: "raisonNon", label: "Pourquoi ce n'est pas possible", type: "long", obligatoire: true, si: (v) => v.faisable === "Non" },
        { key: "observations", label: "Observations", type: "long" },
      ],
    },
  ],
  photos: [
    { key: "facade", label: "Façade de la maison", court: "Façade", obligatoire: true },
    { key: "chaudiere", label: "Chauffage actuel (chaudière)", court: "Chauffage actuel", obligatoire: true },
    { key: "plaqueChaudiere", label: "Plaque de la chaudière", court: "Plaque chaudière", obligatoire: false },
    { key: "emplacementExt", label: "Emplacement de l'unité extérieure", court: "Emplacement extérieur", obligatoire: true },
    { key: "emplacementInt", label: "Emplacement du module intérieur", court: "Emplacement intérieur", obligatoire: false },
    { key: "tableau", label: "Tableau électrique et compteur", court: "Tableau électrique", obligatoire: true },
    { key: "radiateurs", label: "Radiateurs", court: "Radiateur", obligatoire: false },
    { key: "autres", label: "Autres photos", court: "Photo", obligatoire: false },
  ],
  signatureClient: "facultative",
  prefill: (lead, email) => ({ ...prefillClient(lead), technicien: memberName(email, "") }),
  texteFinal: () => ["Cette fiche sert à préparer le devis et la pose. Elle ne vaut pas devis."],
  note: (v, n) =>
    `🔎 Pré-visite faite par ${v.technicien} : ${[v.logement, v.surface && `${v.surface} m²`, v.energie, v.emetteurs, v.compteur && `compteur ${v.compteur.toLowerCase()}`]
      .filter(Boolean)
      .join(", ")}. Préconisation : ${v.puissanceConseillee} kW. Installation possible : ${v.faisable}. PDF et ${n} photo${n > 1 ? "s" : ""} dans les Documents.`,
  patch: (v) => ({ "fields.dateVt": v.date }),
};

