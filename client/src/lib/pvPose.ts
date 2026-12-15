// ─────────────────────────────────────────────────────────────────────────
// PV de pose (procès-verbal de réception d'une pompe à chaleur), rempli sur
// le téléphone du poseur depuis la fiche du client. Écran et PDF communs :
// lib/formTerrain.ts et components/FormulaireTerrain.tsx.
// ─────────────────────────────────────────────────────────────────────────
import { memberName } from "@/lib/crmTeam";
import { SUIVI_KEY, suiviOf } from "@/lib/suiviPraimy";
import { SECTION_CLIENT, prefillClient, type FormDef } from "@/lib/formTerrain";

export const MARQUES_PAC = ["Atlantic", "Daikin", "Mitsubishi Electric", "Panasonic", "Hitachi", "Toshiba", "Autre"];

const CONTROLES: [string, string][] = [
  ["miseEnService", "Mise en service effectuée"],
  ["etancheite", "Étanchéité du circuit frigorifique vérifiée"],
  ["electrique", "Raccordements électriques et protections conformes"],
  ["hydraulique", "Circuit d'eau rempli, purgé et sans fuite"],
  ["regulation", "Régulation réglée (température, programmation)"],
  ["essaiChauffage", "Essai de chauffage concluant"],
  ["essaiEau", "Essai de l'eau chaude concluant (si ballon)"],
  ["formation", "Client formé à l'utilisation"],
  ["notices", "Notices et garanties remises au client"],
  ["proprete", "Chantier propre, déchets évacués"],
];

export const PV_POSE: FormDef = {
  id: "pv_pose",
  nom: "PV de pose",
  titrePdf: "PROCÈS-VERBAL DE RÉCEPTION",
  sousTitrePdf: "Installation d'une pompe à chaleur",
  categoriePdf: "Dossier CEE / MaPrimeRénov'",
  sections: [
    SECTION_CLIENT,
    {
      titre: "La pose",
      champs: [
        { key: "date", label: "Date de pose", type: "date", obligatoire: true, demi: true },
        { key: "technicien", label: "Technicien", type: "texte", obligatoire: true, demi: true },
        { key: "marque", label: "Marque de la pompe à chaleur", type: "choix", options: MARQUES_PAC, obligatoire: true },
        { key: "modele", label: "Modèle", type: "texte", placeholder: "ex. Alféa Excellia 11", demi: true },
        { key: "puissance", label: "Puissance", type: "nombre", unite: "kW", demi: true },
        { key: "serieExt", label: "N° de série de l'unité extérieure", type: "texte", majuscules: true, obligatoire: true },
        { key: "serieInt", label: "N° de série de l'unité intérieure", type: "texte", majuscules: true },
        { key: "ballon", label: "Ballon d'eau chaude installé", type: "ouinon" },
        { key: "ballonLitres", label: "Capacité du ballon", type: "nombre", unite: "L", si: (v) => v.ballon === "Oui" },
        { key: "ancien", label: "Ancien chauffage", type: "choix", options: ["Fioul", "Gaz", "Électrique", "Bois", "Autre"] },
        { key: "devenirAncien", label: "L'ancien chauffage a été", type: "choix", options: ["Déposé", "Conservé en appoint", "Neutralisé (laissé en place, hors service)"] },
      ],
    },
    {
      titre: "Contrôles à la mise en service",
      toutOui: true,
      champs: CONTROLES.map(([key, label]) => ({ key, label, type: "ouinon" as const, obligatoire: true })),
    },
    {
      titre: "Réception des travaux",
      champs: [
        { key: "reserves", label: "Réception", type: "choix", options: ["Sans réserve", "Avec réserves"], obligatoire: true },
        { key: "reservesTexte", label: "Les réserves du client", type: "long", obligatoire: true, si: (v) => v.reserves === "Avec réserves" },
        { key: "observations", label: "Observations", type: "long" },
      ],
    },
  ],
  photos: [
    { key: "ext", label: "Unité extérieure posée", court: "Unité extérieure", obligatoire: true },
    { key: "plaque", label: "Plaque signalétique (n° de série)", court: "Plaque signalétique", obligatoire: true },
    { key: "int", label: "Unité intérieure / module hydraulique", court: "Unité intérieure", obligatoire: false },
    { key: "ancien", label: "Ancien chauffage (déposé ou neutralisé)", court: "Ancien chauffage", obligatoire: false },
    { key: "autres", label: "Autres photos", court: "Photo", obligatoire: false },
  ],
  signatureClient: "obligatoire",
  prefill: (lead, email) => ({ ...prefillClient(lead), technicien: lead.fields?.poseur || memberName(email, "") }),
  texteFinal: (v) =>
    v.reserves === "Avec réserves"
      ? [`Le client, ${v.signataire}, déclare réceptionner les travaux AVEC LES RÉSERVES indiquées ci-dessus.`]
      : [`Le client, ${v.signataire}, déclare réceptionner les travaux SANS RÉSERVE.`],
  note: (v, n) =>
    `📋 PV de pose rempli par ${v.technicien} : ${[v.marque, v.modele].filter(Boolean).join(" ")}, n° de série ${v.serieExt}, ` +
    (v.reserves === "Avec réserves" ? `réception avec réserves (${String(v.reservesTexte ?? "").trim()})` : "réception sans réserve") +
    `. PDF et ${n} photo${n > 1 ? "s" : ""} dans les Documents.`,
  caseFinale: {
    label: "Passer la fiche en « Installé » avec la date de pose.",
    aide: "Le client recevra ensuite la demande d'avis Google, si cet automatisme est activé.",
    patch: (v, lead) => {
      const p: Record<string, unknown> = { "fields.pipeline": "Installé", "fields.datePose": v.date };
      const suivi = suiviOf(lead);
      if (!suivi.includes("installe")) p[`fields.${SUIVI_KEY}`] = [...suivi, "installe"].join(",");
      return p;
    },
  },
};
